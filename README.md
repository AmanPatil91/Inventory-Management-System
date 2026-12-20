# Inventory Management System

MERN stack foundation: React + Vite (client), Node.js + Express + Mongoose (server).

## Stack

- **Client**: React 18, Vite 5, Tailwind CSS v4 (via `@tailwindcss/vite`), React Router v6, Axios, Recharts, React Hook Form, Zod, Vitest + Testing Library
- **Server**: Express 4, Mongoose 8, Zod, jsonwebtoken, bcryptjs, Helmet, CORS, express-rate-limit, morgan, Jest + Supertest

## Folder structure

```
.
├── client/                 # React frontend (Vite)
│   └── src/
│       ├── app/            # router, providers, layouts
│       ├── features/       # auth, dashboard, products, categories, inventory,
│       │                   # purchases, sales, suppliers, customers, reports,
│       │                   # notifications
│       ├── shared/         # components, hooks, services, utils, constants, validation
│       └── styles/
├── server/                 # Express backend
│   └── src/
│       ├── config/         # env, database
│       ├── modules/        # auth, products, ... (service interfaces)
│       ├── shared/         # utils, constants, services, validators
│       ├── middlewares/    # error handling, validation, auth, rate limit
│       ├── controllers/    # request handlers
│       └── app.js, server.js
├── docs/
└── package.json            # root scripts (concurrently)
```

## Getting started

1. Install all dependencies (root, client, server):

   ```bash
   npm install
   ```

2. Configure environment variables:

   - Copy `.env.example` to `.env` (root) and set `VITE_API_URL=http://localhost:5000/api`
   - Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, `JWT_SECRET`

3. Start the app (client + server concurrently):

   ```bash
   npm run dev
   ```

4. Frontend dev server runs on Vite (default http://localhost:5173).
   Backend dev server runs on port 5000.

## Available scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start client and server together (concurrently) |
| `npm run client` | Start Vite dev server only |
| `npm run server` | Start Express dev server only |
| `npm run build` | Production build of the client |
| `npm test` | Run frontend (Vitest) and backend (Jest) tests |
| `npm run install:all` | Install client and server dependencies |

## Environment variables

### Root (`.env`)

```
VITE_API_URL=http://localhost:5000/api
```

### Server (`server/.env`)

```
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.mongodb.net/inventoryDB
JWT_SECRET=<secret>
JWT_EXPIRES_IN=7d
```

Do not commit `.env` files. The connection string must only be used on the server.
