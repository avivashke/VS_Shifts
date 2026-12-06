import React, { useRef, useState } from 'react';
import { Save, RotateCcw, Download, Upload, Trash2, ShieldCheck, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useT } from '../i18n/translations';

const CURRENCIES = [
  { code: 'ILS', symbol: '₪' },
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
];

export default function Settings() {
  const {
    shiftTemplates,
    laborRules,
    workspace,
    updateShiftTemplates,
    updateLaborRules,
    resetToDemo,
    clearWorkspace,
    importFullBackup,
    notify,
    lang,
  } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';

  const [templatesDraft, setTemplatesDraft] = useState(shiftTemplates);
  const [rulesDraft, setRulesDraft] = useState(laborRules);
  const backupInputRef = useRef(null);

  const handleTemplateChange = (idx, field, value) => {
    setTemplatesDraft((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, [field]: field === 'minStaff' ? Number(value) : value } : item
      )
    );
  };

  const exportBackup = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), ...workspace }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vs-shifts-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(isHe ? 'קובץ גיבוי JSON ירד למחשב' : 'Workspace JSON backup downloaded', 'success');
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      importFullBackup(parsed);
    } catch (err) {
      notify(err.message || 'Invalid backup file', 'warning');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {isHe ? 'הגדרות משמרות, חוקי עבודה ונתונים' : 'Shift Templates, Labor Policy & Workspace'}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          {isHe
            ? 'כל שינוי ביעדי הכיסוי או בחוקי המנוחה/שעות נוספות משפיע מיד על לוח המשמרות, ה-Auto-Scheduler ודוחות השכר'
            : 'Changes to coverage targets and labor compliance rules immediately apply to the schedule, Auto-Scheduler, and payroll reports'}
        </p>
      </div>

      {/* Shift Templates & Coverage Targets */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-sky-600" />
            <h2 className="text-base font-bold text-slate-900">
              {isHe ? 'תבניות משמרות ויעדי כיסוי יומיים' : 'Shift Templates & Minimum Coverage Targets'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => updateShiftTemplates(templatesDraft)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" />
            {t.save}
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {templatesDraft.map((tpl, idx) => (
            <div key={tpl.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: tpl.color }} />
                <span className="text-sm font-bold text-slate-900">
                  {isHe ? tpl.nameHe : tpl.name}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {isHe ? 'התחלה' : 'Start'}
                  </label>
                  <input
                    type="time"
                    value={tpl.startTime}
                    onChange={(e) => handleTemplateChange(idx, 'startTime', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {isHe ? 'סיום' : 'End'}
                  </label>
                  <input
                    type="time"
                    value={tpl.endTime}
                    onChange={(e) => handleTemplateChange(idx, 'endTime', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {isHe ? 'מינ׳ עובדים' : 'Min Staff'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={tpl.minStaff}
                    onChange={(e) => handleTemplateChange(idx, 'minStaff', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Labor Compliance & Payroll Rules */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">
              {isHe ? 'חוקי עבודה, מנוחה ושעות נוספות' : 'Labor Compliance & Overtime Policy'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => updateLaborRules(rulesDraft)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" />
            {t.save}
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isHe ? 'תקן שעות שבועיות (לפני שעות נוספות)' : 'Standard Weekly Hours Cap'}
            </label>
            <input
              type="number"
              min="20"
              max="60"
              value={rulesDraft.standardWeeklyHours}
              onChange={(e) => setRulesDraft({ ...rulesDraft, standardWeeklyHours: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isHe ? 'מינימום שעות מנוחה בין משמרות' : 'Minimum Rest Between Shifts (h)'}
            </label>
            <input
              type="number"
              min="4"
              max="16"
              value={rulesDraft.minRestHours}
              onChange={(e) => setRulesDraft({ ...rulesDraft, minRestHours: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isHe ? 'מקסימום ימי עבודה רצופים' : 'Max Consecutive Work Days'}
            </label>
            <input
              type="number"
              min="3"
              max="7"
              value={rulesDraft.maxConsecutiveDays}
              onChange={(e) => setRulesDraft({ ...rulesDraft, maxConsecutiveDays: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isHe ? 'מכפיל שעות נוספות דרגה 1' : 'Overtime Tier 1 Multiplier'}
            </label>
            <input
              type="number"
              step="0.05"
              min="1"
              max="3"
              value={rulesDraft.overtimeTier1Rate}
              onChange={(e) => setRulesDraft({ ...rulesDraft, overtimeTier1Rate: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isHe ? 'מכפיל שעות נוספות דרגה 2' : 'Overtime Tier 2 Multiplier'}
            </label>
            <input
              type="number"
              step="0.05"
              min="1"
              max="3"
              value={rulesDraft.overtimeTier2Rate}
              onChange={(e) => setRulesDraft({ ...rulesDraft, overtimeTier2Rate: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isHe ? 'מטבע שכר' : 'Payroll Currency'}
            </label>
            <select
              value={rulesDraft.currency}
              onChange={(e) => {
                const chosen = CURRENCIES.find((c) => c.code === e.target.value) || CURRENCIES[0];
                setRulesDraft({ ...rulesDraft, currency: chosen.code, currencySymbol: chosen.symbol });
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Workspace Data Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">
          {isHe ? 'ניהול נתונים, גיבוי ואיפוס הדגמה' : 'Workspace Backup, Restore & Demo Controls'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {isHe
            ? 'הנתונים נשמרים מקומית בדפדפן. ניתן לייצא גיבוי JSON מלא, לשחזר, או לאפס לנתוני הדגמה.'
            : 'All workspace state persists locally in your browser. Export or restore a full JSON snapshot at any time.'}
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            {isHe ? 'ייצוא גיבוי JSON' : 'Export JSON Backup'}
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {isHe ? 'שחזור מגיבוי JSON' : 'Restore JSON Backup'}
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              resetToDemo();
              setTemplatesDraft(shiftTemplates);
              setRulesDraft(laborRules);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isHe ? 'איפוס לנתוני הדגמה' : 'Reset Demo Dataset'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(isHe ? 'לרוקן את כל העובדים והמשמרות?' : 'Clear all employees, shifts, and requests?')) {
                clearWorkspace();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {isHe ? 'התחל סביבה ריקה' : 'Start Blank Workspace'}
          </button>
        </div>
      </section>
    </div>
  );
}
