import React, { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Calendar, Users, BarChart2, Settings } from 'lucide-react';
import Logo from '../assets/voicespin_logo2.png';
import AccessibilityWidget from '../components/Compliance/AccessibilityWidget';
import LegalComplianceModal from '../components/Compliance/LegalCompliance';

function RootLayout() {
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('vs_shifts_lang') || 'he';
    } catch {
      return 'he';
    }
  });
  const [legalTab, setLegalTab] = useState(null);
  const isHe = lang === 'he';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isHe ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('vs_shifts_lang', lang);
    } catch {}
  }, [lang, isHe]);

  return (
    <div className="min-h-screen flex bg-gray-100" dir={isHe ? 'rtl' : 'ltr'}>
      <a href="#main-content" className="skip-link">
        {isHe ? 'דלג לתוכן הראשי' : 'Skip to main content'}
      </a>
      <aside className="w-64 bg-white shadow-md flex flex-col">
        <div className="p-4 border-b flex flex-col items-center gap-3">
          <img
            src={Logo}
            alt="VoiceSpin"
            className="h-16 w-auto object-contain"
          />
          <button
            type="button"
            onClick={() => setLang((cur) => (cur === 'he' ? 'en' : 'he'))}
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            {isHe ? 'Switch to English' : 'החלף לעברית'}
          </button>
        </div>

        <nav aria-label={isHe ? 'ניווט ראשי' : 'Primary navigation'} className="mt-6 flex-1">
          <Link
            to="/"
            className="flex items-center gap-3 px-6 py-3 text-gray-800 hover:bg-gray-100"
          >
            <Calendar className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{isHe ? 'סידור משמרות' : 'Schedule'}</span>
          </Link>
          <Link
            to="/employees"
            className="flex items-center gap-3 px-6 py-3 text-gray-800 hover:bg-gray-100"
          >
            <Users className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{isHe ? 'עובדים' : 'Employees'}</span>
          </Link>
          <Link
            to="/reports"
            className="flex items-center gap-3 px-6 py-3 text-gray-800 hover:bg-gray-100"
          >
            <BarChart2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{isHe ? 'דוחות' : 'Reports'}</span>
          </Link>
          <Link
            to="/settings"
            className="flex items-center gap-3 px-6 py-3 text-gray-800 hover:bg-gray-100"
          >
            <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{isHe ? 'הגדרות' : 'Settings'}</span>
          </Link>
        </nav>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <main id="main-content" tabIndex={-1} className="flex-1 p-8">
          <Outlet />
        </main>
        <footer className="border-t border-slate-200 bg-white px-8 py-4 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-3">
          <span>VS Shifts · © אביב אשכנזי (avivashke95@gmail.com)</span>
          <div className="flex flex-wrap gap-4">
            <button type="button" onClick={() => setLegalTab('a11y')} className="underline hover:text-blue-800">
              {isHe ? 'הצהרת נגישות (ת"י 5568)' : 'Accessibility (IS 5568)'}
            </button>
            <button type="button" onClick={() => setLegalTab('privacy')} className="underline hover:text-blue-800">
              {isHe ? 'פרטיות עובדים וייצוא/מחיקה (תיקון 13)' : 'Employee Privacy (Amendment 13)'}
            </button>
            <button type="button" onClick={() => setLegalTab('terms')} className="underline hover:text-blue-800">
              {isHe ? 'תנאי שימוש' : 'Terms'}
            </button>
          </div>
        </footer>
      </div>

      <AccessibilityWidget lang={lang} onOpenStatement={() => setLegalTab('a11y')} />
      <LegalComplianceModal
        tab={legalTab}
        onTabChange={setLegalTab}
        onClose={() => setLegalTab(null)}
        lang={lang}
      />
    </div>
  );
}

export default RootLayout;