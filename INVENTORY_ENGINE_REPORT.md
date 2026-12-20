# Inventory Management Engine Report

## Overview
The transactional **Inventory Management Engine** has been implemented inside `server/src/modules/inventory/` and `client/src/features/inventory/`. It owns all stock-changing operations across the system so future Purchases and Sales modules never mutate stock directly.

## Backend Architecture (`server/src/modules/inventory/`)

### Models
- [inventory.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/inventory/inventory.model.js): One document per product (`product` unique ref, `quantity >= 0`, `lastMovementAt`, `lastUpdatedBy`).
- [stockMovement.model.js](file:///d:/Inventory%20Management%20System/server/src/modules/inventory/stockMovement.model.js): **Strictly immutable** audit ledger recording `product`, `quantity`, `direction` (`in`/`out`), `movementType`, `previousStock`, `newStock`, `referenceType`, `referenceId`, `reversedMovement`, `performedBy`, `reason`, and immutable `timestamp`.
  - All 8 movement types supported: `opening_stock`, `purchase_received`, `sale_completed`, `purchase_return`, `sales_return`, `manual_increase`, `manual_decrease`, `adjustment_reversal`.
  - Mongoose pre-hooks block `updateOne`, `updateMany`, `findOneAndUpdate`, `findOneAndReplace`, `replaceOne`, `deleteOne`, `deleteMany`, and `findOneAndDelete`.

### Service Engine
- [inventory.service.js](file:///d:/Inventory%20Management%20System/server/src/modules/inventory/inventory.service.js)
  - `applyStockMovement(...)`: Core atomic transactional engine (accepts optional external Mongoose `session` so Purchases/Sales can commit status + stock changes atomically in one transaction).
  - **Atomic conditional updates** prevent negative inventory & overselling under concurrent requests (`{ product, quantity: { $gte: quantity } }`).
  - Syncs `Product.currentStock` and `Product.hasTransactionHistory` inside the same transaction.
  - Reusable domain hooks exported for future modules: `recordOpeningStock`, `adjustStock`, `reverseMovement`, `receivePurchaseStock`, `completeSaleStock`, `returnPurchaseStock`, `returnSaleStock`.
  - Read queries: `getStockSummary` (with purchase & retail valuation), `listStock`, `listLowStock`, `getProductStock`, `listMovements`.

### API Endpoints (`/api/inventory`)
| Method | Endpoint | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/inventory/summary` | `inventory:view` | KPI totals, valuation, stock status counts |
| `GET` | `/api/inventory/stock` | `inventory:view` | Paginated/filterable stock listing |
| `GET` | `/api/inventory/alerts` | `inventory:view` | Low-stock & out-of-stock alerts |
| `GET` | `/api/inventory/movements` | `inventory:view` | Filterable immutable movement ledger |
| `GET` | `/api/inventory/products/:productId` | `inventory:view` | Single product stock + movement history |
| `POST` | `/api/inventory/opening-stock` | `inventory:manage` | Record opening stock entry |
| `POST` | `/api/inventory/adjust` | `inventory:manage` | Manual stock increase/decrease (reason required) |
| `POST` | `/api/inventory/movements/:movementId/reverse` | `inventory:manage` | Append reversal counter-movement (blocks double reversal) |

Validation: [inventory.validation.js](file:///d:/Inventory%20Management%20System/server/src/modules/inventory/inventory.validation.js) (strict Zod schemas rejecting negative/zero quantities and requiring reasons).
Controllers & Routes: [inventory.controller.js](file:///d:/Inventory%20Management%20System/server/src/modules/inventory/inventory.controller.js), [inventory.routes.js](file:///d:/Inventory%20Management%20System/server/src/modules/inventory/inventory.routes.js), mounted in [app.js](file:///d:/Inventory%20Management%20System/server/src/app.js).

## Frontend Implementation (`client/src/features/inventory/`)
- [inventoryApi.js](file:///d:/Inventory%20Management%20System/client/src/features/inventory/inventoryApi.js)
- [InventoryPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/inventory/pages/InventoryPage.jsx) — Overview KPIs, valuation, filters, stock listing.
- [StockAdjustmentPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/inventory/pages/StockAdjustmentPage.jsx) — Opening stock / manual increase / manual decrease form with required reason.
- [StockMovementsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/inventory/pages/StockMovementsPage.jsx) — Filterable immutable ledger with inline reversal action.
- [LowStockPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/inventory/pages/LowStockPage.jsx) — Low-stock and out-of-stock alerts page.
- [ProductStockDetailsPage.jsx](file:///d:/Inventory%20Management%20System/client/src/features/inventory/pages/ProductStockDetailsPage.jsx) — Product stock details & recent movement timeline.
- All routes wired in [AppRouter.jsx](file:///d:/Inventory%20Management%20System/client/src/app/router/AppRouter.jsx) with `ProtectedRoute` RBAC guards.

## Verification Results
- **Backend Jest (`npm test --prefix server`)**: **4/4 suites passed, 25/25 tests passed** (`health.test.js`, `auth.test.js`, `products.test.js`, `inventory.test.js`).
- **Frontend Vitest (`npm test --prefix client`)**: **4/4 files passed, 12/12 tests passed** (`App.test.jsx`, `Auth.test.jsx`, `Products.test.jsx`, `Inventory.test.jsx`).
- **Frontend Production Build (`npm run build`)**: **Passed** (`vite build`).

## Manual Actions Required
- MongoDB Atlas credentials in [server/.env](file:///d:/Inventory%20Management%20System/server/.env) are required to verify live replica-set multi-document transactions against Atlas.
