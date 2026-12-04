import React, { useState } from 'react';
import { Upload, Download, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { parseCSVFile, parseExcelFile } from '../../utils/fileParser';
import { exportToExcel } from '../../utils/excelUtils';
import EmployeeModal from './EmployeeModal';
import ImportPreviewModal from './ImportPreviewModal';

function EmployeeList() {
  const { employees, addEmployee, updateEmployee, deleteEmployee } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [importError, setImportError] = useState('');
  const [previewData, setPreviewData] = useState([]);
  const [validationErrors, setValidationErrors] = useState([]);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Handle file import safely with size/signature/row checks
  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setLoading(true);
      setImportError('');
      let result;

      if (file.name.toLowerCase().endsWith('.csv')) {
        result = await parseCSVFile(file);
      } else {
        result = await parseExcelFile(file);
      }

      setPreviewData(result.data);
      setValidationErrors(result.errors);
      setShowPreviewModal(true);
    } catch (error) {
      setImportError('Error importing file: ' + (error?.message || 'Invalid format'));
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  };

  const handleImportConfirm = (validData) => {
    validData.forEach(emp => addEmployee(emp));
    setShowPreviewModal(false);
    setPreviewData([]);
    setValidationErrors([]);
  };

  // Filter employees based on search
  const filteredEmployees = employees.filter(employee =>
    employee.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.employeeId?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      {/* Header with Search and Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        {/* Search Bar */}
        <div className="relative w-full sm:w-96">
          <input
            type="text"
            aria-label="Search employees"
            placeholder="Search employees..."
            className="w-full pl-10 pr-4 py-2 border rounded-lg"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-500" aria-hidden="true" />
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          {/* Add Employee Button */}
          <button
            type="button"
            onClick={() => {
              setSelectedEmployee(null);
              setShowModal(true);
            }}
            className="px-4 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800"
          >
            Add Employee
          </button>

          {/* Import Button */}
          <div className="relative">
            <input
              type="file"
              id="file-upload"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              disabled={loading}
              className="hidden"
            />
            <label
              htmlFor="file-upload"
              className="px-4 py-2 bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer flex items-center gap-2"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Importing...' : 'Import'}</span>
            </label>
          </div>

          {/* Export Button */}
          <button
            type="button"
            onClick={() => exportToExcel(filteredEmployees)}
            className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800 flex items-center gap-2"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {importError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-800">
          {importError}
        </div>
      )}

      {/* Employees Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Employee ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Department
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Role
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredEmployees.map((employee) => (
              <tr key={employee.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">{employee.name}</div>
                  <div className="text-sm text-gray-500">{employee.email}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {employee.employeeId}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {employee.department}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                    {employee.role}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <button
                    onClick={() => {
                      setSelectedEmployee(employee);
                      setShowModal(true);
                    }}
                    className="text-blue-600 hover:text-blue-900 mr-4"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm('Are you sure you want to delete this employee?')) {
                        deleteEmployee(employee.id);
                      }
                    }}
                    className="text-red-600 hover:text-red-900"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredEmployees.length === 0 && (
          <div className="text-center py-4 text-gray-500">
            No employees found
          </div>
        )}
      </div>

      {/* Employee Modal */}
      <EmployeeModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setSelectedEmployee(null);
        }}
        employee={selectedEmployee}
        onSave={(employeeData) => {
          if (selectedEmployee) {
            updateEmployee(selectedEmployee.id, employeeData);
          } else {
            addEmployee(employeeData);
          }
          setShowModal(false);
        }}
      />

      <ImportPreviewModal
        isOpen={showPreviewModal}
        onClose={() => {
          setShowPreviewModal(false);
          setPreviewData([]);
          setValidationErrors([]);
        }}
        data={previewData}
        validationErrors={validationErrors}
        onConfirm={handleImportConfirm}
      />
    </div>
  );
}

export default EmployeeList;