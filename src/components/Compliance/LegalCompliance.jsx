import React, { useEffect, useRef } from 'react';

export function exportBrowserDataJson() {
  const dump = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    try {
      dump[key] = JSON.parse(localStorage.getItem(key) || 'null');
    } catch {
      dump[key] = localStorage.getItem(key);
    }
  }
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), controller: 'Aviv Ashkenazi (avivashke95@gmail.com)', data: dump }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vs-shifts-export-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function clearAllBrowserPii() {
  localStorage.clear();
  window.location.reload();
}

export default function LegalComplianceModal({ tab, onTabChange, onClose, lang = 'he' }) {
  const isHe = lang === 'he';
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!tab) return;
    const prev = document.activeElement;
    const focusables = dialogRef.current?.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
    focusables?.[0]?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [tab, onClose]);

  if (!tab) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vss-legal-title"
        dir={isHe ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-800 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="vss-legal-title" className="text-lg font-bold text-slate-900">
            {isHe ? 'פרטיות עובדים, אבטחת מידע והצהרת נגישות' : 'Employee Privacy, Security & Accessibility'}
          </h2>
          <button
            type="button"
            aria-label={isHe ? 'סגור חלון' : 'Close dialog'}
            onClick={onClose}
            className="rounded px-2.5 py-1 text-slate-600 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2" role="tablist">
          {[
            ['a11y', isHe ? 'הצהרת נגישות (ת"י 5568)' : 'Accessibility (IS 5568)'],
            ['privacy', isHe ? 'פרטיות עובדים (תיקון 13)' : 'Employee Privacy (Amendment 13)'],
            ['terms', isHe ? 'תנאי שימוש ודיווחים' : 'Terms & Scheduling'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => onTabChange(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === id ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'a11y' && (
          <div className="space-y-2 leading-relaxed">
            <h3 className="font-bold text-slate-900">ת&quot;י 5568 · WCAG 2.1 Level AA</h3>
            <p>
              מערכת <strong>VS_Shifts</strong> הותאמה לדרישות תקן ישראלי ת&quot;י 5568 ותקנות שוויון זכויות לאנשים עם מוגבלות (רמה AA),
              לרבות קישור דילוג לתוכן, תמיכה מלאה בעברית וכיווניות RTL, ווידג׳ט נגישות (<code>Alt+A</code>) ונגישות טפסים ומודלים.
            </p>
            <p>
              <strong>רכז הנגישות:</strong> אביב אשכנזי · <a href="mailto:avivashke95@gmail.com" className="text-blue-800 underline">avivashke95@gmail.com</a>
              <br />
              <span className="text-xs text-slate-600">עדכון אחרון: 04.12.2026</span>
            </p>
          </div>
        )}

        {tab === 'privacy' && (
          <div className="space-y-3 leading-relaxed">
            <h3 className="font-bold text-slate-900">פרטיות מאגרי עובדים — חוק הגנת הפרטיות (תיקון 13, 2025)</h3>
            <p>
              <strong>בעל השליטה / רכז פרטיות:</strong> אביב אשכנזי (<code>avivashke95@gmail.com</code>).
            </p>
            <ul className="list-disc ps-5 space-y-1">
              <li><strong>סעיף 11 (מטרת האיסוף):</strong> נתוני עובדים (שם, מזהה עובד, דוא&quot;ל, טלפון, תפקיד ומשמרות) נשמרים לצורכי סידור עבודה, דיווחי נוכחות ותקשורת ארגונית פנימית בלבד.</li>
              <li><strong>אבטחת מידע (תקנות אבטחת מידע, התשע&quot;ז–2017):</strong> גישה ל-API של הדוחות וההגדרות מוגנת באסימון מורשה, וייצוא גיליונות מנטרל הזרקת נוסחאות מסוכנת (CSV/Excel Injection).</li>
              <li><strong>זכויות עיון ומחיקה (סעיפים 13–14):</strong> באפשרותך לייצא או למחוק את כל נתוני העובדים השמורים בדפדפן באופן מיידי:</li>
            </ul>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={exportBrowserDataJson}
                className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                ייצוא כל נתוני המערכת המקומיים (JSON)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('למחוק לצמיתות את כל נתוני העובדים והמשמרות מהדפדפן?')) {
                    clearAllBrowserPii();
                  }
                }}
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
              >
                מחיקת כל נתוני העובדים מהדפדפן
              </button>
            </div>
          </div>
        )}

        {tab === 'terms' && (
          <div className="space-y-2 leading-relaxed">
            <h3 className="font-bold text-slate-900">תנאי שימוש ודיווחי מייל מתוזמנים</h3>
            <p>
              שליחת דוחות תקופתיים במייל מתבצעת אך ורק לנמענים מורשים בארגון, בצירוף מנגנון הסרה לפי סעיף 30א לחוק התקשורת.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
