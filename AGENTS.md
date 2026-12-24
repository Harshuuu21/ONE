# AGENTS.md – ONE Application Architecture & Development Rules

This document establishes permanent architectural guidelines, conventions, and operational rules for any AI agent or software engineer contributing to **ONE – Your Financial AI Assistant**.

---

## 1. System Architecture Overview

The repository is organized as a decoupled, production-grade full-stack project:

```
ONE/
├── frontend/             # Next.js App Router (TypeScript, Tailwind CSS, Turbopack) and the Android app
│   ├── android/          # Capacitor Android project with ONE's own Java code
│   ├── public/           # Static public assets
│   ├── src/
│   │   ├── app/          # Pure routing layer (pages, layouts, route handlers, globals.css)
│   │   ├── features/     # Feature-driven modular architecture
│   │   ├── components/   # Cross-cutting reusable UI & layout components
│   │   ├── contexts/     # Global React context providers
│   │   ├── hooks/        # Application-wide reusable hooks
│   │   ├── lib/          # Utilities and configuration
│   │   └── services/     # The shared API client (api.ts)
│   ├── Dockerfile
│   └── package.json
│
├── backend/              # Node.js + Express API (TypeScript, Prisma, Zod, PostgreSQL)
│   ├── src/
│   │   ├── modules/      # Domain modules (auth, users, accounts, transactions, etc.)
│   │   ├── shared/       # Errors, response formatters, shared types
│   │   ├── config/       # Environment & database clients
│   │   ├── middleware/   # Auth, validation, logging, error handling
│   │   ├── routes/       # Top-level API router mounting
│   │   ├── app.ts        # Express app initialization
│   │   └── server.ts     # HTTP server bootstrap & graceful shutdown
│   ├── prisma/           # Prisma schema & migrations
│   ├── Dockerfile
│   └── package.json
│
├── docs/                 # Status, API, algorithms and events
├── docker-compose.yml    # Multi-container orchestration (Postgres, Backend, Frontend)
├── AGENTS.md             # This architecture manual
└── README.md             # High-level developer documentation
```

---

## 2. Frontend Architectural Rules (`frontend/`)

### Rule 2.1: Pure Next.js App Router Layer (`src/app/`)
- `src/app/` is strictly a **routing and layout layer**.
- Do **NOT** create feature components, custom hooks, business services, or local types inside `src/app/` subdirectories.
- Every route's `page.tsx` must only import and mount a feature component from `@/features/<feature-name>/components/...`.
- Subdirectories inside `(authenticated)` (e.g., `dashboard/`, `goals/`, `wallet/`) must never nest other feature routes inside themselves. All feature routes are top-level siblings in `(authenticated)`.

### Rule 2.2: Feature-Based Encapsulation (`src/features/`)
Feature-specific code must live entirely within `src/features/<feature-name>/`:
- `components/`: UI components exclusive to this feature.
- `hooks/`: React hooks exclusive to this feature.
- `services/`: API clients, state adapters, or calculations exclusive to this feature.
- `types/`: Domain TypeScript types exclusive to this feature.

Existing features:
- `authentication/` – Login forms, session management, auth services.
- `account-aggregator/` – AA protocol integration, bank linking flows.
- `bank-accounts/` – Account management, mandates, autopay.
- `consent/` – Data sharing consent lifecycle, permissions.
- `dashboard/` – Home, reports and calendar.
- `activity/` – Every payment, with search, filters and corrections.
- `tracking/` – Automatic tracking: phone permissions and connected phones.
- `cash/` – Cash wallet, adding cash, receipt scanning.
- `spending/` – Category totals and category corrections.
- `wallet/` – Linked accounts, balances and bank linking.
- `community/` – Circles (interest communities), feed, rules, reporting and blocking. `lending/` inside it is on hold behind a feature flag.
- `goals/` – Savings targets, timeline tracking, milestone progress.
- `trips/` – Trip budget planner, shared travel expenses.
- `settings/` – Profile settings, security preferences, reputation score.
- `chat/` – Financial AI copilot chat interface.
- `landing/` – Public landing page.
- `legal/` – Terms and privacy pages.
- `setup/` & `onboarding/` – User initialization and setup flows.

### Rule 2.3: One Codebase for Web and Android
- `npm run build:mobile` exports the same screens as plain files for the Android app. `IS_MOBILE_APP` is true there.
- Files named `*.web.ts` or `*.web.tsx` need a server and are left out of the app.
- Screens reach the phone only through `src/lib/native/`, which matches `OneNativePlugin.java`.
- Alerts and receipts are read on the phone. Never send their text or photos to the server.
- `AlertParser.java` and `ReceiptParser.java` stay plain Java. Every rule change needs a test.

### Rule 2.4: Cross-Cutting Shared Code
- `src/components/ui/`: Atomic design system components (buttons, badges, inputs).
- `src/components/common/`: Common visual items (orbs, progress rings, headers).
- `src/components/layout/`: Global navigation, assistant bars, modal wrappers.
- `src/services/api.ts`: The only place that calls the network. Features wrap it in their own `services/`.
- `src/hooks/useResource.ts`: Loads data and reloads it after any change.
- Types live with the feature that owns them, in `src/features/<feature>/types`.

---

## 3. Backend Architectural Rules (`backend/`)

### Rule 3.1: Modular Domain Architecture (`src/modules/`)
Every business entity is an isolated module inside `src/modules/<domain>/` consisting of:
1. `<domain>.schema.ts`: Zod validation schemas for request body, query, and params.
2. `<domain>.service.ts`: Business logic and Prisma database operations.
3. `<domain>.controller.ts`: Express handler parsing requests and invoking services.
4. `<domain>.routes.ts`: Express router connecting endpoints, validation, and auth guards.

Active backend modules:
- Identity: `authentication`, `passkeys`, `users`, `settings`, `financial-identity`
- Banks: `account-aggregator`, `bank-accounts`, `consent`, `accounts`
- Money: `transactions`, `capture`, `cash`, `spending-categorization`, `spending-analytics`, `demo-data`
- Engines: `financial-intelligence`, `planning`, `recommendations`, `reputation`
- Products: `dashboard`, `goals`, `trips`, `community`, `lending`, `assistant`, `search`, `notifications`
- Operations: `feature-flags`, `policies`, `audit`, `events-admin`, `health`

Further rules:
- Calculations are pure functions in `<domain>.engine.ts`. Their numbers come from `policies`, and their formulas are described in `docs/ALGORITHMS.md`.
- The assistant explains figures. It never calculates them and never approves a loan.
- Modules react to each other through `EventBus`. Publish inside the same transaction as the change.
- Simulated data is stored with `isDemo: true`, labelled on screen, and only exists when `SANDBOX_MODE` is on.

### Rule 3.2: Middleware Pipeline
- `requestLogger`: Logs HTTP method, URL, status code, and latency.
- `requireAuth`: Validates Bearer JWT tokens and attaches authenticated user data to `req.user`.
- `validateRequest`: Zod-based request validator.
- `correlationId`: Gives every request an id that follows it into logs, events and audit.
- `idempotent`: Makes retries with the same `Idempotency-Key` safe.
- `errorHandler`: Global error catcher converting `AppError`, `ZodError`, and Prisma errors into consistent JSON responses.

### Rule 3.3: Database & ORM
- PostgreSQL 16 managed via Prisma ORM (`prisma/schema.prisma`).
- Always run `npx prisma generate` after schema updates.
- Use explicit foreign keys with cascade or nullify rules.

---

## 4. Operational & Code Hygiene Rules

1. **Zero Dead Code**: Always remove unreferenced imports, duplicate mock files, and unused directory artifacts.
2. **Type Safety**: Maintain 100% clean TypeScript builds (`tsc --noEmit` must pass with 0 errors).
3. **Graceful Fallbacks**: If external third-party services (SMS, KYC, Account Aggregator) are missing, use the sandbox provider in development and fail clearly everywhere else. Never replace failed requests with invented financial data.
4. **Never Break Next.js App Router**: Never introduce pages outside of `src/app/` or create conflicting duplicate routes.

