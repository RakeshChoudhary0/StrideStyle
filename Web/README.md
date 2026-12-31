# 👟 StrideStyle — Scalable Enterprise E-Commerce Platform

An enterprise-grade, high-performance streetwear & clothing e-commerce storefront built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

Architected around a **Feature-Driven (Screaming) Architecture** and a **Polyglot Hybrid Multi-Database Infrastructure**, StrideStyle delivers lightning-fast page loads, robust transactional security, dynamic catalog flexibilities, and seamless media delivery.

---

## 🚀 System Architecture Overview

```mermaid
graph TD
    Client[Next.js Storefront / React 19] --> Router[Next.js App Router & API Routes]

    subgraph "Hosting & Edge CDN"
        Vercel[Vercel Serverless Platform]
        Cloudflare[Cloudflare IPFS & CDN Images]
        GoogleCloud[Google User Content CDN]
    end

    subgraph "Database Architecture"
        PostgreSQL[(PostgreSQL via Prisma 7)]
        MongoDB[(MongoDB via Mongoose 9)]
        Redis[(Upstash Redis Cache & Rate Limiter)]
    end

    Router --> PostgreSQL
    Router --> MongoDB
    Router --> Redis
    Client --> Cloudflare
    Client --> GoogleCloud
    Vercel --> Router
```

---

## 🛠️ Technology Stack

| Category                  | Technology                     | Usage / Purpose                                      |
| :------------------------ | :----------------------------- | :--------------------------------------------------- |
| **Framework**             | Next.js 16 (App Router)        | Fullstack SSG/SSR pages & API controllers            |
| **Frontend Library**      | React 19 & TypeScript          | Dynamic client interactions & strict type safety     |
| **Styling & UI**          | Tailwind CSS v4 & Lucide Icons | Responsive modern styling & micro-animations         |
| **Relational Database**   | PostgreSQL + Prisma 7 ORM      | User accounts, transactions, cart, wishlist & orders |
| **Document Database**     | MongoDB + Mongoose 9 ODM       | Dynamic multi-variant product catalog & attributes   |
| **Cache & Rate Limiting** | Upstash Redis                  | Sliding window rate-limiting for OTP authentication  |
| **Auth & Security**       | JWT (`jose`), `bcryptjs`, OTP  | Dual-token authentication & encrypted credentials    |
| **Media Hosting**         | Cloudflare & Google Cloud      | High-speed image distribution & optimization         |
| **Deployment Target**     | Vercel Edge Network            | Global serverless deployment & CI/CD build pipeline  |

---

## 🗄️ Database Architecture — Dual-Database Strategy

StrideStyle leverages a **hybrid polyglot database strategy**, selecting the optimal database engine for specific business domain requirements:

```
                      ┌─────────────────────────────────────────┐
                      │           StrideStyle Database          │
                      └────────────────────┬────────────────────┘
                                           │
         ┌─────────────────────────────────┼─────────────────────────────────┐
         ▼                                 ▼                                 ▼
┌─────────────────┐               ┌─────────────────┐               ┌─────────────────┐
│   PostgreSQL    │               │     MongoDB     │               │  Upstash Redis  │
│  (via Prisma)   │               │ (via Mongoose)  │               │ (Rate Limiter)  │
└────────┬────────┘               └────────┬────────┘               └────────┬────────┘
         │                                 │                                 │
         ├─ Users                          ├─ Parent Styles                  └─ OTP Limiters
         ├─ Addresses                      ├─ Color Variants                 (Sliding window)
         ├─ Cart Items                     ├─ Size Matrices
         ├─ Wishlist/Favorites             └─ Fabric & Specs
         └─ Orders & Transactions
```

### 1. 🐘 PostgreSQL (via Prisma ORM 7) — Transactional & User Engine

**Purpose:** Manages relational, financial, and customer data requiring strict **ACID compliance** and referential integrity.

- **`User`**: Stores core customer credentials, hashed passwords (`bcryptjs`), verification status, and timestamps.
- **`Address`**: Shipping and billing addresses with default address selectors and cascading/restrict relations.
- **`CartItem`**: Persistent customer shopping cart line-items referencing variant SKUs.
- **`Favorite`**: User wishlist items and saved products.
- **`Orders`**: Complete order transaction processing with `OrderStatus` (`PENDING`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `RETURNED`) and `PaymentStatus` (`PENDING`, `PAID`, `FAILED`, `REFUNDED`).
- **`OrderItem`**: Historical snapshot of products ordered, recording price and title at the moment of purchase.

### 2. 🍃 MongoDB (via Mongoose 9) — Product Catalog Engine

**Purpose:** Handles dynamic, highly flexible, deeply nested product attributes, multi-color variations, and fabric specifications without schema migration overhead.

- **`Parent` Model (Master Style)**: Contains core apparel parameters (Article Code e.g., `ART-HD-450`, Category, Gender, Type, Fit/Style, Fabric composition/GSM/weave, care instructions, feature bullet points, tags for text indexing, and available color swatches).
- **`Product` Model (Color Variant)**: Represents physical color SKUs referencing `Parent` (Variant SKU e.g., `HD-450-BLK`, hex color codes, base price, sale price, auto-calculated discount percentage, stock array per size XS through 5XL, weight, and delivery flags).

### 3. ⚡ Upstash Redis — Rate Limiting & Ephemeral Cache

**Purpose:** Protects API endpoints from abuse and brute-force attempts.

- **OTP Rate Limiting**: Uses `@upstash/ratelimit` with a sliding window algorithm (`ratelimit:otp` prefix, capped at 5 attempts per 1 minute window) for phone/SMS login endpoints.

---

## 🖼️ Image Storage & CDN Integration

StrideStyle relies on external CDN providers for image distribution to achieve fast performance and low server latency. Next.js image optimization (`next.config.ts`) is configured for:

> [!NOTE]
> **Cloudflare & Google Cloud CDN Integration**
>
> - **Cloudflare (`cloudflare-ipfs.com`)**: Utilized for decentralized, high-availability image storage and CDN delivery for product catalog photography.
> - **Google Cloud (`googleusercontent.com` / `*.googleusercontent.com`)**: Handles user avatars, Google OAuth profile assets, and Google Cloud Storage media.
> - **Cloudinary & Unsplash (`res.cloudinary.com`, `images.unsplash.com`)**: Supported for high-resolution lifestyle mockups and dynamic web imagery.

---

## 🔐 Authentication & Security

- **Dual-Token JWT Architecture**:
  - **Access Token**: Short-lived JWT (15-minute expiration) signed via `jose` library.
  - **Refresh Token**: Long-lived JWT (7-day expiration) for background session renewal.
- **Password Security**: Salted password hashing via `bcryptjs`.
- **OTP Verification**: Integrated SMS OTP authentication flow backed by Upstash Redis sliding window protection.

---

## 🏛️ Directory & Screaming Architecture

The project codebase follows **Screaming Architecture** principles, organizing code by domain features rather than technology types:

```
src/
├── app/                           # Next.js App Router (Pages & API Controllers)
│   ├── api/                       # API Routes
│   │   ├── auth/                  # Login, Signup, OTP, Refresh, Logout
│   │   ├── cart/                  # Shopping cart management (PostgreSQL)
│   │   ├── checkout/              # Order submission & payment initiation
│   │   ├── favorites/             # Wishlist management (PostgreSQL)
│   │   ├── landing/               # Unified landing page payload API
│   │   └── products/              # Product catalog CRUD & filtering (MongoDB)
│   ├── Product/[productSlug]/     # Product detail page
│   ├── Shop/                      # Shop catalog & inventory view
│   ├── layout.tsx                 # Root application layout
│   └── page.tsx                   # Main homepage storefront
│
├── Features/                      # Domain Feature Modules
│   ├── Cart/                      # Cart drawers, items, calculation hooks
│   ├── LandingPage/               # Hero, banner, collection sections
│   ├── Product/                   # Product gallery, size selector, fabric specs
│   ├── Profile/                   # User dashboard, order history, addresses
│   └── Shop/                      # Shop filters, sorting, product grids
│
├── Components/                    # Shared Visual Components
│   ├── Footer/                    # Site footer
│   ├── Navbar/                    # Main navigation bar
│   ├── Products/                  # Reusable product cards & badges
│   └── ui/                        # Low-level UI primitives
│
├── Models/                        # MongoDB / Mongoose Schemas
│   ├── Parent.model.ts            # Parent apparel style schema
│   └── Product.Model.ts           # Product variant & stock matrix schema
│
├── Libs/                          # Infrastructure & Database Clients
│   ├── db/
│   │   ├── mongo.ts               # Mongoose connection caching helper
│   │   ├── postgres.ts            # Prisma client adapter setup
│   │   └── redis.ts               # Upstash Redis & Rate Limiter client
│   ├── Helper/
│   │   ├── jwt.ts                 # JWT signing & verification helpers
│   │   └── extractBearerToken.ts  # Request header token extractor
│   └── services/
│       └── otp.service.ts         # SMS / OTP notification service
│
├── Context/                       # Global React Contexts
│   └── AuthContext.tsx            # Authentication state provider
│
└── generated/                     # Auto-generated Prisma client build output
```

---

## 📡 Key API Endpoints

### 🔑 Authentication Endpoints (`/api/auth`)

| Method | Endpoint            | Description                              | Database      |
| :----- | :------------------ | :--------------------------------------- | :------------ |
| `POST` | `/api/auth/signup`  | Register new customer account            | PostgreSQL    |
| `POST` | `/api/auth/login`   | Authenticate customer credentials        | PostgreSQL    |
| `POST` | `/api/auth/otp`     | Trigger phone OTP SMS verification       | Upstash Redis |
| `GET`  | `/api/auth/refresh` | Issue new Access Token via Refresh Token | PostgreSQL    |
| `GET`  | `/api/auth`         | Fetch authenticated user profile         | PostgreSQL    |

### 👕 Product Catalog Endpoints (`/api/products`)

| Method     | Endpoint                | Description                          | Database |
| :--------- | :---------------------- | :----------------------------------- | :------- |
| `GET`      | `/api/products`         | Fetch active product variants        | MongoDB  |
| `POST`     | `/api/products`         | Create new product color variant     | MongoDB  |
| `GET`      | `/api/products/[id]`    | Get specific product variant details | MongoDB  |
| `PATCH`    | `/api/products?id={id}` | Update product variant parameters    | MongoDB  |
| `DELETE`   | `/api/products?id={id}` | Delete product variant               | MongoDB  |
| `GET/POST` | `/api/products/parent`  | Manage master Parent style documents | MongoDB  |

### 🛒 Cart, Wishlist & Checkout

| Method     | Endpoint         | Description                               | Database   |
| :--------- | :--------------- | :---------------------------------------- | :--------- |
| `GET/POST` | `/api/cart`      | Manage persistent shopping cart items     | PostgreSQL |
| `GET/POST` | `/api/favorites` | Toggle wishlist items                     | PostgreSQL |
| `POST`     | `/api/checkout`  | Process initial checkout & order creation | PostgreSQL |

---

## 🌐 Deployment on Vercel

StrideStyle is optimized for **Vercel** serverless hosting.

> [!IMPORTANT]
> **Vercel Build Command**
> The build script in `package.json` triggers Prisma client generation before building the Next.js bundle:
>
> ```json
> "build": "prisma generate && next build"
> ```

### Deployment Steps:

1. Connect your repository to **Vercel**.
2. Set the Framework Preset to **Next.js**.
3. Add the required Environment Variables in Vercel project settings (see list below).
4. Deploy!

---

## ⚙️ Environment Variables Setup

Create a `.env` file in the root directory:

```env
# -----------------------------------------------------------------
# 🐘 POSTGRESQL DATABASE (PRISMA)
# -----------------------------------------------------------------
DATABASE_URL="postgresql://user:password@host:5432/stridestyle?sslmode=require"
DIRECT_URL="postgresql://user:password@host:5432/stridestyle"

# -----------------------------------------------------------------
# 🍃 MONGODB DATABASE (MONGOOSE)
# -----------------------------------------------------------------
MONGO_URI="mongodb+srv://user:password@cluster.mongodb.net/stridestyle?retryWrites=true&w=majority"

# -----------------------------------------------------------------
# ⚡ UPSTASH REDIS (RATE LIMITING)
# -----------------------------------------------------------------
UPSTASH_REDIS_URL="https://your-upstash-instance.upstash.io"
UPSTASH_REDIS_TOKEN="your_upstash_redis_token"

# -----------------------------------------------------------------
# 🔐 AUTHENTICATION & JWT SECRETS
# -----------------------------------------------------------------
ACCESS_TOKEN_SECRET="your_super_secret_access_token_key_here"
REFRESH_TOKEN_SECRET="your_super_secret_refresh_token_key_here"
AUTHKEY_API_KEY="your_authkey_sms_api_key"
```

---

## 💻 Local Development Guide

### Prerequisites

- Node.js 18+ or 20+
- npm or pnpm / yarn

### Installation & Run

1. **Clone the repository:**

   ```bash
   git clone https://github.com/your-username/StrideStyle.git
   cd StrideStyle
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Generate Prisma Client:**

   ```bash
   npx prisma generate
   ```

4. **Sync PostgreSQL Schema:**

   ```bash
   npx prisma db push
   ```

5. **Start the local development server:**

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## 📄 License

This project is licensed under the MIT License.

LIVE LINK :- https://stride-style-baypg3ywj-rakusirvis-projects.vercel.app
