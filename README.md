# Restaurant Platform API

A scalable backend API for a modern restaurant management and food ordering platform built with **NestJS**, **TypeScript**, **Prisma ORM**, and **PostgreSQL**.

The platform provides secure authentication, restaurant menu management, customer ordering, payment processing, notifications, and real-time order updates through WebSockets.

---

# Project Overview

The Restaurant Platform API is designed to support restaurant operations by providing backend services for customers, restaurant staff, and administrators.

The application follows a modular architecture to ensure scalability, maintainability, and clean separation of responsibilities.

---

# Features

## Authentication

- JWT Authentication
- Role-Based Authorization
- Protected Routes
- User Roles

---

## Menu Management

- Create Menu Categories
- Update Categories
- Delete Categories
- Create Menu Items
- Update Menu Items
- Delete Menu Items

---

## Order Management

- Place Orders
- Update Order Status
- Order Tracking
- ETA Calculation
- Order History

---

## Payments

- Payment Processing
- Payment Records
- Transaction Management

---

## Notifications

- User Notifications
- Notification Preferences
- Notification Management

---

## Real-Time Features

- WebSocket Gateway
- Live Order Updates
- Real-Time Status Changes

---

# Tech Stack

## Backend

- NestJS
- Node.js
- TypeScript

## Database

- PostgreSQL
- Prisma ORM

## Authentication

- JWT
- Passport

## Real-Time Communication

- WebSockets

## Development Tools

- ESLint
- Prettier

---

# Project Structure

```
src/

├── auth/
├── config/
├── modules/
│   ├── menu/
│   ├── notification/
│   ├── order/
│   └── payment/
├── prisma/
├── app.module.ts
├── main.ts
└── server.ts
```

---

# Installation

Clone the repository

```bash
git clone https://github.com/Victrf/restaurant-platform-api.git
```

Move into the project

```bash
cd restaurant-platform-api
```

Install dependencies

```bash
npm install
```

Create a `.env` file

```env
DATABASE_URL=your_database_url

JWT_SECRET=your_secret

PORT=3000
```

Run database migrations

```bash
npx prisma migrate dev
```

Start development

```bash
npm run start:dev
```

---

# API Modules

### Authentication

- Login
- Authorization
- Role Management

### Menu

- Categories
- Menu Items

### Orders

- Create Orders
- Order Tracking
- Status Updates
- ETA Management

### Payments

- Payment Processing
- Payment History

### Notifications

- User Notifications
- Notification Preferences

---

# Database

This project uses PostgreSQL with Prisma ORM.

Database entities include:

- Users
- Roles
- Menu Categories
- Menu Items
- Orders
- Payments
- Notifications

---

# Security

- JWT Authentication
- Role-Based Access Control
- Protected Endpoints
- Environment Variables
- Prisma ORM

---

# Future Improvements

- Email Notifications
- SMS Notifications
- Payment Gateway Integration
- Docker Support
- CI/CD Pipeline
- API Documentation (Swagger)
- Unit & Integration Tests
- Analytics Dashboard

---

# Learning Outcomes

This project strengthened my understanding of:

- NestJS Architecture
- TypeScript
- Prisma ORM
- PostgreSQL
- JWT Authentication
- WebSockets
- Modular Backend Design
- REST API Development
- Scalable Software Architecture

---

# Author

**Kay**

Software Developer

GitHub:
https://github.com/Victrf
