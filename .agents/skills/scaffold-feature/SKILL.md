---
name: scaffold-feature
description: >-
  Add new backend modules, Prisma models, API routes, and frontend pages following this
  repository's existing architecture and 200/250-line file size rules.
  Use when building a new feature, endpoint, service, or UI module.
---

# Scaffold & Implement Feature

Always place new feature code in **dedicated separate files** following [.agents/rules/new-feature-structure.md](../../rules/new-feature-structure.md) (never pile new features into existing files).

## 1. Backend Pattern

1. **Optional generator**: Use the built-in scaffolder for a new module `<name>`:
   ```bash
   npm run make:all <name>
   ```
   (Or individually: `make:service`, `make:controller`, `make:route` via `server/scripts/make.ts`.)
2. **Prisma schema**: If adding/updating models in `server/prisma/schema.prisma`:
   - Run `npm run prisma:generate`
   - Run `npm run prisma:push` (or `npm run prisma:migrate`) when DB is running.
3. **Validation & Routing**:
   - Define Zod schemas in `server/validators/<name>.validator.ts`.
   - Protect admin/mutating endpoints with `authAdmin` from `server/middleware/authAdmin.ts`.
   - Register routes in `server/routes/index.ts` under `/api/<name>`.
4. **Conventions**:
   - Use `.js` extensions in relative TypeScript ESM imports inside `server/` and `client/src/` (e.g., `import { foo } from './foo.js';`).
   - Do **not** place comments on the first two lines of any source file; start with imports or declarations.

## 2. Frontend Pattern

1. API calls go in `client/src/services/` using `api.client.ts`.
2. Reusable data/filter logic goes in `client/src/hooks/` (see `useCachedQuery.ts`, `useCatalogPagination.ts`).
3. Keep page components lean by extracting sections/dialogs into `client/src/components/modules/<domain>/`.
4. Register routes in `client/src/App.tsx` (under `StorefrontLayout` for public routes or `ProtectedRoute` + `AdminLayout` for admin routes).

## 3. Quality Gate Before Finishing

1. `npm run lines` — verify no code file exceeds 200 non-empty lines.
2. `npm run type-check` — verify zero TypeScript errors in `server` and `client`.
3. `npm run test` — verify unit tests pass.
4. Update `.agents/TASKS.md` and `.agents/MEMORY.md` if architecture, commands, or caveats changed.
