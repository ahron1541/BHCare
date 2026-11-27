export type Role = "Patient" | "Staff" | "Admin";
export interface User {
  userId: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
}
export interface HealthService {
  serviceId: number;
  serviceName: string;
}
export interface Schedule {
  scheduleId: number;
  serviceId: number;
  serviceName?: string;
  scheduleDate: string;
  scheduleTime: string;
  scheduleStatus: "Available" | "Unavailable";
}
export type AppointmentStatus =
  "Pending" | "Confirmed" | "Completed" | "Cancelled";
export interface Appointment {
  appointmentId: number;
  userId: number;
  scheduleId: number;
  appointmentStatus: AppointmentStatus;
  dateBooked: string;
}
export interface Notification {
  notificationId: number;
  appointmentId: number;
  notificationType: string;
  sentAt: string;
  serviceName?: string;
  scheduleDate?: string;
  scheduleTime?: string;
  message?: string;
}
export interface Registration {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  securityQuestion: string;
  securityAnswer: string;
}
export interface LoginResult {
  accessToken: string;
  user: User;
  expiresIn: number;
  tokenType: string;
}
