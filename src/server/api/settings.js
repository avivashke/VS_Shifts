import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ALLOWED_SETTING_KEYS = [
  'companyName',
  'timezone',
  'workWeekStart',
  'defaultShiftHours',
  'overtimeThresholdHours',
  'reportFrequency',
  'language',
];

function sanitizeSettingsPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid settings payload');
  }
  const clean = {};
  for (const key of ALLOWED_SETTING_KEYS) {
    if (Object.prototype.hasOwnProperty.call(data, key) && data[key] !== undefined) {
      clean[key] = data[key];
    }
  }
  return clean;
}

export const getSettings = async () => {
  try {
    const settings = await prisma.settings.findFirst();
    return settings || {};
  } catch (error) {
    console.error('Failed to fetch settings:', error?.message || error);
    throw new Error('Failed to fetch settings');
  }
};

export const updateSettings = async (data, expectedToken) => {
  const configured = process.env.API_SECRET_TOKEN;
  if (configured && expectedToken !== configured) {
    throw new Error('Unauthorized');
  }
  const cleanData = sanitizeSettingsPayload(data);
  try {
    const settings = await prisma.settings.upsert({
      where: { id: 'default' },
      update: cleanData,
      create: { id: 'default', ...cleanData },
    });
    return settings;
  } catch (error) {
    console.error('Failed to update settings:', error?.message || error);
    throw new Error('Failed to update settings');
  }
};