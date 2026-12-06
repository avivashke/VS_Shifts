import React from 'react';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
} from 'date-fns';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { computeDayCoverage, computeShiftDurationHours } from '../../utils/schedulingEngine';

export default function MonthCalendar({ filteredShifts, onSelectDayWeek, onAddSlot }) {
  const { selectedDate, shifts, shiftTemplates, lang } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const monthStart = startOfMonth(selectedDate);
  const monthEnd = endOfMonth(selectedDate);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
        {t.daysShort.map((d) => (
          <div key={d} className="border-e border-slate-200 py-2.5 text-center text-xs font-bold text-slate-600 last:border-e-0">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const inMonth = isSameMonth(day, selectedDate);
          const isToday = dateStr === todayStr;
          const dayShifts = filteredShifts.filter((s) => s.date === dateStr);
          const cov = computeDayCoverage(dateStr, shifts, shiftTemplates);
          const hrs = dayShifts.reduce((acc, s) => acc + computeShiftDurationHours(s.startTime, s.endTime), 0);

          return (
            <div
              key={dateStr}
              className={`group relative min-h-[112px] p-2 transition ${
                inMonth ? 'bg-white' : 'bg-slate-50/70 text-slate-400'
              } ${isToday ? 'ring-2 ring-inset ring-sky-500/60' : ''}`}
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onSelectDayWeek(day)}
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition hover:bg-sky-100 hover:text-sky-800 ${
                    isToday ? 'bg-sky-600 text-white' : 'text-slate-700'
                  }`}
                  title={isHe ? 'עבור לתצוגת שבוע' : 'Open week view'}
                >
                  {format(day, 'd')}
                </button>
                <div className="flex items-center gap-1">
                  {dayShifts.length > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        cov.overallStatus === 'covered'
                          ? 'bg-emerald-100 text-emerald-800'
                          : cov.overallStatus === 'tight'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {cov.slaPct}%
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddSlot({ date: dateStr })}
                    aria-label={`${t.addShift} ${dateStr}`}
                    className="rounded border border-slate-200 bg-white p-0.5 text-slate-500 opacity-0 transition hover:text-sky-700 group-hover:opacity-100 focus:opacity-100"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {dayShifts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onSelectDayWeek(day)}
                  className="mt-2 block w-full space-y-1 text-start"
                >
                  <div className="flex flex-wrap gap-1">
                    {cov.breakdown
                      .filter((b) => b.assigned > 0)
                      .map((b) => {
                        const tpl = shiftTemplates.find((x) => x.id === b.shiftType);
                        return (
                          <span
                            key={b.shiftType}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              tpl?.badgeClass || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {isHe ? b.nameHe : b.name}: {b.assigned}
                          </span>
                        );
                      })}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {dayShifts.length} {isHe ? 'משמרות' : 'shifts'} · {hrs.toFixed(0)}h
                  </div>
                </button>
              ) : (
                <div className="mt-4 text-center text-[10px] text-slate-300">—</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
