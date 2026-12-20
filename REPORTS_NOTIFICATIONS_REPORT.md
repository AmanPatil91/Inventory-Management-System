# Reports & Notifications Module Report

## Overview
Implemented the **Reports** module (8 report types with CSV export & printable views) and the **Notifications** module (deduplicated, role-filtered alerts with per-user read/unread tracking).

## Part A — Reports
- Backend (`server/src/modules/reports/`):
  - [reports.validation.js](file:///d:/Inventory%20Management%20System/server/src/modules/reports/reports.validation.js), [reports.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/reports/reports.service.js), [reports.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/reports/reports.controller.js), [reports.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/reports/reports.routes.js) mounted at `/api/reports/:type` (`reports:view`).
  - Supports all 8 reports: `sales`, `purchases`, `inventory`, `movements`, `low-stock`, `customer-outstanding`, `supplier-outstanding`, `profit-summary`.
  - Uses integer-cents math (`toCents` / `fromCents`), separates Revenue, COGS, Gross Profit, and Cash Collected, and neutralizes CSV formula injection.
- Frontend (`client/src/features/reports/`):
  - [reportsApi.js](file:///d:/Inventory%20Management%20System/client/src/features/reports/reportsApi.js) & [ReportsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/reports/pages/ReportsPage.jsx) with filters, summary cards, CSV export, and print support.

## Part B — Notifications
- Backend (`server/src/modules/notifications/`):
  - [notification.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/notifications/notification.model.js): Supports `low_stock`, `out_of_stock`, `pending_customer_payment`, `pending_supplier_payment`, `purchase_received`, `sale_completed`; unique `dedupeKey` prevents duplicate alerts; `visibleToRoles` enforces role-based visibility; `readBy[]` tracks per-user read state.
  - [notification.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/notifications/notification.service.js), [notification.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/notifications/notification.controller.js), [notification.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/notifications/notification.routes.js) mounted at `/api/notifications`.
- Frontend (`client/src/features/notifications/`):
  - [notificationsApi.js](file:///d:/Inventory%20Management%20System/client/src/features/notifications/notificationsApi.js) & [NotificationsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/notifications/pages/NotificationsPage.jsx) with All/Unread filter, Check Alerts sync, Mark as Read, Mark All Read, and timestamps.
  - Added notification icon link in [TopBar.jsx](file:///d:/Inventory%20Management%20System/client/src/shared/components/ui/TopBar.jsx).

## Verification Results
- **Backend Jest (`npm test --prefix server`)**: **9/9 suites passed, 41/41 tests passed**.
- **Frontend Vitest (`npm test --prefix client`)**: **5/5 files passed, 14/14 tests passed**.
- **Frontend Production Build (`npm run build`)**: **Passed** (`vite build`).

## Manual Actions Required
- None.
