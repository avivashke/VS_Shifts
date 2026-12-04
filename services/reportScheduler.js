const nodemailer = require('nodemailer');
const cron = require('node-cron');
const { format } = require('date-fns');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function filterAllowedRecipients(recipients) {
  const list = Array.isArray(recipients) ? recipients : [];
  const allowedDomains = (process.env.REPORT_ALLOWED_DOMAINS || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return list
    .map((e) => String(e || '').trim().toLowerCase())
    .filter((e) => {
      if (!EMAIL_RE.test(e)) return false;
      if (allowedDomains.length === 0) return true;
      const domain = e.split('@')[1];
      return allowedDomains.includes(domain);
    })
    .slice(0, 25);
}

class ReportScheduler {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || '127.0.0.1',
      port: Number(process.env.SMTP_PORT || 465),
      secure: true,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined
    });

    this.schedules = new Map();
  }

  async sendReport(type, recipients) {
    try {
      const safeRecipients = filterAllowedRecipients(recipients);
      if (safeRecipients.length === 0) {
        throw new Error('No permitted recipients configured for report delivery.');
      }
      const safeType = escapeHtml(type);
      const reportData = await this.generateReport(safeType);
      const unsubscribeContact = process.env.UNSUBSCRIBE_EMAIL || 'avivashke95@gmail.com';

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: safeRecipients.join(', '),
        subject: `${safeType.charAt(0).toUpperCase() + safeType.slice(1)} Shift Report - ${format(new Date(), 'PP')}`,
        headers: {
          'List-Unsubscribe': `<mailto:${unsubscribeContact}?subject=unsubscribe-vs-shifts>`,
        },
        html: `${reportData}<hr/><p style="font-size:12px;color:#555;">נשלח בהתאם להרשאת דיווח ארגוני (סעיף 30א לחוק התקשורת). להסרה מהתפוצה יש להשיב להודעה או לפנות ל-<a href="mailto:${escapeHtml(unsubscribeContact)}">${escapeHtml(unsubscribeContact)}</a>.</p>`
      });
    } catch (error) {
      console.error('Error sending scheduled report:', error?.message || 'Unknown error');
    }
  }

  async generateReport(type) {
    const safeType = escapeHtml(type);
    return `
      <h1>Shift Report</h1>
      <p>Report Type: ${safeType}</p>
      <p>Generated on: ${escapeHtml(new Date().toLocaleString())}</p>
    `;
  }

  scheduleReport(type, config) {
    if (this.schedules.has(type)) {
      this.schedules.get(type).destroy();
    }

    if (!config || !config.enabled) {
      return;
    }

    const [hoursRaw = '9', minutesRaw = '0'] = String(config.time || '09:00').split(':');
    const hours = Number.parseInt(hoursRaw, 10);
    const minutes = Number.parseInt(minutesRaw, 10);
    if (!Number.isInteger(hours) || hours < 0 || hours > 23 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
      throw new Error('Invalid schedule time');
    }

    let cronExpression = '';
    switch (type) {
      case 'daily':
        cronExpression = `${minutes} ${hours} * * *`;
        break;
      case 'weekly': {
        const dayNum = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
          .indexOf(config.day);
        if (dayNum < 0) throw new Error('Invalid weekday');
        cronExpression = `${minutes} ${hours} * * ${dayNum}`;
        break;
      }
      case 'monthly': {
        const day = Number.parseInt(String(config.day), 10);
        if (!Number.isInteger(day) || day < 1 || day > 28) throw new Error('Invalid month day');
        cronExpression = `${minutes} ${hours} ${day} * *`;
        break;
      }
      default:
        throw new Error('Unsupported report schedule type');
    }

    if (!cron.validate(cronExpression)) {
      throw new Error('Invalid cron expression');
    }

    const job = cron.schedule(cronExpression, () => {
      void this.sendReport(type, config.emails);
    });

    this.schedules.set(type, job);
  }

  updateSchedules(schedules) {
    if (!schedules || typeof schedules !== 'object' || Array.isArray(schedules)) {
      throw new Error('Invalid schedules payload');
    }
    Object.entries(schedules).forEach(([type, config]) => {
      this.scheduleReport(type, config);
    });
  }
}

module.exports = new ReportScheduler();