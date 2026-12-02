# VS Shifts — Employee Shift Scheduling & Automated Reporting Platform

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MySQL](https://img.shields.io/badge/MySQL-Sequelize%20%2B%20Prisma-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](./LICENSE)

A full-stack workforce shift scheduling and analytics web application originally built to streamline technical support team operations. Combines interactive shift calendars, employee management, automated scheduled email reports, Excel/CSV import-export, and shift comparison analytics.

---

## Key Features

- **Interactive Shift Scheduling:** Manage team coverage across weekly, monthly, and yearly schedule views (`src/pages/Schedule.jsx`) with validation and automatic persistence.
- **Employee Directory & Availability:** Centralized employee management (`src/pages/Employees.jsx`) with role/shift preferences and configuration settings.
- **Analytics & Shift Comparison Reports:** Interactive charts built with **Recharts**, shift-vs-actual comparison services (`services/shiftComparisonService.js`), and exportable reports (`src/pages/Reports.jsx`).
- **Automated Scheduled Reporting:** Background `node-cron` scheduler (`services/reportScheduler.js`) paired with `nodemailer` and Google APIs integration to generate and email recurring operational reports.
- **Excel & CSV Import/Export:** Built-in spreadsheet parsing and workbook generation using `xlsx`, `papaparse`, and `file-saver` (`src/utils/excelUtils.js`, `src/utils/fileParser.js`).
- **Google OAuth Integration:** Sign-in and Google workspace integration via `@react-oauth/google` and `googleapis`.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 5, React Router 6, Tailwind CSS, Headless UI, Lucide Icons, Recharts, `date-fns` |
| Backend & Automation | Node.js services, `node-cron`, `nodemailer`, Google APIs |
| Database & ORM | MySQL (`mysql2`), Sequelize models (`models/`), Prisma schema (`prisma/schema.prisma`) |
| Data I/O | `xlsx` (SheetJS), `papaparse`, `file-saver` |

---

## Project Structure

```text
├── config/config.js             # Sequelize environment-based MySQL configuration
├── models/                      # Database models (ShiftSettings, reportSettings)
├── prisma/schema.prisma         # Prisma relational schema
├── services/
│   ├── reportScheduler.js       # Cron-based automated report delivery
│   ├── reportService.js         # Report compilation & email dispatch
│   └── shiftComparisonService.js# Shift coverage & variance analytics
└── src/
    ├── components/              # Employees, Schedule, Reports, Settings UI modules
    ├── context/AppContext.jsx   # Global application state
    ├── pages/                   # Route views (Schedule, Employees, Reports, Settings)
    ├── server/                  # API handlers & database connector
    └── utils/                   # Excel/CSV parsers, validation, error boundary
```

---

## Local Development

```bash
git clone https://github.com/avivashke/VS_Shifts.git
cd VS_Shifts
npm install
cp .env.example .env             # Fill in local MySQL & optional OAuth/SMTP credentials
npm run dev
```

### Build for Production

```bash
npm run build
npm run preview
```

---

## Environment Variables

See [`.env.example`](./.env.example) for required database and optional email/Google OAuth variables (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_NAME_TEST`).

---

## License

This project is licensed under the [MIT License](./LICENSE).
