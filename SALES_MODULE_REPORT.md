# Sales & Invoicing Module Report

## Overview
Complete Sales and Invoicing module integrated with Customer Management and the transactional Inventory Management Engine. Uses integer-cents math via [money.js](file:///d:/Inventory%20Management%20System/server/src/shared/utils/money.js) and includes a printable invoice layout.

## Backend (`server/src/modules/sales/`)
- [sale.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/sales/sale.model.js): Multi-item invoice schema with unique `invoiceNumber`, `customer`, `invoiceDate`, `items[]`, exact `subtotal`/`totalDiscount`/`totalTax`/`grandTotal`, `paidAmount`, `dueAmount`, `paymentStatus`, `status` (`draft`/`completed`/`cancelled`), `payments[]`, and audit metadata.
- [sale.validation.js](file:///d:/Inventory%20Management%20System/server/src/modules/sales/sale.validation.js): Strict Zod validation for draft creation/editing, payments, cancellations, and filters.
- [sale.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/sales/sale.service.js):
  - `createSaleDraft` & `updateSaleDraft`: Do not affect stock or customer balances.
  - `completeSale`: Transactional; calls `completeSaleStock` (atomic oversell protection), blocks duplicate completion, updates `Customer.outstandingReceivableBalance`.
  - `recordCustomerPayment`: Transactional; supports partial/full payments and rejects overpayment.
  - `cancelSale`: Transactional; returns sold stock via `returnSaleStock` and reverses unpaid receivable balance.
- [sale.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/sales/sale.controller.js) & [sale.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/sales/sale.routes.js): Mounted at `/api/sales` in [app.js](file:///d:/Inventory%20Management%20System/server/src/app.js).

## Frontend (`client/src/features/sales/`)
- [salesApi.js](file:///d:/Inventory%20Management%20System/client/src/features/sales/salesApi.js)
- [SalesPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/sales/pages/SalesPage.jsx) — Listing, search, status/payment filters, pagination.
- [SaleFormPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/sales/pages/SaleFormPage.jsx) — Multi-item draft invoice form with live stock visibility and exact total calculation.
- [SaleDetailsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/sales/pages/SaleDetailsPage.jsx) — Printable invoice layout (`window.print()` with `print:hidden` controls), Complete Sale, Record Payment, and Cancel Invoice flows.
- Wired into [AppRouter.jsx](file:///d:/Inventory%20Management%20System/client/src/app/router/AppRouter.jsx).

## Verification Results
- **Backend Jest (`npm test --prefix server`)**: **7/7 suites passed, 34/34 tests passed** (`health.test.js`, `auth.test.js`, `products.test.js`, `inventory.test.js`, `parties.test.js`, `purchases.test.js`, `sales.test.js`).
- **Frontend Production Build (`npm run build`)**: **Passed** (`vite build`).

## Manual Actions Required
- None.
