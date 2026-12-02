# Easy Gikomba

**A modern e-commerce and retail management platform for Gikomba businesses.**

Easy Gikomba is a web-based e-commerce and business management platform designed to simplify online shopping, product management, inventory control, order processing, and retail operations.

The platform combines a customer-facing online store with an administrative dashboard and Point of Sale (POS) system.

The initial implementation follows a single-vendor business model, with the possibility of expanding to support multiple vendors in the future.

---

## 1. Project Features

### Customer Features
- Customer registration and login.
- Browse and search available products.
- View product details and product images.
- Add products to a shopping cart.
- Checkout and place orders.
- Receive order confirmation.
- Manage customer accounts and view orders.

### Administrative Features
- Centralized admin dashboard.
- Product creation, editing, and management.
- Product categories and variants.
- Inventory and stock management.
- Stock receipt management.
- Order processing and management.
- Point of Sale (POS).
- Expense management.
- Sales and business reports.
- Customer management.
- Customer messages.
- Store settings.

### Payment and External Integrations
- PostgreSQL database hosted on Neon.
- Cloudinary for product image storage.
- Safaricom M-Pesa Daraja API integration code.
- JWT-based authentication.

**Payment status:** The application has been tested locally using its available payment workflows. Live M-Pesa payment processing requires valid Daraja production credentials, a publicly accessible HTTPS callback URL, and end-to-end payment verification.

---

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React |
| Frontend tooling | Vite |
| Backend | Node.js |
| Backend framework | Express.js |
| Database | PostgreSQL |
| Database hosting | Neon |
| ORM | Prisma |
| Authentication | JSON Web Tokens (JWT) |
| Password hashing | bcryptjs |
| Image management | Cloudinary |
| Payment integration | Safaricom M-Pesa Daraja API |
| Version control | Git and GitHub |

---

## 3. Project Architecture

The application follows a client-server architecture.

```text
                 CUSTOMER / ADMIN
                        |
                        |
                 REACT FRONTEND
                   (Vite)
                        |
                        |
                  EXPRESS API
                   (Node.js)
                        |
          +-------------+-------------+
          |             |             |
          |             |             |
      PostgreSQL    Cloudinary    M-Pesa Daraja
        (Neon)      Image Storage   Payments
```

The frontend communicates with the backend through API endpoints. The backend handles authentication, business logic, database operations, image uploads, order processing, and payment workflows.

---

## 4. Project Structure

```text
easy-gikomba/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   └── public/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── prisma/
│   │   └── migrations/
│   ├── routes/
│   ├── services/
│   ├── createAdmin.js
│   ├── db.js
│   ├── server.js
│   ├── prisma.config.ts
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## 5. Requirements

Before installing the application, ensure you have:

- Node.js installed.
- npm installed.
- Git installed.
- A PostgreSQL database or Neon account.
- A Cloudinary account.
- Safaricom Daraja developer credentials if testing M-Pesa integration.

---

## 6. Installation and Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/Enoch-obutu/easy-gikomba.git
```

Navigate into the project:

```bash
cd easy-gikomba
```

### Step 2: Configure the Backend

Navigate to the server directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create your private environment file by copying the example:

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure your own values.

#### Backend Environment Variables

```env
# Server
PORT=5000

# PostgreSQL / Neon
DATABASE_URL="your_pooled_database_connection"
DATABASE_URL_UNPOOLED="your_direct_database_connection"

# Authentication
JWT_SECRET=your_secure_random_secret
JWT_EXPIRES_IN=7d

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# M-Pesa Daraja
DARAJA_BASE_URL=https://sandbox.safaricom.co.ke
DARAJA_CONSUMER_KEY=your_consumer_key
DARAJA_CONSUMER_SECRET=your_consumer_secret
DARAJA_SHORTCODE=your_shortcode
DARAJA_PASSKEY=your_passkey
DARAJA_CALLBACK_URL=https://your-public-domain.com/api/payments/callback

# Initial Administrator
ADMIN_NAME=Your Admin Name
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_password_at_least_12_characters
```

Use your actual Neon connection strings. The pooled connection is used by the application, while the direct connection is used by the Prisma CLI configuration.

Keep the real `.env` file private.

### Step 3: Generate Prisma Client

From the `server` directory:

```bash
npx prisma generate
```

### Step 4: Apply Database Migrations

For a new or existing deployment database:

```bash
npx prisma migrate deploy
```

This applies the committed Prisma migrations to the configured database.

Do not use development migrations against a production database without reviewing the migration plan.

### Step 5: Create the Initial Administrator

After configuring the administrator environment variables, run:

```bash
node createAdmin.js
```

The script:
- Checks the administrator environment variables.
- Validates that the password has at least 12 characters.
- Checks whether the email already exists.
- Hashes the password using bcrypt.
- Creates the administrator account with the ADMIN role.

Do not publish administrator credentials or share them in the repository.

### Step 6: Start the Backend

```bash
npm run dev
```

The backend normally runs on:

```text
http://localhost:5000
```

---

## 7. Frontend Setup

Open another terminal and navigate to the frontend:

```bash
cd client
```

Install dependencies:

```bash
npm install
```

Create the frontend environment file:

```powershell
Copy-Item .env.example .env
```

Configure the API URL inside `client/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed in your terminal, normally:

```text
http://localhost:5173
```

---

## 8. Database Management

Easy Gikomba uses PostgreSQL with Prisma ORM.

The database schema and migration history are maintained in:

```text
server/prisma/
```

Important Prisma commands:

Generate Prisma Client:

```bash
npx prisma generate
```

Validate the schema:

```bash
npx prisma validate
```

Format the schema:

```bash
npx prisma format
```

Apply existing migrations:

```bash
npx prisma migrate deploy
```

For development schema changes:

```bash
npx prisma migrate dev --name describe_your_change
```

Always review schema and migration changes before applying them to a production database.

---

## 9. Security and Environment Configuration

Security is an important part of the project.

The repository includes `.env.example` files to guide developers when configuring their environments.

Never commit:
- Database connection strings.
- JWT secrets.
- Cloudinary API secrets.
- M-Pesa consumer secrets and passkeys.
- Administrator passwords.
- Private customer information.
- Production access tokens.

Real environment files are excluded using `.gitignore`.

Production credentials should be configured through the environment-variable settings of the hosting provider.

---

## 10. Running the Application Locally

The frontend and backend run independently during development.

| Service | Local URL |
|---|---|
| React frontend | http://localhost:5173 |
| Express backend | http://localhost:5000 |
| PostgreSQL | Neon database connection |

Start the backend and frontend in separate terminals.

---

## 11. Deployment Architecture

The intended production architecture is:

| Component | Proposed Hosting |
|---|---|
| Frontend | Vercel |
| Backend API | Render or Railway |
| Database | Neon PostgreSQL |
| Product images | Cloudinary |
| Payment integration | Safaricom Daraja |

Before deployment, configure:

- Production database connection strings.
- Production JWT secret.
- Cloudinary credentials.
- Frontend API URL.
- Backend CORS settings.
- Prisma Client generation during deployment.
- Database migrations.
- Public HTTPS M-Pesa callback URL.
- Production Daraja credentials and payment verification.

The deployment process will be documented separately as the project moves online.

---

## 12. Contribution Guidelines

Team members interested in contributing can follow this workflow:

1. Clone the repository.
2. Create a new feature branch.
3. Install the frontend and backend dependencies.
4. Configure local environment variables.
5. Implement and test changes.
6. Commit changes with descriptive messages.
7. Push the feature branch to GitHub.
8. Submit a pull request for review.

Example:

```bash
git checkout -b feature/your-feature
git add .
git commit -m "Add your feature description"
git push origin feature/your-feature
```

---

## 13. Project Status

**Current development status: Local application tested successfully.**

The customer-facing shopping experience and administrative workflows have been tested locally.

Completed development areas include:
- Customer authentication and account management.
- Product browsing and shopping cart.
- Checkout and order processing.
- Administration dashboard.
- Product and inventory management.
- POS and expense management.
- Reporting.
- Cloudinary integration.
- Database schema and Prisma migrations.

Remaining release activities include production hosting, deployment configuration, production security checks, and live M-Pesa payment verification.

---

## 14. Future Improvements

Potential future development areas include:

- Multi-vendor support.
- Advanced sales analytics.
- Improved mobile experience.
- Automated order notifications.
- Expanded payment options.
- Delivery and order tracking.
- Additional security and monitoring features.

---

## 15. License

No open-source license has been assigned yet. All rights are reserved by the project owner unless a license is added.

---

**Easy Gikomba — Bringing Gikomba shopping and retail management online.**