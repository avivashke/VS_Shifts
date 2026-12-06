import { addDays, format, parseISO, startOfWeek } from 'date-fns';

export const DEFAULT_SHIFT_TEMPLATES = [
  {
    id: 'morning',
    name: 'Morning',
    nameHe: 'בוקר',
    startTime: '07:00',
    endTime: '15:00',
    minStaff: 3,
    color: '#0284c7',
    bgClass: 'bg-sky-50 border-sky-200 text-sky-900',
    badgeClass: 'bg-sky-100 text-sky-800',
  },
  {
    id: 'evening',
    name: 'Evening',
    nameHe: 'ערב',
    startTime: '15:00',
    endTime: '23:00',
    minStaff: 2,
    color: '#d97706',
    bgClass: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeClass: 'bg-amber-100 text-amber-800',
  },
  {
    id: 'night',
    name: 'Night',
    nameHe: 'לילה',
    startTime: '23:00',
    endTime: '07:00',
    minStaff: 1,
    color: '#4f46e5',
    bgClass: 'bg-indigo-50 border-indigo-200 text-indigo-900',
    badgeClass: 'bg-indigo-100 text-indigo-800',
  },
  {
    id: 'oncall',
    name: 'On-Call Tier 3',
    nameHe: 'כוננות Tier 3',
    startTime: '09:00',
    endTime: '17:00',
    minStaff: 1,
    color: '#059669',
    bgClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    badgeClass: 'bg-emerald-100 text-emerald-800',
  },
];

export const DEFAULT_LABOR_RULES = {
  standardWeeklyHours: 42,
  overtimeTier1Rate: 1.25,
  overtimeTier2Rate: 1.5,
  overtimeTier1CapHours: 8,
  minRestHours: 8,
  maxConsecutiveDays: 6,
  currency: 'ILS',
  currencySymbol: '₪',
};

/**
 * Parse "HH:mm" into minutes since 00:00.
 */
export function parseTimeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

/**
 * Compute shift duration in decimal hours. Supports overnight shifts (e.g., 23:00 -> 07:00 = 8h).
 */
export function computeShiftDurationHours(startTime, endTime) {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  let diff = endMin - startMin;
  if (diff <= 0) {
    diff += 24 * 60;
  }
  return Math.round((diff / 60) * 100) / 100;
}

/**
 * Convert a shift date ("yyyy-MM-dd") and start/end times to [startMs, endMs] in UTC-normalized local timeline.
 */
export function getShiftInterval(dateStr, startTime, endTime) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  const startMs = Date.UTC(y, mo - 1, d, Math.floor(startMin / 60), startMin % 60);
  let durationMin = endMin - startMin;
  if (durationMin <= 0) durationMin += 24 * 60;
  const endMs = startMs + durationMin * 60 * 1000;
  return { startMs, endMs };
}

/**
 * Get the 7 date strings ("yyyy-MM-dd") for the week containing `date` (Sunday-start, Israel standard).
 */
export function getWeekDateStrings(date) {
  const start = startOfWeek(date, { weekStartsOn: 0 });
  return Array.from({ length: 7 }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd'));
}

/**
 * Detect scheduling conflicts & labor compliance violations for a candidate shift.
 * Returns an array of { code, severity: 'error' | 'warning', message, messageHe }.
 */
export function detectShiftConflicts(
  candidate,
  allShifts = [],
  employees = [],
  requests = [],
  laborRules = DEFAULT_LABOR_RULES
) {
  const conflicts = [];
  if (!candidate || !candidate.employeeId || !candidate.date || !candidate.startTime || !candidate.endTime) {
    return conflicts;
  }

  const emp = employees.find((e) => e.id === candidate.employeeId);
  const { startMs, endMs } = getShiftInterval(candidate.date, candidate.startTime, candidate.endTime);
  const candidateHours = computeShiftDurationHours(candidate.startTime, candidate.endTime);

  // 1. Check employee status / unavailability day
  const dayOfWeek = parseISO(candidate.date).getDay(); // 0=Sun..6=Sat
  if (emp) {
    if (emp.status === 'on_leave') {
      conflicts.push({
        code: 'ON_LEAVE',
        severity: 'warning',
        message: `${emp.name} is currently marked On Leave`,
        messageHe: `${emp.name} מסומן כרגע בחופשה`,
      });
    }
    if (Array.isArray(emp.unavailableDays) && emp.unavailableDays.includes(dayOfWeek)) {
      conflicts.push({
        code: 'UNAVAILABLE_DAY',
        severity: 'warning',
        message: `${emp.name} marked this day as unavailable`,
        messageHe: `${emp.name} סימן יום זה כלא זמין`,
      });
    }
  }

  // 2. Check approved time-off requests
  const approvedPto = requests.find(
    (r) =>
      r.type === 'time_off' &&
      r.status === 'approved' &&
      r.employeeId === candidate.employeeId &&
      candidate.date >= r.startDate &&
      candidate.date <= r.endDate
  );
  if (approvedPto) {
    conflicts.push({
      code: 'APPROVED_TIME_OFF',
      severity: 'error',
      message: `${emp?.name || 'Employee'} has approved time off (${approvedPto.startDate} – ${approvedPto.endDate})`,
      messageHe: `לעובד/ת ${emp?.name || ''} יש חופשה מאושרת (${approvedPto.startDate} – ${approvedPto.endDate})`,
    });
  }

  // 3. Check overlaps and minimum rest period against other shifts for this employee
  const empShifts = allShifts.filter(
    (s) => s.employeeId === candidate.employeeId && s.id !== candidate.id && s.status !== 'cancelled'
  );

  const minRestMs = (laborRules.minRestHours ?? 8) * 60 * 60 * 1000;

  for (const other of empShifts) {
    const otherInt = getShiftInterval(other.date, other.startTime, other.endTime);
    const overlaps = startMs < otherInt.endMs && endMs > otherInt.startMs;
    if (overlaps) {
      conflicts.push({
        code: 'OVERLAP',
        severity: 'error',
        message: `Overlaps with existing shift on ${other.date} (${other.startTime}–${other.endTime})`,
        messageHe: `חפיפה עם משמרת קיימת בתאריך ${other.date} (${other.startTime}–${other.endTime})`,
      });
      continue;
    }

    const gapMs = Math.min(Math.abs(startMs - otherInt.endMs), Math.abs(otherInt.startMs - endMs));
    if (gapMs < minRestMs) {
      const gapHours = Math.round((gapMs / (60 * 60 * 1000)) * 10) / 10;
      conflicts.push({
        code: 'MIN_REST',
        severity: 'warning',
        message: `Only ${gapHours}h rest between shifts (minimum ${laborRules.minRestHours}h required)`,
        messageHe: `רק ${gapHours} שעות מנוחה בין משמרות (נדרש מינימום ${laborRules.minRestHours} שעות)`,
      });
    }
  }

  // 4. Weekly overtime check
  const weekDates = getWeekDateStrings(parseISO(candidate.date));
  const weekSet = new Set(weekDates);
  const existingWeekHours = empShifts
    .filter((s) => weekSet.has(s.date))
    .reduce((sum, s) => sum + computeShiftDurationHours(s.startTime, s.endTime), 0);
  const maxWeekly = emp?.maxWeeklyHours || laborRules.standardWeeklyHours || 42;
  const projectedWeekHours = Math.round((existingWeekHours + candidateHours) * 10) / 10;
  if (projectedWeekHours > maxWeekly) {
    conflicts.push({
      code: 'OVERTIME',
      severity: 'warning',
      message: `Projected ${projectedWeekHours}h this week exceeds ${maxWeekly}h threshold (+${(projectedWeekHours - maxWeekly).toFixed(1)}h OT)`,
      messageHe: `צפי של ${projectedWeekHours} שעות השבוע חורג מהמכסה (${maxWeekly} שעות, +${(projectedWeekHours - maxWeekly).toFixed(1)} שעות נוספות)`,
    });
  }

  // 5. Max consecutive working days check
  const workedDates = new Set(empShifts.map((s) => s.date));
  workedDates.add(candidate.date);
  const baseDate = parseISO(candidate.date);
  let streak = 1;
  for (let offset = 1; offset <= 10; offset++) {
    if (workedDates.has(format(addDays(baseDate, -offset), 'yyyy-MM-dd'))) streak++;
    else break;
  }
  for (let offset = 1; offset <= 10; offset++) {
    if (workedDates.has(format(addDays(baseDate, offset), 'yyyy-MM-dd'))) streak++;
    else break;
  }
  const maxConsec = laborRules.maxConsecutiveDays ?? 6;
  if (streak > maxConsec) {
    conflicts.push({
      code: 'CONSECUTIVE_DAYS',
      severity: 'warning',
      message: `${streak} consecutive work days exceeds max policy (${maxConsec} days)`,
      messageHe: `${streak} ימי עבודה רצופים חורגים מהמדיניות (${maxConsec} ימים)`,
    });
  }

  return conflicts;
}

/**
 * Evaluate staffing coverage for a single day across all shift templates.
 */
export function computeDayCoverage(dateStr, shifts, shiftTemplates = DEFAULT_SHIFT_TEMPLATES) {
  const dayShifts = shifts.filter((s) => s.date === dateStr && s.status !== 'cancelled' && s.status !== 'absent');
  let totalTarget = 0;
  let totalCovered = 0;

  const breakdown = shiftTemplates.map((tpl) => {
    const assigned = dayShifts.filter((s) => s.shiftType === tpl.id).length;
    const minStaff = tpl.minStaff || 0;
    totalTarget += minStaff;
    totalCovered += Math.min(assigned, minStaff);
    const status = assigned >= minStaff ? 'covered' : assigned > 0 ? 'tight' : 'gap';
    return {
      shiftType: tpl.id,
      name: tpl.name,
      nameHe: tpl.nameHe,
      assigned,
      minStaff,
      gap: Math.max(0, minStaff - assigned),
      status,
    };
  });

  const slaPct = totalTarget > 0 ? Math.round((totalCovered / totalTarget) * 100) : 100;
  const overallStatus = slaPct === 100 ? 'covered' : slaPct >= 65 ? 'tight' : 'gap';

  return { date: dateStr, breakdown, totalTarget, totalCovered, slaPct, overallStatus, totalShifts: dayShifts.length };
}

/**
 * Smart greedy fair-load Auto-Scheduler for a given 7-day week.
 * Returns { createdShifts, unfilledSlots }.
 */
export function autoScheduleWeek(
  weekDates,
  employees,
  existingShifts,
  requests = [],
  shiftTemplates = DEFAULT_SHIFT_TEMPLATES,
  laborRules = DEFAULT_LABOR_RULES
) {
  const activeEmployees = employees.filter((e) => e.status !== 'on_leave');
  const workingShifts = [...existingShifts];
  const createdShifts = [];
  let unfilledSlots = 0;

  const getWeeklyHours = (empId) => {
    const set = new Set(weekDates);
    return workingShifts
      .filter((s) => s.employeeId === empId && set.has(s.date) && s.status !== 'cancelled')
      .reduce((sum, s) => sum + computeShiftDurationHours(s.startTime, s.endTime), 0);
  };

  for (const dateStr of weekDates) {
    const coverage = computeDayCoverage(dateStr, workingShifts, shiftTemplates);
    for (const slot of coverage.breakdown) {
      if (slot.gap <= 0) continue;
      const tpl = shiftTemplates.find((t) => t.id === slot.shiftType);
      if (!tpl) continue;

      for (let k = 0; k < slot.gap; k++) {
        // Rank candidates by role affinity (for oncall prefer Tier-3/Lead), then lowest weekly hours
        const candidates = [...activeEmployees].sort((a, b) => {
          if (tpl.id === 'oncall') {
            const aPref = a.department === 'Tier-3 / NOC' || a.role.includes('Lead') ? 0 : 1;
            const bPref = b.department === 'Tier-3 / NOC' || b.role.includes('Lead') ? 0 : 1;
            if (aPref !== bPref) return aPref - bPref;
          }
          return getWeeklyHours(a.id) - getWeeklyHours(b.id);
        });

        let assigned = false;
        for (const emp of candidates) {
          const candidate = {
            id: `auto-${dateStr}-${tpl.id}-${emp.id}-${k}-${Math.random().toString(36).slice(2, 6)}`,
            employeeId: emp.id,
            date: dateStr,
            shiftType: tpl.id,
            startTime: tpl.startTime,
            endTime: tpl.endTime,
            department: emp.department,
            status: 'scheduled',
            actualHours: null,
            notes: 'Auto-scheduled by VS Shifts engine',
          };

          const conflicts = detectShiftConflicts(candidate, workingShifts, employees, requests, laborRules);
          const hasBlockingOrHardWarning = conflicts.some(
            (c) =>
              c.severity === 'error' ||
              c.code === 'UNAVAILABLE_DAY' ||
              c.code === 'MIN_REST' ||
              c.code === 'OVERTIME' ||
              c.code === 'CONSECUTIVE_DAYS'
          );

          if (!hasBlockingOrHardWarning) {
            workingShifts.push(candidate);
            createdShifts.push(candidate);
            assigned = true;
            break;
          }
        }

        if (!assigned) {
          unfilledSlots++;
        }
      }
    }
  }

  return { createdShifts, unfilledSlots };
}

/**
 * Compute real-time payroll, overtime, attendance variance, coverage SLA & chart datasets.
 */
export function computePayrollAndAnalytics(
  shifts,
  employees,
  laborRules = DEFAULT_LABOR_RULES,
  shiftTemplates = DEFAULT_SHIFT_TEMPLATES,
  filterDates = null
) {
  const dateSet = filterDates ? new Set(filterDates) : null;
  const scopedShifts = shifts.filter((s) => {
    if (s.status === 'cancelled') return false;
    if (dateSet && !dateSet.has(s.date)) return false;
    return true;
  });

  const empMap = new Map(employees.map((e) => [e.id, e]));
  const perEmp = new Map();

  for (const emp of employees) {
    perEmp.set(emp.id, {
      id: emp.id,
      name: emp.name,
      department: emp.department,
      role: emp.role,
      hourlyRate: Number(emp.hourlyRate || 55),
      maxWeeklyHours: Number(emp.maxWeeklyHours || laborRules.standardWeeklyHours || 42),
      shiftCount: 0,
      scheduledHours: 0,
      actualHours: 0,
      completedOrLateCount: 0,
      absentCount: 0,
      lateCount: 0,
      regularHours: 0,
      otTier1Hours: 0,
      otTier2Hours: 0,
      estimatedCost: 0,
    });
  }

  // Group hours by employee + week for accurate weekly overtime calculation
  const empWeekHours = new Map();

  for (const s of scopedShifts) {
    const rec = perEmp.get(s.employeeId);
    if (!rec) continue;
    const schedH = computeShiftDurationHours(s.startTime, s.endTime);
    const actualH =
      s.status === 'absent'
        ? 0
        : typeof s.actualHours === 'number'
          ? s.actualHours
          : schedH;

    rec.shiftCount += 1;
    rec.scheduledHours += schedH;
    rec.actualHours += actualH;
    if (s.status === 'absent') rec.absentCount += 1;
    if (s.status === 'late') rec.lateCount += 1;
    if (s.status === 'completed' || s.status === 'late') rec.completedOrLateCount += 1;

    const weekKey = `${s.employeeId}::${format(startOfWeek(parseISO(s.date), { weekStartsOn: 0 }), 'yyyy-MM-dd')}`;
    empWeekHours.set(weekKey, (empWeekHours.get(weekKey) || 0) + actualH);
  }

  // Calculate regular vs OT hours per employee across weeks
  const stdCap = laborRules.standardWeeklyHours || 42;
  const ot1Cap = laborRules.overtimeTier1CapHours || 8;
  const ot1Mult = laborRules.overtimeTier1Rate || 1.25;
  const ot2Mult = laborRules.overtimeTier2Rate || 1.5;

  for (const [weekKey, hours] of empWeekHours.entries()) {
    const empId = weekKey.split('::')[0];
    const rec = perEmp.get(empId);
    if (!rec) continue;
    const empCap = rec.maxWeeklyHours || stdCap;
    const reg = Math.min(hours, empCap);
    const overflow = Math.max(0, hours - empCap);
    const ot1 = Math.min(overflow, ot1Cap);
    const ot2 = Math.max(0, overflow - ot1Cap);
    rec.regularHours += reg;
    rec.otTier1Hours += ot1;
    rec.otTier2Hours += ot2;
  }

  let totalScheduledHours = 0;
  let totalActualHours = 0;
  let totalLaborCost = 0;
  let totalOvertimeHours = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let scheduledEmployees = 0;

  const employeeBreakdown = [];
  for (const rec of perEmp.values()) {
    rec.scheduledHours = Math.round(rec.scheduledHours * 10) / 10;
    rec.actualHours = Math.round(rec.actualHours * 10) / 10;
    rec.regularHours = Math.round(rec.regularHours * 10) / 10;
    rec.otTier1Hours = Math.round(rec.otTier1Hours * 10) / 10;
    rec.otTier2Hours = Math.round(rec.otTier2Hours * 10) / 10;
    rec.overtimeHours = Math.round((rec.otTier1Hours + rec.otTier2Hours) * 10) / 10;
    rec.estimatedCost = Math.round(
      (rec.regularHours + rec.otTier1Hours * ot1Mult + rec.otTier2Hours * ot2Mult) * rec.hourlyRate
    );

    totalScheduledHours += rec.scheduledHours;
    totalActualHours += rec.actualHours;
    totalLaborCost += rec.estimatedCost;
    totalOvertimeHours += rec.overtimeHours;
    totalAbsent += rec.absentCount;
    totalLate += rec.lateCount;
    if (rec.shiftCount > 0) scheduledEmployees += 1;

    employeeBreakdown.push(rec);
  }

  // Daily trend & coverage SLA
  const uniqueDates = filterDates
    ? [...filterDates].sort()
    : [...new Set(scopedShifts.map((s) => s.date))].sort();

  let slaSum = 0;
  const dailyTrend = uniqueDates.map((dateStr) => {
    const cov = computeDayCoverage(dateStr, scopedShifts, shiftTemplates);
    slaSum += cov.slaPct;
    const dayShifts = scopedShifts.filter((s) => s.date === dateStr);
    const scheduled = dayShifts.reduce((acc, s) => acc + computeShiftDurationHours(s.startTime, s.endTime), 0);
    const actual = dayShifts.reduce(
      (acc, s) => acc + (s.status === 'absent' ? 0 : typeof s.actualHours === 'number' ? s.actualHours : computeShiftDurationHours(s.startTime, s.endTime)),
      0
    );
    const cost = dayShifts.reduce((acc, s) => {
      const emp = empMap.get(s.employeeId);
      const hrs = s.status === 'absent' ? 0 : typeof s.actualHours === 'number' ? s.actualHours : computeShiftDurationHours(s.startTime, s.endTime);
      return acc + hrs * (emp?.hourlyRate || 55);
    }, 0);
    return {
      date: dateStr,
      label: format(parseISO(dateStr), 'EEE d/M'),
      shifts: dayShifts.length,
      scheduledHours: Math.round(scheduled * 10) / 10,
      actualHours: Math.round(actual * 10) / 10,
      slaPct: cov.slaPct,
      cost: Math.round(cost),
    };
  });

  // Shift type distribution
  const shiftTypeDistribution = shiftTemplates.map((tpl) => {
    const count = scopedShifts.filter((s) => s.shiftType === tpl.id).length;
    const hours = scopedShifts
      .filter((s) => s.shiftType === tpl.id)
      .reduce((acc, s) => acc + computeShiftDurationHours(s.startTime, s.endTime), 0);
    return {
      id: tpl.id,
      name: tpl.name,
      nameHe: tpl.nameHe,
      value: count,
      hours: Math.round(hours * 10) / 10,
      color: tpl.color,
    };
  });

  // Department breakdown
  const deptMap = new Map();
  for (const s of scopedShifts) {
    const emp = empMap.get(s.employeeId);
    const dept = s.department || emp?.department || 'Operations';
    const cur = deptMap.get(dept) || { department: dept, shifts: 0, hours: 0, cost: 0 };
    const hrs = computeShiftDurationHours(s.startTime, s.endTime);
    cur.shifts += 1;
    cur.hours += hrs;
    cur.cost += hrs * (emp?.hourlyRate || 55);
    deptMap.set(dept, cur);
  }
  const departmentBreakdown = [...deptMap.values()].map((d) => ({
    ...d,
    hours: Math.round(d.hours * 10) / 10,
    cost: Math.round(d.cost),
  }));

  const attendanceDenominator = scopedShifts.length;
  const attendanceRate =
    attendanceDenominator > 0
      ? Math.round(((attendanceDenominator - totalAbsent) / attendanceDenominator) * 1000) / 10
      : 100;

  const avgCoverageSla = uniqueDates.length > 0 ? Math.round(slaSum / uniqueDates.length) : 100;
  const hoursVariance = Math.round((totalActualHours - totalScheduledHours) * 10) / 10;
  const efficiencyPct =
    totalScheduledHours > 0 ? Math.round((totalActualHours / totalScheduledHours) * 1000) / 10 : 100;

  return {
    totalShifts: scopedShifts.length,
    scheduledEmployees,
    totalScheduledHours: Math.round(totalScheduledHours * 10) / 10,
    totalActualHours: Math.round(totalActualHours * 10) / 10,
    hoursVariance,
    efficiencyPct,
    totalOvertimeHours: Math.round(totalOvertimeHours * 10) / 10,
    totalLaborCost: Math.round(totalLaborCost),
    attendanceRate,
    totalAbsent,
    totalLate,
    avgCoverageSla,
    employeeBreakdown: employeeBreakdown.sort((a, b) => b.scheduledHours - a.scheduledHours),
    dailyTrend,
    shiftTypeDistribution,
    departmentBreakdown,
  };
}
