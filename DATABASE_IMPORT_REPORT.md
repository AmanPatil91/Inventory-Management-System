# Database Import Report — Sales & Purchases Seeding

## Overview

Generated realistic FMCG **Sales** and **Purchases** datasets using only existing MongoDB master records, validated them through the existing CSV import service (`previewImport`), and committed them transactionally (`commitImport`) into `inventoryDB` with full `ImportHistory` and `AuditLog` tracking.

## Prerequisites Verified (Before Import)

| Collection | Count | Verification |
| --- | ---: | --- |
| `products` | **20** | 20 unique SKUs (`SKU-0001`–`SKU-0020`) |
| `inventory` | **20** | Total units before import: **1,370** |
| `customers` | **2** | `Om Sai Supermarket`, `Patil General Stores` |
| `suppliers` | **3** | `Aman Patil`, `Maharashtra Foods Supply`, `Shree Distributors` |
| `sales` (pre-existing) | **0** | No conflicting `invoiceNumber` values |
| `purchases` (pre-existing) | **0** | No conflicting `purchaseNumber` values |

## Validation Results (`previewImport`)

| Dataset | Total Rows | Valid Rows | Failed Rows | Documents to Create | Validation Errors |
| --- | ---: | ---: | ---: | ---: | --- |
| `sales.csv` | **50** | **50** | **0** | **25** invoices | None |
| `purchases.csv` | **35** | **35** | **0** | **18** purchase orders | None |

## Insertion Results (`commitImport` — Transactional)

| Module | Status | Line Items | Documents Created | History ID | Default State |
| --- | --- | ---: | ---: | --- | --- |
| `sales` | `completed` | **50** | **25** (`INV-SEED-001`–`INV-SEED-025`, 2 items each) | `6b281db6f9c0edbe7efe1a6d` | `status: "draft"`, `paymentStatus: "unpaid"`, `paidAmount: 0` |
| `purchases` | `completed` | **35** | **18** (`PO-SEED-001`–`PO-SEED-018`, 17×2 + 1×1 items) | `6b281db6f9c0edbe7efe1a87` | `status: "draft"`, `paymentStatus: "unpaid"`, `paidAmount: 0` |

## Post-Import MongoDB Verification

| Check | Result |
| --- | --- |
| Sales documents inserted | **25** |
| Total Sales line items | **50** |
| All Sales `draft` / `unpaid` / `paidAmount: 0` | **Yes (`true`)** |
| All Sales Product & Customer ObjectId refs valid | **Yes (`true`)** |
| Duplicate `invoiceNumber` count | **0** |
| Purchase documents inserted | **18** |
| Total Purchase line items | **35** |
| All Purchases `draft` / `unpaid` / `paidAmount: 0` | **Yes (`true`)** |
| All Purchases Product & Supplier ObjectId refs valid | **Yes (`true`)** |
| Duplicate `purchaseNumber` count | **0** |
| Inventory unchanged | **Yes (`true`)** — **1,370 units before and after** |

### Final Collection Totals
- `sales`: **25** (50 line items)
- `purchases`: **18** (35 line items)
- `products`: **20**
- `inventory`: **20** (1,370 total units)
- `customers`: **2**
- `suppliers`: **3**

## Generated Files

Saved in `backend/seed-data/generated/`:
- `sales.csv` — 5,434 bytes (canonical header + 50 rows)
- `purchases.csv` — 3,929 bytes (canonical header + 35 rows)
- `sales_purchases.zip` — 1,555 bytes (archive containing both CSVs)

## Errors / Skipped Records

None (`0` errors, `0` skipped rows).
