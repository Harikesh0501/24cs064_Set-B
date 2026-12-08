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
        <div>
          <span className="appointment-no">{appointmentNo}</span>
          <h3 className="doctor-title">{doctorName}</h3>
          {specialization && <p className="doctor-spec">{specialization}</p>}
        </div>

        <div className="badge-group">
          {visitType === 'video' && <span className="video-tag">VIDEO</span>}
          <span
            className="status-pill"
            style={{
              backgroundColor: statusStyle.bg,
              color: statusStyle.text,
              borderColor: statusStyle.border,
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
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}

export default AppointmentCard;
