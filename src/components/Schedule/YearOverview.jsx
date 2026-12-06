import React from 'react';
import { format } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeShiftDurationHours } from '../../utils/schedulingEngine';

const HE_MONTHS = [
  'ינואר',
  'פברואר',
  'מרץ',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];

export default function YearOverview({ filteredShifts, onSelectMonth }) {
  const { selectedDate, employees, laborRules, lang } = useApp();
  const isHe = lang === 'he';
  const year = selectedDate.getFullYear();
  const empMap = new Map(employees.map((e) => [e.id, e]));

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 12 }, (_, monthIdx) => {
        const prefix = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
        const mShifts = filteredShifts.filter((s) => s.date.startsWith(prefix) && s.status !== 'cancelled');
        const totalHours = mShifts.reduce((acc, s) => acc + computeShiftDurationHours(s.startTime, s.endTime), 0);
        const estCost = mShifts.reduce((acc, s) => {
          const emp = empMap.get(s.employeeId);
          return acc + computeShiftDurationHours(s.startTime, s.endTime) * (emp?.hourlyRate || 60);
        }, 0);
        const isCurrentMonth =
          new Date().getFullYear() === year && new Date().getMonth() === monthIdx;
        const label = isHe ? HE_MONTHS[monthIdx] : format(new Date(year, monthIdx, 1), 'MMMM');

        return (
          <button
            key={prefix}
            type="button"
            onClick={() => onSelectMonth(new Date(year, monthIdx, 1))}
            className={`rounded-2xl border p-5 text-start transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md ${
              isCurrentMonth
                ? 'border-sky-400 bg-sky-50/40 ring-1 ring-sky-400/30'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-sky-600" />
                <span className="text-base font-bold text-slate-900">{label}</span>
              </div>
              <span className="font-mono text-xs text-slate-500">{year}</span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-2">
                <div className="font-mono text-lg font-bold text-slate-900">{mShifts.length}</div>
                <div className="text-[10px] text-slate-500">{isHe ? 'משמרות' : 'Shifts'}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2">
                <div className="font-mono text-lg font-bold text-sky-700">{Math.round(totalHours)}h</div>
                <div className="text-[10px] text-slate-500">{isHe ? 'שעות' : 'Hours'}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2">
                <div className="font-mono text-sm font-bold text-emerald-700">
                  {laborRules.currencySymbol}
                  {Math.round(estCost / 1000)}k
                </div>
                <div className="text-[10px] text-slate-500">{isHe ? 'עלות' : 'Est. Cost'}</div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
