import React, { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Plus, AlertTriangle, CheckCircle2, Ban } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import {
  computeDayCoverage,
  computeShiftDurationHours,
  detectShiftConflicts,
} from '../../utils/schedulingEngine';

const STATUS_DOT = {
  scheduled: 'bg-sky-500',
  completed: 'bg-emerald-500',
  late: 'bg-amber-500',
  absent: 'bg-red-500',
  cancelled: 'bg-slate-400',
};

export default function WeeklyBoard({
  weekDates,
  filteredEmployees,
  filteredShifts,
  layoutMode,
  onAddSlot,
  onEditShift,
}) {
  const { shifts, employees, requests, shiftTemplates, laborRules, lang } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const tplMap = useMemo(
    () => new Map(shiftTemplates.map((tpl) => [tpl.id, tpl])),
    [shiftTemplates]
  );

  const dayCoverages = useMemo(
    () => weekDates.map((d) => computeDayCoverage(d, shifts, shiftTemplates)),
    [weekDates, shifts, shiftTemplates]
  );

  // Precompute conflict flags per visible shift
  const shiftConflictsMap = useMemo(() => {
    const map = new Map();
    for (const s of filteredShifts) {
      const list = detectShiftConflicts(s, shifts, employees, requests, laborRules);
      if (list.length) map.set(s.id, list);
    }
    return map;
  }, [filteredShifts, shifts, employees, requests, laborRules]);

  const weekSet = useMemo(() => new Set(weekDates), [weekDates]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <div className="min-w-[920px]">
          {/* Header Row with Coverage SLA per Day */}
          <div className="grid grid-cols-[210px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/90">
            <div className="border-e border-slate-200 p-3.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              {layoutMode === 'matrix'
                ? isHe
                  ? 'עובד / מכסה שבועית'
                  : 'Team Member / Load'
                : isHe
                  ? 'משמרת / יעד כיסוי'
                  : 'Shift Block / Target'}
            </div>
            {weekDates.map((dateStr, idx) => {
              const dt = parseISO(dateStr);
              const cov = dayCoverages[idx];
              const isToday = dateStr === todayStr;
              return (
                <div
                  key={dateStr}
                  className={`border-e border-slate-200 p-2.5 text-center last:border-e-0 ${
                    isToday ? 'bg-sky-50/70' : ''
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span className={`text-xs font-bold ${isToday ? 'text-sky-700' : 'text-slate-800'}`}>
                      {t.daysShort[dt.getDay()]}
                    </span>
                    <span className="font-mono text-xs text-slate-500">{format(dt, 'dd/MM')}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-center">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        cov.overallStatus === 'covered'
                          ? 'bg-emerald-100 text-emerald-800'
                          : cov.overallStatus === 'tight'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {cov.overallStatus === 'covered' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {cov.slaPct}% · {cov.totalShifts}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* MODE 1: TEAM MATRIX (Employee x Day) */}
          {layoutMode === 'matrix' && (
            <div className="divide-y divide-slate-200">
              {filteredEmployees.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  {isHe ? 'לא נמצאו עובדים התואמים לסינון.' : 'No team members match the current filters.'}
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const empWeekHours = shifts
                    .filter((s) => s.employeeId === emp.id && weekSet.has(s.date) && s.status !== 'cancelled')
                    .reduce((acc, s) => acc + computeShiftDurationHours(s.startTime, s.endTime), 0);
                  const maxH = emp.maxWeeklyHours || laborRules.standardWeeklyHours || 42;
                  const pct = Math.min(100, Math.round((empWeekHours / maxH) * 100));
                  const isOvertime = empWeekHours > maxH;

                  return (
                    <div
                      key={emp.id}
                      className="grid grid-cols-[210px_repeat(7,minmax(0,1fr))] transition hover:bg-slate-50/40"
                    >
                      {/* Employee Info Cell */}
                      <div className="border-e border-slate-200 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="truncate text-sm font-bold text-slate-900">{emp.name}</div>
                          {emp.status === 'on_leave' && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              {isHe ? 'חופשה' : 'Leave'}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {emp.role} · {emp.department}
                        </div>
                        <div className="mt-2">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className={isOvertime ? 'font-bold text-red-600' : 'text-slate-600'}>
                              {empWeekHours.toFixed(1)}h / {maxH}h
                            </span>
                            {isOvertime && (
                              <span className="font-bold text-red-600">
                                +{(empWeekHours - maxH).toFixed(1)}h OT
                              </span>
                            )}
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${
                                isOvertime ? 'bg-red-500' : pct >= 85 ? 'bg-amber-500' : 'bg-sky-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* 7 Day Cells */}
                      {weekDates.map((dateStr) => {
                        const dt = parseISO(dateStr);
                        const dayOfWeek = dt.getDay();
                        const isUnavailable =
                          Array.isArray(emp.unavailableDays) && emp.unavailableDays.includes(dayOfWeek);
                        const cellShifts = filteredShifts.filter(
                          (s) => s.employeeId === emp.id && s.date === dateStr
                        );
                        const hasApprovedPto = requests.some(
                          (r) =>
                            r.type === 'time_off' &&
                            r.status === 'approved' &&
                            r.employeeId === emp.id &&
                            dateStr >= r.startDate &&
                            dateStr <= r.endDate
                        );

                        return (
                          <div
                            key={`${emp.id}-${dateStr}`}
                            className={`group relative min-h-[82px] border-e border-slate-200 p-1.5 last:border-e-0 ${
                              hasApprovedPto
                                ? 'bg-purple-50/60'
                                : isUnavailable
                                  ? 'bg-slate-100/70'
                                  : dateStr === todayStr
                                    ? 'bg-sky-50/25'
                                    : ''
                            }`}
                          >
                            {hasApprovedPto && (
                              <div className="mb-1 rounded-md bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
                                {isHe ? 'חופשה מאושרת' : 'Approved PTO'}
                              </div>
                            )}

                            <div className="space-y-1">
                              {cellShifts.map((shift) => {
                                const tpl = tplMap.get(shift.shiftType);
                                const cList = shiftConflictsMap.get(shift.id) || [];
                                return (
                                  <button
                                    key={shift.id}
                                    type="button"
                                    onClick={() => onEditShift(shift)}
                                    className={`w-full rounded-lg border px-2 py-1.5 text-start transition hover:shadow-sm ${
                                      tpl?.bgClass || 'border-slate-200 bg-slate-50 text-slate-900'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="flex items-center gap-1 text-[11px] font-bold">
                                        <span
                                          className={`h-1.5 w-1.5 rounded-full ${
                                            STATUS_DOT[shift.status] || 'bg-sky-500'
                                          }`}
                                        />
                                        {isHe ? tpl?.nameHe || shift.shiftType : tpl?.name || shift.shiftType}
                                      </span>
                                      {cList.length > 0 && (
                                        <AlertTriangle
                                          className={`h-3 w-3 shrink-0 ${
                                            cList.some((c) => c.severity === 'error')
                                              ? 'text-red-600'
                                              : 'text-amber-600'
                                          }`}
                                          title={cList.map((c) => (isHe ? c.messageHe : c.message)).join(' | ')}
                                        />
                                      )}
                                    </div>
                                    <div className="mt-0.5 font-mono text-[10px] opacity-80">
                                      {shift.startTime}–{shift.endTime}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>

                            {cellShifts.length === 0 && isUnavailable && !hasApprovedPto && (
                              <div className="flex h-full items-center justify-center text-[10px] font-medium text-slate-400">
                                <Ban className="me-1 h-3 w-3" />
                                {isHe ? 'לא זמין' : 'Off'}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => onAddSlot({ employeeId: emp.id, date: dateStr })}
                              aria-label={`${t.addShift} ${emp.name} ${dateStr}`}
                              className="absolute bottom-1 end-1 rounded-md border border-slate-200 bg-white/95 p-1 text-slate-500 opacity-0 shadow-xs transition hover:border-sky-400 hover:text-sky-700 group-hover:opacity-100 focus:opacity-100"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* MODE 2: COVERAGE GRID (Shift Block x Day) */}
          {layoutMode === 'blocks' && (
            <div className="divide-y divide-slate-200">
              {shiftTemplates.map((tpl) => (
                <div key={tpl.id} className="grid grid-cols-[210px_repeat(7,minmax(0,1fr))]">
                  <div className="border-e border-slate-200 p-3.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: tpl.color }}
                      />
                      <span className="text-sm font-bold text-slate-900">
                        {isHe ? tpl.nameHe : tpl.name}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-xs text-slate-500">
                      {tpl.startTime} – {tpl.endTime}
                    </div>
                    <div className="mt-1.5 text-[11px] font-medium text-slate-600">
                      {isHe ? `יעד מינימום: ${tpl.minStaff} עובדים` : `Target: ${tpl.minStaff} staff/day`}
                    </div>
                  </div>

                  {weekDates.map((dateStr, dIdx) => {
                    const slotShifts = filteredShifts.filter(
                      (s) => s.date === dateStr && s.shiftType === tpl.id
                    );
                    const slotCov = dayCoverages[dIdx].breakdown.find((b) => b.shiftType === tpl.id);
                    return (
                      <div
                        key={`${tpl.id}-${dateStr}`}
                        className="group relative min-h-[96px] border-e border-slate-200 p-2 last:border-e-0"
                      >
                        <div className="mb-1.5 flex items-center justify-between">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              slotCov?.status === 'covered'
                                ? 'bg-emerald-100 text-emerald-800'
                                : slotCov?.status === 'tight'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {slotCov?.assigned || 0}/{tpl.minStaff}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddSlot({ date: dateStr, shiftType: tpl.id })}
                            className="rounded border border-slate-200 bg-white p-0.5 text-slate-500 hover:border-sky-400 hover:text-sky-700"
                            aria-label={`${t.addShift} ${tpl.name} ${dateStr}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="space-y-1">
                          {slotShifts.map((shift) => {
                            const emp = employees.find((e) => e.id === shift.employeeId);
                            return (
                              <button
                                key={shift.id}
                                type="button"
                                onClick={() => onEditShift(shift)}
                                className={`w-full rounded-lg border px-2 py-1 text-start text-xs font-semibold transition hover:shadow-xs ${tpl.bgClass}`}
                              >
                                <div className="truncate">{emp?.name || 'Unassigned'}</div>
                                <div className="truncate text-[10px] font-normal opacity-75">
                                  {shift.department}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
