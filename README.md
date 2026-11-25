# BHCare

**Barangay Health Center Appointment and Reminder System**

BHCare is a project for ITEC 116. It aims to help a barangay health center manage patient appointments, health services, schedules, and reminders.

Patients will be able to request appointments and check their status. Health center staff will manage schedules and appointments, while administrators will manage user accounts.

## Technologies

- NestJS and Node.js for the backend
- TypeORM for database access
- MySQL for storing data
- JWT for login and user access
- Postman for testing the API
- Git and GitHub for version control

## Current progress

- Set up the NestJS backend and MySQL connection.
- Created the database tables for users, services, schedules, appointments, and notifications.
- Added patient registration and login with password hashing and JWT.
- Added access rules for Patient, Staff, and Admin roles.
- Prepared password recovery with a simulated SMS service for development testing.

**The project is still in development.** The password recovery migration is prepared but has not yet been applied to the current development database. The services, schedules, appointments, and notifications APIs are planned for the next stages. Real SMS delivery has not been connected.

## API endpoints currently added

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Register a patient account |
| POST | `/api/v1/auth/login` | Log in and receive a JWT |
| POST | `/api/v1/auth/forgot-password` | Request a password reset code |
| POST | `/api/v1/auth/reset-password` | Set a new password using a code |

Password recovery is disabled by default. The simulated SMS service is only for controlled development tests and does not send real text messages.

## How to run the backend

1. Install Node.js and MySQL.
2. Create a local MySQL database named `bhcare_db`.
3. Open the `backend` folder in a terminal.
4. Copy `.env.example` to `.env`, then enter your local database details and a strong JWT secret. Keep `.env` private.
5. Install the project packages and build the backend:

```bash
npm ci
npm run build
```

6. For a new, empty database, review the included migrations and run them using `npm run migration:run`.
7. Start the backend:

```bash
npm run start:dev
```

The backend runs locally at `http://127.0.0.1:3000` unless a different port is configured.

## Testing

Run the automated authentication and password recovery tests from the `backend` folder:

```bash
npm test
```

API requests can also be tested with Postman. The full Postman collection will be prepared as the remaining features are completed.

## Project status

The backend setup, database design, and basic user authentication are completed. The remaining work includes the full appointment functions, service and schedule management, notifications, and final API testing.
