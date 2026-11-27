import type { AppointmentStatus, Role, Schedule } from "../types";
const zone = "Asia/Manila";
export const dateLabel = (date?: string) =>
  date
    ? new Intl.DateTimeFormat("en-PH", {
        timeZone: zone,
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date(date + "T12:00:00+08:00"))
    : "Schedule unavailable";
export const timeLabel = (time?: string) =>
  time
    ? new Intl.DateTimeFormat("en-PH", {
        timeZone: zone,
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date("2000-01-01T" + time + "+08:00"))
    : "—";
export const stampLabel = (stamp: string) =>
  new Intl.DateTimeFormat("en-PH", {
    timeZone: zone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(stamp));
export const future = (s: Schedule) =>
  new Date(`${s.scheduleDate}T${s.scheduleTime}+08:00`).getTime() >= Date.now();
export const transitions = (
  status: AppointmentStatus,
  role: Role,
): AppointmentStatus[] =>
  status === "Pending"
    ? role === "Patient"
      ? ["Cancelled"]
      : ["Confirmed", "Cancelled"]
    : status === "Confirmed"
      ? role === "Patient"
        ? ["Cancelled"]
        : ["Completed", "Cancelled"]
      : [];
