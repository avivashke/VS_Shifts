import * as XLSX from 'xlsx';
import Papa from 'papaparse';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 2000;

function stripUnsafeKeys(row) {
  if (!row || typeof row !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = v;
  }
  return out;
}

// Validation rules (supports Hebrew & Latin characters)
const validationRules = {
  name: {
    required: true,
    minLength: 2,
    pattern: /^[a-zA-Z\u0590-\u05FF\s\-'׳״]+$/,
    message: 'Name must contain only Hebrew/Latin letters, spaces, hyphens, and apostrophes'
  },
  employeeId: {
    required: true,
    pattern: /^[A-Z0-9]{3,10}$/,
    message: 'Employee ID must be 3-10 characters of uppercase letters and numbers'
  },
  email: {
    required: true,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    message: 'Invalid email format'
  },
  phone: {
    pattern: /^\+?[\d\s-]{10,}$/,
    message: 'Invalid phone number format'
  },
  department: {
    required: true,
    enum: ['Sales', 'Support', 'Technical', 'Administrative'],
    message: 'Invalid department'
  },
  role: {
    required: true,
    enum: ['Agent', 'Team Lead', 'Supervisor', 'Manager'],
    message: 'Invalid role'
  }
};

// Validate a single field
const validateField = (field, value, rule) => {
  if (rule.required && !value) {
    return `${field} is required`;
  }
  if (rule.minLength && value.length < rule.minLength) {
    return `${field} must be at least ${rule.minLength} characters`;
  }
  if (rule.pattern && !rule.pattern.test(value)) {
    return rule.message;
  }
  if (rule.enum && !rule.enum.includes(value)) {
    return `${field} must be one of: ${rule.enum.join(', ')}`;
  }
  return null;
};

// Validate row data
const validateRow = (row, rowIndex) => {
  const errors = [];
  
  Object.keys(validationRules).forEach(field => {
    const rule = validationRules[field];
    const value = row[field];
    const error = validateField(field, value, rule);
    
    if (error) {
      errors.push({
        row: rowIndex,
        field,
        message: error
      });
    }
  });
  
  return errors;
};

// Parse Excel file
export const parseExcelFile = async (file) => {
  return new Promise((resolve, reject) => {
    if (!file || file.size <= 0 || file.size > MAX_IMPORT_BYTES) {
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
          throw new Error('Invalid Excel file signature');
        }
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(firstSheet);
        if (jsonData.length > MAX_IMPORT_ROWS) {
          throw new Error(`Maximum ${MAX_IMPORT_ROWS} rows per import`);
        }
        
        // Transform and validate data
        const { transformedData, validationErrors } = processData(jsonData);
        
        resolve({ data: transformedData, errors: validationErrors });
      } catch (error) {
        reject(new Error('Error processing Excel file: ' + error.message));
      }
    };
    
    reader.onerror = () => reject(new Error('Error reading file'));
    reader.readAsArrayBuffer(file);
  });
};

// Parse CSV file
export const parseCSVFile = async (file) => {
  return new Promise((resolve, reject) => {
    if (!file || file.size <= 0 || file.size > MAX_IMPORT_BYTES) {
      reject(new Error('File size must be between 1 byte and 5 MB'));
      return;
    }
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        try {
          if (results.data.length > MAX_IMPORT_ROWS) {
            throw new Error(`Maximum ${MAX_IMPORT_ROWS} rows per import`);
          }
          const { transformedData, validationErrors } = processData(results.data);
          resolve({ data: transformedData, errors: validationErrors });
        } catch (error) {
          reject(new Error('Error processing CSV file: ' + error.message));
        }
      },
      error: (error) => reject(new Error('Error parsing CSV: ' + error.message))
    });
  });
};

// Process and validate data
const processData = (jsonData) => {
  const transformedData = jsonData.map((raw) => {
    const row = stripUnsafeKeys(raw);
    return {
      name: String(row.Name || row.name || '').replace(/^[=+\-@\t\r]+/, ''),
      employeeId: (row['Employee ID'] || row.EmployeeID || row.employeeId || '').toString().replace(/^[=+\-@\t\r]+/, ''),
      email: String(row.Email || row.email || '').replace(/^[=+\-@\t\r]+/, ''),
      phone: String(row.Phone || row.phone || '').replace(/^[=+\-@\t\r]+/, ''),
      department: String(row.Department || row.department || '').replace(/^[=+\-@\t\r]+/, ''),
      role: String(row.Role || row.role || '').replace(/^[=+\-@\t\r]+/, ''),
      skills: String(row.Skills || row.skills || '').split(',').map(s => s.trim()).filter(Boolean)
    };
  });

  const validationErrors = [];
  transformedData.forEach((row, index) => {
    const rowErrors = validateRow(row, index);
    validationErrors.push(...rowErrors);
  });

  return { transformedData, validationErrors };
};

// Generate Excel template
export const generateExcelTemplate = () => {
  const template = [
    {
      Name: 'John Doe',
      'Employee ID': 'EMP001',
      Email: 'john@example.com',
      Phone: '123-456-7890',
      Department: 'Sales',
      Role: 'Agent',
      Skills: 'Phone,Email,Chat'
    }
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(template);

  // Add column widths
  ws['!cols'] = [
    { wch: 20 }, // Name
    { wch: 15 }, // Employee ID
    { wch: 25 }, // Email
    { wch: 15 }, // Phone
    { wch: 15 }, // Department
    { wch: 15 }, // Role
    { wch: 30 }, // Skills
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Employee Template");
  
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
};