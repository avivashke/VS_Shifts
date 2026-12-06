import { addDays, format, startOfWeek } from 'date-fns';

export const SEED_EMPLOYEES = [
  {
    id: 'emp-1',
    employeeId: 'VS-101',
    name: 'Noa Levy',
    role: 'Shift Lead',
    department: 'Tier-2 Support',
    email: 'noa.levy@vsshifts.demo',
    phone: '+972-52-411-0101',
    hourlyRate: 78,
    maxWeeklyHours: 42,
    status: 'active',
    skills: ['VoIP / SIP', 'SQL Diagnostics', 'Incident Lead'],
    unavailableDays: [6], // Saturday
  },
  {
    id: 'emp-2',
    employeeId: 'VS-102',
    name: 'Daniel Cohen',
    role: 'Senior Support Engineer',
    department: 'Tier-3 / NOC',
    email: 'daniel.cohen@vsshifts.demo',
    phone: '+972-54-411-0102',
    hourlyRate: 88,
    maxWeeklyHours: 42,
    status: 'active',
    skills: ['Asterisk PBX', 'Linux', 'Grafana / Kibana'],
    unavailableDays: [5], // Friday
  },
  {
    id: 'emp-3',
    employeeId: 'VS-103',
    name: 'Maya Mizrahi',
    role: 'Technical Support Specialist',
    department: 'Tier-1 Support',
    email: 'maya.mizrahi@vsshifts.demo',
    phone: '+972-50-411-0103',
    hourlyRate: 56,
    maxWeeklyHours: 40,
    status: 'active',
    skills: ['CRM Onboarding', 'Bilingual EN/HE', 'Live Chat'],
    unavailableDays: [6],
  },
  {
    id: 'emp-4',
    employeeId: 'VS-104',
    name: 'Omer Shapira',
    role: 'NOC Operations Engineer',
    department: 'Tier-3 / NOC',
    email: 'omer.shapira@vsshifts.demo',
    phone: '+972-52-411-0104',
    hourlyRate: 84,
    maxWeeklyHours: 42,
    status: 'active',
    skills: ['Night NOC', 'Cloudflare', 'Alerting'],
    unavailableDays: [0], // Sunday
  },
  {
    id: 'emp-5',
    employeeId: 'VS-105',
    name: 'Tamar Ben-David',
    role: 'Escalation Specialist',
    department: 'Tier-2 Support',
    email: 'tamar.bd@vsshifts.demo',
    phone: '+972-53-411-0105',
    hourlyRate: 68,
    maxWeeklyHours: 42,
    status: 'active',
    skills: ['Webhooks', 'API Triage', 'Spanish'],
    unavailableDays: [5, 6],
  },
  {
    id: 'emp-6',
    employeeId: 'VS-106',
    name: 'Itay Peretz',
    role: 'Support Engineer',
    department: 'Tier-1 Support',
    email: 'itay.peretz@vsshifts.demo',
    phone: '+972-58-411-0106',
    hourlyRate: 58,
    maxWeeklyHours: 40,
    status: 'active',
    skills: ['SIP Trunks', 'Zendesk', 'QA'],
    unavailableDays: [2], // Tuesday
  },
  {
    id: 'emp-7',
    employeeId: 'VS-107',
    name: 'Yael Friedman',
    role: 'Support Engineer',
    department: 'Tier-1 Support',
    email: 'yael.f@vsshifts.demo',
    phone: '+972-54-411-0107',
    hourlyRate: 56,
    maxWeeklyHours: 36,
    status: 'active',
    skills: ['Customer Success', 'Ticketing', 'Hebrew/English'],
    unavailableDays: [4, 5],
  },
  {
    id: 'emp-8',
    employeeId: 'VS-108',
    name: 'Amit Katz',
    role: 'Night Operations Specialist',
    department: 'Tier-2 Support',
    email: 'amit.katz@vsshifts.demo',
    phone: '+972-50-411-0108',
    hourlyRate: 72,
    maxWeeklyHours: 42,
    status: 'active',
    skills: ['Night Shift', 'SQL', 'US Enterprise'],
    unavailableDays: [3],
  },
  {
    id: 'emp-9',
    employeeId: 'VS-109',
    name: 'Roni Avraham',
    role: 'Workforce Coordinator',
    department: 'Operations',
    email: 'roni.a@vsshifts.demo',
    phone: '+972-52-411-0109',
    hourlyRate: 65,
    maxWeeklyHours: 40,
    status: 'active',
    skills: ['Scheduling', 'BI Reports', 'Payroll Audit'],
    unavailableDays: [5, 6],
  },
];

/**
 * Dynamically generates a realistic 3-week shift schedule anchored to the current week
 * so the live demo is always active, rich, and meaningful regardless of when it is opened.
 */
export function buildSeedShifts(referenceDate = new Date()) {
  const thisWeekStart = startOfWeek(referenceDate, { weekStartsOn: 0 });
  const prevWeekStart = addDays(thisWeekStart, -7);
  const nextWeekStart = addDays(thisWeekStart, 7);

  const shifts = [];
  let seq = 1;

  const pushShift = (weekStart, dayOffset, empId, shiftType, status, actualHours = null, notes = '') => {
    const date = format(addDays(weekStart, dayOffset), 'yyyy-MM-dd');
    const times = {
      morning: ['07:00', '15:00'],
      evening: ['15:00', '23:00'],
      night: ['23:00', '07:00'],
      oncall: ['09:00', '17:00'],
    }[shiftType];
    const emp = SEED_EMPLOYEES.find((e) => e.id === empId);
    shifts.push({
      id: `sh-${seq++}`,
      employeeId: empId,
      date,
      shiftType,
      startTime: times[0],
      endTime: times[1],
      department: emp?.department || 'Operations',
      status,
      actualHours,
      notes,
    });
  };

  // Previous week (mostly completed with realistic variance: slight OT, 1 late, 1 absent)
  for (let d = 0; d < 7; d++) {
    pushShift(prevWeekStart, d, d % 2 === 0 ? 'emp-1' : 'emp-9', 'morning', 'completed', d === 2 ? 8.5 : 8, 'EMEA queue lead');
    pushShift(prevWeekStart, d, d % 2 === 0 ? 'emp-3' : 'emp-6', 'morning', d === 3 ? 'late' : 'completed', d === 3 ? 7.5 : 8);
    if (d < 5) pushShift(prevWeekStart, d, 'emp-5', 'morning', 'completed', 8);
    pushShift(prevWeekStart, d, d < 4 ? 'emp-7' : 'emp-3', 'evening', d === 4 ? 'absent' : 'completed', d === 4 ? 0 : 8, d === 4 ? 'Sick leave reported' : '');
    pushShift(prevWeekStart, d, d % 2 === 0 ? 'emp-6' : 'emp-1', 'evening', 'completed', d === 1 ? 9 : 8);
    pushShift(prevWeekStart, d, d % 2 === 0 ? 'emp-8' : 'emp-4', 'night', 'completed', 8, 'US/APAC overnight NOC');
    if (d < 5) pushShift(prevWeekStart, d, 'emp-2', 'oncall', 'completed', 8, 'Tier-3 escalation coverage');
  }

  // Current week (mix of completed earlier days, scheduled upcoming days, and 2 intentional coverage gaps on Fri/Sat so Auto-Schedule has visible work to fill!)
  const todayStr = format(referenceDate, 'yyyy-MM-dd');
  for (let d = 0; d < 7; d++) {
    const dateStr = format(addDays(thisWeekStart, d), 'yyyy-MM-dd');
    const isPast = dateStr < todayStr;
    const baseStatus = isPast ? 'completed' : 'scheduled';

    if (d < 6) pushShift(thisWeekStart, d, 'emp-1', 'morning', baseStatus, isPast ? 8 : null, 'Primary morning desk');
    if (d !== 2 && d < 6) pushShift(thisWeekStart, d, 'emp-6', 'morning', baseStatus, isPast ? 8 : null);
    if (d < 5) pushShift(thisWeekStart, d, 'emp-5', 'morning', baseStatus, isPast ? 8.5 : null, 'Tier-2 escalation');
    if (d < 5) pushShift(thisWeekStart, d, 'emp-9', 'morning', baseStatus, isPast ? 8 : null, 'Ops & BI');

    if (d < 5) pushShift(thisWeekStart, d, 'emp-3', 'evening', baseStatus, isPast ? 8 : null);
    if (d < 4) pushShift(thisWeekStart, d, 'emp-7', 'evening', baseStatus, isPast ? 7.75 : null);

    if (d !== 3 && d < 6) pushShift(thisWeekStart, d, 'emp-8', 'night', baseStatus, isPast ? 8 : null, 'Overnight monitoring');
    if (d > 0 && d < 5) pushShift(thisWeekStart, d, 'emp-4', 'night', baseStatus, isPast ? 8 : null);

    if (d !== 5 && d < 6) pushShift(thisWeekStart, d, 'emp-2', 'oncall', baseStatus, isPast ? 8 : null, 'VoIP/Asterisk Tier-3');
  }

  // Next week (partial baseline so "Copy Previous Week" & "Auto-Schedule" shine!)
  for (let d = 0; d < 4; d++) {
    pushShift(nextWeekStart, d, 'emp-1', 'morning', 'scheduled', null);
    pushShift(nextWeekStart, d, 'emp-3', 'evening', 'scheduled', null);
    pushShift(nextWeekStart, d, 'emp-2', 'oncall', 'scheduled', null);
  }

  return shifts;
}

export function buildSeedRequests(referenceDate = new Date(), shifts = []) {
  const thisWeekStart = startOfWeek(referenceDate, { weekStartsOn: 0 });
  const targetShift =
    shifts.find((s) => s.employeeId === 'emp-3' && s.date >= format(thisWeekStart, 'yyyy-MM-dd')) || shifts[0];
  const secondShift =
    shifts.find((s) => s.employeeId === 'emp-8' && s.date >= format(thisWeekStart, 'yyyy-MM-dd')) || shifts[1];

  return [
    {
      id: 'req-1',
      type: 'swap',
      employeeId: 'emp-3',
      targetEmployeeId: 'emp-7',
      shiftId: targetShift?.id || null,
      date: targetShift?.date || format(addDays(thisWeekStart, 3), 'yyyy-MM-dd'),
      reason: 'University exam in the afternoon — Yael agreed to cover the evening queue.',
      status: 'pending',
      createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    },
    {
      id: 'req-2',
      type: 'time_off',
      employeeId: 'emp-5',
      startDate: format(addDays(thisWeekStart, 9), 'yyyy-MM-dd'),
      endDate: format(addDays(thisWeekStart, 10), 'yyyy-MM-dd'),
      reason: 'Planned annual family vacation (2 PTO days).',
      status: 'pending',
      createdAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
    },
    {
      id: 'req-3',
      type: 'swap',
      employeeId: 'emp-8',
      targetEmployeeId: 'emp-4',
      shiftId: secondShift?.id || null,
      date: secondShift?.date || format(addDays(thisWeekStart, 4), 'yyyy-MM-dd'),
      reason: 'Switching overnight NOC coverage with Omer.',
      status: 'approved',
      createdAt: new Date(Date.now() - 42 * 3600 * 1000).toISOString(),
    },
  ];
}

export const DEFAULT_REPORT_AUTOMATIONS = [
  {
    id: 'auto-rep-1',
    name: 'Weekly Attendance & Overtime Digest',
    frequency: 'weekly',
    dayOfWeek: 'Sunday',
    time: '08:00',
    recipients: 'ops-lead@vsshifts.demo, hr-payroll@vsshifts.demo',
    format: 'xlsx',
    includeVariance: true,
    includePayroll: true,
    enabled: true,
    lastRunAt: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
  },
  {
    id: 'auto-rep-2',
    name: 'Daily Shift Coverage SLA Alert',
    frequency: 'daily',
    dayOfWeek: 'Every Day',
    time: '07:00',
    recipients: 'noc-managers@vsshifts.demo',
    format: 'csv',
    includeVariance: true,
    includePayroll: false,
    enabled: true,
    lastRunAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
  },
];
