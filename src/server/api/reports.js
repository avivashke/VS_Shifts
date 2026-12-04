const crypto = require('node:crypto');
const express = require('express');
const router = express.Router();
const reportScheduler = require('../../../services/reportScheduler');

function requireApiToken(req, res, next) {
  const expected = process.env.API_SECRET_TOKEN || '';
  if (!expected) {
    return res.status(503).json({ error: 'API_SECRET_TOKEN is not configured' });
  }
  const auth = req.headers.authorization || '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

router.post('/schedule', requireApiToken, async (req, res) => {
  try {
    const schedules = req.body;
    reportScheduler.updateSchedules(schedules);
    res.json({ message: 'Report schedules updated successfully' });
  } catch (error) {
    res.status(400).json({ error: error?.message || 'Failed to update schedule' });
  }
});

module.exports = router;