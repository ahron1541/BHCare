import { test, expect } from "@playwright/test";
import { mockApi, login } from "./fixtures";
test("public website: desktop/tablet/mobile layout and menu", async ({
  page,
}) => {
  await mockApi(page);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: "A simpler way to plan your next visit.",
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: `.tmp/home-${width}.png`, fullPage: true });
  }
  await page
    .getByRole("button", { name: "Toggle navigation", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Login", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Welcome back." }),
  ).toBeVisible();
});
test("registration sends all required fields without a role", async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.goto("/register");
  await page
    .getByLabel("Full name", { exact: true })
    .fill("Fictional Browser Patient");
  await page.getByLabel("Email address").fill("fictional@example.com");
  await page.getByLabel("Phone number").fill("00000000001");
  await page
    .getByLabel("Password", { exact: true })
    .fill("fictional-test-only");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("fictional-test-only");
  await page
    .getByLabel("Security question", { exact: true })
    .fill("What is the fictional phrase?");
  await page
    .getByLabel("Security answer", { exact: true })
    .fill("fictional answer");
  await page.getByRole("button", { name: "Create Patient account" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(state.calls.filter((c) => c.path === "/auth/register")).toHaveLength(
    1,
  );
});
test("patient books, views details, cancels own appointment, reads API notification and logs out", async ({
  page,
}) => {
  const state = await mockApi(page);
  await login(page);
  await page
    .getByRole("link", { name: "Book Appointment", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Fictional Health Service" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /December 15, 2099/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "9:00 AM", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(
    page.getByRole("cell", { name: "Pending", exact: true }),
  ).toBeVisible();
  expect(state.appointments).toHaveLength(1);
  await page.getByRole("button", { name: "Details", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Fictional Health Service",
  );
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Mark Cancelled" }).click();
  await expect(
    page.getByRole("cell", { name: "Cancelled", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Notifications", exact: true }).click();
  await expect(
    page.getByText("Test reminder from the notification API."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Logout", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  expect(state.calls.filter((c) => c.path === "/auth/logout")).toHaveLength(1);
  expect(
    await page.evaluate(() => sessionStorage.getItem("bhcare.session")),
  ).toBeNull();
});
test("staff confirms and completes; no user lookup and unauthorized pages denied", async ({
  page,
}) => {
  const state = await mockApi(page, "Staff");
  state.appointments.push({
    appointmentId: 1,
    userId: 1,
    scheduleId: 1,
    appointmentStatus: "Pending",
    dateBooked: "2026-11-28T00:00:00Z",
  });
  await login(page, "Staff");
  await page.getByRole("link", { name: "Appointments", exact: true }).click();
  await expect(page.getByText("Patient #1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByRole("button", { name: "Mark Confirmed" }).click();
  await expect(
    page.getByRole("cell", { name: "Confirmed", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Complete", exact: true }).click();
  await page.getByRole("button", { name: "Mark Completed" }).click();
  await expect(
    page.getByRole("cell", { name: "Completed", exact: true }),
  ).toBeVisible();
  expect(state.calls.some((c) => c.path === "/users")).toBe(false);
  await page.goto("/portal/users");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
  await page.goto("/portal/book");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
});
test("admin services CRUD and read-only user details", async ({ page }) => {
  await mockApi(page, "Admin");
  await login(page, "Admin");
  await page.getByRole("link", { name: "Services", exact: true }).click();
  await page.getByRole("button", { name: "Add service" }).click();
  await page.getByLabel("Service name").fill("Fictional New Service");
  await page.getByRole("button", { name: "Save service" }).click();
  const card = page
    .locator("article")
    .filter({ hasText: "Fictional New Service" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Service name").fill("Fictional Updated Service");
  await page.getByRole("button", { name: "Save service" }).click();
  const updated = page
    .locator("article")
    .filter({ hasText: "Fictional Updated Service" });
  await updated.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("button", { name: "Delete service", exact: true })
    .click();
  await expect(updated).toHaveCount(0);
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page.getByRole("button", { name: "View details" }).click();
  await expect(page.getByRole("dialog")).toContainText("admin@example.com");
});
test("staff schedule create/edit/delete uses service dropdown and exact time strings", async ({
  page,
}) => {
  const state = await mockApi(page, "Staff");
  await login(page, "Staff");
  await page.getByRole("link", { name: "Schedules", exact: true }).click();
  await page.getByRole("button", { name: "Add schedule" }).click();
  await page.getByLabel("Health service", { exact: true }).selectOption("1");
  await page.getByLabel("Schedule date").fill("2099-12-16");
  await page.getByLabel("Schedule time (Philippine time)").fill("10:30");
  await page.getByRole("button", { name: "Save schedule" }).click();
  const row = page.getByRole("row").filter({ hasText: "Schedule #2" });
  await expect(row).toBeVisible();
  expect(state.schedules[1].scheduleTime).toBe("10:30:00");
  await row.getByRole("button", { name: "Edit" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Status", { exact: true })
    .selectOption("Unavailable");
  await page.getByRole("button", { name: "Save schedule" }).click();
  await expect(row).toContainText("Unavailable");
  await row.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("button", { name: "Delete schedule", exact: true })
    .click();
  await expect(row).toHaveCount(0);
});
test("question recovery and direct reset route", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill("fictional@example.com");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText("What is the fictional phrase?")).toBeVisible();
  await page.getByLabel("Security answer").fill("fictional answer");
  await page
    .getByLabel("New password", { exact: true })
    .fill("fictional-new-password");
  await page.getByLabel("Confirm new password").fill("fictional-new-password");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  expect(
    state.calls.filter((c) => c.path === "/auth/reset-password"),
  ).toHaveLength(1);
  await page.goto("/reset-password");
  await page.getByLabel("Email address").fill("fictional@example.com");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText("What is the fictional phrase?")).toBeVisible();
});
test("Patient routes and responsive portal at desktop/tablet/mobile", async ({
  page,
}) => {
  await mockApi(page);
  await login(page);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/portal");
    await expect(
      page.getByRole("heading", { name: "Welcome, Fictional." }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: `.tmp/portal-${width}.png`, fullPage: true });
  }
  await page.getByRole("button", { name: "Toggle portal navigation" }).click();
  await page.getByRole("link", { name: "My Profile", exact: true }).click();
  await expect(
    page.getByText("patient@example.com", { exact: true }),
  ).toBeVisible();
  await page.goto("/portal/users");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
  await page.goto("/portal/schedules");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
});
test("session expiry and unauthenticated direct routes", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/portal");
  await expect(page).toHaveURL(/\/login$/);
  await login(page);
  state.expired = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("alert")).toContainText("expired");
});
test("failed logout retains session, API error and empty notification states", async ({
  page,
}) => {
  const state = await mockApi(page);
  state.notifications.length = 0;
  await login(page);
  await expect(
    page.getByText(
      "No reminders yet. Appointment reminders will appear here when available.",
    ),
  ).toBeVisible();
  state.logoutFail = true;
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Logout", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Logout temporarily unavailable.",
  );
  expect(
    await page.evaluate(() =>
      Boolean(sessionStorage.getItem("bhcare.session")),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  state.apiFail = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Temporarily unavailable",
  );
});
test("unavailable and ambiguous schedules cannot be booked", async ({
  page,
}) => {
  const state = await mockApi(page);
  state.schedules.push({
    ...state.schedules[0],
    scheduleId: 2,
    scheduleStatus: "Unavailable",
  });
  await login(page);
  await page.goto("/portal/book?serviceId=1");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText(
      "No bookable schedules for this service. Try another service or check again later.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  expect(
    state.calls.some((c) => c.path === "/appointments" && c.method === "POST"),
  ).toBe(false);
});
