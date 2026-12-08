import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AppointmentCard from '../components/AppointmentCard';
import {
  STATUS_FILTER_OPTIONS,
  VISIT_TYPE_FILTER_OPTIONS,
} from '../constants/appointment';

function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingCancelNo, setPendingCancelNo] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date-desc');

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

  const handleRequestCancel = (appointmentNo) => {
    setPendingCancelNo(appointmentNo);
    setError('');
  };

  const handleConfirmCancel = async () => {
    const target = appointments.find((a) => a.appointmentNo === pendingCancelNo);
    if (!target) {
      setPendingCancelNo('');
      return;
    }

    setCancelling(true);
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
        showToast(`Appointment ${pendingCancelNo} cancelled`, 'success');
      }
      setPendingCancelNo('');
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      const msg =
        err.response?.data?.message || 'Unable to cancel appointment. Please try again.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const handleRebook = (appt) => {
    navigate('/book', {
      state: {
        preselectedDoctorId: appt.doctorId?._id || '',
        preselectedVisitType: appt.visitType || 'in-person',
      },
    });
  };

  const filteredAppointments = appointments
    .filter((a) => {
      const matchesStatus = statusFilter === 'All' || a.status === statusFilter;
      const matchesType = typeFilter === 'All' || a.visitType === typeFilter;
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        a.appointmentNo?.toLowerCase().includes(query) ||
        a.doctorId?.name?.toLowerCase().includes(query) ||
        a.doctorId?.specialization?.toLowerCase().includes(query);

      return matchesStatus && matchesType && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'date-asc') {
        return new Date(a.date) - new Date(b.date);
      }
      if (sortBy === 'fee-desc') {
        return (b.fee || 0) - (a.fee || 0);
      }
      return new Date(b.date) - new Date(a.date);
    });

  const bookedCount = appointments.filter((a) => a.status === 'booked').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const totalSpend = appointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + (Number(a.fee) || 0), 0);
  const hasActiveFilters =
    statusFilter !== 'All' || typeFilter !== 'All' || searchQuery.trim() !== '';

  return (
    <section className="page-container">
      <div className="page-header no-print">
        <div>
          <span className="eyebrow">Patient Records</span>
          <h1>My Appointments</h1>
          <p className="muted">
            Track scheduled visits, filter instantly on the client, and manage cancellations.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => window.print()}
            disabled={appointments.length === 0}
          >
            Print Summary
          </button>
          <Link to="/book" className="btn btn-primary">
            + Book New Appointment
          </Link>
        </div>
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
            <span className="stat-label">Active Spend</span>
            <strong>₹{totalSpend}</strong>
          </div>
        </div>
      )}

      <div className="filter-bar filter-bar-4 no-print">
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
          <label htmlFor="sortBy">Sort Order</label>
          <select id="sortBy" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="date-desc">Newest Date First</option>
            <option value="date-asc">Oldest Date First</option>
            <option value="fee-desc">Fee: High to Low</option>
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

      {pendingCancelNo && (
        <div className="confirm-banner no-print" role="alertdialog" aria-label="Confirm cancellation">
          <div>
            <strong>Cancel appointment {pendingCancelNo}?</strong>
            <span className="muted small">
              This will immediately reopen the time slot for other patients.
            </span>
          </div>
          <div className="confirm-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setPendingCancelNo('')}
              disabled={cancelling}
            >
              Keep Booking
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleConfirmCancel}
              disabled={cancelling}
            >
              {cancelling ? 'Cancelling…' : 'Yes, Cancel Appointment'}
            </button>
          </div>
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
              notes={appt.notes}
              onCancel={handleRequestCancel}
              onRebook={() => handleRebook(appt)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default MyAppointmentsPage;
