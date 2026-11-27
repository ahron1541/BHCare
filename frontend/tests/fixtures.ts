import { expect, type Page } from "@playwright/test";
export async function mockApi(
  page: Page,
  role: "Patient" | "Staff" | "Admin" = "Patient",
) {
  const user = {
    userId: role === "Patient" ? 1 : role === "Staff" ? 2 : 3,
    fullName: `Fictional ${role}`,
    email: `${role.toLowerCase()}@example.com`,
    phoneNumber: "00000000001",
    role,
  };
  const services = [{ serviceId: 1, serviceName: "Fictional Health Service" }];
  const schedules = [
    {
      scheduleId: 1,
      serviceId: 1,
      serviceName: services[0].serviceName,
      scheduleDate: "2099-12-15",
      scheduleTime: "09:00:00",
      scheduleStatus: "Available",
    },
  ];
  const appointments: any[] = [];
  const notifications = [
    {
      notificationId: 1,
      appointmentId: 1,
      notificationType: "Reminder",
      sentAt: "2099-12-14T00:00:00Z",
      serviceName: services[0].serviceName,
      scheduleDate: "2099-12-15",
      scheduleTime: "09:00:00",
      message: "Test reminder from the notification API.",
    },
  ];
  const calls: { method: string; path: string; body: any }[] = [];
  const state = {
    user,
    services,
    schedules,
    appointments,
    notifications,
    calls,
    logoutFail: false,
    apiFail: false,
    expired: false,
  };
  await page.route("**/api/v1/**", async (route) => {
    const r = route.request(),
      path = new URL(r.url()).pathname.replace("/api/v1", ""),
      method = r.method();
    const body = r.postDataJSON();
    calls.push({ method, path, body });
    const send = (data: any, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(data),
      });
    if (path === "/auth/login")
      return send({
        accessToken: "test-only-browser-token",
        user,
        expiresIn: 3600,
        tokenType: "Bearer",
      });
    if (path === "/auth/register") {
      expect(Object.keys(body).sort()).toEqual([
        "email",
        "fullName",
        "password",
        "phoneNumber",
        "securityAnswer",
        "securityQuestion",
      ]);
      return send(user, 201);
    }
    if (path === "/auth/forgot-password")
      return send({
        message: "Eligible account.",
        securityQuestion: "What is the fictional phrase?",
      });
    if (path === "/auth/reset-password") {
      expect(Object.keys(body).sort()).toEqual([
        "email",
        "newPassword",
        "securityAnswer",
      ]);
      return send({ message: "Password reset successfully." });
    }
    if (state.expired || !r.headers().authorization)
      return send({ message: "Authentication required." }, 401);
    if (path === "/auth/logout")
      return state.logoutFail
        ? send({ message: "Logout temporarily unavailable." }, 503)
        : send({ message: "Logged out successfully." });
    if (state.apiFail)
      return send(
        { message: "Temporarily unavailable. Please try again." },
        503,
      );
    if (path === "/users/me") return send(user);
    if (path.startsWith("/users")) {
      if (role !== "Admin") return send({ message: "Forbidden" }, 403);
      return send(path === "/users" ? [user] : user);
    }
    if (path === "/notifications") return send(notifications);
    if (path.startsWith("/services")) {
      const id = Number(path.split("/")[2]);
      if (method === "GET")
        return send(id ? services.find((s) => s.serviceId === id) : services);
      if (role === "Patient") return send({ message: "Forbidden" }, 403);
      if (method === "POST") {
        const s = { serviceId: services.length + 1, ...body };
        services.push(s);
        return send(s, 201);
      }
      if (method === "PATCH") {
        const s = services.find((s) => s.serviceId === id)!;
        Object.assign(s, body);
        return send(s);
      }
      services.splice(
        services.findIndex((s) => s.serviceId === id),
        1,
      );
      return route.fulfill({ status: 204 });
    }
    if (path.startsWith("/schedules")) {
      const id = Number(path.split("/")[2]);
      if (method === "GET") {
        const filter = new URL(r.url()).searchParams.get("serviceId");
        return send(
          id
            ? schedules.find((s) => s.scheduleId === id)
            : schedules.filter(
                (s) => !filter || s.serviceId === Number(filter),
              ),
        );
      }
      if (role === "Patient") return send({ message: "Forbidden" }, 403);
      if (method === "POST") {
        const s = {
          scheduleId: schedules.length + 1,
          ...body,
          serviceName: services.find((s) => s.serviceId === body.serviceId)
            ?.serviceName,
        };
        schedules.push(s);
        return send(s, 201);
      }
      if (method === "PATCH") {
        const s = schedules.find((s) => s.scheduleId === id)!;
        Object.assign(s, body);
        return send(s);
      }
      schedules.splice(
        schedules.findIndex((s) => s.scheduleId === id),
        1,
      );
      return route.fulfill({ status: 204 });
    }
    if (path.startsWith("/appointments")) {
      const id = Number(path.split("/")[2]);
      if (method === "GET")
        return send(
          id ? appointments.find((a) => a.appointmentId === id) : appointments,
        );
      if (method === "POST") {
        expect(role).toBe("Patient");
        expect(body).toEqual({
          serviceId: 1,
          scheduleDate: "2099-12-15",
          scheduleTime: "09:00:00",
        });
        const a = {
          appointmentId: appointments.length + 1,
          userId: 1,
          scheduleId: 1,
          appointmentStatus: "Pending",
          dateBooked: "2026-11-28T00:00:00Z",
        };
        appointments.push(a);
        return send(a, 201);
      }
      const a = appointments.find((a) => a.appointmentId === id)!;
      expect(Object.keys(body)).toEqual(["appointmentStatus"]);
      Object.assign(a, body);
      return send(a);
    }
    return send({ message: "Unmapped test request" }, 404);
  });
  return state;
}
export async function login(page: Page, role = "Patient") {
  await page.goto("/login");
  await page
    .getByLabel("Email address")
    .fill(role.toLowerCase() + "@example.com");
  await page
    .getByLabel("Password", { exact: true })
    .fill("fictional-test-only");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Fictional." }),
  ).toBeVisible();
}
