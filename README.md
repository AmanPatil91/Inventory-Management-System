# StockPilot – Smart Inventory Management System

A MERN-stack inventory management application designed to help small and medium-sized businesses manage products, inventory, sales, purchases, and business performance through a centralized dashboard.

StockPilot provides real-time inventory visibility, transaction management, stock monitoring, and business analytics with financial values displayed in Indian Rupees (INR).

---

## 1. Project Overview

Managing inventory manually can lead to stock inaccuracies, inefficient purchasing decisions, duplicate records, and limited visibility into business performance.

StockPilot aims to simplify these operations through a centralized web application that connects inventory, sales, purchases, customers, and suppliers.

The application provides a structured way to manage inventory operations while tracking important business metrics through an analytics dashboard.

### Key Objectives

- Simplify inventory and product management.
- Maintain accurate stock quantities.
- Manage sales and purchase transactions.
- Monitor low-stock products.
- Track customer and supplier information.
- Provide business insights through dashboard analytics.
- Reduce manual data entry using CSV imports.

---

## 2. Features

### Dashboard and Business Analytics

- Total revenue.
- Total purchases.
- Gross profit and Cost of Goods Sold (COGS).
- Inventory valuation.
- Total products and stock units.
- Customer and supplier counts.
- Low-stock and out-of-stock indicators.
- Pending receivables.
- Pending payables.
- Date-based analytics filtering.
- Indian Rupee (INR) currency formatting.

### Product Management

- Create, view, update, and delete products.
- Maintain unique product SKUs.
- Manage product categories.
- Track purchase and selling prices.
- Configure minimum stock levels.
- Maintain product information.

### Inventory Management

- Track available stock quantities.
- Monitor current inventory levels.
- Identify low-stock products.
- Identify out-of-stock products.
- Track stock movements through inventory workflows.

### Sales Management

- Create and manage sales invoices.
- Associate invoices with customers.
- Add multiple products to an invoice.
- Calculate invoice totals.
- Track payment and invoice status.
- Maintain sales transaction history.

### Purchase Management

- Create and manage purchase orders.
- Associate purchases with suppliers.
- Add multiple products to purchase orders.
- Calculate purchase totals.
- Track purchase and payment status.
- Maintain purchase transaction history.

### Customer Management

- Maintain customer information.
- Store customer names and email addresses.
- Associate customers with sales transactions.

### Supplier Management

- Maintain supplier information.
- Store supplier names and contact information.
- Associate suppliers with purchase transactions.

### CSV Import and Export

- Import sales records through CSV files.
- Import purchase records through CSV files.
- Validate required CSV columns.
- Normalize supported column aliases.
- Validate product SKU references.
- Validate customer and supplier references.
- Detect duplicate invoice and purchase numbers.
- Preview records before committing imports.
- Export supported business data to CSV.

_Note: Product and inventory CSV import support should be documented here only after it has been implemented and tested._

---

## 3. Technology Stack

| Layer                 | Technologies                    |
| --------------------- | ------------------------------- |
| Frontend              | React.js                        |
| Backend               | Node.js, Express.js             |
| Database              | MongoDB                         |
| ODM                   | Mongoose                        |
| Authentication        | JWT, bcrypt                     |
| API Communication     | REST APIs                       |
| Styling               | Existing project styling system |
| Data Import           | CSV parsing and validation      |
| Development Assistant | CodeZero                        |

Update this table if your actual project uses additional libraries or a different authentication implementation.

---

## 4. System Architecture

StockPilot follows a modular client-server architecture.

```text
                  USER
                    |
                    v
             React Frontend
                    |
                    v
              REST API Calls
                    |
                    v
             Express Server
                    |
          +---------+---------+
          |         |         |
          v         v         v
       Products   Sales    Purchases
          |         |         |
          v         v         v
       Inventory  Customers Suppliers
          |         |         |
          +---------+---------+
                    |
                    v
                 MongoDB
                    |
                    v
             Dashboard Analytics
```

### Request Flow

1. The user interacts with the React frontend.
2. The frontend sends HTTP requests to the Express backend.
3. Backend routes forward requests to their respective controllers.
4. Controllers execute business logic and interact with MongoDB through Mongoose models.
5. The backend returns structured JSON responses.
6. The frontend displays the retrieved information.

---

## 5. Project Structure

The following is a representative structure. Update it to match the actual repository.

```text
StockPilot/
│
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── modules/
│       ├── pages/
│       ├── shared/
│       ├── services/
│       ├── context/
│       ├── hooks/
│       ├── App.jsx
│       └── main.jsx
│
├── server/
│   └── src/
│       ├── config/
│       ├── middleware/
│       ├── modules/
│       │   ├── products/
│       │   ├── inventory/
│       │   ├── sales/
│       │   ├── purchases/
│       │   ├── customers/
│       │   ├── suppliers/
│       │   ├── categories/
│       │   └── imports/
│       ├── utils/
│       └── server.js
│
├── README.md
├── .gitignore
└── package.json
```

---

## 6. Database Design

StockPilot uses MongoDB collections to store business information.

### Main Collections

| Collection    | Purpose                               |
| ------------- | ------------------------------------- |
| Users         | User accounts and authentication      |
| Products      | Product information, SKUs and pricing |
| Inventory     | Current product stock quantities      |
| Categories    | Product categorization                |
| Customers     | Customer information                  |
| Suppliers     | Supplier information                  |
| Sales         | Sales invoices and line items         |
| Purchases     | Purchase orders and line items        |
| ImportHistory | CSV import history, if enabled        |

### Important Relationships

- A product belongs to a category.
- Inventory records reference products.
- Sales reference customers and products.
- Purchases reference suppliers and products.
- Sales and purchases can contain multiple product line items.

MongoDB ObjectId references are used where defined by the application schemas.

---

## 7. Business Logic

### Inventory Valuation

Inventory valuation represents the cost value of current stock.

```text
Inventory Valuation =
Sum of (Current Stock Quantity × Purchase Price)
```

### Gross Profit

```text
Gross Profit = Total Revenue - COGS
```

COGS represents the cost of products sold in completed sales transactions.

### Pending Receivables

```text
Pending Receivables =
Sum of Outstanding Customer Invoice Balances
```

### Pending Payables

```text
Pending Payables =
Sum of Outstanding Supplier Purchase Balances
```

### Stock Status

```text
If currentStock <= 0:
    Out of Stock

Else if currentStock <= minimumStockLevel:
    Low Stock

Else:
    In Stock
```

Financial calculations use numeric values internally and display monetary amounts in INR using Indian number formatting.

---

## 8. CSV Import System

StockPilot supports CSV-based transaction imports for Sales and Purchases through its import module.

### Sales CSV

Canonical header:

```csv
invoiceNumber,customerEmail,customerName,invoiceDate,sku,quantity,sellingPrice,discount,taxPercentage,notes
```

### Purchases CSV

Canonical header:

```csv
purchaseNumber,supplierEmail,supplierName,purchaseDate,sku,quantity,purchaseRate,discount,taxPercentage,notes
```

### Import Validation

The import system validates:

- Required column names.
- Numeric fields and quantities.
- Transaction dates.
- Existing product SKUs.
- Existing customer references.
- Existing supplier references.
- Duplicate invoice numbers.
- Duplicate purchase numbers.

Multiple rows sharing an invoice or purchase number can represent multiple product line items in the same transaction.

Imported transactions are created as draft and unpaid according to the existing import workflow. They do not automatically modify inventory quantities.

---

## 9. Installation and Setup

### Prerequisites

Install the following:

- Node.js
- npm
- MongoDB or MongoDB Atlas
- Git

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd StockPilot
```

### Step 2: Install Dependencies

Install backend dependencies:

```bash
cd server
npm install
```

Install frontend dependencies:

```bash
cd ../client
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file in the backend directory.

Example:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
NODE_ENV=development
```

If the frontend uses a configurable API URL, create its environment file using the variable name expected by the actual application.

Example:

```env
VITE_API_URL=http://localhost:5000/api
```

Never commit actual credentials or secret keys to GitHub.

### Step 4: Start the Backend

```bash
cd server
npm run dev
```

### Step 5: Start the Frontend

Open another terminal:

```bash
cd client
npm run dev
```

### Step 6: Open the Application

Open the local URL printed by Vite, usually:

```text
http://localhost:5173
```

---

## 10. API Endpoints

The following table describes representative API operations. Update paths to match the final backend implementation.

| Module     | Method | Endpoint                       | Description          |
| ---------- | ------ | ------------------------------ | -------------------- |
| Products   | GET    | /api/products                  | Get products         |
| Products   | POST   | /api/products                  | Create product       |
| Products   | PUT    | /api/products/:id              | Update product       |
| Products   | DELETE | /api/products/:id              | Delete product       |
| Inventory  | GET    | /api/inventory                 | Get inventory        |
| Sales      | GET    | /api/sales                     | Get sales            |
| Sales      | POST   | /api/sales                     | Create sale          |
| Purchases  | GET    | /api/purchases                 | Get purchases        |
| Purchases  | POST   | /api/purchases                 | Create purchase      |
| Customers  | GET    | /api/customers                 | Get customers        |
| Suppliers  | GET    | /api/suppliers                 | Get suppliers        |
| Categories | GET    | /api/categories                | Get categories       |
| Imports    | POST   | /api/imports/sales/preview     | Preview sales CSV    |
| Imports    | POST   | /api/imports/sales/commit      | Commit sales CSV     |
| Imports    | POST   | /api/imports/purchases/preview | Preview purchase CSV |
| Imports    | POST   | /api/imports/purchases/commit  | Commit purchase CSV  |

---

## 11. Dashboard Preview

Add screenshots of the actual application in this section.

### Business Analytics Dashboard

![Business Analytics Dashboard](screenshots/dashboard.png)

### Product Management

![Product Management](screenshots/products.png)

### Inventory Management

![Inventory Management](screenshots/inventory.png)

### Sales Management

![Sales Management](screenshots/sales.png)

### Purchase Management

![Purchase Management](screenshots/purchases.png)

Replace these image paths with screenshots committed to the repository.

---

## 12. Testing and Validation

The application should be tested across its major business workflows.

| Test Scenario              | Expected Result                  |
| -------------------------- | -------------------------------- |
| Create a product           | Product saved successfully       |
| Create duplicate SKU       | Validation error                 |
| Update product             | Product updated                  |
| Create a sale              | Sales invoice created            |
| Create a purchase          | Purchase order created           |
| Import valid sales CSV     | Records pass validation          |
| Import invalid sales CSV   | Row-specific errors displayed    |
| Import valid purchase CSV  | Records pass validation          |
| Import duplicate invoice   | Duplicate validation error       |
| Import unknown product SKU | Reference validation error       |
| Check low-stock products   | Correct stock status displayed   |
| View dashboard             | Metrics calculated from database |

Only mark tests as passed after executing them against the application.

---

## 13. AI-Assisted Development with CodeZero

CodeZero (Code0) was used as an AI-assisted development workspace during the development of StockPilot.

It helped with codebase exploration, understanding existing modules, implementation planning, code review, debugging and testing support.

### Development Activities

Document the actual activities performed with CodeZero:

1. **Codebase Analysis:** Inspected existing frontend and backend modules to understand the application architecture and dependencies.

2. **CSV Import Validation:** Investigated CSV parsing, column mapping, schema requirements, duplicate detection and transaction import behavior.

3. **Database Integration:** Assisted with inspecting MongoDB collections and exporting existing product, customer, supplier and category records.

4. **Dashboard Development:** Assisted with planning the INR currency formatting and business analytics metrics, including revenue, purchases, gross profit and inventory valuation.

5. **Testing and Debugging:** Used AI-assisted code analysis to identify issues and verify implementation behavior.

### Independent Verification

Development outputs were independently checked by:

- Reviewing generated and modified source code.
- Inspecting Mongoose schemas and backend validation logic.
- Running application APIs.
- Checking database records.
- Testing CSV uploads.
- Verifying dashboard calculations and displayed values.

AI-generated changes were reviewed before being accepted into the project.

---

## 14. Known Limitations

Document any remaining limitations based on the final implementation.

Potential areas to review:

- Product and inventory CSV import support.
- Advanced inventory valuation methods.
- Historical financial reporting.
- Automated supplier and customer reconciliation.
- Advanced role-based permissions.
- Comprehensive automated test coverage.

Do not list a feature as a limitation if it has already been implemented and verified.

---

## 15. Future Enhancements

Potential improvements include:

- Barcode scanning.
- Multi-warehouse inventory management.
- Batch-wise inventory tracking.
- FIFO-based Cost of Goods Sold calculations.
- Advanced sales and purchase analytics.
- Automated reorder recommendations.
- PDF invoice generation.
- More comprehensive financial reports.
- Automated scheduled database backups.

---

## 16. Screenshots and Demo

**GitHub Repository:** YOUR_GITHUB_REPOSITORY_URL

## 17. Developer

**Aman Patil**

B.Tech – Artificial Intelligence and Data Science

Vishwakarma Institute of Information Technology, Pune

---

## 18. License

This project is developed for educational and practical demonstration purposes.

Add an appropriate license if the repository is intended for public reuse.
