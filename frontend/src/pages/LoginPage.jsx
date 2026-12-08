import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (token) {
    return <Navigate to={role === 'doctor' ? '/doctor' : '/my-appointments'} replace />;
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const fillDemo = (demoEmail) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Password@123');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, password, phone };

      const response = await api.post(endpoint, payload);
      const { user, token: authToken } = response.data;

      login({ user, token: authToken });
      navigate(user.role === 'doctor' ? '/doctor' : '/book', { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Authentication failed. Please check your details and try again.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <span className="eyebrow">Multi-Speciality Clinic Portal</span>
          <h1>Welcome to MediSlot</h1>
          <p className="muted">
            Book verified doctor slots online, track your consultation status, and avoid phone queue clashes.
          </p>
        </div>

        <div className="tab-switch" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Create Patient Account
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="name">Full Name</label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Harikesh Patel"
                required
                minLength={2}
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="phone">Phone Number (10 digits)</label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                pattern="\d{10}"
                title="Enter a valid 10-digit phone number"
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                required
                minLength={6}
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting
              ? mode === 'login'
                ? 'Signing in…'
                : 'Creating account…'
              : mode === 'login'
              ? 'Sign In'
              : 'Register & Continue'}
          </button>
        </form>

        <div className="demo-box">
          <span className="demo-title">Quick Demo Accounts (Seeded):</span>
          <div className="demo-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => fillDemo('patient@medislot.in')}
            >
              Use Patient Demo
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => fillDemo('doctor@medislot.in')}
            >
              Use Doctor Demo
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LoginPage;
