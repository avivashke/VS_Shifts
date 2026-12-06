import React, { useMemo, useState } from 'react';
import { eachDayOfInterval, endOfMonth, format, startOfMonth } from 'date-fns';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ComposedChart,
  Area,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  FileSpreadsheet,
  Download,
  Printer,
  Clock,
  DollarSign,
  TrendingUp,
  Users,
  ShieldCheck,
  Mail,
  Plus,
  Trash2,
  Eye,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useT } from '../i18n/translations';
import { computePayrollAndAnalytics, getWeekDateStrings } from '../utils/schedulingEngine';
import { exportPayrollWorkbook, exportScheduleCsv } from '../utils/excelUtils';

export default function Reports() {
  const {
    employees,
    shifts,
    shiftTemplates,
    laborRules,
    selectedDate,
    reportAutomations,
    saveReportAutomation,
    deleteReportAutomation,
    lang,
  } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';

  const [scope, setScope] = useState('week'); // 'week' | 'month' | 'all'
  const [deptFilter, setDeptFilter] = useState('all');
  const [previewDigest, setPreviewDigest] = useState(null);
  const [newRuleOpen, setNewRuleOpen] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    name: '',
    frequency: 'weekly',
    dayOfWeek: 'Sunday',
    time: '08:00',
    recipients: '',
    format: 'xlsx',
    enabled: true,
  });

  const departments = useMemo(
    () => [...new Set(employees.map((e) => e.department).filter(Boolean))],
    [employees]
  );

  const filterDates = useMemo(() => {
    if (scope === 'week') return getWeekDateStrings(selectedDate);
    if (scope === 'month') {
      return eachDayOfInterval({
        start: startOfMonth(selectedDate),
        end: endOfMonth(selectedDate),
      }).map((d) => format(d, 'yyyy-MM-dd'));
    }
    return null;
  }, [scope, selectedDate]);

  const scopedEmployees = useMemo(
    () => (deptFilter === 'all' ? employees : employees.filter((e) => e.department === deptFilter)),
    [employees, deptFilter]
  );
  const scopedEmpIds = useMemo(() => new Set(scopedEmployees.map((e) => e.id)), [scopedEmployees]);

  const scopedShifts = useMemo(() => {
    const dateSet = filterDates ? new Set(filterDates) : null;
    return shifts.filter((s) => {
      if (!scopedEmpIds.has(s.employeeId)) return false;
      if (dateSet && !dateSet.has(s.date)) return false;
      return true;
    });
  }, [shifts, scopedEmpIds, filterDates]);

  const analytics = useMemo(
    () => computePayrollAndAnalytics(scopedShifts, scopedEmployees, laborRules, shiftTemplates, filterDates),
    [scopedShifts, scopedEmployees, laborRules, shiftTemplates, filterDates]
  );

  const sym = laborRules.currencySymbol || '₪';
  const periodLabel =
    scope === 'week'
      ? `week-${filterDates[0]}`
      : scope === 'month'
        ? format(selectedDate, 'yyyy-MM')
        : 'all-time';

  const handleSaveRule = (e) => {
    e.preventDefault();
    saveReportAutomation(ruleForm);
    setRuleForm({
      name: '',
      frequency: 'weekly',
      dayOfWeek: 'Sunday',
      time: '08:00',
      recipients: '',
      format: 'xlsx',
      enabled: true,
    });
    setNewRuleOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Controls */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {isHe ? 'אנליטיקה תפעולית, שכר ודוחות' : 'Operations Analytics, Payroll & Reports'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isHe
              ? 'חישוב חי בזמן אמת של שעות מתוכננות מול בפועל, שעות נוספות (125%/150%), כיסוי SLA וייצוא אקסל רב-גיליונות'
              : 'Live scheduled vs. actual variance, 1.25x/1.5x overtime payroll calculation, SLA trends & multi-sheet Excel export'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
            {[
              ['week', t.week],
              ['month', t.month],
              ['all', isHe ? 'כל התקופה' : 'All Scheduled'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setScope(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  scope === k ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">{t.allDepartments}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => exportPayrollWorkbook(analytics, scopedShifts, scopedEmployees, laborRules, periodLabel)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {isHe ? 'חוברת שכר Excel' : 'Payroll Workbook (.xlsx)'}
          </button>
          <button
            type="button"
            onClick={() => exportScheduleCsv(scopedShifts, scopedEmployees, periodLabel)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            {t.print}
          </button>
        </div>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isHe ? 'שעות מתוכננות / בפועל' : 'Scheduled vs Actual'}</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {analytics.totalActualHours}h
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {isHe ? `מתוכנן: ${analytics.totalScheduledHours}h` : `Plan: ${analytics.totalScheduledHours}h`} ·{' '}
            <span className={analytics.hoursVariance >= 0 ? 'font-semibold text-emerald-700' : 'font-semibold text-red-600'}>
              {analytics.hoursVariance > 0 ? '+' : ''}
              {analytics.hoursVariance}h
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isHe ? 'עלות שכר משוערת' : 'Est. Labor Cost'}</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {sym}
            {analytics.totalLaborCost.toLocaleString()}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {isHe ? `שעות נוספות: ${analytics.totalOvertimeHours}h` : `Overtime: ${analytics.totalOvertimeHours}h`}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.coverageSla}</span>
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {analytics.avgCoverageSla}%
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {analytics.totalShifts} {isHe ? 'משמרות פעילות' : 'active shifts'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isHe ? 'אחוז נוכחות' : 'Attendance Rate'}</span>
            <TrendingUp className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {analytics.attendanceRate}%
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {isHe
              ? `${analytics.totalLate} איחורים · ${analytics.totalAbsent} היעדרויות`
              : `${analytics.totalLate} late · ${analytics.totalAbsent} absent`}
          </div>
        </div>

        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isHe ? 'יעילות תזמון' : 'Schedule Efficiency'}</span>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {analytics.efficiencyPct}%
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {analytics.scheduledEmployees} / {scopedEmployees.length} {isHe ? 'עובדים' : 'staff'}
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="text-sm font-bold text-slate-900">
            {isHe ? 'שעות מתוכננות מול שעות בפועל לפי עובד' : 'Scheduled vs. Actual Hours by Employee'}
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.employeeBreakdown} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="scheduledHours"
                  name={isHe ? 'מתוכנן (ש׳)' : 'Scheduled (h)'}
                  fill="#0284c7"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="actualHours"
                  name={isHe ? 'בפועל (ש׳)' : 'Actual (h)'}
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900">
            {isHe ? 'התפלגות משמרות לפי סוג' : 'Shift Mix Distribution'}
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.shiftTypeDistribution.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey={isHe ? 'nameHe' : 'name'}
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {analytics.shiftTypeDistribution
                    .filter((d) => d.value > 0)
                    .map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Daily Trend Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">
          {isHe ? 'מגמת שעות עבודה וכיסוי SLA יומי' : 'Daily Labor Hours & Coverage SLA % Trend'}
        </h2>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={analytics.dailyTrend} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="scheduledHours"
                name={isHe ? 'שעות יומיות' : 'Daily Hours'}
                fill="#bae6fd"
                stroke="#0284c7"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="slaPct"
                name={isHe ? 'כיסוי SLA (%)' : 'Coverage SLA (%)'}
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Employee Payroll & Hours Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-bold text-slate-900">
            {isHe ? 'פירוט שכר, שעות נוספות ונוכחות לפי עובד' : 'Employee Payroll, Overtime & Attendance Ledger'}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 text-start">{isHe ? 'עובד' : 'Employee'}</th>
                <th className="px-4 py-3 text-start">{isHe ? 'מחלקה' : 'Department'}</th>
                <th className="px-4 py-3 text-end">{isHe ? 'משמרות' : 'Shifts'}</th>
                <th className="px-4 py-3 text-end">{isHe ? 'רגילות' : 'Regular'}</th>
                <th className="px-4 py-3 text-end">OT {laborRules.overtimeTier1Rate}x</th>
                <th className="px-4 py-3 text-end">OT {laborRules.overtimeTier2Rate}x</th>
                <th className="px-4 py-3 text-end">{isHe ? 'תעריף' : 'Rate'}</th>
                <th className="px-4 py-3 text-end">{isHe ? 'עלות משוערת' : 'Est. Payroll'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analytics.employeeBreakdown.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{row.name}</td>
                  <td className="px-4 py-3 text-slate-600">{row.department}</td>
                  <td className="px-4 py-3 text-end font-mono">{row.shiftCount}</td>
                  <td className="px-4 py-3 text-end font-mono">{row.regularHours}h</td>
                  <td className="px-4 py-3 text-end font-mono text-amber-700">{row.otTier1Hours}h</td>
                  <td className="px-4 py-3 text-end font-mono text-red-700">{row.otTier2Hours}h</td>
                  <td className="px-4 py-3 text-end font-mono">
                    {sym}
                    {row.hourlyRate}
                  </td>
                  <td className="px-4 py-3 text-end font-mono font-bold text-slate-900">
                    {sym}
                    {row.estimatedCost.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scheduled Email Report Automations */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-sky-600" />
            <h2 className="text-sm font-bold text-slate-900">
              {isHe ? 'תזמון דוחות אוטומטיים למייל' : 'Automated Report Digests & Schedules'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setNewRuleOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            {isHe ? 'תזמון חדש' : 'New Schedule'}
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {reportAutomations.map((auto) => (
            <div
              key={auto.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{auto.name}</span>
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-sky-800">
                    {auto.frequency} · {auto.time} · .{auto.format}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {isHe ? 'נמענים:' : 'Recipients:'} <span className="font-mono">{auto.recipients}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewDigest(auto)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {isHe ? 'תצוגה מקדימה' : 'Preview Digest'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteReportAutomation(auto.id)}
                  className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                  aria-label="Delete schedule"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Digest Preview Modal */}
      {previewDigest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewDigest(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">{previewDigest.name}</h3>
              <button type="button" onClick={() => setPreviewDigest(null)} className="rounded-lg p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2 rounded-xl bg-slate-950 p-4 font-mono text-xs text-slate-100">
              <div className="text-sky-400">TO: {previewDigest.recipients}</div>
              <div className="text-slate-400">SUBJECT: [VS Shifts] {previewDigest.name} ({periodLabel})</div>
              <hr className="border-slate-800" />
              <div>• Total Active Shifts: {analytics.totalShifts}</div>
              <div>• Scheduled vs Actual Hours: {analytics.totalScheduledHours}h / {analytics.totalActualHours}h ({analytics.hoursVariance > 0 ? '+' : ''}{analytics.hoursVariance}h)</div>
              <div>• Overtime Hours: {analytics.totalOvertimeHours}h</div>
              <div>• Average Coverage SLA: {analytics.avgCoverageSla}%</div>
              <div>• Attendance Rate: {analytics.attendanceRate}%</div>
              <div>• Estimated Labor Cost: {sym}{analytics.totalLaborCost.toLocaleString()}</div>
              <div className="pt-2 text-emerald-400">Attachment: vs-shifts-payroll-{periodLabel}.{previewDigest.format}</div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  exportPayrollWorkbook(analytics, scopedShifts, scopedEmployees, laborRules, periodLabel);
                  setPreviewDigest(null);
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {isHe ? 'הורד דוח עכשיו' : 'Download Attachment Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Schedule Modal */}
      {newRuleOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setNewRuleOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isHe ? 'הוספת תזמון דוח אוטומטי' : 'Create Automated Report Digest'}
              </h3>
              <button type="button" onClick={() => setNewRuleOpen(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveRule} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'שם הדוח' : 'Report Name'}</label>
                <input
                  required
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                  placeholder="Weekly NOC Payroll Summary"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'תדירות' : 'Frequency'}</label>
                  <select
                    value={ruleForm.frequency}
                    onChange={(e) => setRuleForm({ ...ruleForm, frequency: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'שעה' : 'Time'}</label>
                  <input
                    type="time"
                    value={ruleForm.time}
                    onChange={(e) => setRuleForm({ ...ruleForm, time: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'פורמט' : 'Format'}</label>
                  <select
                    value={ruleForm.format}
                    onChange={(e) => setRuleForm({ ...ruleForm, format: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="xlsx">Excel (.xlsx)</option>
                    <option value="csv">CSV (.csv)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'נמענים (מופרדים בפסיק)' : 'Recipients (comma-separated)'}</label>
                <input
                  required
                  value={ruleForm.recipients}
                  onChange={(e) => setRuleForm({ ...ruleForm, recipients: e.target.value })}
                  placeholder="ops@company.com, payroll@company.com"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setNewRuleOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                  {t.cancel}
                </button>
                <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
