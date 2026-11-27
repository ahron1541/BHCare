import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarCheck, Check } from "lucide-react";
import { appointmentsApi, schedulesApi, servicesApi } from "../api";
import { useLoad } from "../hooks/useLoad";
import {
  Empty,
  ErrorBox,
  Loading,
  PageTitle,
  useToast,
} from "../components/ui";
import { dateLabel, timeLabel, future } from "../utils/format";
export function BookingPage() {
  const [params] = useSearchParams();
  const [serviceId, setServiceId] = useState(
      Number(params.get("serviceId")) || 0,
    ),
    [day, setDay] = useState(""),
    [time, setTime] = useState(""),
    [step, setStep] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    navigate = useNavigate(),
    toast = useToast();
  const services = useLoad(servicesApi.list),
    schedules = useLoad(
      () => (serviceId ? schedulesApi.list(serviceId) : Promise.resolve([])),
      [serviceId],
    );
  const selectedService = services.data?.find((s) => s.serviceId === serviceId);
  // Keep only unambiguous, available future wall-clock slots; the backend makes the final decision.
  const all = schedules.data ?? [];
  const slots = all.filter(
    (s) =>
      s.scheduleStatus === "Available" &&
      future(s) &&
      all.filter(
        (other) =>
          other.serviceId === s.serviceId &&
          other.scheduleDate === s.scheduleDate &&
          other.scheduleTime === s.scheduleTime,
      ).length === 1,
  );
  const days = [...new Set(slots.map((s) => s.scheduleDate))].sort();
  const times = slots
    .filter((s) => s.scheduleDate === day)
    .sort((a, b) => a.scheduleTime.localeCompare(b.scheduleTime));
  const selectedSlot = slots.find(
    (s) => s.scheduleDate === day && s.scheduleTime === time,
  );
  async function book() {
    if (lock.current || !selectedSlot || !selectedService) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await appointmentsApi.book({
        serviceId,
        scheduleDate: day,
        scheduleTime: time,
      });
      toast(
        `Appointment #${result.appointmentId} booked. Status: ${result.appointmentStatus}.`,
      );
      navigate("/portal/appointments", { replace: true });
    } catch (e) {
      setError((e as Error).message);
      void schedules.reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        title="Book an appointment"
        description="Choose an existing service and available schedule. All times are Philippine time."
      />
      <ol className="booking-steps" aria-label="Booking progress">
        {["Service", "Date", "Time", "Review"].map((s, i) => (
          <li
            className={step === i + 1 ? "current" : step > i + 1 ? "done" : ""}
            key={s}
          >
            <span>{step > i + 1 ? <Check size={16} /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <section className="card booking-card">
        <ErrorBox message={error} />
        <ErrorBox
          message={services.error}
          retry={() => void services.reload()}
        />
        <ErrorBox
          message={schedules.error}
          retry={() => void schedules.reload()}
        />
        {step === 1 && (
          <>
            <h2>Which service do you need?</h2>
            <p className="muted">
              Select a service to see its available schedules.
            </p>
            {services.loading ? (
              <Loading />
            ) : services.data?.length ? (
              <div className="choices">
                {services.data.map((s) => (
                  <button
                    className={`choice ${serviceId === s.serviceId ? "selected" : ""}`}
                    aria-pressed={serviceId === s.serviceId}
                    key={s.serviceId}
                    onClick={() => {
                      setServiceId(s.serviceId);
                      setDay("");
                      setTime("");
                    }}
                  >
                    <CalendarCheck size={20} />
                    {s.serviceName}
                    {serviceId === s.serviceId && <Check size={18} />}
                  </button>
                ))}
              </div>
            ) : (
              !services.error && (
                <Empty>No health services are listed yet.</Empty>
              )
            )}
          </>
        )}
        {step === 2 && (
          <>
            <h2>Choose an available date</h2>
            <p className="muted">{selectedService?.serviceName}</p>
            {schedules.loading ? (
              <Loading />
            ) : days.length ? (
              <div className="choices">
                {days.map((d) => (
                  <button
                    className={`choice ${day === d ? "selected" : ""}`}
                    aria-pressed={day === d}
                    key={d}
                    onClick={() => {
                      setDay(d);
                      setTime("");
                    }}
                  >
                    {dateLabel(d)}
                  </button>
                ))}
              </div>
            ) : (
              !schedules.error && (
                <Empty>
                  No bookable schedules for this service. Try another service or
                  check again later.
                </Empty>
              )
            )}
            <p className="muted small">
              Unavailable, past, or duplicate time slots cannot be selected
              here.
            </p>
          </>
        )}
        {step === 3 && (
          <>
            <h2>Choose a time</h2>
            <p className="muted">{dateLabel(day)} · Philippine time</p>
            <div className="choices times">
              {times.map((s) => (
                <button
                  className={`choice ${time === s.scheduleTime ? "selected" : ""}`}
                  aria-pressed={time === s.scheduleTime}
                  key={s.scheduleId}
                  onClick={() => setTime(s.scheduleTime)}
                >
                  {timeLabel(s.scheduleTime)}
                </button>
              ))}
            </div>
            {!times.length && (
              <Empty>
                No available times. Go back and choose another date.
              </Empty>
            )}
          </>
        )}
        {step === 4 && (
          <>
            <h2>Review your appointment</h2>
            <p className="muted">
              Your request will be Pending until health center staff confirms
              it.
            </p>
            <dl className="details">
              <div>
                <dt>Service</dt>
                <dd>{selectedService?.serviceName}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{dateLabel(day)}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{timeLabel(time)} · PHT</dd>
              </div>
            </dl>
            {!selectedSlot && (
              <ErrorBox message="This slot is no longer available. Go back and choose another schedule." />
            )}
          </>
        )}
        <div className="booking-actions">
          {step > 1 ? (
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => {
                setStep(step - 1);
                setError("");
              }}
            >
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <Link className="button secondary" to="/portal">
              Cancel
            </Link>
          )}
          {step < 4 ? (
            <button
              className="button"
              disabled={
                services.loading ||
                !!services.error ||
                (step === 1
                  ? !selectedService
                  : schedules.loading ||
                    !!schedules.error ||
                    (step === 2 ? !days.includes(day) : !selectedSlot))
              }
              onClick={() => setStep(step + 1)}
            >
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <button
              className="button"
              disabled={busy || !selectedSlot || schedules.loading}
              onClick={book}
            >
              {busy ? "Booking…" : "Confirm booking"}
            </button>
          )}
        </div>
      </section>
    </>
  );
}
