# Authentication & RBAC Implementation Report

## Overview
Complete authentication and role-based access control (RBAC) has been implemented across the existing Express/MongoDB backend and React/Vite frontend.

## Backend Implementation (`server/`)

### Roles & Centralized Permissions
- [constants/index.js](file:///d:/Inventory%20Management%20System/server/src/shared/constants/index.js)
  - Roles: `admin`, `manager`, `staff`.
  - Centralized `PERMISSIONS` enum and `ROLE_PERMISSIONS` mapping:
    - **Admin**: Full access including `users:view` and `users:manage`.
    - **Manager**: Manage products, categories, inventory, purchases, sales, suppliers, customers; view dashboard, reports, notifications.
    - **Staff**: View dashboard, products, categories, inventory, customers, notifications; view/manage sales.

### Auth Module (`server/src/modules/auth/`)
- [user.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/auth/user.model.js): Mongoose `User` model with `name`, unique lowercase `email`, `password` (`select: false`, hashed via `bcryptjs` with 12 salt rounds in pre-save hook), `role` (default `staff`), `isActive`, `lastLoginAt`, and JSON transform stripping `password` and `__v`.
- [auth.validation.js](file:///d:/Inventory%20Management%20System/server/src/modules/auth/auth.validation.js): Zod schemas for registration (`.strict()` rejects client-supplied `role` / `isActive`), login, role update, status update, and user list pagination.
- [auth.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/auth/auth.service.js): Business logic for `registerUser` (first user ever registered becomes `admin`; all subsequent self-registrations become `staff`), `loginUser`, `getCurrentUser`, `listUsers`, `updateUserRole` (prevents admin self-demotion), and `updateUserStatus` (prevents admin self-deactivation).
- [auth.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/auth/auth.controller.js): Thin controllers setting/clearing `HttpOnly`, `SameSite` (`strict` in production, `lax` in dev), `secure` (in production) cookies and returning standardized `ApiResponse` envelopes.
- [auth.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/auth/auth.routes.js): Mounted at `/api/auth` in [app.js](file:///d:/Inventory%20Management%20System/server/src/app.js) with dedicated auth rate limiting (`20` requests / `15` min per IP, skipped in tests).

### API Endpoints
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register user (`admin` only if DB has 0 users; otherwise `staff`) |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate user, set HttpOnly cookie, return JWT + user |
| `POST` | `/api/auth/logout` | Public | Clear auth cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current user + resolved permissions |
| `GET` | `/api/auth/users` | Admin (`users:view`) | Paginated user list |
| `PATCH` | `/api/auth/users/:id/role` | Admin (`users:manage`) | Update a user's role |
| `PATCH` | `/api/auth/users/:id/status` | Admin (`users:manage`) | Activate/deactivate a user |

### Middlewares
- [authenticate.js](file:///d:/Inventory%20Management%20System/server/src/middlewares/authenticate.js): Verifies JWT from `Authorization: Bearer` header or `token` cookie, loads the live user record from MongoDB (rejecting deleted/deactivated accounts), and attaches current role & permissions to `req.user`.
- [authorize.js](file:///d:/Inventory%20Management%20System/server/src/middlewares/authorize.js): Provides both `authorize(...allowedRoles)` and `authorizePermission(...requiredPermissions)`.

## Frontend Implementation (`client/`)

- [permissions.js](file:///d:/Inventory%20Management%20System/client/src/shared/utils/permissions.js): Role/permission constants and `hasPermission` / `hasRole` helpers (UI filtering only; backend enforces all access control).
- [apiClient.js](file:///d:/Inventory%20Management%20System/client/src/shared/services/apiClient.js): Enabled `withCredentials: true`, request interceptor attaching `Authorization: Bearer <token>`, and response interceptor dispatching `auth:expired` on `401` (excluding `/auth/login` and `/auth/register`).
- [AuthContext.jsx](file:///d:/Inventory%20Management%20System/client/src/app/providers/AuthContext.jsx): Replaced hardcoded state with real API session management (`login`, `register`, `logout`, `refreshUser`, `hasPermission`, `hasRole`, `sessionExpired` banner state, persistence via `GET /api/auth/me` on mount).
- [ProtectedRoute.jsx](file:///d:/Inventory%20Management%20System/client/src/app/router/ProtectedRoute.jsx): Loading spinner during session restore, redirect to `/login` with return path if unauthenticated, and Access Denied view if missing required role/permission.
- [AppRouter.jsx](file:///d:/Inventory%20Management%20System/client/src/app/router/AppRouter.jsx): Wrapped app shell and every module route in `ProtectedRoute` with permission checks; added Admin-only `/users` route.
- [LoginPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/auth/pages/LoginPage.jsx): Connected to real `login`/`register` APIs with mode toggle, client-side validation, invalid-credential error alert, session-expired alert, loading state, and redirect after login.
- [Sidebar.jsx](file:///d:/Inventory%20Management%20System/client/src/shared/components/ui/Sidebar.jsx): Filters navigation links based on user role and permissions.
- [TopBar.jsx](file:///d:/Inventory%20Management%20System/client/src/shared/components/ui/TopBar.jsx): Displays authenticated user name, role label, initials avatar, and Logout button.

## Security Measures
- Passwords hashed with `bcryptjs` (cost factor 12) and never returned (`select: false` + `toJSON` transform).
- `JWT_SECRET` read strictly from server environment and validated at startup.
- Dedicated rate limiting on `/api/auth/register` and `/api/auth/login`.
- Strict Zod validation rejects client-supplied `role` or `isActive` on registration.
- HttpOnly cookies with `SameSite` and production `Secure` flags.
- Live DB lookup in `authenticate` ensures deactivated or demoted users lose access immediately.
- Admin self-demotion and self-deactivation are blocked.

## Verification Results

### Automated Tests
- **Backend (`npm test --prefix server`)**: **2 test suites passed, 14/14 tests passed** (`8.73 s`).
  - [health.test.js](file:///d:/Inventory%20Management%20System/server/tests/health.test.js): 6 tests covering health, 404, Helmet, `ApiError`/`ApiResponse`, `validateRequest`, `asyncHandler`.
  - [auth.test.js](file:///d:/Inventory%20Management%20System/server/tests/auth.test.js): 8 tests covering registration (first user admin, second user staff), self-escalation rejection, duplicate email `409`, login valid/invalid, `/api/auth/me` (missing/expired/valid token), logout cookie clearing, RBAC restrictions (`403` for staff, `200` for admin, self-demotion blocked), and deactivated user blocking.
- **Frontend (`npm test --prefix client`)**: **2 test files passed, 7/7 tests passed**.
  - [App.test.jsx](file:///d:/Inventory%20Management%20System/client/src/test/App.test.jsx): 2 tests.
  - [Auth.test.jsx](file:///d:/Inventory%20Management%20System/client/src/test/Auth.test.jsx): 5 tests covering redirect to `/login`, form validation, invalid credential error banner, permission-based Access Denied, and permission-filtered `Sidebar`.
- **Frontend Production Build (`npm run build`)**: **Passed** (`vite build`).

## Manual Actions Required
- **MongoDB Atlas credentials**: Update `MONGODB_URI` in [server/.env](file:///d:/Inventory%20Management%20System/server/.env) with valid **Database Access** credentials (Atlas currently returns `bad auth : Authentication failed.`) to test registration/login live against your Atlas cluster.
