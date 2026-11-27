import { useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  HeartPulse,
  Menu,
  X,
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Bell,
  UserRound,
  Stethoscope,
  Users,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Confirm, ErrorBox, Loading } from "./ui";
import type { Role } from "../types";
export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="BHCare home">
      <span className="brand-icon">
        <HeartPulse size={25} />
      </span>
      <span>
        BHCare<small>Barangay health, connected.</small>
      </span>
    </Link>
  );
}
export function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="public-header">
        <div className="container header-inner">
          <Brand />
          <button
            className="icon-button mobile-toggle"
            onClick={() => setOpen(!open)}
            aria-label="Toggle navigation"
            aria-expanded={open}
          >
            {open ? <X /> : <Menu />}
          </button>
          <nav
            aria-label="Main navigation"
            className={open ? "public-nav open" : "public-nav"}
            onClick={() => setOpen(false)}
          >
            <NavLink to="/" end>
              Home
            </NavLink>
            <Link to="/#services">Services</Link>
            <Link to="/#about">About</Link>
            {user ? (
              <Link className="button" to="/portal">
                My portal
              </Link>
            ) : (
              <>
                <Link to="/login">Login</Link>
                <Link className="button" to="/register">
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container footer-inner">
          <Brand />
          <p>
            Barangay Health Center Appointment
            <br />
            and Reminder System
          </p>
          <p className="muted">
            BHCare · ITEC 116 project
            <br />
            Appointments and in-system reminders
          </p>
        </div>
      </footer>
    </>
  );
}
export function Protected({ roles }: { roles?: Role[] }) {
  const { user, loading, error, refresh } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) {
    if (error && !error.includes("expired"))
      return (
        <div className="container section">
          <ErrorBox message={error} retry={() => void refresh()} />
          <Link to="/login">Return to login</Link>
        </div>
      );
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (roles && !roles.includes(user.role))
    return (
      <div className="section">
        <h1>Access denied</h1>
        <p>This page is not available for your role.</p>
        <Link className="button" to="/portal">
          Back to dashboard
        </Link>
      </div>
    );
  return <Outlet />;
}
export function PortalLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false),
    [confirm, setConfirm] = useState(false);
  const navigate = useNavigate();
  const links = [
    { to: "/portal", label: "Dashboard", icon: LayoutDashboard },
    ...(user?.role === "Admin"
      ? [{ to: "/portal/users", label: "Users", icon: Users }]
      : []),
    {
      to: "/portal/services",
      label: user?.role === "Patient" ? "Health Services" : "Services",
      icon: Stethoscope,
    },
    ...(user?.role === "Patient"
      ? [{ to: "/portal/book", label: "Book Appointment", icon: CalendarDays }]
      : [{ to: "/portal/schedules", label: "Schedules", icon: CalendarDays }]),
    {
      to: "/portal/appointments",
      label: user?.role === "Patient" ? "My Appointments" : "Appointments",
      icon: ClipboardList,
    },
    { to: "/portal/notifications", label: "Notifications", icon: Bell },
    { to: "/portal/profile", label: "My Profile", icon: UserRound },
  ];
  return (
    <div className="portal">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="portal-mobile">
        <Brand />
        <button
          className="icon-button"
          aria-label="Toggle portal navigation"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </header>
      {open && (
        <button
          className="nav-overlay"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Brand />
        <p className="sidebar-caption">{user?.role} portal</p>
        <nav aria-label="Portal navigation">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/portal"}
              onClick={() => setOpen(false)}
            >
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="avatar">{user?.fullName.slice(0, 1)}</div>
          <div className="user-summary">
            <strong>{user?.fullName}</strong>
            <small>{user?.role}</small>
          </div>
          <button
            className="icon-button"
            aria-label="Logout"
            title="Logout"
            onClick={() => setConfirm(true)}
          >
            <LogOut size={20} />
          </button>
        </div>
      </aside>
      <div className="portal-main">
        <header className="portal-top">
          <span>Barangay Health Center</span>
          <span>Appointment & reminder system</span>
        </header>
        <main id="main" className="portal-content">
          <Outlet />
        </main>
        <footer className="portal-footer">
          BHCare · Your health center, one appointment at a time.
        </footer>
      </div>
      {confirm && (
        <Confirm
          title="Log out of BHCare?"
          text="Your current session will be signed out securely."
          confirmText="Logout"
          close={() => setConfirm(false)}
          action={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
        />
      )}
    </div>
  );
}
