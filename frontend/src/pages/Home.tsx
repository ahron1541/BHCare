import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  ClipboardCheck,
  Hospital,
  Stethoscope,
} from "lucide-react";
import { servicesApi } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLoad } from "../hooks/useLoad";
import { Empty, ErrorBox, Loading } from "../components/ui";
export function Home() {
  const { user } = useAuth();
  const location = useLocation();
  const services = useLoad(
    () => (user ? servicesApi.list() : Promise.resolve([])),
    [user?.userId],
  );
  useEffect(() => {
    if (location.hash)
      document
        .getElementById(location.hash.slice(1))
        ?.scrollIntoView({ behavior: "smooth" });
  }, [location.hash]);
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">Barangay health center appointments</p>
            <h1>
              A simpler way to
              <br />
              plan your next visit.
            </h1>
            <p className="hero-copy">
              Find a health service, choose an available schedule, and keep
              track of your appointment. BHCare brings it all together in one
              place.
            </p>
            <div className="actions">
              <Link
                className="button"
                to={
                  user?.role === "Patient"
                    ? "/portal/book"
                    : user
                      ? "/portal"
                      : "/login"
                }
              >
                Book an appointment <ArrowRight size={18} />
              </Link>
              {!user && (
                <Link className="button secondary" to="/register">
                  Create an account
                </Link>
              )}
            </div>
            <p className="hero-note">
              Clear schedules. Appointment updates. Timely reminders.
            </p>
          </div>
          <div className="hero-panel">
            <Hospital size={76} strokeWidth={1.15} />
            <p className="eyebrow">Care closer to home</p>
            <h2>
              Your health center.
              <br />
              Your next step.
            </h2>
            <div className="hero-panel-row">
              <CalendarCheck size={22} />
              <span>Choose a service and schedule</span>
            </div>
            <div className="hero-panel-row">
              <ClipboardCheck size={22} />
              <span>Follow your appointment status</span>
            </div>
            <div className="hero-panel-row">
              <Bell size={22} />
              <span>View reminders in your account</span>
            </div>
          </div>
        </div>
      </section>
      <section id="services" className="section container">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Health services</p>
            <h2>Start with the care you need.</h2>
          </div>
          <p>
            Browse the services listed by your health center.
            <br />
            Sign in to see schedules and plan a visit.
          </p>
        </div>
        {!user ? (
          <div className="service-signin">
            <Stethoscope size={32} />
            <div>
              <h3>View your health center’s services</h3>
              <p>The current service list is available to registered users.</p>
            </div>
            <Link className="button secondary" to="/login">
              Login to view services <ArrowRight size={16} />
            </Link>
          </div>
        ) : services.loading ? (
          <Loading />
        ) : services.error ? (
          <ErrorBox
            message={services.error}
            retry={() => void services.reload()}
          />
        ) : services.data?.length ? (
          <div className="card-grid">
            {services.data.map((s) => (
              <article className="card service-card" key={s.serviceId}>
                <Stethoscope size={26} />
                <h3>{s.serviceName}</h3>
                <Link
                  to={
                    user.role === "Patient"
                      ? `/portal/book?serviceId=${s.serviceId}`
                      : "/portal/services"
                  }
                >
                  View in portal <ArrowRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <Empty>No services are listed yet.</Empty>
        )}
      </section>
      <section className="tinted section">
        <div className="container">
          <p className="eyebrow">How it works</p>
          <h2>From planning to your visit.</h2>
          <div className="steps-grid">
            {[
              [
                "01",
                "Create your account",
                "Register as a Patient and sign in securely.",
              ],
              [
                "02",
                "Choose your appointment",
                "Select a service, an available date, and a time that suits you.",
              ],
              [
                "03",
                "Keep track of your visit",
                "Check confirmation updates and view reminders in your portal.",
              ],
            ].map(([n, title, body]) => (
              <div key={n}>
                <span className="step-number">{n}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section id="about" className="section container about-grid">
        <div>
          <p className="eyebrow">About BHCare</p>
          <h2>
            Less time organizing.
            <br />
            More clarity about your care.
          </h2>
          <p>
            BHCare is a barangay health center appointment and reminder system.
            Patients can request visits, while health center staff manage
            schedules and appointment updates.
          </p>
          <p>
            Keep your appointment details in one place and check your account
            before your visit.
          </p>
        </div>
        <div className="reminder-panel">
          <Bell size={30} />
          <h3>A reminder when it matters</h3>
          <p>
            When an appointment reminder is generated, it appears in your
            Notifications page with the service, date, and time.
          </p>
          <p className="muted">
            Reminders are shown inside BHCare. No SMS or email delivery is
            implied.
          </p>
          <Link to={user ? "/portal/notifications" : "/login"}>
            View your notifications <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </>
  );
}
