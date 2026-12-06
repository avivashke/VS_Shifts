import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Calendar,
  Users,
  ArrowLeftRight,
  BarChart3,
  Settings,
  Globe,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  ShieldCheck,
} from 'lucide-react';
import Logo from '../assets/voicespin_logo2.png';
import { useApp } from '../context/AppContext';
import { useT } from '../i18n/translations';
import AccessibilityWidget from '../components/Compliance/AccessibilityWidget';
import LegalComplianceModal from '../components/Compliance/LegalCompliance';

export default function RootLayout() {
  const { lang, setLang, requests, employees, toasts, dismissToast } = useApp();
  const t = useT(lang);
  const isHe = lang === 'he';
  const [legalTab, setLegalTab] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  const navItems = [
    { to: '/', label: t.navSchedule, icon: Calendar, end: true },
    { to: '/employees', label: t.navEmployees, icon: Users, badge: employees.length },
    {
      to: '/requests',
      label: t.navRequests,
      icon: ArrowLeftRight,
      badge: pendingCount > 0 ? pendingCount : null,
      badgeAlert: pendingCount > 0,
    },
    { to: '/reports', label: t.navReports, icon: BarChart3 },
    { to: '/settings', label: t.navSettings, icon: Settings },
  ];

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="border-b border-slate-800/90 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <img src={Logo} alt="VoiceSpin" className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-white">VS Shifts</div>
            <div className="truncate text-[11px] font-medium text-sky-400">{t.brandSub}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setLang((cur) => (cur === 'he' ? 'en' : 'he'))}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-sky-500/60 hover:bg-slate-800"
        >
          <Globe className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          <span>{t.switchLang}</span>
        </button>
      </div>

      <nav aria-label={isHe ? 'ניווט ראשי' : 'Primary navigation'} className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {item.badge != null && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    item.badgeAlert ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/90 p-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isHe ? 'מנוע חוקי עבודה פעיל' : 'Labor Engine Active'}</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            {isHe
              ? 'זיהוי חפיפות, מנוחה מינימלית, שעות נוספות וייצוא מוגן מהזרקת נוסחאות.'
              : 'Real-time overlap, min-rest, overtime & CSV formula-injection protection.'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900" dir={isHe ? 'rtl' : 'ltr'}>
      <a href="#main-content" className="skip-link">
        {isHe ? 'דלג לתוכן הראשי' : 'Skip to main content'}
      </a>

      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-e border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[82vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t.close}
              className="absolute end-3 top-3 z-20 rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-extrabold tracking-tight text-slate-900">VS Shifts</span>
          </div>
          <button
            type="button"
            onClick={() => setLang((cur) => (cur === 'he' ? 'en' : 'he'))}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
          >
            {t.switchLang}
          </button>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>

        <footer className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-600">
          <span>VS Shifts v2.0 · © Aviv Ashkenazi (avivashke95@gmail.com)</span>
          <div className="flex flex-wrap gap-4">
            <button type="button" onClick={() => setLegalTab('a11y')} className="underline hover:text-blue-700">
              {isHe ? 'הצהרת נגישות (ת"י 5568)' : 'Accessibility (IS 5568)'}
            </button>
            <button type="button" onClick={() => setLegalTab('privacy')} className="underline hover:text-blue-700">
              {isHe ? 'פרטיות עובדים (תיקון 13)' : 'Employee Privacy (Amendment 13)'}
            </button>
            <button type="button" onClick={() => setLegalTab('terms')} className="underline hover:text-blue-700">
              {isHe ? 'תנאי שימוש' : 'Terms'}
            </button>
          </div>
        </footer>
      </div>

      {/* Live Toast Notifications */}
      <div
        aria-live="polite"
        className="no-print fixed bottom-16 end-4 z-50 flex w-80 max-w-[90vw] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-medium shadow-lg ${
              toast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : toast.tone === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-950'
                  : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : toast.tone === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            )}
            <span className="flex-1 leading-relaxed">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label={t.close}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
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
