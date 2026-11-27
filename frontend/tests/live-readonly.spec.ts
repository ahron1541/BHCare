import { test, expect } from "@playwright/test";
test("real Vite proxy: protected API and invalid login stay unauthorized without database writes", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.BHCARE_LIVE_READONLY !== "1",
    "Opt in only with the existing backend running. No valid account is used.",
  );
  for (const path of [
    "/services",
    "/users/me",
    "/appointments",
    "/notifications",
  ]) {
    const viaProxy = await request.get("/api/v1" + path);
    const direct = await request.get("http://127.0.0.1:3000/api/v1" + path);
    expect(viaProxy.status()).toBe(401);
    expect(await viaProxy.json()).toEqual(await direct.json());
  }
  await page.goto("/login");
  await page
    .getByLabel("Email address")
    .fill("no-account-" + crypto.randomUUID() + "@example.com");
  await page
    .getByLabel("Password", { exact: true })
    .fill("fictional-invalid-login");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Invalid email or password.",
  );
  expect(
    await page.evaluate(() => sessionStorage.getItem("bhcare.session")),
  ).toBeNull();
});
