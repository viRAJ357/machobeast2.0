import dotenv from 'dotenv';
import crypto from 'node:crypto';
dotenv.config();

export const ENV = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  SERVER_URL: process.env.SERVER_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5000',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/machobeast',
  JWT_SECRET: process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex'),
  JWT_EXPIRE: process.env.JWT_EXPIRE || '7d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  // OAuth
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID || '',
  FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET || '',
  // Email / OTP Verification (Google Apps Script Webhook / HTTPS APIs / SMTP fallback)
  EMAIL_WEBHOOK_URL: process.env.EMAIL_WEBHOOK_URL || '',
  EMAIL_WEBHOOK_SECRET: process.env.EMAIL_WEBHOOK_SECRET || '',
  BREVO_API_KEY: process.env.BREVO_API_KEY || '',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  SMTP_HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
  SMTP_PORT: process.env.SMTP_PORT || '587',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || '',
  BLOCK_SUSPICIOUS_IP: process.env.BLOCK_SUSPICIOUS_IP || 'true',
  ENABLE_RECONCILE_WORKER: process.env.ENABLE_RECONCILE_WORKER === 'true',
  PENDING_ORDER_TTL_MINUTES: Math.max(5, Number(process.env.PENDING_ORDER_TTL_MINUTES || 30)),
  RECONCILE_INTERVAL_MS: Math.max(60_000, Number(process.env.RECONCILE_INTERVAL_MS || 15 * 60 * 1000)),
};

/**
 * Returns cookie security flags: enforces Secure+SameSite=None when running
 * in production over HTTPS origins, and falls back to Lax over local HTTP.
 */
export const getCookieSecurityOptions = (sameSiteWhenSecure = 'none') => {
  const isHttps =
    ENV.CLIENT_URL.startsWith('https://') || ENV.SERVER_URL.startsWith('https://');
  const secure = ENV.NODE_ENV === 'production' && isHttps;
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? sameSiteWhenSecure : 'lax',
  };
};

if (ENV.NODE_ENV === 'production') {
  for (const key of ['JWT_SECRET','MONGODB_URI','CLIENT_URL','SERVER_URL']) {
    if (!process.env[key] && !(key==='SERVER_URL' && process.env.RENDER_EXTERNAL_URL)) throw new Error('Missing production configuration: '+key);
  }
  if (ENV.JWT_SECRET.length < 32 || /machobeast_super_secret/.test(ENV.JWT_SECRET)) throw new Error('Set a strong unique JWT_SECRET');
}
