import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Dumbbell, Lock, Mail, User, Phone, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { registerUserThunk, clearAuthError } from '../redux/slices/authSlice';
import { getServerBaseUrl } from '../services/api';
import { OtpVerificationCard } from '../components/auth/OtpVerificationCard';

const API_BASE = getServerBaseUrl();

export const RegisterPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { loading, error, isAuthenticated, pendingVerificationEmail } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    website: '' // Bot honeypot field
  });
  const [validationErr, setValidationErr] = useState('');

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
    return () => {
      dispatch(clearAuthError());
    };
  }, [isAuthenticated, navigate, dispatch]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationErr('');

    if (formData.password !== formData.confirmPassword) {
      setValidationErr('Passwords do not match');
      return;
    }

    dispatch(
      registerUserThunk({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        website: formData.website
      })
    );
  };

  const handleGoogleLogin = () => {
    window.location.href = `${API_BASE}/api/v1/auth/google`;
  };

  const handleFacebookLogin = () => {
    window.location.href = `${API_BASE}/api/v1/auth/facebook`;
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-3 sm:px-4 py-6 sm:py-12">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-5 sm:p-8 shadow-xl">

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-black text-amber-400 rounded-xl mb-3 shadow-md">
            <Dumbbell className="w-6 h-6 fill-amber-400" />
          </div>
          <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
            Create Your <span className="text-amber-500">MachoBeast</span> Account
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Join thousands of fitness enthusiasts & get 5% off your first order!
          </p>
        </div>

        {/* Error Banner */}
        {(error || validationErr) && !pendingVerificationEmail && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{error || validationErr}</span>
          </div>
        )}

        {pendingVerificationEmail ? (
          <OtpVerificationCard email={pendingVerificationEmail} />
        ) : (
          <>
            {/* ─── Social Sign-Up Buttons ────────────────────────────────────── */}
        <div className="flex flex-col gap-3 mb-6">
          {/* Google */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 border border-gray-200 rounded-lg py-2.5 px-4 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 transition-all shadow-sm"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Sign up with Google
          </button>

          {/* Facebook */}
          <button
            type="button"
            onClick={handleFacebookLogin}
            className="w-full flex items-center justify-center gap-3 border border-gray-200 rounded-lg py-2.5 px-4 text-sm font-semibold text-white bg-[#1877F2] hover:bg-[#166fe5] transition-all shadow-sm"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" xmlns="http://www.w3.org/2000/svg">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
            </svg>
            Sign up with Facebook
          </button>
        </div>

        {/* Divider */}
        <div className="relative flex items-center mb-6">
          <div className="flex-1 border-t border-gray-200" />
          <span className="mx-3 text-xs text-gray-400 font-medium">or register with email</span>
          <div className="flex-1 border-t border-gray-200" />
        </div>

        {/* ─── Email/Password Form ───────────────────────────────────────── */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Hidden Honeypot for automated bots */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={formData.website}
            onChange={handleChange}
            className="hidden"
            aria-hidden="true"
          />
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
              <input
                type="text"
                name="name"
                id="register-name"
                required
                value={formData.name}
                onChange={handleChange}
                placeholder="Vikram Singh"
                className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
              <input
                type="email"
                name="email"
                id="register-email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="athlete@machobeast.com"
                className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Mobile Phone
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
              <input
                type="tel"
                name="phone"
                id="register-phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
              <input
                type="password"
                name="password"
                id="register-password"
                required
                minLength={12}
                value={formData.password}
                onChange={handleChange}
                placeholder="At least 12 characters"
                className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
              <input
                type="password"
                name="confirmPassword"
                id="register-confirm-password"
                required
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Confirm password"
                className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            id="register-submit"
            className="w-full bg-black hover:bg-slate-900 text-amber-400 font-bold py-3 rounded-lg shadow-md transition-all flex items-center justify-center gap-2 text-sm uppercase tracking-wider disabled:opacity-50"
          >
            {loading ? 'Sending Verification OTP...' : 'Register & Verify Email'} <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-[11px] text-gray-500 flex items-center justify-center gap-1.5 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            Protected by Email OTP &amp; Genuine IP verification
          </p>
        </form>
          </>
        )}

        <div className="mt-6 text-center border-t border-gray-100 pt-6">
          <p className="text-xs text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-amber-600 hover:underline">
              Sign In Here
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
};
