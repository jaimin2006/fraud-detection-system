# 🛡️ Fraud Detection & Order Validation System

A backend security system built with **Node.js + Express + MongoDB** that detects suspicious user behavior and prevents platform misuse.

---

## 📋 Features

- **Behavioral Monitoring** – Tracks order frequency, cancellations, coupon usage, and refund requests
- **Risk Scoring Engine** – Assigns a risk score (0–100) to every order based on predefined rules
- **Automatic Flagging** – Orders exceeding the risk threshold are automatically flagged for review
- **Admin Dashboard APIs** – Approve, reject orders, and restrict/unrestrict user accounts
- **JWT Authentication** – Secure role-based access (user / admin)

---

## 🚀 Getting Started

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Setup environment variables
cp .env.example .env
# Edit .env with your MongoDB URI and secrets

# 3. Seed the admin user
node seedAdmin.js

# 4. Start the server
npm run dev
```

---

## 🔐 Admin Credentials

> These credentials are for the fraud management interface.

| Field    | Value                     |
|----------|---------------------------|
| Email    | `admin@fraudsystem.com`   |
| Password | `Admin@123456`            |
| Role     | `admin`                   |

> ⚠️ Change the admin password after first login in production.

**Login endpoint:** `POST /api/auth/login`

---

## 🧠 Risk Scoring Rules

| Rule                                 | Risk Score Added |
|--------------------------------------|-----------------|
| 3+ orders placed within 10 minutes   | +30             |
| 3+ cancellations in last 24 hours    | +25             |
| Same coupon used more than once      | +35             |
| 5+ total coupons used                | +20             |
| 2+ refund requests in last 7 days    | +30             |
| Order amount > ₹10,000               | +15             |
| User has previously flagged orders   | +20             |

**Threshold:** Orders with **risk score ≥ 60** are flagged as suspicious.

---

## 📡 API Endpoints

### Auth Routes

| Method | Endpoint             | Description          | Access  |
|--------|----------------------|----------------------|---------|
| POST   | `/api/auth/register` | Register new user    | Public  |
| POST   | `/api/auth/login`    | Login user           | Public  |
| GET    | `/api/auth/me`       | Get current user     | Private |

### Order Routes

| Method | Endpoint                        | Description            | Access  |
|--------|---------------------------------|------------------------|---------|
| POST   | `/api/orders/create`            | Create a new order     | Private |
| PUT    | `/api/orders/cancel/:orderId`   | Cancel an order        | Private |
| GET    | `/api/orders/my-orders`         | Get user's orders      | Private |
| PUT    | `/api/orders/refund/:orderId`   | Request a refund       | Private |

### Admin Fraud Management Routes

| Method | Endpoint                                    | Description                   | Access |
|--------|---------------------------------------------|-------------------------------|--------|
| GET    | `/api/admin/fraud/stats`                    | Fraud dashboard statistics    | Admin  |
| GET    | `/api/admin/fraud/orders`                   | Get all flagged orders        | Admin  |
| GET    | `/api/admin/fraud/all-orders`               | All orders with risk scores   | Admin  |
| PUT    | `/api/admin/fraud/orders/:orderId/approve`  | Approve a flagged order       | Admin  |
| PUT    | `/api/admin/fraud/orders/:orderId/reject`   | Reject a flagged order        | Admin  |
| GET    | `/api/admin/fraud/users`                    | Get users with behavior data  | Admin  |
| PUT    | `/api/admin/fraud/users/:userId/restrict`   | Restrict a user account       | Admin  |
| PUT    | `/api/admin/fraud/users/:userId/unrestrict` | Remove restriction            | Admin  |

---

## 📦 Sample Request Bodies

### Create Order
```json
POST /api/orders/create
Authorization: Bearer <token>

{
  "items": [
    { "name": "Laptop", "quantity": 1, "price": 45000 },
    { "name": "Mouse", "quantity": 2, "price": 500 }
  ],
  "couponCode": "SAVE10",
  "discountApplied": 200
}
```

### Cancel Order
```json
PUT /api/orders/cancel/:orderId
Authorization: Bearer <token>

{
  "reason": "Changed my mind"
}
```

### Approve Flagged Order (Admin)
```json
PUT /api/admin/fraud/orders/:orderId/approve
Authorization: Bearer <admin-token>

{
  "note": "Verified with customer support. Order is legitimate."
}
```

### Restrict User (Admin)
```json
PUT /api/admin/fraud/users/:userId/restrict
Authorization: Bearer <admin-token>

{
  "reason": "Multiple fraudulent orders detected."
}
```

---

## 📁 Project Structure

```
fraud-detection/
├── config/
│   └── db.js               # MongoDB connection
├── controllers/
│   ├── authController.js   # Register, login, profile
│   ├── orderController.js  # Create, cancel, refund orders
│   └── adminController.js  # Admin fraud management
├── middleware/
│   ├── authMiddleware.js   # JWT verification, role checks
│   └── fraudEngine.js      # Core risk scoring engine
├── models/
│   ├── User.js             # User schema
│   ├── Order.js            # Order schema with risk fields
│   └── UserBehavior.js     # Behavioral tracking schema
├── routes/
│   ├── authRoutes.js
│   ├── orderRoutes.js
│   └── adminRoutes.js
├── .env.example
├── seedAdmin.js            # Creates initial admin user
├── server.js               # Main entry point
└── package.json
```

---

## 🔄 Order Status Flow

```
pending → confirmed   (normal order)
pending → flagged     (suspicious order - awaiting admin review)
flagged → approved    (admin cleared the order)
flagged → rejected    (admin rejected the order)
confirmed → cancelled (user cancelled)
```

---

## 🛡️ Security Notes

- All passwords are hashed with **bcryptjs** (12 salt rounds)
- JWT tokens expire in **7 days**
- Restricted users are blocked from placing or cancelling orders
- Admin accounts cannot be restricted
