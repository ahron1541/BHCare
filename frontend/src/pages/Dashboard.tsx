import { Link } from "react-router-dom";
import { ArrowRight, CalendarPlus, RefreshCw } from "lucide-react";
import {
  appointmentsApi,
  notificationsApi,
  schedulesApi,
  servicesApi,
  usersApi,
} from "../api";
import { useAuth } from "../context/AuthContext";
import { useLoad } from "../hooks/useLoad";
import { Badge, Empty, ErrorBox, Loading, PageTitle } from "../components/ui";
import { NotificationCard } from "./Records";
import { dateLabel, future, timeLabel } from "../utils/format";
export function Dashboard() {
  const { user } = useAuth();
  const data = useLoad(async () => {
    const [appointments, schedules, services, notifications, users] =
      await Promise.all([
        appointmentsApi.list(),
        schedulesApi.list(),
        servicesApi.list(),
        notificationsApi.list(),
        user?.role === "Admin" ? usersApi.list() : Promise.resolve([]),
      ]);
    return { appointments, schedules, services, notifications, users };
  }, [user?.userId, user?.role]);
  if (!user) return null;
  const patient = user.role === "Patient";
  const d = data.data;
  const upcoming = d?.appointments
    .filter((a) => ["Pending", "Confirmed"].includes(a.appointmentStatus))
    .map((a) => ({
      a,
      s: d.schedules.find((s) => s.scheduleId === a.scheduleId),
    }))
    .filter((v) => v.s && future(v.s))
    .sort((a, b) =>
      `${a.s!.scheduleDate}${a.s!.scheduleTime}`.localeCompare(
        `${b.s!.scheduleDate}${b.s!.scheduleTime}`,
      ),
    )[0];
  const stats = d
    ? [
        ...(user.role === "Admin"
          ? [
              ["Users", d.users.length],
              ["Services", d.services.length],
              ["Schedules", d.schedules.length],
            ]
          : []),
        ...(!patient ? [["Appointments", d.appointments.length]] : []),
        [
          "Pending",
          d.appointments.filter((a) => a.appointmentStatus === "Pending")
            .length,
        ],
        [
          "Confirmed",
          d.appointments.filter((a) => a.appointmentStatus === "Confirmed")
            .length,
        ],
        ...(!patient
          ? [
              [
                "Completed",
                d.appointments.filter(
                  (a) => a.appointmentStatus === "Completed",
                ).length,
              ],
              ["Upcoming schedules", d.schedules.filter(future).length],
            ]
          : []),
      ]
    : [];
  return (
    <>
      <PageTitle
        title={`Welcome, ${user.fullName.split(" ")[0]}.`}
        description={
          patient
            ? "Your appointments and updates, all in one place."
            : "An overview of your health center’s current records."
        }
      >
        <button
          className="button secondary"
          disabled={data.loading}
          onClick={() => void data.reload()}
        >
          <RefreshCw size={16} /> Refresh
        </button>
        {patient && (
          <Link className="button" to="/portal/book">
            <CalendarPlus size={18} /> Book appointment
          </Link>
        )}
      </PageTitle>
      <ErrorBox message={data.error} retry={() => void data.reload()} />
      {data.loading ? (
        <Loading />
      ) : (
        !data.error &&
        d && (
          <>
            <div className="stats">
              {stats.map(([title, value]) => (
                <div className="stat" key={title}>
                  <span>{title}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <div className="dashboard-grid">
              <section className="card">
                <div className="card-heading">
                  <h2>
                    {patient
                      ? "Your next appointment"
                      : "Next upcoming appointment"}
                  </h2>
                  <Link
                    to="/portal/appointments"
                    aria-label="View all appointments"
                  >
                    <ArrowRight size={20} />
                  </Link>
                </div>
                {upcoming ? (
                  <>
                    <Badge value={upcoming.a.appointmentStatus} />
                    <h3 className="next-title">
                      {upcoming.s!.serviceName ?? "Health center visit"}
                    </h3>
                    <p>
                      {dateLabel(upcoming.s!.scheduleDate)}
                      <br />
                      {timeLabel(upcoming.s!.scheduleTime)} · Philippine time
                    </p>
                    <small className="muted">
                      Appointment #{upcoming.a.appointmentId}
                    </small>
                  </>
                ) : (
                  <Empty>No upcoming appointments.</Empty>
                )}
              </section>
              <section className="card">
                <h2>Appointment activity</h2>
                {d.appointments.length ? (
                  <ul className="activity">
                    {[...d.appointments]
                      .reverse()
                      .slice(0, 4)
                      .map((a) => (
                        <li key={a.appointmentId}>
                          <span>
                            <strong>
                              {d.schedules.find(
                                (s) => s.scheduleId === a.scheduleId,
                              )?.serviceName ??
                                `Appointment #${a.appointmentId}`}
                            </strong>
                            <small>Appointment #{a.appointmentId}</small>
                          </span>
                          <Badge value={a.appointmentStatus} />
                        </li>
                      ))}
                  </ul>
                ) : (
                  <Empty>No appointments recorded yet.</Empty>
                )}
                <Link to="/portal/appointments">
                  View appointments <ArrowRight size={16} />
                </Link>
              </section>
            </div>
            <div className="section-heading compact">
              <h2>Recent notifications</h2>
              <Link to="/portal/notifications">
                View all <ArrowRight size={16} />
              </Link>
            </div>
            {d.notifications.length ? (
              <div className="stack">
                {[...d.notifications]
                  .reverse()
                  .slice(0, 2)
                  .map((n) => (
                    <NotificationCard key={n.notificationId} item={n} />
                  ))}
              </div>
            ) : (
              <Empty>
                No reminders yet. Appointment reminders will appear here when
                available.
              </Empty>
            )}
          </>
        )
      )}
    </>
  );
}
