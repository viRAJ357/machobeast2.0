import express from 'express';
import crypto from 'node:crypto';
import { ENV } from '../config/env.js';
import passport from '../config/passport.js';
import {
  registerUser,
  verifyEmailOtp,
  resendEmailOtp,
  loginUser,
  logoutUser,
  getMeProfile,
  updateDeliveryLocation,
  oAuthCallback
} from '../controllers/auth.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { requireGenuineIp, createAuthRateLimiter } from '../middlewares/ipGuard.middleware.js';

const router = express.Router();

const registerLimiter = createAuthRateLimiter({
  keyPrefix: 'register',
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000,
  message: 'Too many registration attempts from this IP. Please wait 15 minutes.'
});

const loginLimiter = createAuthRateLimiter({
  keyPrefix: 'login',
  maxAttempts: 12,
  windowMs: 15 * 60 * 1000,
  message: 'Too many login attempts from this IP. Please wait 15 minutes.'
});

const otpLimiter = createAuthRateLimiter({
  keyPrefix: 'otp',
  maxAttempts: 8,
  windowMs: 15 * 60 * 1000,
  message: 'Too many OTP verification attempts from this IP. Please wait 15 minutes.'
});

// ─── Local Auth (Genuine Email + OTP + Genuine IP) ────────────────────────────
router.post('/register', requireGenuineIp, registerLimiter, registerUser);
router.post('/verify-otp', requireGenuineIp, otpLimiter, verifyEmailOtp);
router.post('/resend-otp', requireGenuineIp, registerLimiter, resendEmailOtp);
router.post('/login', requireGenuineIp, loginLimiter, loginUser);
router.post('/logout', logoutUser);
router.get('/me', protect, getMeProfile);
router.put('/location', protect, updateDeliveryLocation);

// Bind each OAuth callback to its initiating browser; no automatic email linking.
for (const [provider,scope] of [['google',['profile','email']],['facebook',['email']]]) {
  const cookie='mb_oauth_'+provider;
  router.get('/'+provider,requireGenuineIp,(req,res,next)=>{
    const state=crypto.randomBytes(32).toString('hex');
    res.cookie(cookie,state,{httpOnly:true,secure:ENV.NODE_ENV==='production',sameSite:'lax',maxAge:10*60*1000,path:'/api/v1/auth/'+provider+'/callback'});
    passport.authenticate(provider,{scope,state,session:false})(req,res,next);
  });
  router.get('/'+provider+'/callback',(req,res,next)=>{
    const state=req.query.state;
    const expected=req.cookies[cookie];
    res.clearCookie(cookie,{httpOnly:true,secure:ENV.NODE_ENV==='production',sameSite:'lax',path:'/api/v1/auth/'+provider+'/callback'});
    if(typeof state!=='string' || !/^[a-f0-9]{64}$/.test(state) || typeof expected!=='string' || expected!==state) return res.redirect(ENV.CLIENT_URL+'/login?error=oauth_state');
    passport.authenticate(provider,{session:false,failureRedirect:ENV.CLIENT_URL+'/login?error=oauth_failed'})(req,res,next);
  },oAuthCallback);
}
export default router;
