import { STATUS_COLOR_MAP, formatDateDDMMYYYY } from '../constants/appointment';

function AppointmentCard({
  appointmentNo,
  doctorName,
  specialization,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const statusStyle = STATUS_COLOR_MAP[status] || STATUS_COLOR_MAP.booked;

  return (
    <article className="appointment-card" data-appointment-no={appointmentNo}>
      <div className="card-header">
        <div className="card-title-block">
          <span className="appointment-no">{appointmentNo}</span>
          <h3 className="doctor-title">{doctorName}</h3>
          {specialization && <p className="doctor-spec">{specialization}</p>}
        </div>

        <div className="badge-group">
          {visitType === 'video' && (
            <span className="video-tag" aria-label="Video consultation">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                <path d="M23 7l-7 5 7 5V7z" />
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
              </svg>
              VIDEO
            </span>
          )}
          <span
            className="status-pill"
            style={{
              backgroundColor: statusStyle.bg,
              color: statusStyle.text,
              borderColor: statusStyle.border,
              borderStyle: statusStyle.borderStyle || 'solid',
            }}
          >
            {statusStyle.label}
          </span>
        </div>
      </div>

      <div className="card-meta">
        <div className="meta-item">
          <span className="meta-label">Date</span>
          <span className="meta-value">{formatDateDDMMYYYY(date)}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Time Slot</span>
          <span className="meta-value">{timeSlot}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Visit Type</span>
          <span className="meta-value capitalize">{visitType}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Fee</span>
          <span className="meta-value fee-value">₹{fee}</span>
        </div>
      </div>

      {status === 'booked' && (
        <div className="card-actions">
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel Appointment
          </button>
        </div>
      )}
    </article>
  );
}

export default AppointmentCard;
