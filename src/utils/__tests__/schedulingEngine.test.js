import { describe, it, expect } from 'vitest';
import {
  DEFAULT_LABOR_RULES,
  DEFAULT_SHIFT_TEMPLATES,
  autoScheduleWeek,
  computeDayCoverage,
  computePayrollAndAnalytics,
  computeShiftDurationHours,
  detectShiftConflicts,
  getWeekDateStrings,
} from '../schedulingEngine';
import { sanitizeSpreadsheetCell } from '../excelUtils';

const TEST_EMPLOYEES = [
  {
    id: 'e1',
    name: 'Noa Levy',
    role: 'Shift Lead',
    department: 'Tier-2 Support',
    hourlyRate: 80,
    maxWeeklyHours: 42,
    status: 'active',
    unavailableDays: [6], // Saturday
  },
  {
    id: 'e2',
    name: 'Daniel Cohen',
    role: 'NOC Engineer',
    department: 'Tier-3 / NOC',
    hourlyRate: 100,
    maxWeeklyHours: 40,
    status: 'active',
    unavailableDays: [],
  },
  {
    id: 'e3',
    name: 'Maya Mizrahi',
    role: 'Support Engineer',
    department: 'Tier-1 Support',
    hourlyRate: 60,
    maxWeeklyHours: 40,
    status: 'active',
    unavailableDays: [],
  },
];

describe('VS Shifts — Scheduling & Labor Compliance Engine', () => {
  it('computes daytime and overnight shift durations accurately', () => {
    expect(computeShiftDurationHours('07:00', '15:00')).toBe(8);
    expect(computeShiftDurationHours('23:00', '07:00')).toBe(8);
    expect(computeShiftDurationHours('15:30', '23:00')).toBe(7.5);
  });

  it('flags overlapping shifts as blocking errors', () => {
    const existing = [
      { id: 's1', employeeId: 'e1', date: '2026-12-07', shiftType: 'morning', startTime: '07:00', endTime: '15:00', status: 'scheduled' },
    ];
    const conflicts = detectShiftConflicts(
      { employeeId: 'e1', date: '2026-12-07', shiftType: 'oncall', startTime: '12:00', endTime: '20:00' },
      existing,
      TEST_EMPLOYEES,
      [],
      DEFAULT_LABOR_RULES
    );
    expect(conflicts.some((c) => c.code === 'OVERLAP' && c.severity === 'error')).toBe(true);
  });

  it('detects minimum rest period violations after overnight shifts', () => {
    const existing = [
      { id: 's1', employeeId: 'e2', date: '2026-12-07', shiftType: 'night', startTime: '23:00', endTime: '07:00', status: 'scheduled' },
    ];
    // Ends at 07:00 on Dec 8; next shift starts at 11:00 on Dec 8 -> only 4h rest (< 8h min)
    const conflicts = detectShiftConflicts(
      { employeeId: 'e2', date: '2026-12-08', shiftType: 'morning', startTime: '11:00', endTime: '19:00' },
      existing,
      TEST_EMPLOYEES,
      [],
      DEFAULT_LABOR_RULES
    );
    expect(conflicts.some((c) => c.code === 'MIN_REST' && c.severity === 'warning')).toBe(true);
  });

  it('blocks scheduling during approved Time-Off (PTO)', () => {
    const requests = [
      { id: 'r1', type: 'time_off', status: 'approved', employeeId: 'e1', startDate: '2026-12-07', endDate: '2026-12-09' },
    ];
    const conflicts = detectShiftConflicts(
      { employeeId: 'e1', date: '2026-12-08', shiftType: 'morning', startTime: '07:00', endTime: '15:00' },
      [],
      TEST_EMPLOYEES,
      requests,
      DEFAULT_LABOR_RULES
    );
    expect(conflicts.some((c) => c.code === 'APPROVED_TIME_OFF' && c.severity === 'error')).toBe(true);
  });

  it('warns when weekly overtime threshold is exceeded', () => {
    const existing = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((date, i) => ({
      id: `s${i}`,
      employeeId: 'e2',
      date,
      shiftType: 'morning',
      startTime: '07:00',
      endTime: '15:00',
      status: 'scheduled',
    })); // 40h already scheduled
    const conflicts = detectShiftConflicts(
      { employeeId: 'e2', date: '2026-12-11', shiftType: 'morning', startTime: '07:00', endTime: '15:00' },
      existing,
      TEST_EMPLOYEES,
      [],
      DEFAULT_LABOR_RULES
    );
    expect(conflicts.some((c) => c.code === 'OVERTIME')).toBe(true);
  });

  it('computes daily coverage SLA and auto-schedules compliant shifts', () => {
    const weekDates = getWeekDateStrings(new Date('2026-12-08T12:00:00Z'));
    const slimTemplates = [
      { ...DEFAULT_SHIFT_TEMPLATES[0], minStaff: 1 },
      { ...DEFAULT_SHIFT_TEMPLATES[1], minStaff: 1 },
    ];
    const beforeCov = computeDayCoverage(weekDates[0], [], slimTemplates);
    expect(beforeCov.slaPct).toBe(0);

    const { createdShifts } = autoScheduleWeek(weekDates, TEST_EMPLOYEES, [], [], slimTemplates, DEFAULT_LABOR_RULES);
    expect(createdShifts.length).toBeGreaterThan(0);

    const afterCov = computeDayCoverage(weekDates[0], createdShifts, slimTemplates);
    expect(afterCov.slaPct).toBe(100);
  });

  it('calculates regular hours, 1.25x/1.5x overtime, and payroll cost accurately', () => {
    // e2 has maxWeeklyHours = 40, hourlyRate = 100. Assign 6 x 8h = 48h in one week -> 40h reg + 8h OT@1.25x = 4000 + 1000 = 5000
    const shifts = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].map((date, i) => ({
      id: `p${i}`,
      employeeId: 'e2',
      date,
      shiftType: 'morning',
      startTime: '07:00',
      endTime: '15:00',
      status: 'completed',
      actualHours: 8,
    }));
    const analytics = computePayrollAndAnalytics(shifts, TEST_EMPLOYEES, DEFAULT_LABOR_RULES, DEFAULT_SHIFT_TEMPLATES);
    const e2 = analytics.employeeBreakdown.find((x) => x.id === 'e2');
    expect(e2.regularHours).toBe(40);
    expect(e2.otTier1Hours).toBe(8);
    expect(e2.otTier2Hours).toBe(0);
    expect(e2.estimatedCost).toBe(5000);
  });

  it('sanitizes dangerous spreadsheet formula payloads (CSV/Excel Injection)', () => {
    expect(sanitizeSpreadsheetCell('=CMD|\' /C calc\'!A0')).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell('-2+3')).toBe("'-2+3");
    expect(sanitizeSpreadsheetCell('@SUM(A1:A5)')).toBe("'@SUM(A1:A5)");
    expect(sanitizeSpreadsheetCell('Normal Employee')).toBe('Normal Employee');
  });
});
