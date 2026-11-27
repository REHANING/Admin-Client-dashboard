# PKHosting: Hosting Platform (MERN)

A full-stack web hosting platform built with MongoDB, Express, React and Node.js. It includes:

- **Public storefront:** hosting plans, live domain search, free WHOIS/DNS/SSL tools, and a checkout priced in PKR
- **Client Area:** hosting services, SSL, backups, billing and invoices
- **One-click staging:** provision, clone, deploy to live and reset, with live step-by-step progress and audit logs
- **Admin CMS:** plans, domain pricing, website content with live preview, users and subscriptions, and a staging monitor across the whole platform

```
backend/    Node.js + Express + MongoDB API      → see backend/README.md
frontend/   React (Vite) + Tailwind CSS client   → see frontend/README.md
```

## Quick start

Requirements: Node.js 18+ and MongoDB running locally (or a MongoDB Atlas URI).

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env        # then set JWT_SECRET (and MONGO_URI if needed)
npm run seed                # loads demo accounts, plans, domains and content
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env
npm run dev                 # http://localhost:5173
```

Generate a JWT secret with:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## Demo accounts (after `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | admin@pkhosting.com | Admin@123 |
| Client | user@pkhosting.com | User@123 |

Payments, domain availability, the WHOIS/DNS/SSL tools and the staging infrastructure are simulated for demo purposes.
