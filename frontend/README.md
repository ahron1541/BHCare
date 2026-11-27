# BHCare website

A responsive React website for the existing BHCare NestJS REST API. All new application code is inside `frontend/`. The backend and Postman continue to work independently.

## Requirements

- The existing Node.js and npm installation (tested with Node 25.2.1 and npm 11.6.2).
- The existing BHCare backend and MySQL configuration.
- A modern browser.

No frontend database connection or secrets are needed. Do not copy `backend/.env` into this folder.

## Start for the presentation

Keep two terminals open.

Terminal 1: start the backend exactly as before (skip this if it is already running):

```powershell
cd D:\Projects\BHCare\backend
npm run start:dev
```

Terminal 2: install once and start the website:

```powershell
cd D:\Projects\BHCare\frontend
$env:npm_config_cache = "D:\Projects\BHCare\npm-cache"
$env:TEMP = "D:\Projects\BHCare\frontend\.tmp"
$env:TMP = $env:TEMP
npm install
npm run dev
```

If PowerShell blocks `npm.ps1`, use `npm.cmd` instead of `npm`. No execution-policy change is required. Dependencies are already installed on this workstation.

Open **http://localhost:5173**. The backend remains **http://localhost:3000**. Both ports are fixed; stop only a process you recognize if the port is occupied. Ctrl+C stops the terminal's server.

## How API calls work

The website uses native Fetch with relative `/api/v1/...` URLs. Vite forwards `/api` requests to `http://127.0.0.1:3000`, keeping the method, path, body, authorization header and response. No backend CORS or route changes are needed. Postman still calls port 3000 directly.

The development server binds to loopback only. `npm run preview` also provides this local proxy for reviewing the production build. A real deployment needs an appropriate same-origin HTTPS reverse proxy; the Vite development server is not a production hosting solution. See [Vite proxy documentation](https://vite.dev/config/server-options.html#server-proxy).

## Pages and roles

- Public: homepage, login, Patient registration, forgot password and reset password.
- Patient: dashboard, services, guided booking, own appointments, notifications and profile.
- Staff: dashboard, appointment status management, services CRUD, schedules CRUD, notifications and profile.
- Admin: all authorized management pages plus searchable, read-only user records and details.

Navigation and protected routes reflect the actual role returned by the backend. Backend guards remain the authority. Staff cannot query user records, so their appointment table uses Patient references. Admin can resolve names. There are no unsupported profile-edit, role-change, staff-registration or user-delete controls.

The current services API requires authentication. The homepage therefore shows a login invitation instead of fabricated services; signed-in users see the real list.

## Main workflow

1. Register a fictional Patient using every required field, including a security question and answer. Public registration never sends a role.
2. Login with that account. Choose Health Services or Book Appointment.
3. Select a service, available date and time. Review and confirm. The website sends `serviceId`, `scheduleDate` and `scheduleTime` exactly as the current API expects, without a Patient ID.
4. Check My Appointments for the returned Pending status. Staff/Admin can confirm a Pending appointment, complete a Confirmed appointment, or cancel an eligible appointment. Patients can only cancel their own Pending/Confirmed appointments. Completed/Cancelled are final states.
5. Log out through the real logout endpoint. Login with an existing authorized Staff/Admin account to manage records. The website does not create privileged users.
6. A Patient can log back in and refresh to see changes. Because both clients use the same API, records entered during your manual demonstration can also be viewed in Postman.
7. Notifications show the actual API's reminder records and messages. Use Refresh to load newly generated records. Keep appointments Confirmed when testing reminders and follow the backend's reminder timing rules.

Unavailable, past and ambiguous duplicate service/date/time combinations are not offered for browser booking. No schedule is created or altered by selecting a slot. The backend rechecks the slot at submission. Philippine DATE/TIME values are kept as wall-clock strings; timestamps are displayed in Asia/Manila.

## Authentication and recovery

A successful login stores the JWT in **sessionStorage**, scoped to the browser tab. Reloads verify the profile through `/users/me`. Expired/invalid sessions return to login. Tokens and passwords are never displayed or logged. Logout calls the backend to revoke the token before clearing a valid session; a server failure keeps the session available for retry.

Session storage is a practical local-project tradeoff, not HttpOnly-cookie protection: JavaScript in the page can access it. Close the tab or log out on a shared computer. No external scripts, remote fonts or analytics are loaded.

Recovery calls the existing email -> registered security question -> answer/new password endpoints. It preserves the backend's development/localhost restrictions, failed-attempt limits and cooldowns. It does not send SMS or email and is not suitable for production account recovery. Existing accounts without questions cannot recover through this flow.

## Checks

```powershell
cd D:\Projects\BHCare\frontend
npm run typecheck
npm run build
```

Browser tests use API doubles and do not modify MySQL:

```powershell
$env:npm_config_cache = "D:\Projects\BHCare\npm-cache"
$env:TEMP = "D:\Projects\BHCare\frontend\.tmp"
$env:TMP = $env:TEMP
$env:PLAYWRIGHT_BROWSERS_PATH = "D:\Projects\BHCare\frontend\.tmp\browsers"
npx playwright install chromium --only-shell
npm test
```

Playwright starts Vite if needed. Test screenshots, downloaded browser, and logs stay inside ignored `.tmp/`. Fixtures are clearly fictional and exist only in test code, not in the running website.

An optional real-backend check makes only unauthenticated GETs and an invalid login with a generated nonexistent email. It never creates accounts or changes records:

```powershell
$env:BHCARE_LIVE_READONLY = "1"
npx playwright test tests/live-readonly.spec.ts
Remove-Item Env:BHCARE_LIVE_READONLY
```

## Scope and limitations

- No backend, database, migration, Postman, or root README changes are needed.
- Successful live browser mutations were not run against the protected database. Use your authorized credentials for the presentation. Full role workflows are verified with browser API doubles, alongside the existing backend regression suite.
- Actual services, schedules and privileged accounts must already exist or be created manually by an authorized user through the supported management pages.
- No dummy services, counts, users, appointments or reminders are supplied when the API fails or returns an empty list.
- Lists refresh on navigation, after successful edits, and when Refresh is pressed. There is no new realtime/WebSocket service.
- No changes to existing repeated-booking semantics, recovery security rules, or reminder generation are made.
- No commits or pushes were created for this implementation.

## Organization

`src/api` contains the central Fetch client and typed API functions; `context` manages the session; `components` contains shared controls and layouts; `pages` contains the public and role-aware screens; `hooks` handles loading/error state; `utils` formats dates and defines visible status actions. React Router protects navigation. Tailwind CSS and shared CSS tokens supply the responsive design. Lucide provides icons.
