import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import {
  DEFAULT_LABOR_RULES,
  DEFAULT_SHIFT_TEMPLATES,
  autoScheduleWeek,
  detectShiftConflicts,
} from '../utils/schedulingEngine';
import {
  DEFAULT_REPORT_AUTOMATIONS,
  SEED_EMPLOYEES,
  buildSeedRequests,
  buildSeedShifts,
} from '../data/seedData';

const STORAGE_KEY = 'vs_shifts_workspace_v2';
const LANG_KEY = 'vs_shifts_lang';

const AppContext = createContext(null);

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};

function createFreshSeedWorkspace() {
  const now = new Date();
  const shifts = buildSeedShifts(now);
  const requests = buildSeedRequests(now, shifts);
  return {
    version: 2,
    employees: SEED_EMPLOYEES,
    shifts,
    requests,
    shiftTemplates: DEFAULT_SHIFT_TEMPLATES,
    laborRules: DEFAULT_LABOR_RULES,
    reportAutomations: DEFAULT_REPORT_AUTOMATIONS,
  };
}

function loadInitialWorkspace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createFreshSeedWorkspace();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.employees)) {
      return createFreshSeedWorkspace();
    }
    return {
      version: 2,
      employees: parsed.employees,
      shifts: Array.isArray(parsed.shifts) ? parsed.shifts : [],
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      shiftTemplates:
        Array.isArray(parsed.shiftTemplates) && parsed.shiftTemplates.length
          ? parsed.shiftTemplates
          : DEFAULT_SHIFT_TEMPLATES,
      laborRules: { ...DEFAULT_LABOR_RULES, ...(parsed.laborRules || {}) },
      reportAutomations: Array.isArray(parsed.reportAutomations)
        ? parsed.reportAutomations
        : DEFAULT_REPORT_AUTOMATIONS,
    };
  } catch {
    return createFreshSeedWorkspace();
  }
}

export function AppProvider({ children }) {
  const [workspace, setWorkspace] = useState(loadInitialWorkspace);
  const [viewMode, setViewMode] = useState('week');
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem(LANG_KEY) || 'en';
    } catch {
      return 'en';
    }
  });
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, tone = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore quota errors
    }
  }, [workspace]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // --- Employee CRUD ---
  const addEmployee = useCallback(
    (emp) => {
      const next = {
        ...emp,
        id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        employeeId: emp.employeeId || `VS-${Math.floor(200 + Math.random() * 799)}`,
        hourlyRate: Number(emp.hourlyRate || 60),
        maxWeeklyHours: Number(emp.maxWeeklyHours || 42),
        status: emp.status || 'active',
        skills: Array.isArray(emp.skills) ? emp.skills : [],
        unavailableDays: Array.isArray(emp.unavailableDays) ? emp.unavailableDays : [],
      };
      setWorkspace((prev) => ({ ...prev, employees: [...prev.employees, next] }));
      notify(lang === 'he' ? `העובד/ת ${next.name} נוסף בהצלחה` : `Added ${next.name} to roster`, 'success');
    },
    [lang, notify]
  );

  const updateEmployee = useCallback(
    (id, updated) => {
      setWorkspace((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, ...updated, id } : e)),
      }));
      notify(lang === 'he' ? 'פרטי העובד עודכנו' : 'Employee profile updated', 'success');
    },
    [lang, notify]
  );

  const deleteEmployee = useCallback(
    (id) => {
      setWorkspace((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== id),
        shifts: prev.shifts.filter((s) => s.employeeId !== id),
        requests: prev.requests.filter((r) => r.employeeId !== id && r.targetEmployeeId !== id),
      }));
      notify(lang === 'he' ? 'העובד והמשמרות המשויכות הוסרו' : 'Employee removed from roster', 'info');
    },
    [lang, notify]
  );

  const importEmployeesBulk = useCallback(
    (importedList) => {
      setWorkspace((prev) => ({
        ...prev,
        employees: [...prev.employees, ...importedList],
      }));
      notify(
        lang === 'he'
          ? `יובאו ${importedList.length} עובדים בהצלחה`
          : `Imported ${importedList.length} employees`,
        'success'
      );
    },
    [lang, notify]
  );

  // --- Shift CRUD ---
  const addShift = useCallback(
    (shift) => {
      const next = {
        ...shift,
        id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        status: shift.status || 'scheduled',
        actualHours: shift.actualHours === '' ? null : shift.actualHours != null ? Number(shift.actualHours) : null,
      };
      setWorkspace((prev) => ({ ...prev, shifts: [...prev.shifts, next] }));
      notify(lang === 'he' ? 'המשמרת נשמרה בלו"ז' : 'Shift scheduled', 'success');
    },
    [lang, notify]
  );

  const updateShift = useCallback(
    (id, updated) => {
      const normalized = {
        ...updated,
        actualHours:
          updated.actualHours === '' ? null : updated.actualHours != null ? Number(updated.actualHours) : null,
      };
      setWorkspace((prev) => ({
        ...prev,
        shifts: prev.shifts.map((s) => (s.id === id ? { ...s, ...normalized, id } : s)),
      }));
      notify(lang === 'he' ? 'המשמרת עודכנה' : 'Shift updated', 'success');
    },
    [lang, notify]
  );

  const deleteShift = useCallback(
    (id) => {
      setWorkspace((prev) => ({
        ...prev,
        shifts: prev.shifts.filter((s) => s.id !== id),
      }));
      notify(lang === 'he' ? 'המשמרת נמחקה' : 'Shift deleted', 'info');
    },
    [lang, notify]
  );

  // --- Smart Auto-Scheduler & Copy Previous Week ---
  const runAutoSchedule = useCallback(
    (weekDates) => {
      const { createdShifts, unfilledSlots } = autoScheduleWeek(
        weekDates,
        workspace.employees,
        workspace.shifts,
        workspace.requests,
        workspace.shiftTemplates,
        workspace.laborRules
      );
      if (createdShifts.length === 0) {
        notify(
          lang === 'he'
            ? unfilledSlots > 0
              ? `לא נמצאו עובדים זמינים ללא חריגת חוקי עבודה עבור ${unfilledSlots} משבצות`
              : 'כל יעדי הכיסוי לשבוע זה כבר מלאים!'
            : unfilledSlots > 0
              ? `No compliant candidates available for ${unfilledSlots} open slot(s)`
              : 'All minimum coverage targets for this week are already met!',
          unfilledSlots > 0 ? 'warning' : 'info'
        );
        return { created: 0, unfilled: unfilledSlots };
      }
      setWorkspace((prev) => ({
        ...prev,
        shifts: [...prev.shifts, ...createdShifts],
      }));
      notify(
        lang === 'he'
          ? `שובצו אוטומטית ${createdShifts.length} משמרות בהתאם לחוקי העבודה`
          : `Auto-scheduled ${createdShifts.length} compliant shifts${unfilledSlots ? ` (${unfilledSlots} slots still open)` : ''}`,
        'success'
      );
      return { created: createdShifts.length, unfilled: unfilledSlots };
    },
    [workspace, lang, notify]
  );

  const copyPreviousWeek = useCallback(
    (weekDates) => {
      const prevWeekDates = weekDates.map((d) => format(addDays(parseISO(d), -7), 'yyyy-MM-dd'));
      const prevSet = new Set(prevWeekDates);
      const sourceShifts = workspace.shifts.filter((s) => prevSet.has(s.date) && s.status !== 'cancelled');
      if (!sourceShifts.length) {
        notify(lang === 'he' ? 'אין משמרות בשבוע הקודם להעתקה' : 'No shifts found in the previous week to copy', 'warning');
        return 0;
      }

      const working = [...workspace.shifts];
      const added = [];
      let skipped = 0;

      for (const s of sourceShifts) {
        const targetDate = format(addDays(parseISO(s.date), 7), 'yyyy-MM-dd');
        const candidate = {
          ...s,
          id: `copy-${targetDate}-${s.employeeId}-${Math.random().toString(36).slice(2, 6)}`,
          date: targetDate,
          status: 'scheduled',
          actualHours: null,
        };
        const conflicts = detectShiftConflicts(
          candidate,
          working,
          workspace.employees,
          workspace.requests,
          workspace.laborRules
        );
        if (conflicts.some((c) => c.severity === 'error')) {
          skipped++;
          continue;
        }
        working.push(candidate);
        added.push(candidate);
      }

      if (added.length) {
        setWorkspace((prev) => ({ ...prev, shifts: [...prev.shifts, ...added] }));
      }
      notify(
        lang === 'he'
          ? `הועתקו ${added.length} משמרות מהשבוע הקודם${skipped ? ` (${skipped} דולגו עקב חפיפה)` : ''}`
          : `Copied ${added.length} shifts from previous week${skipped ? ` (${skipped} skipped due to conflicts)` : ''}`,
        added.length ? 'success' : 'warning'
      );
      return added.length;
    },
    [workspace, lang, notify]
  );

  // --- Shift Swaps & Time-Off Requests ---
  const addRequest = useCallback(
    (req) => {
      const next = {
        ...req,
        id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({ ...prev, requests: [next, ...prev.requests] }));
      notify(lang === 'he' ? 'הבקשה נשלחה לאישור מנהל' : 'Request submitted for manager review', 'success');
    },
    [lang, notify]
  );

  const approveRequest = useCallback(
    (reqId) => {
      setWorkspace((prev) => {
        const req = prev.requests.find((r) => r.id === reqId);
        if (!req || req.status !== 'pending') return prev;
        let nextShifts = prev.shifts;
        if (req.type === 'swap' && req.shiftId && req.targetEmployeeId) {
          const targetEmp = prev.employees.find((e) => e.id === req.targetEmployeeId);
          nextShifts = prev.shifts.map((s) =>
            s.id === req.shiftId
              ? {
                  ...s,
                  employeeId: req.targetEmployeeId,
                  department: targetEmp?.department || s.department,
                  notes: `${s.notes ? `${s.notes} · ` : ''}Swapped via request ${req.id}`,
                }
              : s
          );
        }
        return {
          ...prev,
          shifts: nextShifts,
          requests: prev.requests.map((r) => (r.id === reqId ? { ...r, status: 'approved' } : r)),
        };
      });
      notify(
        lang === 'he' ? 'הבקשה אושרה והלו"ז עודכן אוטומטית' : 'Request approved and schedule updated automatically',
        'success'
      );
    },
    [lang, notify]
  );

  const declineRequest = useCallback(
    (reqId) => {
      setWorkspace((prev) => ({
        ...prev,
        requests: prev.requests.map((r) => (r.id === reqId ? { ...r, status: 'declined' } : r)),
      }));
      notify(lang === 'he' ? 'הבקשה נדחתה' : 'Request declined', 'info');
    },
    [lang, notify]
  );

  // --- Settings & Automations ---
  const updateShiftTemplates = useCallback(
    (templates) => {
      setWorkspace((prev) => ({ ...prev, shiftTemplates: templates }));
      notify(lang === 'he' ? 'תבניות המשמרות ויעדי הכיסוי עודכנו' : 'Shift templates & coverage targets saved', 'success');
    },
    [lang, notify]
  );

  const updateLaborRules = useCallback(
    (rules) => {
      setWorkspace((prev) => ({ ...prev, laborRules: { ...prev.laborRules, ...rules } }));
      notify(lang === 'he' ? 'חוקי העבודה והשכר עודכנו' : 'Labor compliance & payroll rules saved', 'success');
    },
    [lang, notify]
  );

  const saveReportAutomation = useCallback(
    (automation) => {
      setWorkspace((prev) => {
        const exists = prev.reportAutomations.some((a) => a.id === automation.id);
        const list = exists
          ? prev.reportAutomations.map((a) => (a.id === automation.id ? automation : a))
          : [{ ...automation, id: `auto-rep-${Date.now()}`, lastRunAt: null }, ...prev.reportAutomations];
        return { ...prev, reportAutomations: list };
      });
      notify(lang === 'he' ? 'תזמון הדוח נשמר' : 'Scheduled report rule saved', 'success');
    },
    [lang, notify]
  );

  const deleteReportAutomation = useCallback(
    (id) => {
      setWorkspace((prev) => ({
        ...prev,
        reportAutomations: prev.reportAutomations.filter((a) => a.id !== id),
      }));
      notify(lang === 'he' ? 'תזמון הדוח הוסר' : 'Scheduled report removed', 'info');
    },
    [lang, notify]
  );

  // --- Workspace Reset / Backup ---
  const resetToDemo = useCallback(() => {
    setWorkspace(createFreshSeedWorkspace());
    setSelectedDate(new Date());
    notify(lang === 'he' ? 'סביבת ההדגמה אופסה לנתוני ברירת המחדל' : 'Demo dataset restored', 'success');
  }, [lang, notify]);

  const clearWorkspace = useCallback(() => {
    setWorkspace({
      version: 2,
      employees: [],
      shifts: [],
      requests: [],
      shiftTemplates: DEFAULT_SHIFT_TEMPLATES,
      laborRules: DEFAULT_LABOR_RULES,
      reportAutomations: [],
    });
    notify(lang === 'he' ? 'סביבת העבודה רוקנה' : 'Workspace cleared', 'info');
  }, [lang, notify]);

  const importFullBackup = useCallback(
    (parsed) => {
      if (!parsed || !Array.isArray(parsed.employees) || !Array.isArray(parsed.shifts)) {
        throw new Error('Invalid VS Shifts backup JSON file.');
      }
      setWorkspace({
        version: 2,
        employees: parsed.employees,
        shifts: parsed.shifts,
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
        shiftTemplates:
          Array.isArray(parsed.shiftTemplates) && parsed.shiftTemplates.length
            ? parsed.shiftTemplates
            : DEFAULT_SHIFT_TEMPLATES,
        laborRules: { ...DEFAULT_LABOR_RULES, ...(parsed.laborRules || {}) },
        reportAutomations: Array.isArray(parsed.reportAutomations) ? parsed.reportAutomations : [],
      });
      notify(lang === 'he' ? 'הגיבוי שוחזר בהצלחה' : 'Workspace backup restored', 'success');
    },
    [lang, notify]
  );

  const value = {
    employees: workspace.employees,
    shifts: workspace.shifts,
    requests: workspace.requests,
    shiftTemplates: workspace.shiftTemplates,
    laborRules: workspace.laborRules,
    reportAutomations: workspace.reportAutomations,
    workspace,
    viewMode,
    setViewMode,
    selectedDate,
    setSelectedDate,
    lang,
    setLang,
    toasts,
    notify,
    dismissToast,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    importEmployeesBulk,
    addShift,
    updateShift,
    deleteShift,
    runAutoSchedule,
    copyPreviousWeek,
    addRequest,
    approveRequest,
    declineRequest,
    updateShiftTemplates,
    updateLaborRules,
    saveReportAutomation,
    deleteReportAutomation,
    resetToDemo,
    clearWorkspace,
    importFullBackup,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export default AppProvider;
