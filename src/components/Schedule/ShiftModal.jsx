import React, { useEffect, useMemo, useState } from 'react';
import { X, AlertTriangle, ShieldAlert, Trash2, Copy, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { computeShiftDurationHours, detectShiftConflicts } from '../../utils/schedulingEngine';

export default function ShiftModal({ isOpen, onClose, initialData, editingShift }) {
  const { employees, shifts, requests, shiftTemplates, laborRules, addShift, updateShift, deleteShift, lang } =
    useApp();
  const t = useT(lang);
  const isHe = lang === 'he';

  const defaultTpl = shiftTemplates[0] || { id: 'morning', startTime: '07:00', endTime: '15:00' };

  const [form, setForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    shiftType: defaultTpl.id,
    startTime: defaultTpl.startTime,
    endTime: defaultTpl.endTime,
    status: 'scheduled',
    actualHours: '',
    notes: '',
  });

  useEffect(() => {
    if (!isOpen) return;
    if (editingShift) {
      setForm({
        employeeId: editingShift.employeeId || '',
        date: editingShift.date || new Date().toISOString().slice(0, 10),
        shiftType: editingShift.shiftType || defaultTpl.id,
        startTime: editingShift.startTime || defaultTpl.startTime,
        endTime: editingShift.endTime || defaultTpl.endTime,
        status: editingShift.status || 'scheduled',
        actualHours: editingShift.actualHours != null ? String(editingShift.actualHours) : '',
        notes: editingShift.notes || '',
      });
    } else {
      const tpl =
        shiftTemplates.find((s) => s.id === initialData?.shiftType) || defaultTpl;
      setForm({
        employeeId: initialData?.employeeId || employees[0]?.id || '',
        date: initialData?.date || new Date().toISOString().slice(0, 10),
        shiftType: tpl.id,
        startTime: initialData?.startTime || tpl.startTime,
        endTime: initialData?.endTime || tpl.endTime,
        status: 'scheduled',
        actualHours: '',
        notes: '',
      });
    }
  }, [isOpen, editingShift, initialData, employees, shiftTemplates]);

  const duration = useMemo(
    () => computeShiftDurationHours(form.startTime, form.endTime),
    [form.startTime, form.endTime]
  );

  const conflicts = useMemo(() => {
    if (!form.employeeId || !form.date) return [];
    return detectShiftConflicts(
      { ...form, id: editingShift?.id },
      shifts,
      employees,
      requests,
      laborRules
    );
  }, [form, editingShift, shifts, employees, requests, laborRules]);

  const hasBlockingError = conflicts.some((c) => c.severity === 'error');

  if (!isOpen) return null;

  const applyTemplate = (tpl) => {
    setForm((prev) => ({
      ...prev,
      shiftType: tpl.id,
      startTime: tpl.startTime,
      endTime: tpl.endTime,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (hasBlockingError) return;
    const emp = employees.find((em) => em.id === form.employeeId);
    const payload = {
      ...form,
      department: emp?.department || 'Operations',
      actualHours: form.actualHours === '' ? null : Number(form.actualHours),
    };
    if (editingShift) {
      updateShift(editingShift.id, payload);
    } else {
      addShift(payload);
    }
    onClose();
  };

  const handleDuplicateNextDay = () => {
    if (!editingShift) return;
    const dt = new Date(`${form.date}T12:00:00`);
    dt.setDate(dt.getDate() + 1);
    const nextDate = dt.toISOString().slice(0, 10);
    const emp = employees.find((em) => em.id === form.employeeId);
    addShift({
      ...form,
      date: nextDate,
      status: 'scheduled',
      actualHours: null,
      department: emp?.department || 'Operations',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="shift-modal-title" className="text-lg font-bold text-slate-900">
              {editingShift
                ? isHe
                  ? 'עריכת משמרת ונוכחות'
                  : 'Edit Shift & Attendance'
                : isHe
                  ? 'שיבוץ משמרת חדשה'
                  : 'Schedule New Shift'}
            </h2>
            <p className="text-xs text-slate-500">
              {isHe ? 'בדיקת חפיפות, מנוחה ושעות נוספות בזמן אמת' : 'Live conflict, rest-period & overtime validation'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Quick Template Pills */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              {isHe ? 'תבנית משמרת' : 'Shift Template'}
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {shiftTemplates.map((tpl) => {
                const active = form.shiftType === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`rounded-xl border px-2.5 py-2 text-start text-xs font-semibold transition ${
                      active
                        ? 'border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>{isHe ? tpl.nameHe : tpl.name}</div>
                    <div className="mt-0.5 font-mono text-[10px] font-normal text-slate-500">
                      {tpl.startTime}–{tpl.endTime}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isHe ? 'עובד/ת' : 'Employee'}
              </label>
              <select
                required
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              >
                <option value="">{isHe ? 'בחר עובד/ת...' : 'Select employee...'}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} · {emp.department}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isHe ? 'תאריך' : 'Date'}
              </label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isHe ? 'התחלה' : 'Start'}
              </label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isHe ? 'סיום' : 'End'}
              </label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isHe ? 'משך' : 'Duration'}
              </label>
              <div className="flex h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-semibold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-sky-600" />
                <span>{duration}h</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isHe ? 'סטטוס נוכחות' : 'Attendance Status'}
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              >
                <option value="scheduled">{t.statusScheduled}</option>
                <option value="completed">{t.statusCompleted}</option>
                <option value="late">{t.statusLate}</option>
                <option value="absent">{t.statusAbsent}</option>
                <option value="cancelled">{t.statusCancelled}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isHe ? 'שעות בפועל (אופציונלי)' : 'Actual Hours Worked (optional)'}
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                max="24"
                placeholder={`${duration}`}
                value={form.actualHours}
                onChange={(e) => setForm({ ...form, actualHours: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isHe ? 'הערות תפעוליות' : 'Operational Notes'}
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={isHe ? 'לדוגמה: כונן VIP, חפיפת לילה...' : 'e.g., EMEA queue lead, escalation handover...'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          {/* Real-Time Conflict & Labor Compliance Feedback */}
          {conflicts.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-bold text-slate-800">
                {isHe ? 'בדיקת חוקי עבודה והתנגשויות' : 'Labor Compliance & Conflict Check'}
              </div>
              {conflicts.map((c, idx) => (
                <div
                  key={`${c.code}-${idx}`}
                  className={`flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs font-medium ${
                    c.severity === 'error'
                      ? 'bg-red-100 text-red-900'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {c.severity === 'error' ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  )}
                  <span>{isHe ? c.messageHe : c.message}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-2">
              {editingShift && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      deleteShift(editingShift.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.delete}
                  </button>
                  <button
                    type="button"
                    onClick={handleDuplicateNextDay}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {isHe ? '+1 יום' : '+1 Day'}
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={hasBlockingError}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t.save}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
