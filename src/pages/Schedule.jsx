import React, { useMemo, useState } from 'react';
import {
  addMonths,
  addWeeks,
  format,
  parseISO,
  subMonths,
  subWeeks,
} from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Copy,
  FileSpreadsheet,
  Download,
  Printer,
  Search,
  LayoutGrid,
  Users,
  AlertTriangle,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useT } from '../i18n/translations';
import {
  computeDayCoverage,
  computeShiftDurationHours,
  detectShiftConflicts,
  getWeekDateStrings,
} from '../utils/schedulingEngine';
import { exportScheduleCsv, exportScheduleExcel } from '../utils/excelUtils';
import WeeklyBoard from '../components/Schedule/WeeklyBoard';
import MonthCalendar from '../components/Schedule/MonthCalendar';
import YearOverview from '../components/Schedule/YearOverview';
import ShiftModal from '../components/Schedule/ShiftModal';

export default function Schedule() {
  const {
    employees,
    shifts,
    requests,
    shiftTemplates,
    laborRules,
    viewMode,
    setViewMode,
    selectedDate,
    setSelectedDate,
    runAutoSchedule,
    copyPreviousWeek,
    lang,
  } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';

  const [layoutMode, setLayoutMode] = useState('matrix'); // 'matrix' | 'blocks'
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [shiftTypeFilter, setShiftTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialData, setModalInitialData] = useState(null);
  const [editingShift, setEditingShift] = useState(null);

  const weekDates = useMemo(() => getWeekDateStrings(selectedDate), [selectedDate]);
  const weekSet = useMemo(() => new Set(weekDates), [weekDates]);

  const departments = useMemo(
    () => [...new Set(employees.map((e) => e.department).filter(Boolean))],
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((e) => {
      if (departmentFilter !== 'all' && e.department !== departmentFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        (e.skills || []).some((sk) => sk.toLowerCase().includes(q))
      );
    });
  }, [employees, departmentFilter, searchQuery]);

  const filteredEmpIds = useMemo(() => new Set(filteredEmployees.map((e) => e.id)), [filteredEmployees]);

  const filteredShifts = useMemo(
    () =>
      shifts.filter((s) => {
        if (!filteredEmpIds.has(s.employeeId)) return false;
        if (shiftTypeFilter !== 'all' && s.shiftType !== shiftTypeFilter) return false;
        return true;
      }),
    [shifts, filteredEmpIds, shiftTypeFilter]
  );

  // Live Week KPIs
  const weekKpis = useMemo(() => {
    const weekShifts = shifts.filter((s) => weekSet.has(s.date) && s.status !== 'cancelled');
    const totalHours = weekShifts.reduce(
      (acc, s) => acc + computeShiftDurationHours(s.startTime, s.endTime),
      0
    );
    const coverages = weekDates.map((d) => computeDayCoverage(d, shifts, shiftTemplates));
    const avgSla = Math.round(coverages.reduce((acc, c) => acc + c.slaPct, 0) / coverages.length);
    let conflictCount = 0;
    for (const s of weekShifts) {
      if (detectShiftConflicts(s, shifts, employees, requests, laborRules).length > 0) {
        conflictCount++;
      }
    }
    const activeStaff = new Set(weekShifts.map((s) => s.employeeId)).size;
    return { totalHours: Math.round(totalHours * 10) / 10, avgSla, conflictCount, activeStaff };
  }, [shifts, weekDates, weekSet, shiftTemplates, employees, requests, laborRules]);

  const handlePrev = () => {
    if (viewMode === 'week') setSelectedDate((d) => subWeeks(d, 1));
    else if (viewMode === 'month') setSelectedDate((d) => subMonths(d, 1));
    else setSelectedDate((d) => new Date(d.getFullYear() - 1, 0, 1));
  };

  const handleNext = () => {
    if (viewMode === 'week') setSelectedDate((d) => addWeeks(d, 1));
    else if (viewMode === 'month') setSelectedDate((d) => addMonths(d, 1));
    else setSelectedDate((d) => new Date(d.getFullYear() + 1, 0, 1));
  };

  const periodTitle = useMemo(() => {
    if (viewMode === 'year') return format(selectedDate, 'yyyy');
    if (viewMode === 'month') return format(selectedDate, 'MMMM yyyy');
    return `${format(parseISO(weekDates[0]), 'MMM d')} – ${format(parseISO(weekDates[6]), 'MMM d, yyyy')}`;
  }, [viewMode, selectedDate, weekDates]);

  const openAddModal = (initial = null) => {
    setEditingShift(null);
    setModalInitialData(initial);
    setModalOpen(true);
  };

  const openEditModal = (shift) => {
    setEditingShift(shift);
    setModalInitialData(null);
    setModalOpen(true);
  };

  const scopedExportShifts = useMemo(() => {
    if (viewMode === 'week') return filteredShifts.filter((s) => weekSet.has(s.date));
    if (viewMode === 'month') {
      const prefix = format(selectedDate, 'yyyy-MM');
      return filteredShifts.filter((s) => s.date.startsWith(prefix));
    }
    const y = String(selectedDate.getFullYear());
    return filteredShifts.filter((s) => s.date.startsWith(y));
  }, [filteredShifts, viewMode, weekSet, selectedDate]);

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action Bar */}
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {isHe ? 'לוח משמרות וניהול כיסוי' : 'Workforce Shift Schedule'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isHe
              ? 'שיבוץ חכם, בקרת כיסוי SLA וזיהוי התנגשויות חוקי עבודה בזמן אמת'
              : 'Smart auto-scheduling, live coverage SLA tracking, and real-time labor compliance checks'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runAutoSchedule(weekDates)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:from-sky-700 hover:to-indigo-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t.autoSchedule}
          </button>
          <button
            type="button"
            onClick={() => copyPreviousWeek(weekDates)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            {t.copyPrevWeek}
          </button>
          <button
            type="button"
            onClick={() => exportScheduleExcel(scopedExportShifts, employees, shiftTemplates, viewMode)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            {t.exportExcel}
          </button>
          <button
            type="button"
            onClick={() => exportScheduleCsv(scopedExportShifts, employees, viewMode)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            {t.print}
          </button>
          <button
            type="button"
            onClick={() => openAddModal({ date: format(selectedDate, 'yyyy-MM-dd') })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            {t.addShift}
          </button>
        </div>
      </div>

      {/* Live KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.coverageSla}</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-slate-900">{weekKpis.avgSla}%</span>
            <span className="text-xs text-slate-500">{isHe ? 'ממוצע שבועי' : 'weekly avg'}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.weeklyHours}</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-slate-900">{weekKpis.totalHours}h</span>
            <span className="text-xs text-slate-500">{isHe ? 'מתוכננות' : 'scheduled'}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.activeStaff}</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-slate-900">
              {weekKpis.activeStaff} / {employees.length}
            </span>
            <span className="text-xs text-slate-500">{isHe ? 'משובצים' : 'scheduled'}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.conflictsFound}</span>
            <AlertTriangle
              className={`h-4 w-4 ${weekKpis.conflictCount > 0 ? 'text-amber-500' : 'text-emerald-600'}`}
            />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-extrabold ${
                weekKpis.conflictCount > 0 ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              {weekKpis.conflictCount}
            </span>
            <span className="text-xs text-slate-500">
              {weekKpis.conflictCount === 0
                ? isHe
                  ? 'תקין לחלוטין'
                  : 'all compliant'
                : isHe
                  ? 'משמרות לבדיקה'
                  : 'shifts to review'}
            </span>
          </div>
        </div>
      </div>

      {/* Controls & Filters Toolbar */}
      <div className="no-print flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center">
        {/* Date Navigation + View Mode */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {['week', 'month', 'year'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t[mode]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous period"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(new Date())}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t.today}
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next period"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span className="px-1 text-sm font-bold text-slate-900">{periodTitle}</span>
        </div>

        {/* Filters + Matrix/Blocks Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchEmployee}
              className="w-40 rounded-xl border border-slate-200 py-1.5 pe-3 ps-8 text-xs focus:border-sky-500 focus:outline-none sm:w-44"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Department filter"
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">{t.allDepartments}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={shiftTypeFilter}
            onChange={(e) => setShiftTypeFilter(e.target.value)}
            aria-label="Shift type filter"
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">{t.allShiftTypes}</option>
            {shiftTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {isHe ? tpl.nameHe : tpl.name}
              </option>
            ))}
          </select>

          {viewMode === 'week' && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setLayoutMode('matrix')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  layoutMode === 'matrix' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                {t.matrixView}
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('blocks')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  layoutMode === 'blocks' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                {t.blocksView}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Schedule View */}
      {viewMode === 'week' && (
        <WeeklyBoard
          weekDates={weekDates}
          filteredEmployees={filteredEmployees}
          filteredShifts={filteredShifts}
          layoutMode={layoutMode}
          onAddSlot={openAddModal}
          onEditShift={openEditModal}
        />
      )}

      {viewMode === 'month' && (
        <MonthCalendar
          filteredShifts={filteredShifts}
          onSelectDayWeek={(day) => {
            setSelectedDate(day);
            setViewMode('week');
          }}
          onAddSlot={openAddModal}
        />
      )}

      {viewMode === 'year' && (
        <YearOverview
          filteredShifts={filteredShifts}
          onSelectMonth={(monthDate) => {
            setSelectedDate(monthDate);
            setViewMode('month');
          }}
        />
      )}

      <ShiftModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingShift(null);
          setModalInitialData(null);
        }}
        initialData={modalInitialData}
        editingShift={editingShift}
      />
    </div>
  );
}
