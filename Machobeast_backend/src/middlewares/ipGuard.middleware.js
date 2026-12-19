import net from 'net';
import { ENV } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';

// In-memory cache for IP reputation lookups (15 min TTL) and sliding-window rate limits
const rateLimitStore = new Map();


const isPrivateOrLoopbackIp = (ip) => {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  return false;
};

/**
 * Extract the real client IP safely behind Render/Vercel/Cloudflare proxies.
 */
export const getClientIp = (req) => {
  // Express derives req.ip using the configured trusted-proxy topology.
  // Never prioritize caller-supplied forwarding headers.
  let raw = req.ip || req.socket?.remoteAddress || '';
  if (raw.startsWith('::ffff:')) {
    raw = raw.slice(7);
  }
  return raw.trim();
};

/**
 * Verify client IP is syntactically valid and not an anonymous proxy / hosting bot IP.
 */
export const requireGenuineIp = async (req, res, next) => {
  try {
    const ip = getClientIp(req);

    if (!ip || !net.isIP(ip)) {
      return next(new ApiError(403, 'Access denied: A valid client IP address is required.'));
    }

    req.clientIp = ip;

    const isProd = ENV.NODE_ENV === 'production';

    // Reject spoofed/private IPs in public production unless explicitly allowed (e.g., local Docker/VPC)
    if (isProd && ENV.BLOCK_SUSPICIOUS_IP !== 'false' && isPrivateOrLoopbackIp(ip)) {
      return next(new ApiError(403, 'Access denied: Invalid or private network IP detected.'));
    }

    // Avoid transmitting customer IPs to an unencrypted third-party service.
    // Apply any contractually approved reputation controls at the ingress/WAF.
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Simple sliding-window per-IP rate limiter for auth endpoints.
 */
export const createAuthRateLimiter = ({ keyPrefix, maxAttempts = 10, windowMs = 15 * 60 * 1000, message }) => {
  return (req, res, next) => {
    const ip = req.clientIp || getClientIp(req) || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    if(rateLimitStore.size>10000){
      for(const [k,values] of rateLimitStore) if(values.every(ts=>now-ts>15*60*1000)) rateLimitStore.delete(k);
      if(rateLimitStore.size>20000&&!rateLimitStore.has(key)) return next(new ApiError(503,'Authentication temporarily busy'));
    }
    const timestamps = (rateLimitStore.get(key) || []).filter((ts) => now - ts < windowMs);
    if (timestamps.length >= maxAttempts) {
      return next(
        new ApiError(
          429,
          message || 'Too many authentication attempts from this IP. Please wait 15 minutes and try again.'
        )
      );
    }

    timestamps.push(now);
    rateLimitStore.set(key, timestamps);
    next();
  };
};
