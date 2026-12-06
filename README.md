# VS Shifts — Workforce Operations, Compliance & Shift Intelligence Platform

[![Live App](https://img.shields.io/badge/Live%20App-vs--shifts.workers.dev-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://vs-shifts.avivashke95.workers.dev)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Recharts](https://img.shields.io/badge/Analytics-Recharts-22B5BF?style=flat-square)](https://recharts.org/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](./LICENSE)

**Live Demo:** [vs-shifts.avivashke95.workers.dev](https://vs-shifts.avivashke95.workers.dev)

**VS Shifts** is a production-ready bilingual (**English LTR / Hebrew RTL**) workforce scheduling, labor-law compliance, shift-swap workflow, and payroll analytics platform—originally built for 24/7 technical support and NOC shift operations and engineered to run edge-fast on **Cloudflare Workers Static Assets**.

---

## Key Capabilities

- **Multi-Horizon Shift Board (`Week / Month / Year`)**
  - **Team Matrix View (`Employee × 7 Days`)** with weekly hour load bars, overtime badges, unavailable-day markers, approved PTO banners, and one-click cell scheduling.
  - **Coverage Grid View (`Shift Template × 7 Days`)** displaying Morning, Evening, Night, and On-Call Tier-3 blocks with live `assigned / target` SLA badges.
  - **Month Calendar & 12-Month Year Overview** with coverage SLA pills, shift counts, labor hours, and click-to-drill-down navigation.
- **Real-Time Labor Compliance & Conflict Engine (`src/utils/schedulingEngine.js`)**
  - Blocks double-booked overlapping shifts (including overnight spillover) and assignments during approved Time-Off (PTO).
  - Warns immediately on **minimum rest-period violations** (e.g., Night → Morning clopening), **weekly overtime threshold breaches**, **recurring unavailable days**, and **max consecutive work-day streaks**.
- **One-Click Smart Auto-Scheduler & Copy Previous Week**
  - Automatically fills uncovered Morning/Evening/Night/On-Call slots using fair-load balancing while strictly obeying unavailability, PTO, rest periods, role affinity, and weekly hour limits.
- **Shift Swaps & Time-Off Workflow (`/requests`)**
  - Submit and review Shift Swaps and PTO requests—approving a swap automatically reassigns the shift on the live schedule; approving PTO activates instant conflict protection.
- **Live Recharts Operations Analytics & 3-Sheet Payroll Excel Export (`/reports`)**
  - 100% live metrics computed from actual schedule & attendance records: Scheduled vs. Actual Hours variance, Attendance Rate, Coverage SLA %, Regular vs. **1.25x / 1.5x Overtime**, and Estimated Labor Cost.
  - Interactive **Recharts** charts (Grouped BarChart, Composed Area/Line SLA Trend, Shift Mix Donut) + 3-sheet Excel Payroll Workbook (`.xlsx`) + Automated Report Digest scheduler & preview.
- **Hardened Excel/CSV Bulk I/O & Compliance**
  - Supports `.xlsx` (with magic-byte validation) and `.csv` bulk employee import with live preview, downloadable template, prototype-pollution guards, and **CSV/Excel formula-injection neutralization** (`=`, `+`, `-`, `@`).
  - Full **IS 5568 / WCAG 2.1 AA Accessibility Widget (`Alt+A`)**, **Israeli Privacy Law (Amendment 13)** export/wipe controls, and strict CSP headers (`public/_headers`).

---

## Architecture & Project Structure

```text
VS_Shifts/
├── public/
│   ├── _headers                           # Strict CSP, HSTS, X-Frame-Options, COOP/CORP headers
│   ├── .well-known/security.txt           # Responsible disclosure metadata
│   └── favicon.svg
├── src/
│   ├── context/AppContext.jsx             # Unified local-first workspace state, CRUD & toast engine
│   ├── data/seedData.js                   # Dynamic 3-week 24/7 Support & NOC operations seed generator
│   ├── i18n/translations.js               # Complete English (LTR) & Hebrew (RTL) dictionary
│   ├── layouts/RootLayout.jsx             # Responsive SaaS sidebar, mobile drawer & compliance shell
│   ├── pages/
│   │   ├── Schedule.jsx                   # Command bar, live KPIs, filters, Auto-Scheduler & views
│   │   ├── Employees.jsx                  # Workforce directory, availability editor & Excel/CSV bulk import
│   │   ├── Requests.jsx                   # Shift Swap & Time-Off (PTO) approval workflow
│   │   ├── Reports.jsx                    # Live Recharts dashboards, payroll ledger & digest scheduler
│   │   └── Settings.jsx                   # Shift templates, labor compliance policy & JSON backup/restore
│   ├── components/
│   │   ├── Schedule/                      # WeeklyBoard, MonthCalendar, YearOverview, ShiftModal
│   │   └── Compliance/                    # AccessibilityWidget (IS 5568) & LegalCompliance (Amendment 13)
│   └── utils/
│       ├── schedulingEngine.js            # Conflict engine, SLA calculator, Auto-Scheduler & payroll math
│       ├── excelUtils.js                  # Hardened multi-sheet Excel/CSV export & validated import
│       └── __tests__/schedulingEngine.test.js # Vitest unit tests
├── wrangler.jsonc                         # Cloudflare Workers Static Assets deployment config
└── .github/workflows/ci.yml               # Automated test, build & secret-hygiene CI pipeline
```

---

## Local Development & Verification

```bash
npm install
npm run dev          # Start local Vite dev server
npm test             # Run Vitest unit tests (compliance engine, auto-scheduler, payroll, sanitizer)
npm run build        # Production build to ./dist
```

## Deploy to Cloudflare Workers

```bash
npm run cf:dry-run   # Verify static asset bundle packaging
npm run cf:deploy    # Build and deploy live to Cloudflare Workers
```

---

## Security & License

See [SECURITY.md](./SECURITY.md) for CSP, formula-injection sanitization, and privacy controls. Licensed under the [MIT License](./LICENSE).
