import { useState } from "react";
import { Bell, RefreshCw } from "lucide-react";
import { notificationsApi, usersApi } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLoad } from "../hooks/useLoad";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
} from "../components/ui";
import { dateLabel, stampLabel, timeLabel } from "../utils/format";
import type { Notification, User } from "../types";
export function NotificationCard({ item }: { item: Notification }) {
  return (
    <article className="notification card">
      <div className="notification-icon">
        <Bell size={22} />
      </div>
      <div>
        <div className="notification-title">
          <h2>{item.notificationType}</h2>
          <small>{stampLabel(item.sentAt)}</small>
        </div>
        <p>{item.message ?? "An appointment notification is available."}</p>
        {item.serviceName && (
          <p className="muted small">
            {item.serviceName} · {dateLabel(item.scheduleDate)} ·{" "}
            {timeLabel(item.scheduleTime)} PHT
          </p>
        )}
        <small className="muted">Appointment #{item.appointmentId}</small>
      </div>
    </article>
  );
}
export function NotificationsPage() {
  const items = useLoad(notificationsApi.list);
  return (
    <>
      <PageTitle
        title="Notifications"
        description="Appointment updates and reminders recorded inside BHCare."
      >
        <button
          className="button secondary"
          onClick={() => void items.reload()}
          disabled={items.loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </PageTitle>
      <ErrorBox message={items.error} retry={() => void items.reload()} />
      {items.loading ? (
        <Loading />
      ) : (
        !items.error &&
        (items.data?.length ? (
          <div className="stack">
            {[...items.data].reverse().map((n) => (
              <NotificationCard item={n} key={n.notificationId} />
            ))}
          </div>
        ) : (
          <Empty>
            No reminders yet. Appointment reminders will appear here when
            available.
          </Empty>
        ))
      )}
      <p className="muted small">
        These are in-system records, not SMS or email messages.
      </p>
    </>
  );
}
function UserDetails({ user }: { user: User }) {
  return (
    <dl className="details">
      <div>
        <dt>Full name</dt>
        <dd>{user.fullName}</dd>
      </div>
      <div>
        <dt>Email</dt>
        <dd>{user.email}</dd>
      </div>
      <div>
        <dt>Phone number</dt>
        <dd>{user.phoneNumber}</dd>
      </div>
      <div>
        <dt>Role</dt>
        <dd>
          <Badge value={user.role} />
        </dd>
      </div>
    </dl>
  );
}
export function ProfilePage() {
  const { user } = useAuth();
  const profile = useLoad(usersApi.me, [user?.userId]);
  return (
    <>
      <PageTitle
        title="My profile"
        description="Your current account information."
      />
      <section className="card narrow">
        <ErrorBox message={profile.error} retry={() => void profile.reload()} />
        {profile.loading ? (
          <Loading />
        ) : (
          profile.data && <UserDetails user={profile.data} />
        )}
        <p className="muted small">
          Account information is shown as recorded by the health center.
        </p>
      </section>
    </>
  );
}
export function UsersPage() {
  const users = useLoad(usersApi.list);
  const [search, setSearch] = useState(""),
    [role, setRole] = useState(""),
    [id, setId] = useState<number | null>(null);
  const rows =
    users.data?.filter(
      (u) =>
        (!role || role === u.role) &&
        `${u.fullName} ${u.email}`.toLowerCase().includes(search.toLowerCase()),
    ) ?? [];
  return (
    <>
      <PageTitle
        title="User records"
        description="View registered account details. Only Admin can access this page."
      >
        <button
          className="button secondary"
          onClick={() => void users.reload()}
          disabled={users.loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </PageTitle>
      <div className="filters">
        <Field
          label="Search users"
          type="search"
          placeholder="Name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">All roles</option>
          {["Patient", "Staff", "Admin"].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Select>
      </div>
      <ErrorBox message={users.error} retry={() => void users.reload()} />
      {users.loading ? (
        <Loading />
      ) : (
        !users.error &&
        (rows.length ? (
          <div className="table-wrap" tabIndex={0} aria-label="User records">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.userId}>
                    <td>
                      <strong>{u.fullName}</strong>
                      <small>User #{u.userId}</small>
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <Badge value={u.role} />
                    </td>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => setId(u.userId)}
                      >
                        View details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No users match these filters.</Empty>
        ))
      )}
      {id && <UserDetail id={id} close={() => setId(null)} />}
    </>
  );
}
function UserDetail({ id, close }: { id: number; close: () => void }) {
  const user = useLoad(() => usersApi.one(id), [id]);
  return (
    <Modal title="User details" close={close}>
      {user.loading ? (
        <Loading />
      ) : user.error ? (
        <ErrorBox message={user.error} retry={() => void user.reload()} />
      ) : (
        user.data && <UserDetails user={user.data} />
      )}
      <button className="button secondary" onClick={close}>
        Close
      </button>
    </Modal>
  );
}
