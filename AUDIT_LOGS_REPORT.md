# Audit Logs System Report

## Overview
Implemented a complete, immutable, Admin-only **Audit Logs** system across the existing Express/Mongoose backend and React/Vite frontend.

## Backend (`server/src/modules/audit-logs/`)
- [auditLog.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/audit-logs/auditLog.model.js): Stores `user`, `userName`, `userEmail`, `action`, `module`, `entityId`, `entityName`, `previousValues`, `newValues`, `ipAddress`, `description`, and immutable `timestamp`.
  - Mongoose pre-hooks strictly block `updateOne`, `updateMany`, `findOneAndUpdate`, `findOneAndReplace`, `replaceOne`, `deleteOne`, `deleteMany`, and `findOneAndDelete`.
- [auditLog.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/audit-logs/auditLog.service.js):
  - `sanitizeAuditData` recursively redacts sensitive keys (`password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `jwt`, `secret`, `authorization`, `cookie`, `credentials`, `apiKey`, `privateKey`).
  - `logAuditEvent` supports optional transaction `session` and safely logs errors when called outside a transaction so core business flows are never disrupted.
- [auditLog.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/audit-logs/auditLog.controller.js) & [auditLog.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/audit-logs/auditLog.routes.js): Mounted at `/api/audit-logs` — **strictly Admin-only (`authorize(ROLES.ADMIN)`) and strictly read-only (`GET /`, `GET /:id`)**.

## Automatic Activity Tracking Integrated
- `auth.controller.js`: `REGISTER`, `LOGIN`, `LOGOUT`, `ROLE_CHANGED`, `STATUS_CHANGED`
- `category.controller.js`: `CREATE`, `UPDATE`, `DELETE`
- `product.controller.js`: `CREATE`, `UPDATE`, `ACTIVATE`, `DEACTIVATE`, `DELETE`
- `inventory.controller.js`: `OPENING_STOCK`, `ADJUST`, `REVERSE`
- `supplier.controller.js`: `CREATE`, `UPDATE`, `ACTIVATE`, `DEACTIVATE`, `DELETE`
- `customer.controller.js`: `CREATE`, `UPDATE`, `ACTIVATE`, `DEACTIVATE`, `DELETE`
- `purchase.controller.js`: `CREATE`, `UPDATE`, `RECEIVE`, `PAYMENT_RECORDED`, `CANCEL`
- `sale.controller.js`: `CREATE`, `UPDATE`, `COMPLETE`, `PAYMENT_RECORDED`, `CANCEL`

## Frontend (`client/src/features/audit-logs/`)
- [auditLogsApi.js](file:///d:/Inventory%20Management%20System/client/src/features/audit-logs/auditLogsApi.js)
- [AuditLogsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/audit-logs/pages/AuditLogsPage.jsx): Table with search, module/action/date range filters, pagination, and Activity Details modal showing Previous vs New JSON diff.
- Wired into [AppRouter.jsx](file:///d:/Inventory%20Management%20System/client/src/app/router/AppRouter.jsx) (`/audit-logs`, Admin-only) and [Sidebar.jsx](file:///d:/Inventory%20Management%20System/client/src/shared/components/ui/Sidebar.jsx).

## Verification Results
- **Backend Jest (`npm test --prefix server`)**: **10/10 suites passed, 45/45 tests passed** (`4.90 s`).
- **Frontend Vitest (`npm test --prefix client`)**: **6/6 files passed, 15/15 tests passed** (`5.05 s`).
- **Frontend Production Build (`npm run build`)**: **Passed** (`vite build`).

## Manual Actions Required
- None.
