import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, login, register, sessionExpired, clearSessionExpired } = useAuth();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || '/';

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = () => {
    const errors = {};
    if (mode === 'register' && name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address';
    }
    if (!password) {
      errors.password = 'Password is required';
    } else if (mode === 'register') {
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters';
      } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        errors.password = 'Password must include at least one letter and one number';
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setSubmitError('');
    if (sessionExpired) clearSessionExpired();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (sessionExpired) clearSessionExpired();

    if (!validate()) return;

    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await login({ email: email.trim(), password })
          : await register({ name: name.trim(), email: email.trim(), password });

      if (result.success) {
        navigate(redirectTo, { replace: true });
      } else {
        setSubmitError(result.error || 'Authentication failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-100 px-4">
      <div className="w-full max-w-md p-6 bg-white rounded-xl shadow-sm border border-neutral-200">
        <h1 className="text-2xl font-bold text-neutral-900 mb-2 text-center">
          {mode === 'login' ? 'Sign in' : 'Create account'}
        </h1>
        <p className="text-sm text-neutral-500 mb-6 text-center">
          {mode === 'login'
            ? 'Access your Inventory Management System'
            : 'Register a new account (first user becomes Admin)'}
        </p>

        {sessionExpired && (
          <div
            role="alert"
            className="mb-4 rounded-md border border-warning-500 bg-warning-50 px-3 py-2 text-sm text-warning-600"
          >
            Your session has expired. Please sign in again.
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="mb-4 rounded-md border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-600"
          >
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-neutral-700 mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none ${
                  fieldErrors.name ? 'border-error-500' : 'border-neutral-300'
                }`}
                placeholder="Jane Doe"
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-error-500">{fieldErrors.name}</p>}
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-neutral-700 mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none ${
                fieldErrors.email ? 'border-error-500' : 'border-neutral-300'
              }`}
              placeholder="you@example.com"
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-error-500">{fieldErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-neutral-700 mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none ${
                fieldErrors.password ? 'border-error-500' : 'border-neutral-300'
              }`}
              placeholder="••••••••"
            />
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-error-500">{fieldErrors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-neutral-600">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => handleModeSwitch('register')}
                className="font-medium text-primary-600 hover:text-primary-700"
              >
                Create one
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => handleModeSwitch('login')}
                className="font-medium text-primary-600 hover:text-primary-700"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
