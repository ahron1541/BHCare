import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Plus } from "lucide-react";
import { appointmentsApi, schedulesApi, usersApi } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLoad } from "../hooks/useLoad";
import {
  Badge,
  Confirm,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
  useToast,
} from "../components/ui";
import { dateLabel, stampLabel, timeLabel, transitions } from "../utils/format";
import type { Appointment, AppointmentStatus } from "../types";
export function AppointmentsPage() {
  const { user } = useAuth(),
    toast = useToast();
  const resource = useLoad(async () => {
    const [appointments, schedules, users] = await Promise.all([
      appointmentsApi.list(),
      schedulesApi.list(),
      user?.role === "Admin" ? usersApi.list() : Promise.resolve([]),
    ]);
    return { appointments, schedules, users };
  }, [user?.userId, user?.role]);
  const [status, setStatus] = useState(""),
    [search, setSearch] = useState(""),
    [detailId, setDetailId] = useState<number | null>(null),
    [action, setAction] = useState<{
      appointment: Appointment;
      status: AppointmentStatus;
    } | null>(null);
  const schedule = (a: Appointment) =>
    resource.data?.schedules.find((s) => s.scheduleId === a.scheduleId);
  const patient = (a: Appointment) =>
    user?.role === "Patient"
      ? user.fullName
      : (resource.data?.users.find((u) => u.userId === a.userId)?.fullName ??
        `Patient #${a.userId}`);
  const rows =
    resource.data?.appointments
      .filter(
        (a) =>
          (!status || a.appointmentStatus === status) &&
          `${a.appointmentId} ${patient(a)} ${schedule(a)?.serviceName ?? ""} ${schedule(a)?.scheduleDate ?? ""}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .sort((a, b) => b.appointmentId - a.appointmentId) ?? [];
  return (
    <>
      <PageTitle
        title={user?.role === "Patient" ? "My appointments" : "Appointments"}
        description="Follow appointment updates and manage eligible status changes."
      >
        <button
          className="button secondary"
          onClick={() => void resource.reload()}
          disabled={resource.loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
        {user?.role === "Patient" && (
          <Link className="button" to="/portal/book">
            <Plus size={16} /> Book appointment
          </Link>
        )}
      </PageTitle>
      <div className="filters">
        <Field
          label="Search appointments"
          type="search"
          placeholder="Service, date or reference"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Appointment status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {["Pending", "Confirmed", "Completed", "Cancelled"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>
      {user?.role === "Staff" && (
        <p className="muted small">
          Patients are shown by reference. Personal user records are available
          only to Admin.
        </p>
      )}
      <ErrorBox message={resource.error} retry={() => void resource.reload()} />
      {resource.loading ? (
        <Loading />
      ) : (
        !resource.error &&
        (rows.length ? (
          <div className="table-wrap" tabIndex={0} aria-label="Appointments">
            <table>
              <thead>
                <tr>
                  <th>Appointment</th>
                  {user?.role !== "Patient" && <th>Patient</th>}
                  <th>Schedule · PHT</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.appointmentId}>
                    <td>
                      <strong>
                        {schedule(a)?.serviceName ??
                          `Schedule #${a.scheduleId}`}
                      </strong>
                      <small>Appointment #{a.appointmentId}</small>
                    </td>
                    {user?.role !== "Patient" && <td>{patient(a)}</td>}
                    <td>
                      {dateLabel(schedule(a)?.scheduleDate)}
                      <small>{timeLabel(schedule(a)?.scheduleTime)}</small>
                    </td>
                    <td>
                      <Badge value={a.appointmentStatus} />
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          className="text-button"
                          onClick={() => setDetailId(a.appointmentId)}
                        >
                          Details
                        </button>
                        {transitions(a.appointmentStatus, user!.role).map(
                          (s) => (
                            <button
                              key={s}
                              className={`text-button ${s === "Cancelled" ? "danger" : ""}`}
                              onClick={() =>
                                setAction({ appointment: a, status: s })
                              }
                            >
                              {s === "Confirmed"
                                ? "Confirm"
                                : s === "Completed"
                                  ? "Complete"
                                  : "Cancel"}
                            </button>
                          ),
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>
            No appointments match this view.
            {user?.role === "Patient" && (
              <Link to="/portal/book"> Book your first appointment.</Link>
            )}
          </Empty>
        ))
      )}
      {detailId && (
        <AppointmentDetail id={detailId} close={() => setDetailId(null)} />
      )}{" "}
      {action && (
        <Confirm
          title={`${action.status === "Cancelled" ? "Cancel" : action.status === "Confirmed" ? "Confirm" : "Complete"} appointment?`}
          text={`Appointment #${action.appointment.appointmentId} will be marked ${action.status}. ${["Cancelled", "Completed"].includes(action.status) ? "This is a final status and cannot be changed again." : "The patient can see this update in their account."}`}
          confirmText={`Mark ${action.status}`}
          close={() => setAction(null)}
          action={async () => {
            await appointmentsApi.update(
              action.appointment.appointmentId,
              action.status,
            );
            toast(`Appointment marked ${action.status}.`);
            await resource.reload();
          }}
        />
      )}
    </>
  );
}
function AppointmentDetail({ id, close }: { id: number; close: () => void }) {
  const item = useLoad(async () => {
    const a = await appointmentsApi.one(id);
    const s = await schedulesApi.one(a.scheduleId);
    return { a, s };
  }, [id]);
  return (
    <Modal title={`Appointment #${id}`} close={close}>
      {item.loading ? (
        <Loading />
      ) : item.error ? (
        <ErrorBox message={item.error} retry={() => void item.reload()} />
      ) : (
        item.data && (
          <dl className="details">
            <div>
              <dt>Service</dt>
              <dd>{item.data.s.serviceName}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{dateLabel(item.data.s.scheduleDate)}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{timeLabel(item.data.s.scheduleTime)} · PHT</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <Badge value={item.data.a.appointmentStatus} />
              </dd>
            </div>
            <div>
              <dt>Booked</dt>
              <dd>{stampLabel(item.data.a.dateBooked)}</dd>
            </div>
          </dl>
        )
      )}
      <button className="button secondary" onClick={close}>
        Close
      </button>
    </Modal>
  );
}
