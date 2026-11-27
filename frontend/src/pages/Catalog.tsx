import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Plus, Stethoscope, RefreshCw } from "lucide-react";
import { schedulesApi, servicesApi } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLoad } from "../hooks/useLoad";
import {
  Confirm,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
  Badge,
  useToast,
} from "../components/ui";
import { dateLabel, timeLabel } from "../utils/format";
import type { HealthService, Schedule } from "../types";
export function ServicesPage() {
  const { user } = useAuth(),
    toast = useToast();
  const resource = useLoad(servicesApi.list);
  const [edit, setEdit] = useState<HealthService | "new" | null>(null),
    [remove, setRemove] = useState<HealthService | null>(null),
    [search, setSearch] = useState("");
  const management = user?.role !== "Patient";
  return (
    <>
      <PageTitle
        title={management ? "Health services" : "Find a health service"}
        description="Services currently listed by your barangay health center."
      >
        <button
          className="button secondary"
          disabled={resource.loading}
          onClick={() => void resource.reload()}
        >
          <RefreshCw size={16} /> Refresh
        </button>
        {management && (
          <button className="button" onClick={() => setEdit("new")}>
            <Plus size={17} /> Add service
          </button>
        )}
      </PageTitle>
      <Field
        label="Search services"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by service name"
      />
      <ErrorBox message={resource.error} retry={() => void resource.reload()} />
      {resource.loading ? (
        <Loading />
      ) : (
        !resource.error && (
          <div className="card-grid">
            {resource.data
              ?.filter((s) =>
                s.serviceName.toLowerCase().includes(search.toLowerCase()),
              )
              .map((s) => (
                <article className="card service-card" key={s.serviceId}>
                  <Stethoscope size={28} />
                  <h2>{s.serviceName}</h2>
                  {management ? (
                    <div className="actions">
                      <button
                        className="button secondary"
                        onClick={() => setEdit(s)}
                      >
                        Edit
                      </button>
                      <button
                        className="text-button danger"
                        onClick={() => setRemove(s)}
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <Link
                      className="button secondary"
                      to={`/portal/book?serviceId=${s.serviceId}`}
                    >
                      Book appointment
                    </Link>
                  )}
                </article>
              ))}
            {!resource.data?.some((s) =>
              s.serviceName.toLowerCase().includes(search.toLowerCase()),
            ) && <Empty>No services found.</Empty>}
          </div>
        )
      )}
      {edit && (
        <ServiceForm
          value={edit}
          close={() => setEdit(null)}
          saved={() => {
            toast("Service saved.");
            void resource.reload();
          }}
        />
      )}{" "}
      {remove && (
        <Confirm
          title="Delete service?"
          text={`Delete ${remove.serviceName}? Services linked to schedules cannot be deleted.`}
          close={() => setRemove(null)}
          confirmText="Delete service"
          action={async () => {
            await servicesApi.remove(remove.serviceId);
            toast("Service deleted.");
            await resource.reload();
          }}
        />
      )}
    </>
  );
}
function ServiceForm({
  value,
  close,
  saved,
}: {
  value: HealthService | "new";
  close: () => void;
  saved: () => void;
}) {
  const [name, setName] = useState(value === "new" ? "" : value.serviceName),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    if (!name.trim()) {
      setError("Enter a service name.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await servicesApi.save(
        name.trim(),
        value === "new" ? undefined : value.serviceId,
      );
      saved();
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={value === "new" ? "Add service" : "Edit service"}
      close={close}
      busy={busy}
    >
      <form onSubmit={submit}>
        <Field
          label="Service name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={100}
          disabled={busy}
        />
        <ErrorBox message={error} />
        <div className="dialog-actions">
          <button
            type="button"
            className="button secondary"
            onClick={close}
            disabled={busy}
          >
            Cancel
          </button>
          <button className="button" disabled={busy}>
            {busy ? "Saving…" : "Save service"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function SchedulesPage() {
  const toast = useToast();
  const resource = useLoad(async () => ({
    schedules: await schedulesApi.list(),
    services: await servicesApi.list(),
  }));
  const [edit, setEdit] = useState<Schedule | "new" | null>(null),
    [remove, setRemove] = useState<Schedule | null>(null),
    [serviceId, setServiceId] = useState(""),
    [status, setStatus] = useState("");
  const rows =
    resource.data?.schedules.filter(
      (s) =>
        (!serviceId || s.serviceId === Number(serviceId)) &&
        (!status || s.scheduleStatus === status),
    ) ?? [];
  return (
    <>
      <PageTitle
        title="Schedules"
        description="Manage the dates and times patients can choose."
      >
        <button
          className="button secondary"
          onClick={() => void resource.reload()}
          disabled={resource.loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
        <button
          className="button"
          disabled={!resource.data?.services.length}
          onClick={() => setEdit("new")}
        >
          <Plus size={17} /> Add schedule
        </button>
      </PageTitle>
      <div className="filters">
        <Select
          label="Service"
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
        >
          <option value="">All services</option>
          {resource.data?.services.map((s) => (
            <option key={s.serviceId} value={s.serviceId}>
              {s.serviceName}
            </option>
          ))}
        </Select>
        <Select
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option>Available</option>
          <option>Unavailable</option>
        </Select>
      </div>
      <ErrorBox message={resource.error} retry={() => void resource.reload()} />
      {resource.loading ? (
        <Loading />
      ) : (
        !resource.error && (
          <>
            {!resource.data?.services.length && (
              <p className="notice">
                Add a health service before creating a schedule.
              </p>
            )}
            {rows.length ? (
              <div className="table-wrap" tabIndex={0} aria-label="Schedules">
                <table>
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Date</th>
                      <th>Time · PHT</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => (
                      <tr key={s.scheduleId}>
                        <td>
                          <strong>
                            {s.serviceName ??
                              resource.data?.services.find(
                                (v) => v.serviceId === s.serviceId,
                              )?.serviceName}
                          </strong>
                          <small>Schedule #{s.scheduleId}</small>
                        </td>
                        <td>{dateLabel(s.scheduleDate)}</td>
                        <td>{timeLabel(s.scheduleTime)}</td>
                        <td>
                          <Badge value={s.scheduleStatus} />
                        </td>
                        <td>
                          <div className="actions">
                            <button
                              className="text-button"
                              onClick={() => setEdit(s)}
                            >
                              Edit
                            </button>
                            <button
                              className="text-button danger"
                              onClick={() => setRemove(s)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No schedules match these filters.</Empty>
            )}
          </>
        )
      )}
      {edit && resource.data && (
        <ScheduleForm
          value={edit}
          services={resource.data.services}
          close={() => setEdit(null)}
          saved={() => {
            toast("Schedule saved.");
            void resource.reload();
          }}
        />
      )}{" "}
      {remove && (
        <Confirm
          title="Delete schedule?"
          text={`Delete the schedule on ${dateLabel(remove.scheduleDate)} at ${timeLabel(remove.scheduleTime)}? Schedules linked to appointments cannot be deleted.`}
          confirmText="Delete schedule"
          close={() => setRemove(null)}
          action={async () => {
            await schedulesApi.remove(remove.scheduleId);
            toast("Schedule deleted.");
            await resource.reload();
          }}
        />
      )}
    </>
  );
}
function ScheduleForm({
  value,
  services,
  close,
  saved,
}: {
  value: Schedule | "new";
  services: HealthService[];
  close: () => void;
  saved: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  const existing = value === "new" ? undefined : value;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await schedulesApi.save(
        {
          serviceId: Number(f.serviceId),
          scheduleDate: f.scheduleDate,
          scheduleTime:
            f.scheduleTime.length === 5
              ? f.scheduleTime + ":00"
              : f.scheduleTime,
          scheduleStatus: f.scheduleStatus as Schedule["scheduleStatus"],
        },
        existing?.scheduleId,
      );
      saved();
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={existing ? "Edit schedule" : "Add schedule"}
      busy={busy}
      close={close}
    >
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <Select
            label="Health service"
            name="serviceId"
            defaultValue={existing?.serviceId ?? ""}
            required
          >
            <option value="" disabled>
              Choose a service
            </option>
            {services.map((s) => (
              <option key={s.serviceId} value={s.serviceId}>
                {s.serviceName}
              </option>
            ))}
          </Select>
          <Field
            label="Schedule date"
            name="scheduleDate"
            type="date"
            defaultValue={existing?.scheduleDate}
            min="1000-01-01"
            max="9999-12-31"
            required
          />
          <Field
            label="Schedule time (Philippine time)"
            name="scheduleTime"
            type="time"
            step="1"
            defaultValue={existing?.scheduleTime}
            required
          />
          <Select
            label="Status"
            name="scheduleStatus"
            defaultValue={existing?.scheduleStatus ?? "Available"}
          >
            <option>Available</option>
            <option>Unavailable</option>
          </Select>
          <ErrorBox message={error} />
          <div className="dialog-actions">
            <button className="button secondary" type="button" onClick={close}>
              Cancel
            </button>
            <button className="button" disabled={busy}>
              {busy ? "Saving…" : "Save schedule"}
            </button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
