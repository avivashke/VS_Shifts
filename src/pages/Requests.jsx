import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarOff,
  Check,
  X,
  Plus,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useT } from '../i18n/translations';

export default function Requests() {
  const { employees, shifts, requests, addRequest, approveRequest, declineRequest, lang } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';

  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [reqType, setReqType] = useState('swap');
  const [employeeId, setEmployeeId] = useState(employees[0]?.id || '');
  const [targetEmployeeId, setTargetEmployeeId] = useState(employees[1]?.id || '');
  const [shiftId, setShiftId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const shiftMap = useMemo(() => new Map(shifts.map((s) => [s.id, s])), [shifts]);

  const employeeShifts = useMemo(
    () =>
      shifts
        .filter((s) => s.employeeId === employeeId && s.status !== 'cancelled')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [shifts, employeeId]
  );

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (reqType === 'swap') {
      const selectedShift = shiftMap.get(shiftId) || employeeShifts[0];
      if (!selectedShift || !targetEmployeeId || targetEmployeeId === employeeId) return;
      addRequest({
        type: 'swap',
        employeeId,
        targetEmployeeId,
        shiftId: selectedShift.id,
        date: selectedShift.date,
        reason: reason.trim() || 'Shift coverage swap requested',
      });
    } else {
      addRequest({
        type: 'time_off',
        employeeId,
        startDate,
        endDate: endDate < startDate ? startDate : endDate,
        reason: reason.trim() || 'Time-off request',
      });
    }
    setReason('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {isHe ? 'החלפות משמרות ובקשות חופשה' : 'Shift Swaps & Time-Off Requests'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isHe
              ? 'אישור החלפה מעדכן את לוח המשמרות אוטומטית; אישור חופשה מונע שיבוץ כפול'
              : 'Approving a swap automatically reassigns the live shift; approved PTO blocks conflicting assignments'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEmployeeId(employees[0]?.id || '');
            setTargetEmployeeId(employees[1]?.id || '');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          {isHe ? 'בקשה חדשה' : 'New Request'}
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          ['all', isHe ? 'הכול' : 'All'],
          ['pending', isHe ? 'ממתינות' : 'Pending'],
          ['approved', isHe ? 'אושרו' : 'Approved'],
          ['declined', isHe ? 'נדחו' : 'Declined'],
        ].map(([key, label]) => {
          const count = key === 'all' ? requests.length : requests.filter((r) => r.status === key).length;
          const active = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label} <span className="ms-1 font-mono opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Requests List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            {isHe ? 'אין בקשות להצגה בסינון הנוכחי.' : 'No requests match this filter.'}
          </div>
        ) : (
          filtered.map((req) => {
            const emp = empMap.get(req.employeeId);
            const target = req.targetEmployeeId ? empMap.get(req.targetEmployeeId) : null;
            const linkedShift = req.shiftId ? shiftMap.get(req.shiftId) : null;

            return (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      req.type === 'swap'
                        ? 'bg-sky-100 text-sky-700'
                        : 'bg-purple-100 text-purple-700'
                    }`}
                  >
                    {req.type === 'swap' ? (
                      <ArrowLeftRight className="h-5 w-5" />
                    ) : (
                      <CalendarOff className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {req.type === 'swap'
                          ? isHe
                            ? `החלפת משמרת: ${emp?.name || 'עובד'} ⇄ ${target?.name || 'מחליף'}`
                            : `Shift Swap: ${emp?.name || 'Employee'} ⇄ ${target?.name || 'Replacement'}`
                          : isHe
                            ? `בקשת חופשה (PTO): ${emp?.name || 'עובד'}`
                            : `Time-Off (PTO): ${emp?.name || 'Employee'}`}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          req.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'declined'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {req.status === 'approved'
                          ? isHe
                            ? 'אושר'
                            : 'Approved'
                          : req.status === 'declined'
                            ? isHe
                              ? 'נדחה'
                              : 'Declined'
                            : isHe
                              ? 'ממתין לאישור'
                              : 'Pending'}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {req.type === 'swap'
                          ? `${req.date}${linkedShift ? ` · ${linkedShift.startTime}–${linkedShift.endTime}` : ''}`
                          : `${req.startDate} → ${req.endDate}`}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs text-slate-600">{req.reason}</p>
                  </div>
                </div>

                {req.status === 'pending' && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => approveRequest(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t.approve}
                    </button>
                    <button
                      type="button"
                      onClick={() => declineRequest(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-red-50 hover:text-red-700"
                    >
                      <X className="h-3.5 w-3.5" />
                      {t.decline}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Create Request Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {isHe ? 'פתיחת בקשת החלפה / חופשה' : 'Submit Swap or Time-Off Request'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReqType('swap')}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                    reqType === 'swap'
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {isHe ? 'החלפת משמרת' : 'Shift Swap'}
                </button>
                <button
                  type="button"
                  onClick={() => setReqType('time_off')}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                    reqType === 'time_off'
                      ? 'border-purple-600 bg-purple-50 text-purple-900'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {isHe ? 'חופשה (PTO)' : 'Time Off (PTO)'}
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isHe ? 'עובד מבקש' : 'Requesting Employee'}
                </label>
                <select
                  required
                  value={employeeId}
                  onChange={(e) => {
                    setEmployeeId(e.target.value);
                    setShiftId('');
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.department})
                    </option>
                  ))}
                </select>
              </div>

              {reqType === 'swap' ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isHe ? 'בחר משמרת להחלפה' : 'Select Shift to Swap'}
                    </label>
                    <select
                      required
                      value={shiftId || employeeShifts[0]?.id || ''}
                      onChange={(e) => setShiftId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {employeeShifts.length === 0 ? (
                        <option value="">{isHe ? 'אין משמרות משובצות לעובד זה' : 'No shifts found for this employee'}</option>
                      ) : (
                        employeeShifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.date} · {s.shiftType} ({s.startTime}–{s.endTime})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isHe ? 'עובד מחליף' : 'Replacement Employee'}
                    </label>
                    <select
                      required
                      value={targetEmployeeId}
                      onChange={(e) => setTargetEmployeeId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {employees
                        .filter((e) => e.id !== employeeId)
                        .map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name} ({e.department})
                          </option>
                        ))}
                    </select>
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'מתאריך' : 'Start Date'}</label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'עד תאריך' : 'End Date'}</label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isHe ? 'סיבה / הערה' : 'Reason / Notes'}</label>
                <textarea
                  rows={2}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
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
    </div>
  );
}
