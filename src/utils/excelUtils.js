import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// Template for Excel structure
const EXCEL_TEMPLATE = {
  required: ['name', 'employeeId', 'role', 'email'],
  headers: {
    name: 'Name',
    employeeId: 'Employee ID',
    role: 'Role',
    email: 'Email',
    phone: 'Phone',
    department: 'Department',
    skills: 'Skills',
    availability: 'Availability'
  }
};

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024;
const MAX_SPREADSHEET_ROWS = 2000;

export function sanitizeSpreadsheetCell(value) {
  if (value == null) return '';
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

export const exportToExcel = (employees) => {
  // Neutralize formula injection (=, +, -, @, tab, CR) on every exported cell
  const exportData = (employees || []).slice(0, MAX_SPREADSHEET_ROWS).map((employee) => ({
    'Name': sanitizeSpreadsheetCell(employee.name),
    'Employee ID': sanitizeSpreadsheetCell(employee.employeeId),
    'Role': sanitizeSpreadsheetCell(employee.role),
    'Email': sanitizeSpreadsheetCell(employee.email),
    'Phone': sanitizeSpreadsheetCell(employee.phone),
    'Department': sanitizeSpreadsheetCell(employee.department),
    'Skills': sanitizeSpreadsheetCell(Array.isArray(employee.skills) ? employee.skills.join(', ') : ''),
    'Availability': sanitizeSpreadsheetCell(JSON.stringify(employee.availability || {})),
  }));

  // Create worksheet
  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Employees');

  // Generate and save file
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  saveAs(data, 'employees.xlsx');
};

export const importFromExcel = async (file) => {
  try {
    const data = await readExcelFile(file);
    validateExcelData(data);
    return transformExcelData(data);
  } catch (error) {
    throw new Error(`Import failed: ${error.message}`);
  }
};

const readExcelFile = (file) => {
  return new Promise((resolve, reject) => {
    if (!file || file.size <= 0 || file.size > MAX_SPREADSHEET_BYTES) {
      reject(new Error('File size must be between 1 byte and 5 MB'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const isZip = data.length >= 4 && data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04;
        const isCfb = data.length >= 4 && data[0] === 0xd0 && data[1] === 0xcf && data[2] === 0x11 && data[3] === 0xe0;
        if (!isZip && !isCfb) {
          throw new Error('Invalid Excel magic bytes');
        }
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(firstSheet);
        if (jsonData.length > MAX_SPREADSHEET_ROWS) {
          throw new Error(`Maximum ${MAX_SPREADSHEET_ROWS} rows per import`);
        }
        jsonData.forEach(assertNoProtoKeys);
        resolve(jsonData);
      } catch (error) {
        reject(new Error('Invalid Excel file format'));
      }
    };
    reader.onerror = () => reject(new Error('File reading failed'));
    reader.readAsArrayBuffer(file);
  });
};

const validateExcelData = (data) => {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('No data found in Excel file');
  }

  const missingFields = [];
  EXCEL_TEMPLATE.required.forEach(field => {
    if (!data[0].hasOwnProperty(field)) {
      missingFields.push(EXCEL_TEMPLATE.headers[field]);
    }
  });

  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
};

const transformExcelData = (data) => {
  return data.map(row => ({
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    name: row['Name'],
    employeeId: row['Employee ID']?.toString(),
    role: row['Role'],
    email: row['Email'],
    phone: row['Phone'] || '',
    department: row['Department'] || '',
    skills: row['Skills']?.split(',').map(skill => skill.trim()) || [],
    availability: tryParseJSON(row['Availability']) || {
      monday: { isAvailable: true, hours: '9-17' },
      tuesday: { isAvailable: true, hours: '9-17' },
      wednesday: { isAvailable: true, hours: '9-17' },
      thursday: { isAvailable: true, hours: '9-17' },
      friday: { isAvailable: true, hours: '9-17' },
      saturday: { isAvailable: false, hours: '' },
      sunday: { isAvailable: false, hours: '' },
    }
  }));
};

const tryParseJSON = (jsonString) => {
  try {
    return JSON.parse(jsonString);
  } catch {
    return null;
  }
};