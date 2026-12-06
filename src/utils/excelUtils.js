import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { saveAs } from 'file-saver';
import { computeShiftDurationHours } from './schedulingEngine';

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024;
const MAX_SPREADSHEET_ROWS = 2000;

/**
 * Neutralize CSV / Excel formula injection (=, +, -, @, tab, CR) on every exported cell.
 */
export function sanitizeSpreadsheetCell(value) {
  if (value == null) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const str = String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function assertNoProtoKeys(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      throw new Error('Unsafe object key rejected');
    }
  }
}

function saveWorkbook(wb, filename) {
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveAs(blob, filename);
}

export function exportEmployeesExcel(employees) {
  const rows = (employees || []).slice(0, MAX_SPREADSHEET_ROWS).map((e) => ({
    'Employee ID': sanitizeSpreadsheetCell(e.employeeId),
    Name: sanitizeSpreadsheetCell(e.name),
    Role: sanitizeSpreadsheetCell(e.role),
    Department: sanitizeSpreadsheetCell(e.department),
    Email: sanitizeSpreadsheetCell(e.email),
    Phone: sanitizeSpreadsheetCell(e.phone),
    'Hourly Rate': Number(e.hourlyRate || 0),
    'Max Weekly Hours': Number(e.maxWeeklyHours || 42),
    Status: sanitizeSpreadsheetCell(e.status || 'active'),
    Skills: sanitizeSpreadsheetCell(Array.isArray(e.skills) ? e.skills.join(', ') : ''),
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Employees');
  saveWorkbook(wb, `vs-shifts-employees-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function downloadEmployeeTemplate() {
  const sample = [
    {
      'Employee ID': 'VS-201',
      Name: 'Alex Morgan',
      Role: 'Support Engineer',
      Department: 'Tier-1 Support',
      Email: 'alex.morgan@company.com',
      Phone: '+972-50-000-1122',
      'Hourly Rate': 62,
      'Max Weekly Hours': 42,
      Skills: 'VoIP, SQL, English',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  saveWorkbook(wb, 'vs-shifts-import-template.xlsx');
}

export function exportScheduleExcel(shifts, employees, shiftTemplates, periodLabel = 'schedule') {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const tplMap = new Map(shiftTemplates.map((t) => [t.id, t]));

  const rows = [...shifts]
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .slice(0, MAX_SPREADSHEET_ROWS)
    .map((s) => {
      const emp = empMap.get(s.employeeId);
      const tpl = tplMap.get(s.shiftType);
      const schedH = computeShiftDurationHours(s.startTime, s.endTime);
      return {
        Date: sanitizeSpreadsheetCell(s.date),
        Employee: sanitizeSpreadsheetCell(emp?.name || 'Unassigned'),
        'Employee ID': sanitizeSpreadsheetCell(emp?.employeeId || ''),
        Department: sanitizeSpreadsheetCell(s.department || emp?.department || ''),
        'Shift Type': sanitizeSpreadsheetCell(tpl?.name || s.shiftType),
        Start: sanitizeSpreadsheetCell(s.startTime),
        End: sanitizeSpreadsheetCell(s.endTime),
        'Scheduled Hours': schedH,
        'Actual Hours': s.actualHours != null ? s.actualHours : schedH,
        Status: sanitizeSpreadsheetCell(s.status),
        Notes: sanitizeSpreadsheetCell(s.notes || ''),
      };
    });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Shift Schedule');
  saveWorkbook(wb, `vs-shifts-${periodLabel}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportScheduleCsv(shifts, employees, periodLabel = 'schedule') {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const rows = [...shifts]
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .map((s) => {
      const emp = empMap.get(s.employeeId);
      return {
        Date: sanitizeSpreadsheetCell(s.date),
        Employee: sanitizeSpreadsheetCell(emp?.name || ''),
        Department: sanitizeSpreadsheetCell(s.department || emp?.department || ''),
        ShiftType: sanitizeSpreadsheetCell(s.shiftType),
        StartTime: sanitizeSpreadsheetCell(s.startTime),
        EndTime: sanitizeSpreadsheetCell(s.endTime),
        ScheduledHours: computeShiftDurationHours(s.startTime, s.endTime),
        ActualHours: s.actualHours != null ? s.actualHours : computeShiftDurationHours(s.startTime, s.endTime),
        Status: sanitizeSpreadsheetCell(s.status),
        Notes: sanitizeSpreadsheetCell(s.notes || ''),
      };
    });

  const csv = Papa.unparse(rows);
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  saveAs(blob, `vs-shifts-${periodLabel}-${new Date().toISOString().slice(0, 10)}.csv`);
}

/**
 * Export a multi-sheet executive Payroll & Attendance Excel workbook.
 */
export function exportPayrollWorkbook(analytics, shifts, employees, laborRules, periodLabel = 'report') {
  const wb = XLSX.utils.book_new();
  const sym = laborRules?.currencySymbol || '₪';

  const summaryRows = [
    { Metric: 'Report Period', Value: sanitizeSpreadsheetCell(periodLabel) },
    { Metric: 'Generated At', Value: new Date().toISOString() },
    { Metric: 'Total Shifts', Value: analytics.totalShifts },
    { Metric: 'Scheduled Employees', Value: analytics.scheduledEmployees },
    { Metric: 'Total Scheduled Hours', Value: analytics.totalScheduledHours },
    { Metric: 'Total Actual Hours', Value: analytics.totalActualHours },
    { Metric: 'Hours Variance', Value: analytics.hoursVariance },
    { Metric: 'Total Overtime Hours', Value: analytics.totalOvertimeHours },
    { Metric: 'Attendance Rate (%)', Value: analytics.attendanceRate },
    { Metric: 'Average Coverage SLA (%)', Value: analytics.avgCoverageSla },
    { Metric: `Estimated Labor Cost (${sym})`, Value: analytics.totalLaborCost },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Executive Summary');

  const payrollRows = analytics.employeeBreakdown.map((e) => ({
    Employee: sanitizeSpreadsheetCell(e.name),
    Department: sanitizeSpreadsheetCell(e.department),
    Role: sanitizeSpreadsheetCell(e.role),
    Shifts: e.shiftCount,
    'Scheduled Hours': e.scheduledHours,
    'Actual Hours': e.actualHours,
    'Regular Hours': e.regularHours,
    'OT 1.25x Hours': e.otTier1Hours,
    'OT 1.5x Hours': e.otTier2Hours,
    'Late Count': e.lateCount,
    'Absent Count': e.absentCount,
    [`Hourly Rate (${sym})`]: e.hourlyRate,
    [`Estimated Cost (${sym})`]: e.estimatedCost,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payrollRows), 'Payroll & Hours');

  const empMap = new Map(employees.map((e) => [e.id, e]));
  const logRows = shifts.map((s) => ({
    Date: sanitizeSpreadsheetCell(s.date),
    Employee: sanitizeSpreadsheetCell(empMap.get(s.employeeId)?.name || ''),
    Department: sanitizeSpreadsheetCell(s.department || ''),
    Type: sanitizeSpreadsheetCell(s.shiftType),
    Start: sanitizeSpreadsheetCell(s.startTime),
    End: sanitizeSpreadsheetCell(s.endTime),
    ScheduledH: computeShiftDurationHours(s.startTime, s.endTime),
    ActualH: s.actualHours != null ? s.actualHours : computeShiftDurationHours(s.startTime, s.endTime),
    Status: sanitizeSpreadsheetCell(s.status),
    Notes: sanitizeSpreadsheetCell(s.notes || ''),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(logRows), 'Shift Log');

  saveWorkbook(wb, `vs-shifts-payroll-${periodLabel}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function normalizeImportedRow(raw, idx) {
  assertNoProtoKeys(raw);
  const pick = (...keys) => {
    for (const k of keys) {
      if (raw[k] != null && String(raw[k]).trim() !== '') return String(raw[k]).trim();
      const lower = Object.keys(raw).find((rk) => rk.toLowerCase() === k.toLowerCase());
      if (lower && raw[lower] != null && String(raw[lower]).trim() !== '') return String(raw[lower]).trim();
    }
    return '';
  };

  const name = pick('Name', 'Full Name', 'Employee', 'שם');
  const email = pick('Email', 'E-mail', 'מייל');
  if (!name) {
    throw new Error(`Row ${idx + 1}: missing required "Name" column`);
  }

  const skillsRaw = pick('Skills', 'כישורים');
  const hourlyRate = Number(pick('Hourly Rate', 'Rate', 'שכר שעתי')) || 60;
  const maxWeeklyHours = Number(pick('Max Weekly Hours', 'Max Hours')) || 42;

  return {
    id: `emp-imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    employeeId: pick('Employee ID', 'ID', 'מספר עובד') || `VS-${300 + idx}`,
    name,
    role: pick('Role', 'Title', 'תפקיד') || 'Support Engineer',
    department: pick('Department', 'Team', 'מחלקה') || 'Tier-1 Support',
    email: email || `${name.toLowerCase().replace(/\s+/g, '.')}@vsshifts.demo`,
    phone: pick('Phone', 'טלפון') || '',
    hourlyRate,
    maxWeeklyHours,
    status: 'active',
    skills: skillsRaw ? skillsRaw.split(',').map((s) => s.trim()).filter(Boolean) : ['Support'],
    unavailableDays: [],
  };
}

/**
 * Parse and validate employees from either an Excel (.xlsx/.xls) or CSV (.csv) file.
 */
export async function importEmployeesFromFile(file) {
  if (!file || file.size <= 0 || file.size > MAX_SPREADSHEET_BYTES) {
    throw new Error('File size must be between 1 byte and 5 MB.');
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'csv') {
    const text = await file.text();
    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
    if (!parsed.data || parsed.data.length === 0) {
      throw new Error('CSV file contains no rows.');
    }
    if (parsed.data.length > MAX_SPREADSHEET_ROWS) {
      throw new Error(`Maximum ${MAX_SPREADSHEET_ROWS} rows per import.`);
    }
    return parsed.data.map(normalizeImportedRow);
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const buf = new Uint8Array(await file.arrayBuffer());
    const isZip = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
    const isCfb = buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
    if (!isZip && !isCfb) {
      throw new Error('Invalid Excel file signature.');
    }
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(firstSheet);
    if (!rows.length) {
      throw new Error('Spreadsheet contains no data rows.');
    }
    if (rows.length > MAX_SPREADSHEET_ROWS) {
      throw new Error(`Maximum ${MAX_SPREADSHEET_ROWS} rows per import.`);
    }
    return rows.map(normalizeImportedRow);
  }

  throw new Error('Unsupported file format. Please upload .xlsx, .xls, or .csv.');
}
