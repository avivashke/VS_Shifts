import React, { useMemo, useRef, useState } from 'react';
import {
  UserPlus,
  Upload,
  FileSpreadsheet,
  Download,
  Search,
  Edit3,
  Trash2,
  X,
  Mail,
  Phone,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useT } from '../i18n/translations';
import { computeShiftDurationHours, getWeekDateStrings } from '../utils/schedulingEngine';
import {
  downloadEmployeeTemplate,
  exportEmployeesExcel,
  importEmployeesFromFile,
} from '../utils/excelUtils';

const DEPARTMENTS = ['Tier-1 Support', 'Tier-2 Support', 'Tier-3 / NOC', 'Operations', 'Customer Success'];

const EMPTY_FORM = {
  employeeId: '',
  name: '',
  role: 'Support Engineer',
  department: 'Tier-1 Support',
  email: '',
  phone: '',
  hourlyRate: 62,
  maxWeeklyHours: 42,
  status: 'active',
  skillsText: '',
  unavailableDays: [],
};

export default function Employees() {
  const {
    employees,
    shifts,
    selectedDate,
    laborRules,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    importEmployeesBulk,
    lang,
  } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState([]);
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef(null);

  const weekSet = useMemo(() => new Set(getWeekDateStrings(selectedDate)), [selectedDate]);

  const weeklyHoursMap = useMemo(() => {
    const map = new Map();
    for (const s of shifts) {
      if (!weekSet.has(s.date) || s.status === 'cancelled') continue;
      map.set(s.employeeId, (map.get(s.employeeId) || 0) + computeShiftDurationHours(s.startTime, s.endTime));
    }
    return map;
  }, [shifts, weekSet]);

  const departments = useMemo(
    () => [...new Set([...DEPARTMENTS, ...employees.map((e) => e.department).filter(Boolean)])],
    [employees]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== 'all' && e.department !== deptFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.employeeId?.toLowerCase().includes(q) ||
        e.email?.toLowerCase().includes(q) ||
        (e.skills || []).some((sk) => sk.toLowerCase().includes(q))
      );
    });
  }, [employees, deptFilter, search]);

  const openAdd = () => {
    setEditingEmp(null);
    setForm({
      ...EMPTY_FORM,
      employeeId: `VS-${101 + employees.length}`,
    });
    setModalOpen(true);
  };

  const openEdit = (emp) => {
    setEditingEmp(emp);
    setForm({
      employeeId: emp.employeeId || '',
      name: emp.name || '',
      role: emp.role || '',
      department: emp.department || 'Tier-1 Support',
      email: emp.email || '',
      phone: emp.phone || '',
      hourlyRate: emp.hourlyRate || 60,
      maxWeeklyHours: emp.maxWeeklyHours || 42,
      status: emp.status || 'active',
      skillsText: Array.isArray(emp.skills) ? emp.skills.join(', ') : '',
      unavailableDays: Array.isArray(emp.unavailableDays) ? emp.unavailableDays : [],
    });
    setModalOpen(true);
  };

  const toggleUnavailableDay = (dayIdx) => {
    setForm((prev) => ({
      ...prev,
      unavailableDays: prev.unavailableDays.includes(dayIdx)
        ? prev.unavailableDays.filter((d) => d !== dayIdx)
        : [...prev.unavailableDays, dayIdx].sort(),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      employeeId: form.employeeId.trim(),
      name: form.name.trim(),
      role: form.role.trim(),
      department: form.department,
      email: form.email.trim(),
      phone: form.phone.trim(),
      hourlyRate: Number(form.hourlyRate) || 60,
      maxWeeklyHours: Number(form.maxWeeklyHours) || 42,
      status: form.status,
      skills: form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      unavailableDays: form.unavailableDays,
    };
    if (editingEmp) {
      updateEmployee(editingEmp.id, payload);
    } else {
      addEmployee(payload);
    }
    setModalOpen(false);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      const rows = await importEmployeesFromFile(file);
      setImportPreview(rows);
    } catch (err) {
      setImportPreview([]);
      setImportError(err.message || 'Import failed');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {isHe ? 'ניהול צוות ועובדים' : 'Team & Workforce Directory'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isHe
              ? `${employees.length} עובדים רשומים · זמינות, תעריפי שעה, כישורים וייבוא/ייצוא אקסל`
              : `${employees.length} team members · Availability, hourly rates, skills & Excel/CSV bulk I/O`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setImportPreview([]);
              setImportError('');
              setImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {isHe ? 'ייבוא Excel / CSV' : 'Import Excel / CSV'}
          </button>
          <button
            type="button"
            onClick={() => exportEmployeesExcel(employees)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            {t.exportExcel}
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {isHe ? 'הוסף עובד' : 'Add Employee'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isHe ? 'חיפוש לפי שם, תפקיד, כישור או אימייל...' : 'Search by name, role, skill, or email...'}
            className="w-full rounded-xl border border-slate-200 py-2 pe-3 ps-9 text-xs focus:border-sky-500 focus:outline-none"
          />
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
      </div>

      {/* Employee Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((emp) => {
          const hrs = Math.round((weeklyHoursMap.get(emp.id) || 0) * 10) / 10;
          const cap = emp.maxWeeklyHours || 42;
          const pct = Math.min(100, Math.round((hrs / cap) * 100));
          const isOver = hrs > cap;

          return (
            <div
              key={emp.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-bold text-slate-900">{emp.name}</h2>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {emp.employeeId}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-sky-700">
                    {emp.role} · {emp.department}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    emp.status === 'on_leave'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {emp.status === 'on_leave' ? (isHe ? 'בחופשה' : 'On Leave') : isHe ? 'פעיל' : 'Active'}
                </span>
              </div>

              <div className="mt-3 space-y-1 text-xs text-slate-600">
                {emp.email && (
                  <div className="flex items-center gap-2 truncate">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{emp.email}</span>
                  </div>
                )}
                {emp.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="font-mono">{emp.phone}</span>
                  </div>
                )}
              </div>

              {/* Weekly Hours & Rate */}
              <div className="mt-4 rounded-xl bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-sky-600" />
                    {isHe ? 'השבוע:' : 'This week:'} {hrs}h / {cap}h
                  </span>
                  <span className="font-mono font-bold text-slate-700">
                    {laborRules.currencySymbol}
                    {emp.hourlyRate}/h
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${isOver ? 'bg-red-500' : 'bg-sky-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Skills & Unavailable Days */}
              <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(emp.skills || []).map((sk) => (
                    <span
                      key={sk}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {sk}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="text-[11px] text-slate-500">
                    {isHe ? 'ימי חופש קבועים: ' : 'Unavailable: '}
                    <span className="font-semibold text-slate-700">
                      {emp.unavailableDays?.length
                        ? emp.unavailableDays.map((d) => t.daysShort[d]).join(', ')
                        : isHe
                          ? 'זמין כל השבוע'
                          : 'Flexible'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(emp)}
                      aria-label={`${t.edit} ${emp.name}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(isHe ? `למחוק את ${emp.name} והמשמרות שלו?` : `Remove ${emp.name} and associated shifts?`)) {
                          deleteEmployee(emp.id);
                        }
                      }}
                      aria-label={`${t.delete} ${emp.name}`}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Employee Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingEmp ? (isHe ? 'עריכת עובד' : 'Edit Employee') : isHe ? 'הוספת עובד חדש' : 'Add New Employee'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'שם מלא' : 'Full Name'}</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'מספר עובד' : 'Employee ID'}</label>
                  <input
                    required
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'תפקיד' : 'Role'}</label>
                  <input
                    required
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'מחלקה' : 'Department'}</label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'טלפון' : 'Phone'}</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isHe ? `שכר שעתי (${laborRules.currencySymbol})` : `Hourly Rate (${laborRules.currencySymbol})`}
                  </label>
                  <input
                    type="number"
                    min="20"
                    value={form.hourlyRate}
                    onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isHe ? 'מקס׳ שעות/שבוע' : 'Max Hrs/Week'}
                  </label>
                  <input
                    type="number"
                    min="8"
                    max="60"
                    value={form.maxWeeklyHours}
                    onChange={(e) => setForm({ ...form, maxWeeklyHours: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'סטטוס' : 'Status'}</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="active">{isHe ? 'פעיל' : 'Active'}</option>
                    <option value="on_leave">{isHe ? 'בחופשה' : 'On Leave'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isHe ? 'כישורים (מופרדים בפסיק)' : 'Skills (comma-separated)'}
                </label>
                <input
                  value={form.skillsText}
                  onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                  placeholder="VoIP, SQL, Linux, Hebrew/English"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isHe ? 'ימים לא זמינים קבועים' : 'Recurring Unavailable Days'}
                </label>
                <div className="grid grid-cols-7 gap-1.5">
                  {t.daysShort.map((label, idx) => {
                    const off = form.unavailableDays.includes(idx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleUnavailableDay(idx)}
                        className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                          off
                            ? 'border-red-300 bg-red-50 text-red-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Excel / CSV Import Modal */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setImportModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {isHe ? 'ייבוא עובדים מקובץ Excel או CSV' : 'Bulk Import Employees (Excel / CSV)'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isHe
                    ? 'אימות חתימת קובץ, הגנה מפני הזרקת נוסחאות ותצוגה מקדימה לפני שמירה'
                    : 'Magic-byte validation, prototype-pollution protection & live preview'}
                </p>
              </div>
              <button type="button" onClick={() => setImportModalOpen(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  {isHe ? 'בחר קובץ .xlsx או .csv' : 'Select .xlsx or .csv file'}
                </div>
                <div className="text-xs text-slate-500">
                  {isHe ? 'עמודות נתמכות: Name, Employee ID, Role, Department, Email, Phone, Hourly Rate, Skills' : 'Supported columns: Name, Employee ID, Role, Department, Email, Phone, Hourly Rate, Skills'}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={downloadEmployeeTemplate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  {isHe ? 'הורד תבנית' : 'Template'}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {isHe ? 'בחר קובץ' : 'Choose File'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>

            {importError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {importPreview.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isHe
                      ? `נמצאו ${importPreview.length} שורות תקינות מוכנות לייבוא:`
                      : `${importPreview.length} valid employee row(s) ready to import:`}
                  </span>
                </div>
                <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
                  <table className="w-full text-start text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="p-2.5 text-start">ID</th>
                        <th className="p-2.5 text-start">Name</th>
                        <th className="p-2.5 text-start">Role</th>
                        <th className="p-2.5 text-start">Department</th>
                        <th className="p-2.5 text-start">Email</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {importPreview.map((r) => (
                        <tr key={r.id}>
                          <td className="p-2.5 font-mono">{r.employeeId}</td>
                          <td className="p-2.5 font-semibold">{r.name}</td>
                          <td className="p-2.5">{r.role}</td>
                          <td className="p-2.5">{r.department}</td>
                          <td className="p-2.5">{r.email}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      importEmployeesBulk(importPreview);
                      setImportModalOpen(false);
                    }}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {isHe ? `ייבא ${importPreview.length} עובדים` : `Confirm Import (${importPreview.length})`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
