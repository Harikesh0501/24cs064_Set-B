import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  NEXT_STATUS_MAP,
  STATUS_COLOR_MAP,
  formatDateDDMMYYYY,
} from '../constants/appointment';

function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [manualAppointmentId, setManualAppointmentId] = useState('');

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
    setFeedback('');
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
        setFeedback(
          `${updated.name} marked as ${
            updated.isAvailable ? 'Available' : 'Unavailable'
          } (doctors cache invalidated).`
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update doctor availability.');
    }
  };

  const handleAdvanceStatus = async (appointmentId) => {
    setFeedback('');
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
        setFeedback(
          `Appointment ${updated.appointmentNo} moved to '${updated.status}'.`
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to advance appointment status.');
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualAppointmentId.trim()) return;
    await handleAdvanceStatus(manualAppointmentId.trim());
    setManualAppointmentId('');
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Doctor Panel — Visit Status & Availability</h1>
          <p className="muted">
            Manage doctor availability (with cache invalidation) and advance patient visits sequentially:
            booked → checked-in → in-consultation → completed.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="alert alert-success" role="status">
          {feedback}
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-card">Loading clinic schedule and doctors…</div>
      ) : (
        <div className="doctor-grid">
          <div className="panel-card">
            <h2>Doctor Availability Controls</h2>
            <p className="muted small">
              Toggling availability updates MongoDB and immediately clears the <code>doctors:all</code> cache.
            </p>
            <div className="stack-list">
              {doctors.map((doc) => (
                <div key={doc._id} className="doctor-row">
                  <div>
                    <strong>{doc.name}</strong>
                    <div className="muted small">
                      {doc.specialization} · ₹{doc.consultationFee}
                    </div>
                  </div>
                  <div className="row-actions">
                    <span
                      className={`availability-dot ${
                        doc.isAvailable ? 'available' : 'unavailable'
                      }`}
                    >
                      {doc.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleToggleAvailability(doc)}
                    >
                      Toggle
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel-card">
            <h2>Appointment Status Updates</h2>
            <p className="muted small">
              Advance active appointments one stage at a time along the clinical workflow.
            </p>

            <form onSubmit={handleManualSubmit} className="inline-form">
              <input
                type="text"
                value={manualAppointmentId}
                onChange={(e) => setManualAppointmentId(e.target.value)}
                placeholder="Paste Appointment ObjectId to advance..."
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Advance ID
              </button>
            </form>

            <div className="stack-list">
              {appointments.length === 0 ? (
                <p className="muted">No patient appointments in the queue yet.</p>
              ) : (
                appointments.map((appt) => {
                  const nextStatus = NEXT_STATUS_MAP[appt.status];
                  const badge = STATUS_COLOR_MAP[appt.status] || STATUS_COLOR_MAP.booked;
                  return (
                    <div key={appt._id} className="queue-item">
                      <div>
                        <div className="queue-top">
                          <span className="mono">{appt.appointmentNo}</span>
                          <span
                            className="status-pill"
                            style={{
                              backgroundColor: badge.bg,
                              color: badge.text,
                              borderColor: badge.border,
                            }}
                          >
                            {appt.status}
                          </span>
                        </div>
                        <div className="muted small">
                          Patient: <strong>{appt.patientId?.name || 'Patient'}</strong> ·{' '}
                          {appt.doctorId?.name || 'Doctor'} · {formatDateDDMMYYYY(appt.date)} @{' '}
                          {appt.timeSlot}
                        </div>
                      </div>

                      {nextStatus ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleAdvanceStatus(appt._id)}
                        >
                          Move to {nextStatus}
                        </button>
                      ) : (
                        <span className="muted small">Finalized</span>
                      )}
                    </div>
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
