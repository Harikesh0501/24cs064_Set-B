import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const CLINIC_SLIDES = [
  {
    src: '/images/slide-1.jpg',
    tag: '01 / 04 · Specialist Care',
    title: 'Direct Consultations Without Queue Clashes',
    caption:
      'Reserve verified doctor slots in seconds with atomic slot locking across every clinic department.',
  },
  {
    src: '/images/slide-2.jpg',
    tag: '02 / 04 · Smart Scheduling',
    title: 'Zero Double-Booking Across Time Slots',
    caption:
      'Eight structured morning slots (09:00–12:30) normalized at UTC midnight to replace error-prone phone registers.',
  },
  {
    src: '/images/slide-4.jpg',
    tag: '03 / 04 · Multi-Speciality Team',
    title: 'Real-Time Roster & Visit Progression',
    caption:
      'Doctors toggle live availability and move patients cleanly from booked to checked-in, consultation, and completed.',
  },
  {
    src: '/images/slide-5.jpg',
    tag: '04 / 04 · Modern Clinic Experience',
    title: 'In-Person & Video Visits (20% Off)',
    caption:
      'Automatic server-verified fee preview with instant booking confirmation and self-service cancellation.',
  },
];

const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;

function LoginPage() {
  const { token, role, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % CLINIC_SLIDES.length);
    }, 3500);
    return () => window.clearInterval(interval);
  }, []);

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

    if (mode === 'register' && !STRONG_PASSWORD_REGEX.test(password)) {
      const msg =
        'Password must be at least 6 characters and include uppercase, lowercase, a number, and a special character.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }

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
      showToast(`Signed in as ${user.name} (${user.role})`, 'success');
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

  const currentSlide = CLINIC_SLIDES[activeSlide];

  return (
    <section className="auth-shell">
      <div className="auth-carousel-panel">
        <div
          className="carousel-track"
          style={{ transform: `translateX(-${activeSlide * 100}%)` }}
        >
          {CLINIC_SLIDES.map((slide) => (
            <div key={slide.src} className="carousel-slide">
              <img
                src={slide.src}
                alt={slide.title}
                className="carousel-image"
                loading="eager"
              />
            </div>
          ))}
        </div>

        <div className="carousel-overlay" aria-hidden="true" />

        <div className="carousel-top-bar">
          <span className="showcase-badge">MediSlot · Clinical Scheduling</span>
        </div>

        <div className="carousel-caption-block">
          <span className="carousel-step-tag">{currentSlide.tag}</span>
          <h1>{currentSlide.title}</h1>
          <p className="carousel-caption">{currentSlide.caption}</p>

          <div className="carousel-indicators" role="tablist" aria-label="Clinic gallery slides">
            {CLINIC_SLIDES.map((slide, idx) => (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-selected={idx === activeSlide}
                aria-label={`Slide ${idx + 1}: ${slide.title}`}
                className={`carousel-bar ${idx === activeSlide ? 'active' : ''}`}
                onClick={() => setActiveSlide(idx)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="auth-form-pane">
        <div className="auth-card">
          <div className="auth-brand-row">
            <span className="brand-mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <span className="brand-wordmark">
              MediSlot
              <span className="brand-sub">Clinic</span>
            </span>
          </div>

          <div className="auth-header">
            <span className="eyebrow">Patient & Doctor Access</span>
            <h2>{mode === 'login' ? 'Sign in to MediSlot' : 'Create Patient Account'}</h2>
            <p className="muted small">
              {mode === 'login'
                ? 'Access your appointment dashboard or doctor clinic panel.'
                : 'Register once to book appointments and manage upcoming visits.'}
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
              Register Patient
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
                required
              />
            </div>

            {mode === 'register' && (
              <div className="form-group">
                <label htmlFor="phone">Phone Number</label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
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

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting}
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          <div className="demo-box">
            <span className="demo-title">Quick Demo Credentials</span>
            <div className="demo-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => fillDemo('patient@medislot.in')}
              >
                Patient Demo
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => fillDemo('doctor@medislot.in')}
              >
                Doctor Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LoginPage;
