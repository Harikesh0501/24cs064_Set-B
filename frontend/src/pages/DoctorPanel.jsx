import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  STATUS_COLOR_MAP,
  VISIT_PROGRESSION_STEPS,
  formatDateDDMMYYYY,
  getTodayInputDate,
} from '../constants/appointment';

const ACTION_BUTTON_LABELS = {
  booked: 'Check In →',
  'checked-in': 'Start Consultation →',
  'in-consultation': 'Complete Visit ✓',
};

const ACTION_FILTERS = [
  { key: 'actionable', label: 'Needs Action' },
  { key: 'booked', label: 'Check-In' },
  { key: 'checked-in', label: 'Waiting Consult' },
  { key: 'in-consultation', label: 'In Consult' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'All', label: 'All' },
];

function DoctorPanel() {
  const { token, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [queueFilter, setQueueFilter] = useState('All');
  const [queueSearch, setQueueSearch] = useState('');
  const [todayOnly, setTodayOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [manualAppointmentId, setManualAppointmentId] = useState('');

  const refreshDoctorsOnly = useCallback(async () => {
    try {
      const docRes = await api.get('/doctors');
      setDoctors(docRes.data?.data || []);
      showToast('Doctor roster refreshed');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to refresh doctor roster.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    async function loadDoctorDashboard() {
      setLoading(true);
      setError('');
      try {
        const [docRes, apptRes] = await Promise.all([
          api.get('/doctors'),
          api.get('/appointments', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (!active) return;
        setDoctors(docRes.data?.data || []);
        setAppointments(apptRes.data?.data || []);
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        setError(err.response?.data?.message || 'Unable to load doctor operations data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDoctorDashboard();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  const handleToggleAvailability = async (doctor) => {
    setError('');
    try {
      const res = await api.patch(
        `/doctors/${doctor._id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = res.data?.data;
      if (updated) {
        setDoctors((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
        showToast(
          `${updated.name} marked ${updated.isAvailable ? 'Available' : 'Unavailable'}`,
          'success'
        );
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update doctor availability.';
      setError(msg);
      showToast(msg, 'error');
    }
  };

  const handleAdvanceStatus = async (appointmentId) => {
    setError('');
    try {
      const res = await api.patch(
        `/appointments/${appointmentId}/status`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = res.data?.data;
      if (updated) {
        setAppointments((prev) =>
          prev.map((a) => (a._id === updated._id ? updated : a))
        );
        showToast(`${updated.appointmentNo} moved to '${updated.status}'`, 'success');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to advance appointment status.';
      setError(msg);
      showToast(msg, 'error');
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualAppointmentId.trim()) return;
    await handleAdvanceStatus(manualAppointmentId.trim());
    setManualAppointmentId('');
  };

  const todayStr = getTodayInputDate();
  const visibleQueue = appointments.filter((appt) => {
    const matchesStatus =
      queueFilter === 'All'
        ? true
        : queueFilter === 'actionable'
        ? appt.status === 'booked' ||
          appt.status === 'checked-in' ||
          appt.status === 'in-consultation'
        : appt.status === queueFilter;
    const apptDateStr = appt.date ? String(appt.date).slice(0, 10) : '';
    const matchesToday = !todayOnly || apptDateStr === todayStr;
    const q = queueSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      appt.appointmentNo?.toLowerCase().includes(q) ||
      appt.patientId?.name?.toLowerCase().includes(q) ||
      appt.patientId?.phone?.includes(q) ||
      appt.doctorId?.name?.toLowerCase().includes(q);
    return matchesStatus && matchesToday && matchesSearch;
  });

  const bookedCount = appointments.filter((a) => a.status === 'booked').length;
  const activeCount = appointments.filter(
    (a) => a.status === 'checked-in' || a.status === 'in-consultation'
  ).length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const activeRevenue = appointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + (Number(a.fee) || 0), 0);

  return (
    <section className="page-container doctor-compact-page">
      <div className="page-header doctor-compact-header">
        <div>
          <span className="eyebrow">Clinic Operations</span>
          <h1>Doctor Panel — Status & Availability</h1>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={refreshDoctorsOnly}>
            Refresh Roster
          </button>
        </div>
      </div>

      {!loading && (
        <div className="stats-bar stats-bar-compact">
          <div className="stat-chip stat-chip-compact">
            <span className="stat-label">Total Queue</span>
            <strong>{appointments.length}</strong>
          </div>
          <div className="stat-chip stat-chip-compact">
            <span className="stat-label">To Check-In</span>
            <strong>{bookedCount}</strong>
          </div>
          <div className="stat-chip stat-chip-compact">
            <span className="stat-label">In Clinic</span>
            <strong>{activeCount}</strong>
          </div>
          <div className="stat-chip stat-chip-compact">
            <span className="stat-label">Revenue ({completedCount} Done)</span>
            <strong>₹{activeRevenue}</strong>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-card">
          <div className="spinner" aria-hidden="true" />
          <span>Loading doctor roster and clinic queue…</span>
        </div>
      ) : (
        <div className="doctor-grid doctor-grid-compact">
          <aside className="panel-card doctor-sidebar-compact">
            <div className="section-head">
              <h2>Doctor Availability</h2>
              <p className="muted small">Click status to toggle availability.</p>
            </div>
            <div className="roster-list-compact">
              {doctors.map((doc) => (
                <div key={doc._id} className="doctor-row-compact">
                  <div className="doctor-row-info">
                    <strong>{doc.name}</strong>
                    <span className="muted small">
                      {doc.specialization} · ₹{doc.consultationFee}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`roster-toggle-pill ${
                      doc.isAvailable ? 'available' : 'unavailable'
                    }`}
                    onClick={() => handleToggleAvailability(doc)}
                    title="Click to toggle doctor availability"
                  >
                    {doc.isAvailable ? 'Available' : 'Unavailable'}
                  </button>
                </div>
              ))}
            </div>

            <div className="manual-advance-box">
              <h3>Advance by Appointment ID</h3>
              <form onSubmit={handleManualSubmit} className="inline-form">
                <input
                  type="text"
                  value={manualAppointmentId}
                  onChange={(e) => setManualAppointmentId(e.target.value)}
                  placeholder="Paste ObjectId..."
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  Advance
                </button>
              </form>
            </div>
          </aside>

          <div className="panel-card doctor-queue-panel">
            <div className="queue-header-bar">
              <div>
                <h2>Patient Visit Queue</h2>
                <p className="muted small">
                  Filter by action needed and advance visits one step at a time.
                </p>
              </div>
              <span className="muted small">
                Showing <strong>{visibleQueue.length}</strong> of{' '}
                <strong>{appointments.length}</strong>
              </span>
            </div>

            <div className="queue-toolbar queue-toolbar-compact">
              <div className="queue-controls">
                <input
                  type="text"
                  className="queue-search-input"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Search patient, phone, doctor, or MS ref..."
                />
                <button
                  type="button"
                  className={`queue-tab ${todayOnly ? 'active' : ''}`}
                  onClick={() => setTodayOnly((prev) => !prev)}
                >
                  {todayOnly ? 'Today ✓' : 'Today'}
                </button>
              </div>

              <div className="queue-tabs" role="tablist" aria-label="Filter queue by action">
                {ACTION_FILTERS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`queue-tab ${queueFilter === tab.key ? 'active' : ''}`}
                    onClick={() => setQueueFilter(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="queue-grid-2col">
              {visibleQueue.length === 0 ? (
                <div className="empty-queue-box queue-span-full">
                  <p className="muted">No appointments match the selected action filter.</p>
                </div>
              ) : (
                visibleQueue.map((appt) => {
                  const actionLabel = ACTION_BUTTON_LABELS[appt.status];
                  const badge = STATUS_COLOR_MAP[appt.status] || STATUS_COLOR_MAP.booked;
                  const currentStepIndex = VISIT_PROGRESSION_STEPS.indexOf(appt.status);

                  return (
                    <article key={appt._id} className="queue-card-compact">
                      <div className="queue-card-head">
                        <div className="queue-top">
                          <span className="mono">{appt.appointmentNo}</span>
                          <span
                            className="status-pill"
                            style={{
                              backgroundColor: badge.bg,
                              color: badge.text,
                              borderColor: badge.border,
                              borderStyle: badge.borderStyle || 'solid',
                            }}
                          >
                            {appt.status}
                          </span>
                          {appt.visitType === 'video' && (
                            <span className="video-tag">VIDEO</span>
                          )}
                        </div>

                        {actionLabel ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleAdvanceStatus(appt._id)}
                          >
                            {actionLabel}
                          </button>
                        ) : (
                          <span className="finalized-badge">Finalized</span>
                        )}
                      </div>

                      <div className="queue-meta-2x2">
                        <div className="meta-item">
                          <span className="meta-label">Patient</span>
                          <span className="meta-value">
                            {appt.patientId?.name || 'Patient'}
                            {appt.patientId?.phone ? ` · ${appt.patientId.phone}` : ''}
                          </span>
                        </div>
                        <div className="meta-item">
                          <span className="meta-label">Doctor</span>
                          <span className="meta-value">{appt.doctorId?.name || 'Doctor'}</span>
                        </div>
                        <div className="meta-item">
                          <span className="meta-label">Schedule</span>
                          <span className="meta-value">
                            {formatDateDDMMYYYY(appt.date)} · {appt.timeSlot}
                          </span>
                        </div>
                        <div className="meta-item">
                          <span className="meta-label">Fee</span>
                          <span className="meta-value fee-value">₹{appt.fee}</span>
                        </div>
                      </div>

                      {appt.notes && (
                        <p className="card-notes">
                          <span className="notes-label">Note:</span> {appt.notes}
                        </p>
                      )}

                      {appt.status !== 'cancelled' && (
                        <div className="stepper-track stepper-compact" aria-label="Visit progress">
                          {VISIT_PROGRESSION_STEPS.map((step, idx) => {
                            const isDone = idx < currentStepIndex;
                            const isCurrent = idx === currentStepIndex;
                            return (
                              <div
                                key={step}
                                className={`stepper-node ${isDone ? 'done' : ''} ${
                                  isCurrent ? 'current' : ''
                                }`}
                              >
                                <span className="stepper-dot" />
                                <span className="stepper-label">{step}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default DoctorPanel;
