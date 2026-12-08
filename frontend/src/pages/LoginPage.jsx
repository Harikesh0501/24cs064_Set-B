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
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return undefined;
    const interval = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % CLINIC_SLIDES.length);
    }, 3500);
    return () => window.clearInterval(interval);
  }, [isPaused]);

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

  const goPrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + CLINIC_SLIDES.length) % CLINIC_SLIDES.length);
  };

  const goNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % CLINIC_SLIDES.length);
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
      <div
        className="auth-carousel-panel"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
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
          <div className="carousel-nav-btns">
            <button
              type="button"
              className="carousel-arrow-btn"
              onClick={goPrevSlide}
              aria-label="Previous clinic slide"
            >
              ‹
            </button>
            <button
              type="button"
              className="carousel-arrow-btn"
              onClick={goNextSlide}
              aria-label="Next clinic slide"
            >
              ›
            </button>
          </div>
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
                aria-label={`View slide ${idx + 1}: ${slide.title}`}
                className={`carousel-bar ${idx === activeSlide ? 'active' : ''}`}
                onClick={() => setActiveSlide(idx)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="auth-card">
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
    </section>
  );
}

export default LoginPage;
