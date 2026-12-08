import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import AppointmentCard from '../components/AppointmentCard';
import {
  STATUS_FILTER_OPTIONS,
  VISIT_TYPE_FILTER_OPTIONS,
} from '../constants/appointment';

function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchMyAppointments() {
      setLoading(true);
      setError('');

      try {
        const res = await api.get('/appointments/my', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active) {
          setAppointments(res.data?.data || []);
        }
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        setError('Unable to load your appointments. Please try again.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchMyAppointments();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  const handleCancel = async (appointmentNo) => {
    const target = appointments.find((a) => a.appointmentNo === appointmentNo);
    if (!target) return;

    setActionMessage('');
    setError('');

    try {
      const res = await api.patch(
        `/appointments/${target._id}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = res.data?.data;
      if (updated) {
        setAppointments((prev) =>
          prev.map((item) => (item._id === updated._id ? updated : item))
        );
        setActionMessage(`Appointment ${appointmentNo} cancelled successfully.`);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(
        err.response?.data?.message || 'Unable to cancel appointment. Please try again.'
      );
    }
  };

  const filteredAppointments = appointments.filter((a) => {
    const matchesStatus = statusFilter === 'All' || a.status === statusFilter;
    const matchesType = typeFilter === 'All' || a.visitType === typeFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      a.appointmentNo?.toLowerCase().includes(query) ||
      a.doctorId?.name?.toLowerCase().includes(query) ||
      a.doctorId?.specialization?.toLowerCase().includes(query);

    return matchesStatus && matchesType && matchesSearch;
  });

  const bookedCount = appointments.filter((a) => a.status === 'booked').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledCount = appointments.filter((a) => a.status === 'cancelled').length;
  const hasActiveFilters =
    statusFilter !== 'All' || typeFilter !== 'All' || searchQuery.trim() !== '';

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Patient Records</span>
          <h1>My Appointments</h1>
          <p className="muted">
            Track scheduled visits, filter instantly on the client, and manage cancellations.
          </p>
        </div>
        <Link to="/book" className="btn btn-primary">
          + Book New Appointment
        </Link>
      </div>

      {!loading && !error && (
        <div className="stats-bar">
          <div className="stat-chip">
            <span className="stat-label">Total Visits</span>
            <strong>{appointments.length}</strong>
          </div>
          <div className="stat-chip">
            <span className="stat-label">Booked</span>
            <strong>{bookedCount}</strong>
          </div>
          <div className="stat-chip">
            <span className="stat-label">Completed</span>
            <strong>{completedCount}</strong>
          </div>
          <div className="stat-chip">
            <span className="stat-label">Cancelled</span>
            <strong>{cancelledCount}</strong>
          </div>
        </div>
      )}

      <div className="filter-bar">
        <div className="form-group">
          <label htmlFor="statusFilter">Status</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_FILTER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="typeFilter">Visit Type</label>
          <select
            id="typeFilter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            {VISIT_TYPE_FILTER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="searchAppointments">Search</label>
          <input
            id="searchAppointments"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Appointment no. or doctor..."
          />
        </div>

        <div className="filter-footer">
          <span>
            Showing <strong>{filteredAppointments.length}</strong> of{' '}
            <strong>{appointments.length}</strong> appointments
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setStatusFilter('All');
                setTypeFilter('All');
                setSearchQuery('');
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {actionMessage && (
        <div className="alert alert-success" role="status">
          {actionMessage}
        </div>
      )}

      {loading && (
        <div className="loading-card">
          <div className="spinner" aria-hidden="true" />
          <span>Loading your appointments…</span>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && filteredAppointments.length === 0 && (
        <div className="empty-card">
          <h3>No matching appointments found</h3>
          <p className="muted">
            {appointments.length === 0
              ? 'You have not booked any appointments yet.'
              : 'Adjust your status, visit-type, or search filters to view other records.'}
          </p>
          {appointments.length === 0 && (
            <Link to="/book" className="btn btn-primary">
              Book Your First Slot
            </Link>
          )}
        </div>
      )}

      {!loading && !error && filteredAppointments.length > 0 && (
        <div className="cards-grid">
          {filteredAppointments.map((appt) => (
            <AppointmentCard
              key={appt._id}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorId?.name || 'Assigned Doctor'}
              specialization={appt.doctorId?.specialization}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default MyAppointmentsPage;
