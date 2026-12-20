# Implementation Plan: Inventory Management System Initialization

## Project Context
- **Root**: `d:\Inventory Management System`
- **Architecture**: Feature-based modular
- **Stack**: React + Vite (frontend), Node.js + Express (backend), MongoDB Atlas + Mongoose, JWT + bcrypt
- **Goal**: Initialize project structure without business functionality

---

## 1. Required Folders

### Root Structure
```
inventory-management-system/
├── package.json              # Root scripts + workspace deps
├── vite.config.js            # Vite config
├── tailwind.config.js        # Tailwind config
├── postcss.config.js         # PostCSS config
├── .gitignore               # Global git ignore
├── README.md                # Project overview
└── .env.example             # Environment variables example

### Frontend (src/)
src/
├── App.jsx                  # Root component
├── main.jsx                 # Entry point
├── index.css                # Global styles
├── shared/                  # Common frontend functions
│   └── utils/
├── features/                # Feature modules (lazy-loaded)
│   ├── auth/
│   │   ├── AuthPage.jsx
│   │   ├── authSlice.js
│   │   └── authApi.js
│   ├── products/
│   │   ├── ProductsPage.jsx
│   │   ├── productsSlice.js
│   │   └── productsApi.js
│   └── inventory/
│       ├── InventoryPage.jsx
│       ├── inventorySlice.js
│       └── inventoryApi.js
└── components/              # Reusable UI components
    ├── layout/
    │   ├── Header.jsx
    │   └── Sidebar.jsx
    └── forms/
        └── InputField.jsx

### Backend (server/)
server/
├── index.js                 # Entry point
├── app.js                   # Express app config
├── routes/                  # API routes
│   ├── authRoutes.js
│   ├── productRoutes.js
│   └── inventoryRoutes.js
├── middleware/              # Express middleware
│   ├── authMiddleware.js
│   └── errorMiddleware.js
├── models/                  # Mongoose models
│   ├── User.model.js
│   ├── Product.model.js
│   └── Inventory.model.js
├── config/                  # Configuration files
│   ├── db.config.js         # MongoDB connection
│   ├── jwt.config.js        # JWT settings
│   └── bcrypt.config.js     # Bcrypt settings
├── utils/                   # Utility functions
│   └── logger.js
├── .env                     # Environment variables (gitignored)
└── package.json             # Backend dependencies + scripts

---

## 2. Required Dependencies

### Root package.json
- vite
- tailwindcss
- postcss
- autoprefixer

### Frontend package.json (src/../package.json)
- react
- react-dom
- @vitejs/plugin-react
- eslint
- eslint-plugin-react
- eslint-config-prettier
- prettier

### Backend package.json (server/package.json)
- express
- mongoose
- jwt-decode
- bcryptjs
- cookie-parser
- cors
- dotenv
- morgan
- helmet
- nodemon (dev)

---

## 3. Configuration Files

### Frontend
- `vite.config.js` - React plugin, base path
- `tailwind.config.js` - Custom colors, fonts, responsive variants
- `postcss.config.js` - Autoprefixer setup
- `eslint.config.js` - React plugin + prettier
- `index.css` - Tailwind @import

### Backend
- `app.js` - Express app with middleware (helmet, cors, json parser)
- `db.config.js` - MongoDB Atlas connection with mongoose
- `jwt.config.js` - JWT secret, expiry times
- `bcrypt.config.js` - Salt rounds
- `.env` (gitignored) - ATLAS_URI, JWT_SECRET, PORT, etc.
- `package.json` - scripts, dependencies

---

## 4. Root npm Scripts

### package.json (root)
```json
{
  "scripts": {
    "dev": "concurrently \"npm run server\" \"npm run client\"",
    "client": "vite",
    "server": "nodemon server/index.js",
    "build": "vite build",
    "install-all": "npm install && cd server && npm install"
  }
}
```

---

## 5. Frontend Setup

1. Initialize: `npm create vite@latest . -- --template react`
2. Install deps: `npm install @vitejs/plugin-react react react-dom`
3. Configure Tailwind: `npx tailwindcss init -p`
4. Set up `src/index.css` with Tailwind directives
5. Set up `src/main.jsx` with ReactDOM.createRoot
6. Create `src/shared/` for common utils
7. Create `src/features/` folder structure for future features

### Key Files
- `vite.config.js`: `plugins: [react()]`
- `src/index.css`: `@tailwind base; @tailwind components; @tailwind utilities;`
- `src/main.jsx`: import React from 'react'; import ReactDOM from 'react-dom/client'; ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>`

---

## 6. Backend Setup

1. Initialize: `npm init -y` inside `server/`
2. Install deps: `npm i express mongoose bcryptjs jwt-decode cookie-parser cors dotenv helmet morgan`
3. Create folder structure under `server/`
4. Configure `.env` (gitignored)
5. Set up MongoDB Atlas connection
6. Set up Express app with middleware stack

### Key Files
- `server/index.js`: `require('./app')` then listen
- `server/app.js`: express(), middleware, routes
- `server/config/db.config.js`: mongoose.connect(process.env.ATLAS_URI)
- `server/routes/authRoutes.js`: /api/auth/signup, /api/auth/login
- `server/models/User.model.js`: username, password (hashed)

---

## 7. MongoDB Configuration

### Atlas Setup
- Cluster: Free tier (M0) acceptable for initialization
- Network Access: Allow 0.0.0.0/0 or specific IP
- Database User: Create with username/password
- Connection String: `mongodb+srv://<username>:<password>@cluster0.mongodb.net/inventoryDB?retryWrites=true&w=majority`

### Mongoose Connection (db.config.js)
```javascript
import mongoose from 'mongoose';

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.ATLAS_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

export default connectDB;
```

---

## 8. Testing Setup

### Frontend (Vitest + React Testing Library)
- `vitest` config
- `react-dom` for DOM testing
- Basic test structure in `src/tests/`

### Backend (Jest + Supertest)
- `jest` config
- `supertest` for HTTP assertions
- Test files in `server/tests/`

### Root test script
```json
{
  "scripts": {
    "test": "vitest run && cd server && npx jest"
  }
}
```

---

## Initialization Checklist

- [ ] Run `npm create vite@latest . -- --template react` in root
- [ ] Install frontend deps
- [ ] Initialize `server/` with `npm init -y`
- [ ] Install backend deps in `server/`
- [ ] Configure Tailwind (`npx tailwindcss init -p`)
- [ ] Set up `.env` files (both root and server)
- [ ] Create folder structure as specified
- [ ] Verify `npm run dev` starts both servers
- [ ] Test MongoDB connection string works

---

**Ready for approval:** This plan initializes the project skeleton with feature-based modular architecture, shared folders, and compatible MERN stack setup. No business logic implemented yet.

Please approve or request changes before I proceed with file creation.