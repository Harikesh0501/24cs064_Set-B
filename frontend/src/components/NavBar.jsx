import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function NavBar() {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link
          to={token ? (role === 'doctor' ? '/doctor' : '/my-appointments') : '/'}
          className="brand"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span className="brand-wordmark">
            MediSlot
            <span className="brand-sub">Clinic</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          {!token ? (
            <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Sign In
            </NavLink>
          ) : (
            <>
              <NavLink
                to="/book"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                Book Appointment
              </NavLink>
              <NavLink
                to="/my-appointments"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                My Appointments
              </NavLink>
              {role === 'doctor' && (
                <NavLink
                  to="/doctor"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  Doctor Panel
                </NavLink>
              )}
            </>
          )}
        </nav>

        {token && (
          <div className="nav-user">
            <div className="user-pill">
              <span className="user-avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="user-name">{user?.name || 'User'}</span>
              <span className="user-role">{role}</span>
            </div>
            <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm">
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default NavBar;
