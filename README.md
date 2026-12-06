# TalaTinda (TindahanTrack): Sari-Sari Store Inventory and Credit (Utang) Ledger

*Bawat Tinda, May Tala.*

*A simple inventory, sales, and customer-credit management system for sari-sari stores.*

TalaTinda helps small store owners and store helpers manage products, monitor stock, record daily sales, and keep track of customers' unpaid balances (utang). It replaces handwritten inventory and credit notebooks with a centralized web-based application.

## Requirements

- Node.js (LTS version recommended)
- npm (included with Node.js)
- SQLite
- A modern web browser
- Git (optional, for version control)

Suggested technology stack:

- **Node.js** – JavaScript runtime
- **Express.js** – backend framework and REST API
- **SQLite** – lightweight relational database
- **HTML, CSS, and JavaScript** – frontend
- **Plain CSS with design tokens** – interface styling (no build step); **Lucide** icons
- **Chart.js** – dashboard charts and reports
- **Jest** – automated testing
- **Render** – suggested deployment platform

## Setup

1. Install Node.js (LTS, version 20 or newer) from https://nodejs.org. npm is included.
2. Open a terminal in the project folder (`tindahan-track/`).
3. Install the dependencies:

```bash
npm install
```

4. Copy the environment settings file:

   - Windows: `copy .env.example .env`
   - macOS/Linux: `cp .env.example .env`

5. Open `.env` and set `AUTH_SECRET` to a long random string. The other defaults work as they are.
6. Create the demo accounts and sample data (this also creates the SQLite database file in `data/`):

```bash
npm run seed
```

7. Start the app:

```bash
npm start          # or: npm run dev   (auto-restarts when files change)
```

8. Open http://localhost:3000 in your browser and log in.

The pages load the Plus Jakarta Sans font, Lucide icons and Chart.js from CDNs, so the browser needs an internet connection.

### Database

The app uses SQLite. All data lives in one file (`data/tindahan.db`), created automatically on first start from `database/schema.sql`. To back it up, copy that file. To start over, stop the app, delete the file, and run `npm run seed` again.

`better-sqlite3` is used by default. If it cannot be installed on your machine and you run Node 22.5 or newer, the app falls back to Node's built-in `node:sqlite` automatically.

### Tests

```bash
npm test
```

## Demo accounts

Created by `npm run seed` (development only; seeding is refused when `NODE_ENV=production`).

| Role | Email | Password |
|---|---|---|
| Store Owner | owner@tindahan.local | owner1234 |
| Store Helper | helper@tindahan.local | helper1234 |

Change or remove these accounts (Users page) before deploying.

## What the system does

| Role | Can do |
|---|---|
| **Store Owner** | Manage products and categories; monitor inventory; record and review sales; manage customers and credit transactions; accept partial or full payments; view reports and analytics; export records; manage helper accounts and application settings. |
| **Store Helper** | View available products; record sales; look up customers; record permitted customer transactions; view relevant transaction information. Access to sensitive reports, user management, and settings is restricted. |

### Core modules

| Module | Features |
|---|---|
| **Dashboard** | Product count, inventory value, today's sales, outstanding customer credit, low-stock alerts, and recent transactions. |
| **Product Management** | Add, edit, search, filter, and archive products; attach a photo to each product (resized in the browser, stored in `data/uploads/`); manage categories, cost price, selling price, stock quantity, and low-stock threshold. |
| **Sales Management** | Select products and quantities, calculate totals, record cash or credit sales, and view transaction history. |
| **Customer Management** | Register customers and maintain their basic contact information and transaction history. |
| **Credit (Utang) Ledger** | Record credit purchases, accept partial or full payments, and show each customer's outstanding balance and payment history. |
| **Stock Monitoring** | Record stock received, stock adjustments, low-stock conditions, and inventory movement history. |
| **Reports and Analytics** | View daily and monthly sales, best-selling products, inventory valuation, and outstanding customer credit. |
| **User Management** | Manage owner/helper accounts, authentication, and role-based permissions. |

## Design and accessibility

The interface follows the TalaTinda "Modern Tindahan" theme (navy, golden yellow, warm cream; Plus Jakarta Sans; Lucide icons) and common web guidelines: WCAG AA text contrast, visible keyboard focus, skip link, labelled form fields with inline errors, 44px touch targets, status shown by icon and text (never color alone), accessible dialogs (Escape to close, focus trapped and restored), reduced-motion support, and a mobile layout with a collapsible menu and a sticky cart bar on the sale page. No emoji are used; all icons are Lucide SVGs.

## Business rules

- Only authenticated users can access protected store-management features.
- Store owners have full system access; store helpers have limited permissions.
- A sale must not be saved if the requested quantity exceeds available stock.
- A successfully recorded sale automatically deducts the sold quantities from inventory.
- Sales, sale items, stock deductions, and related credit records must be saved consistently as one database transaction.
- A cash sale is recorded as paid.
- A credit sale is associated with a customer account.
- Customers may make partial or full payments toward their outstanding balances.
- Customer balances are calculated from credit purchases and recorded payments; they should not be manually overwritten.
- Every stock-in or stock-adjustment operation is recorded in the stock movement history.
- Products at or below their configured low-stock threshold are flagged for attention.
- Historical sales and payment records should be retained for reporting and audit purposes.
- User permissions are enforced on the server, not only hidden in the interface.

## Project map

```text
tindahan-track/
├── app.js                  Express app + server start
├── package.json
├── .env.example
├── config/database.js      Opens SQLite, applies schema, transaction helper
├── database/
│   ├── schema.sql          All tables
│   └── seed.js             Demo accounts and sample data
├── routes/                 Thin HTTP layer (auth, product, customer, sales, credit, report)
├── services/               Business rules (auth, inventory, sales, credit, report)
├── middleware/             auth.js (login check), role.js (owner/helper check)
├── utils/                  csvExport.js (fs + path), validate.js, time.js, errors.js
├── public/                 Frontend (index.html, css/styles.css, js/app.js)
├── data/                   SQLite database file (created automatically)
├── exports/                Generated CSV files
└── tests/                  Jest tests for products, sales, credits, auth and product photos
```

Routes handle HTTP only; all business rules live in `services/`, which is also what the tests exercise.

## Database tables

The SQLite database contains the following tables:

| Table | Purpose |
|---|---|
| `users` | Stores owner and helper accounts, password hashes, roles, and account status. |
| `categories` | Stores product categories. |
| `products` | Stores product details, photo file name, cost and selling prices, current stock, and low-stock thresholds. |
| `customers` | Stores customer names and optional contact information. |
| `sales` | Stores sale-level information, payment type, totals, user, and date. |
| `sale_items` | Stores the products, quantities, unit prices, and subtotals belonging to each sale. |
| `credit_transactions` | Stores credit charges and customer payments. |
| `stock_movements` | Stores stock-in, stock-adjustment and sale deductions history. |

### Important data relationships

- A category can have many products.
- A sale belongs to the user who recorded it.
- A sale contains one or more sale items.
- Each sale item references a product.
- A customer can have many credit transactions.
- A credit transaction may reference the sale that created the debt.
- A product can have many stock movement records.

Customer outstanding balance should be derived from the ledger:

```text
Outstanding balance = Total credit charges - Total payments
```

For example, if a customer makes a ₱500 credit purchase and pays ₱200, the remaining balance is ₱300. A later payment of ₱100 reduces the balance to ₱200.

## REST API

The backend exposes REST endpoints for communication between the frontend and server.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/login` | Log in and receive a token. |
| `GET` | `/api/products` | Retrieve products. |
| `POST` | `/api/products` | Add a product. |
| `PUT` | `/api/products/:id` | Update a product. |
| `DELETE` | `/api/products/:id` | Delete or archive a product, subject to transaction-history rules. |
| `GET` | `/api/customers` | Retrieve customers. |
| `POST` | `/api/customers` | Register a customer. |
| `POST` | `/api/sales` | Record a sale. |
| `GET` | `/api/sales` | Retrieve sales history. |
| `GET` | `/api/customers/:id/ledger` | Retrieve a customer's credit ledger. |
| `POST` | `/api/credits/payment` | Record a customer payment. |
| `POST` | `/api/products/:id/stock` | Stock-in or adjustment (owner). |
| `GET` | `/api/dashboard` | Dashboard figures (owners get full figures). |
| `GET` | `/api/reports/daily` | Retrieve a daily sales report. |
| `GET` | `/api/reports/monthly` | Retrieve a monthly sales report. |
| `GET` | `/api/reports/export` | Export report data to CSV. |

Protect endpoints with authentication and role-based authorization. Validate all request data on the server.

## Integrations and utilities

- **SQLite:** Stores application data in a local relational database file.
- **Chart.js:** Displays sales and inventory information through charts.
- **CSV export:** Uses Node.js file-system and path utilities (`fs` and `path`) to generate downloadable reports.
- **REST API:** Provides structured HTTP endpoints for product, customer, sales, credit, and report operations.
- **Jest:** Supports automated tests for important application behavior.

## Syllabus topics applied

| Syllabus topic | Application in the project |
|---|---|
| Operators | Calculate subtotals, sales totals, profit, stock quantities, and outstanding balances. |
| Conditionals | Validate stock availability, identify low-stock products, distinguish payment types, and enforce permissions. |
| Loops | Process cart items, display product records, and generate report data. |
| Objects | Represent products, customers, users, sales, and transactions. |
| Modules | Separate authentication, inventory, sales, credit, and reporting logic into reusable modules. |
| `fs` and `path` | Create, name, save, and manage CSV export files. |
| CSV export | Download inventory, sales, and customer-credit reports. |
| REST API | Exchange data between the frontend and backend using HTTP methods and structured responses. |

## Development roadmap

1. **Foundation:** Set up the Node.js/Express project, SQLite database, authentication, and user roles.
2. **Inventory:** Implement product and category management, stock-in, and stock movement history.
3. **Sales:** Implement the cart, checkout, payment selection, and automatic stock deduction.
4. **Credit ledger:** Implement customer records, credit purchases, partial payments, and balance calculations.
5. **Dashboard:** Add sales statistics, low-stock alerts, and recent transactions.
6. **Reports:** Add daily/monthly summaries, best-selling products, and CSV export.
7. **Testing and deployment:** Test business rules, improve mobile responsiveness, configure production settings, and deploy.

## Not included yet / possible future improvements

These features are optional and should only be added if time and project requirements allow:

- Barcode scanning for faster product selection
- Printable sales receipts
- SMS reminders for customers with outstanding balances
- Product expiry-date monitoring
- Multiple-store or branch management
- Offline-first operation with later synchronization
- More detailed audit logs and data backup automation

## Before deployment

- Set production environment variables and disable debug output.
- Use strong, unique passwords for all accounts.
- Store password hashes, never plain-text passwords.
- Use HTTPS when deployed online.
- Restrict access to database files and exported reports.
- Validate and authorize all API requests on the server.
- Back up the SQLite database regularly.
- Test sales, stock deductions, credit payments, and report calculations before using real store data.
- Remove sample accounts and sample records before launch.

## Notes

- This project is intended for small sari-sari stores and informal retail operations.
- The interface should be responsive and usable on phones, tablets, and desktop computers.
- Inventory deductions and credit-ledger updates must be consistent with the corresponding sale.
- Preserve historical transaction records; avoid permanently deleting products or customers that are referenced by past transactions.
- Helpers can register customers and record payments, but cannot edit or archive customers, manage products, see cost prices, or open reports and user management.
- Payments larger than the outstanding balance are rejected.
