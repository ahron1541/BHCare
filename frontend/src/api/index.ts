import { request } from "./client";
import type {
  Appointment,
  AppointmentStatus,
  HealthService,
  LoginResult,
  Notification,
  Registration,
  Schedule,
  User,
} from "../types";
export const authApi = {
  login: (email: string, password: string) =>
    request<LoginResult>("/auth/login", "POST", { email, password }, false),
  register: (body: Registration) =>
    request<User>("/auth/register", "POST", body, false),
  logout: () => request<{ message: string }>("/auth/logout", "POST"),
  forgot: (email: string) =>
    request<{ message: string; securityQuestion?: string }>(
      "/auth/forgot-password",
      "POST",
      { email },
      false,
    ),
  reset: (email: string, securityAnswer: string, newPassword: string) =>
    request<{ message: string }>(
      "/auth/reset-password",
      "POST",
      { email, securityAnswer, newPassword },
      false,
    ),
};
export const usersApi = {
  me: () => request<User>("/users/me"),
  list: () => request<User[]>("/users"),
  one: (id: number) => request<User>(`/users/${id}`),
};
export const servicesApi = {
  list: () => request<HealthService[]>("/services"),
  one: (id: number) => request<HealthService>(`/services/${id}`),
  save: (serviceName: string, id?: number) =>
    request<HealthService>(
      id ? `/services/${id}` : "/services",
      id ? "PATCH" : "POST",
      { serviceName },
    ),
  remove: (id: number) => request<void>(`/services/${id}`, "DELETE"),
};
export const schedulesApi = {
  list: (serviceId?: number) =>
    request<Schedule[]>(
      "/schedules" + (serviceId ? `?serviceId=${serviceId}` : ""),
    ),
  one: (id: number) => request<Schedule>(`/schedules/${id}`),
  save: (body: Omit<Schedule, "scheduleId" | "serviceName">, id?: number) =>
    request<Schedule>(
      id ? `/schedules/${id}` : "/schedules",
      id ? "PATCH" : "POST",
      body,
    ),
  remove: (id: number) => request<void>(`/schedules/${id}`, "DELETE"),
};
export const appointmentsApi = {
  list: () => request<Appointment[]>("/appointments"),
  one: (id: number) => request<Appointment>(`/appointments/${id}`),
  book: (body: {
    serviceId: number;
    scheduleDate: string;
    scheduleTime: string;
  }) => request<Appointment>("/appointments", "POST", body),
  update: (id: number, appointmentStatus: AppointmentStatus) =>
    request<Appointment>(`/appointments/${id}`, "PATCH", { appointmentStatus }),
};
export const notificationsApi = {
  list: () => request<Notification[]>("/notifications"),
};
