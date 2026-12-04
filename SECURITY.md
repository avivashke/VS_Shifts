# Security Policy

## Reporting a Vulnerability
Please report security or employee-privacy vulnerabilities in **VS_Shifts** responsibly to **Aviv Ashkenazi** at **avivashke95@gmail.com**.

- **Contact:** `avivashke95@gmail.com`
- **Preferred Languages:** Hebrew (`he`), English (`en`)
- **Initial Acknowledgement:** Within 72 hours.

## Security & Privacy Controls
- Spreadsheet/CSV exports neutralize formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
- File imports validate extensions, MIME/magic bytes, 5 MB max file size, 2,000 max rows, and reject prototype pollution keys.
- Backend API routes require constant-time bearer auth (`API_SECRET_TOKEN`), allowlisted settings fields, and cron/SMTP recipient validation.
- Security headers (`CSP`, `HSTS`, `XFO`, `nosniff`, `Referrer-Policy`) defined in `public/_headers`.
