# Party Management Report (Suppliers & Customers)

## Overview
Complete Supplier and Customer Management modules have been implemented across the existing Express/Mongoose backend and React/Vite frontend, sharing a reusable `PartyForm` component and enforcing safe deactivation rules.

## Backend Modules (`server/src/modules/`)

### Suppliers (`/api/suppliers`)
- [supplier.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/suppliers/supplier.model.js): `name`, `companyName`, `phone`, `email`, `address`, `gstin`, `openingPayableBalance`, `outstandingPayableBalance`, `notes`, `isActive`, `hasTransactionHistory`.
- [supplier.validation.js](file:///d:/Inventory%20Management%20System/server/src/modules/suppliers/supplier.validation.js), [supplier.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/suppliers/supplier.service.js), [supplier.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/suppliers/supplier.controller.js), [supplier.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/suppliers/supplier.routes.js).
- `GET /api/suppliers/:id` returns linked `purchaseHistory` (dynamically queried when `Purchase` model exists).

### Customers (`/api/customers`)
- [customer.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/customers/customer.model.js): `name`, `companyName`, `phone`, `email`, `address`, `gstin`, `openingReceivableBalance`, `outstandingReceivableBalance`, `notes`, `isActive`, `hasTransactionHistory`.
- [customer.validation.js](file:///d:/Inventory%20Management%20System/server/src/modules/customers/customer.validation.js), [customer.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/customers/customer.service.js), [customer.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/customers/customer.controller.js), [customer.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/customers/customer.routes.js).
- `GET /api/customers/:id` returns linked `salesHistory` (dynamically queried when `Sale` model exists).

Both routers are mounted in [app.js](file:///d:/Inventory%20Management%20System/server/src/app.js) with RBAC guards (`suppliers:view`/`suppliers:manage`, `customers:view`/`customers:manage`).

## Frontend Modules (`client/src/`)
- Shared form: [PartyForm.jsx](file:///d:/Inventory%20Management%20System/client/src/shared/components/ui/PartyForm.jsx)
- Suppliers: [suppliersApi.js](file:///d:/Inventory%20Management%20System/client/src/features/suppliers/suppliersApi.js), [SuppliersPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/suppliers/pages/SuppliersPage.jsx), [SupplierFormPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/suppliers/pages/SupplierFormPage.jsx), [SupplierDetailsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/suppliers/pages/SupplierDetailsPage.jsx).
- Customers: [customersApi.js](file:///d:/Inventory%20Management%20System/client/src/features/customers/customersApi.js), [CustomersPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/customers/pages/CustomersPage.jsx), [CustomerFormPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/customers/pages/CustomerFormPage.jsx), [CustomerDetailsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/customers/pages/CustomerDetailsPage.jsx).
- Routes wired into [AppRouter.jsx](file:///d:/Inventory%20Management%20System/client/src/app/router/AppRouter.jsx).

## Business Rules Enforced
1. Parties with `hasTransactionHistory` or a non-zero outstanding balance are **deactivated instead of physically deleted**.
2. Opening balances initialize `outstandingPayableBalance` / `outstandingReceivableBalance` — never hardcoded; updated when Purchase/Sale/Payment records post.
3. RBAC enforced on both backend and frontend.

## Verification Results
- **Backend Jest (`npm test --prefix server`)**: **5/5 suites passed, 27/27 tests passed**.
- **Frontend Vitest (`npm test --prefix client`)**: **5/5 files passed, 14/14 tests passed**.
- **Frontend Production Build (`npm run build`)**: **Passed**.

## Manual Actions Required
- None.
