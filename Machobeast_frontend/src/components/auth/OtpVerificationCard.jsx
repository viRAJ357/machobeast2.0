import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ShieldCheck, MailCheck, ArrowRight, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  verifyOtpThunk,
  resendOtpThunk,
  clearPendingVerification
} from '../../redux/slices/authSlice';

/**
 * Shared 6-digit Email OTP verification form used on RegisterPage & LoginPage.
 */
export const OtpVerificationCard = ({ email }) => {
  const dispatch = useDispatch();
  const { loading, error, otpMessage } = useSelector((state) => state.auth);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(30);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = (e) => {
    e.preventDefault();
    if (otp.trim().length !== 6) return;
    dispatch(verifyOtpThunk({ email, otp: otp.trim() }));
  };

  const handleResend = () => {
    if (cooldown > 0) return;
    dispatch(resendOtpThunk({ email }));
    setCooldown(45);
  };

  return (
    <div className="space-y-5">
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 flex items-start gap-3">
        <MailCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Verify your email address</p>
          <p className="mt-0.5 text-amber-900/80">
            We sent a 6-digit verification code to <strong>{email}</strong>. Enter it below to confirm you own this inbox.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {otpMessage && !error && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg p-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{otpMessage}</span>
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
            6-Digit Verification OTP
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="••••••"
            className="w-full text-center tracking-[0.5em] font-mono font-black text-2xl bg-gray-50 border border-gray-300 text-slate-900 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading || otp.length !== 6}
          className="w-full bg-black hover:bg-slate-900 text-amber-400 font-bold py-3 rounded-lg shadow-md transition-all flex items-center justify-center gap-2 text-sm uppercase tracking-wider disabled:opacity-50 cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          {loading ? 'Verifying...' : 'Verify Email & Sign In'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || loading}
          className="font-bold text-amber-700 hover:underline flex items-center gap-1 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
        </button>
        <button
          type="button"
          onClick={() => dispatch(clearPendingVerification())}
          className="text-gray-500 hover:text-gray-800 font-semibold cursor-pointer"
        >
          Use different email
        </button>
      </div>
    </div>
  );
};
