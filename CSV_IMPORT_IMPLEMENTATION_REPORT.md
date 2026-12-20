# CSV Import Implementation Report

## Overview

Implemented a complete, reusable CSV Import system across five modules in the Inventory Management System: **Categories**, **Suppliers**, **Customers**, **Purchases**, and **Sales**.

## Architecture & Files

### Backend (`server/src/modules/imports/`)
- `importHistory.model.js` — `ImportHistory` Mongoose schema tracking `module`, `filename`, `uploadedBy`, `totalRows`, `successCount`, `failedCount`, `status` (`completed` / `partial` / `failed`), `errors[]`, and timestamps.
- `csvParser.js` — RFC 4180 CSV parser supporting UTF-8 BOM, quoted fields, embedded commas, escaped quotes (`""`), CRLF/LF line endings, and cell sanitization (`sanitizeCell`).
- `importTemplates.js` — `IMPORT_MODULES` and `MODULE_SCHEMAS` defining `requiredHeaders`, `optionalHeaders`, and downloadable `sampleCsv` templates aligned with the actual Mongoose models.
- `import.validation.js` — Zod schemas validating module params, 5 MB payload cap, optional `columnMapping`, and history pagination.
- `import.service.js` — Reusable `assertImportPermission`, `previewImport`, `commitImport`, and `listImportHistory` services using MongoDB sessions/transactions (`mongoose.startSession()` + `session.withTransaction`), bulk `insertMany`, integer-cents math (`money.js`), `ImportHistory` persistence, and `logAuditEvent` audit logging.
- `import.controller.js` — Thin HTTP controllers (`downloadTemplate`, `previewImport`, `commitImport`, `listHistory`).
- `import.routes.js` — Mounted at `/api/imports` in `server/src/app.js`.

### Frontend (`client/src/`)
- `client/src/shared/components/ui/CsvImportModal.jsx` — Reusable modal (exported from `ui/index.js`) with drag-and-drop & file picker, `.csv` & 5 MB checks, downloadable sample CSV template, preview metrics & sample table, row-level validation errors, cancel before committing, confirm import button with loading indicator, result summary, and Escape key dismissal.
- Integrated **Import CSV** button (guarded by each module's `manage` permission) and `<CsvImportModal />` into:
  - `client/src/features/categories/pages/CategoriesPage.jsx`
  - `client/src/features/suppliers/pages/SuppliersPage.jsx`
  - `client/src/features/customers/pages/CustomersPage.jsx`
  - `client/src/features/purchases/pages/PurchasesPage.jsx`
  - `client/src/features/sales/pages/SalesPage.jsx`

## API Endpoints

All endpoints require authentication (`Authorization` Bearer token or HttpOnly cookie). Module access is enforced via RBAC (`categories:manage`, `suppliers:manage`, `customers:manage`, `purchases:manage`, `sales:manage`).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/imports/templates/:module` | Download sample CSV template matching model schema |
| `POST` | `/api/imports/:module/preview` | Validate headers/rows, detect duplicates, return preview without writing |
| `POST` | `/api/imports/:module/commit` | Commit validated import inside a MongoDB transaction & record history/audit |
| `GET` | `/api/imports/history` | List paginated import history (`?module=&page=&limit=`) |

## Sample CSV Templates

| Module | Required Headers | Optional Headers |
| --- | --- | --- |
| `categories` | `name` | `description`, `isActive` |
| `suppliers` | `name` | `companyName`, `phone`, `email`, `address`, `gstin`, `openingPayableBalance`, `notes`, `isActive` |
| `customers` | `name` | `companyName`, `phone`, `email`, `address`, `gstin`, `openingReceivableBalance`, `notes`, `isActive` |
| `purchases` | `purchaseNumber`, `purchaseDate`, `sku`, `quantity`, `purchaseRate` | `supplierEmail`, `supplierName`, `discount`, `taxPercentage`, `notes` |
| `sales` | `invoiceNumber`, `invoiceDate`, `sku`, `quantity`, `sellingPrice` | `customerEmail`, `customerName`, `discount`, `taxPercentage`, `notes` |

## Business & Safety Rules Enforced

- **Categories / Suppliers / Customers:** Validates names, emails, non-negative opening balances, and boolean flags. Detects duplicates both against the database and within the uploaded CSV. Existing records are never overwritten silently.
- **Purchases & Sales:** Resolves supplier/customer and product SKU references, validates dates/quantities/prices/discounts/taxes, computes totals with integer-cents arithmetic (`calcLineTotals` & `calcDocumentTotals`, where `lineSubtotal` is taxable amount after discount), and groups rows sharing the same `purchaseNumber` or `invoiceNumber` into **one document**.
- **Inventory protection:** Imported purchases and sales are created strictly with `status: 'draft'` and `paymentStatus: 'unpaid'`. Inventory stock is **never** modified on CSV import — stock changes happen only through the existing purchase receiving and sale completion workflows.
- **Atomic safety:** For `purchases` and `sales`, if any row has a validation error, the entire import is aborted (HTTP `400`) and logged as `failed` in `ImportHistory` with zero partial documents created. Database writes run inside a MongoDB transaction.
- **Limits:** 5 MB max file size, 5,000 rows max per upload.

## Verification Results

All automated checks were executed after the final edits:

- **Backend Jest (`npm test --prefix server`):** **13/13 suites passed, 67/67 tests passed** (includes `server/tests/imports.test.js` covering templates, `401`/`403` RBAC, malformed/empty/missing-header CSVs, category/supplier/customer imports & duplicates, multi-row draft PO/invoice grouping with zero inventory calls, abort on transactional errors, 250-row large CSV import, transaction rollback, and import history listing).
- **Frontend Vitest (`npm test --prefix client`):** **9/9 files passed, 23/23 tests passed** (includes `client/src/test/CsvImport.test.jsx` covering dropzone rendering, template download button, preview-to-commit flow, and modal close).
- **Production Build (`npm run build`):** **Passed** (`2269 modules transformed`, built in `7.22s`).

## Manual Actions Required

None.
