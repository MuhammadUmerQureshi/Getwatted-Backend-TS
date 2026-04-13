# CSMS API — Architecture

## 1. System Overview

Multi-tenant RBAC system for a Company/Fleet Management System (CSMS).

| Concern | Technology |
|---|---|
| AuthN | Keycloak (JWT issuance) |
| AuthZ | PostgreSQL (role → permission mapping) |
| Enforcement | Fastify (TypeScript) |

---

## 2. Database Schema

Five tables in PostgreSQL:

```
companies          — tenant records
user_roles         — 4 seeded roles (super_admin, admin, manager, driver)
users              — user_id = Keycloak sub (UUID)
permissions        — 12 permission keys (resource:operation)
role_permissions   — junction table mapping roles → permissions
```

`user_company_id` is NULL for `super_admin`. All other roles are tenant-scoped.

---

## 3. Keycloak Configuration

- **Realm**: `csms`
- **Client**: `csms-api` (confidential, OIDC)
- **Protocol Mappers**:
  - `user_role` → String claim in Access Token (from user attribute)
  - `company_id` → int claim in Access Token (from user attribute)

---

## 4. JWT Structure

```json
{
  "sub": "<keycloak-user-id>",
  "iss": "http://localhost:8080/realms/csms",
  "user_role": "super_admin",
  "company_id": null
}
```

`company_id` is absent for `super_admin`, present (integer) for tenant roles.

---

## 5. Fastify Architecture

```
src/
├── config/         env.ts — reads config.json
├── types/          jwt.types.ts, fastify.d.ts
├── errors/         http-errors.ts (AppError hierarchy)
├── database/       pool.ts, base.repository.ts
├── plugins/        db, auth, error-handler
├── keycloak/       keycloak-admin.service.ts
├── modules/
│   ├── auth/       login endpoint
│   ├── companies/
│   ├── users/
│   ├── user-roles/
│   ├── permissions/
│   └── role-permissions/
├── app.ts          buildApp() — registers plugins + routes
└── server.ts       start() — listens on port
```

Each module follows: `types → repository → service → controller → schema → routes`

---

## 6. Role × Permission Matrix

| Permission Key     | super_admin | admin | manager | driver |
|--------------------|:-----------:|:-----:|:-------:|:------:|
| company:read       | ✓           | ✓     | ✓       |        |
| company:create     | ✓           |       |         |        |
| company:update     | ✓           | ✓     |         |        |
| company:delete     | ✓           |       |         |        |
| user:read          | ✓           | ✓     | ✓       |        |
| user:create        | ✓           | ✓     |         |        |
| user:update        | ✓           | ✓     | ✓       | ✓ (self)|
| user:delete        | ✓           | ✓     |         |        |
| user_role:read     | ✓           | ✓     | ✓       | ✓      |
| vehicle:read       | ✓           | ✓     | ✓       | ✓      |
| vehicle:create     | ✓           | ✓     |         |        |
| vehicle:update     | ✓           | ✓     | ✓       |        |

Permissions/role-permissions endpoints: `superAdminOnly` (not in DB matrix).

---

## 7. Tenant Isolation Rules

- `super_admin` — no `company_id`; can access all tenants
- `admin`, `manager`, `driver` — scoped to their `company_id`
- Isolation enforced in **service layer** via `assertTenantAccess()`, NOT in middleware
- `company_enabled` checked at company fetch time

---

## 8. Auth Flow

1. Client → `POST /api/auth/login` → Fastify calls Keycloak token endpoint
2. Keycloak returns JWT
3. Client sends `Authorization: Bearer <token>` on subsequent requests
4. `verifyToken` decodes + verifies JWT via JWKS
5. `requirePermission(key)` queries `role_permissions` table
6. Service layer enforces tenant isolation

---

## 9. API Endpoint Map

| Method | Path | Auth |
|--------|------|------|
| POST | /api/auth/login | public |
| GET | /api/companies | verifyToken + company:read |
| POST | /api/companies | verifyToken + company:create |
| PATCH | /api/companies/:id | verifyToken + company:update |
| DELETE | /api/companies/:id | verifyToken + company:delete |
| GET | /api/users | verifyToken + user:read |
| POST | /api/users | verifyToken + user:create |
| PATCH | /api/users/:id | verifyToken + user:update |
| DELETE | /api/users/:id | verifyToken + user:delete |
| GET | /api/user-roles | verifyToken + user_role:read |
| POST | /api/user-roles | superAdminOnly |
| PATCH | /api/user-roles/:id | superAdminOnly |
| DELETE | /api/user-roles/:id | superAdminOnly |
| GET | /api/permissions | superAdminOnly |
| POST | /api/permissions | superAdminOnly |
| PATCH | /api/permissions/:id | superAdminOnly |
| DELETE | /api/permissions/:id | superAdminOnly |
| GET | /api/role-permissions | superAdminOnly |
| POST | /api/role-permissions | superAdminOnly |
| DELETE | /api/role-permissions/:id | superAdminOnly |

---

## 10. TypeScript Library Decisions

| Library | Reason |
|---|---|
| `fastify` v4 | High-performance HTTP framework, schema-first |
| `fastify-plugin` | Correct plugin scoping for decorators |
| `@fastify/swagger` v8 | Fastify v4-compatible OpenAPI generation |
| `jose` v5 | ESM-native JWT verification via JWKS |
| `@keycloak/keycloak-admin-client` v24 | Pure ESM Keycloak admin REST client |
| `pg` | node-postgres — mature, battle-tested |
| `tsx` | Zero-config TypeScript runner (no build step in dev) |
