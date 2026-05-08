# Multi-Tenant Agentic SaaS Platform

Enterprise-grade multi-tenant agentic SaaS platform built with React, FastAPI, LangGraph, PostgreSQL, MongoDB, Redis, Docker, and JWT-based RBAC.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + ShadcnUI (Radix UI) |
| State | Redux Toolkit + RTK Query |
| i18n | react-i18next |
| Client ML | TensorFlow.js / Transformers.js / ONNX Runtime |
| Backend | Python FastAPI |
| Auth | JWT (access + refresh) + RBAC |
| Multi-tenancy | Tenant-scoped middleware |
| NoSQL DB | MongoDB (Motor async driver) |
| SQL DB | PostgreSQL (SQLAlchemy async) |
| Async Tasks | Celery + Redis |
| AI/Agentic | LangChain + LangGraph |
| Testing | Jest + React Testing Library + Playwright (FE), Pytest (BE) |
| DevOps | Docker + docker-compose + GitHub Actions |

## Project Structure

```
multi-tenant-agentic-saas-platform/
├── frontend/          # React + TS app
├── backend/           # FastAPI app
├── docker-compose.yml
└── .github/workflows/ # CI/CD
```

## Quick Start

```bash
# Start all services
docker-compose up --build

# Frontend only (http://localhost:5173)
cd frontend && npm install && npm run dev

# Backend only (http://localhost:8000/docs)
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload
```

## Core Platform Capabilities

1. **Multi-Tenancy** – `X-Tenant-ID` header resolved in middleware, all queries scoped to tenant
2. **RBAC** – Roles: `platform_admin`, `tenant_admin`, `buyer`, `planner`, `viewer`
3. **i18n** – English / Arabic / Chinese via `react-i18next` with RTL support
4. **Agentic AI** – LangGraph `ProductResearchAgent` with tool use (web search + DB)
5. **Client-side ML** – TensorFlow.js image classifier for fabric/product images
6. **Async Tasks** – Celery tasks for report generation, AI batch jobs
7. **Testing** – Unit + integration (pytest, jest) + E2E Playwright flows
8. **OpenAPI** – Auto-generated Swagger at `/docs`, ReDoc at `/redoc`

## Implementation Tracker

### Completed

1. Authentication with registration, login, JWT access token, refresh token, and automatic token refresh
2. Product listing and product creation from the UI
3. Tenant-aware product scoping using `X-Tenant-ID`
4. Tenant management UI for `platform_admin`, including tenant creation, tenant switching, and tenant deactivation
5. Dashboard wired to real user profile and product count data
6. Local image selection in product creation using the existing `image_url` field
7. Responsive sidebar, login, and register branding updates
8. RBAC enforcement for key backend and frontend flows
9. User management UI for `platform_admin` and `tenant_admin`
10. User role, tenant assignment, locale, and active-status editing from the UI

### In Progress / Pending

1. Full RBAC enforcement across every backend route and screen edge case
2. Dynamic dashboard metrics for active tenants, AI runs, and revenue
3. Product update/edit flow from the UI
4. True file upload backend for product images instead of data URL storage
5. Production-grade PostgreSQL usage beyond current project scaffolding
6. Expanded agentic AI workflows beyond the current base chat/research flow
7. Tenant reactivation and dependency-aware hard delete strategy

## RBAC Plan

Current direction:

1. User signup should stay simple: new users register with a default role of `viewer`
2. Role assignment should not happen during public signup
3. A privileged admin flow should assign role and tenant after the user account exists

Suggested hierarchy:

```text
platform_admin
	↓
tenant_admin
	↓
buyer / planner / viewer
```

Current implementation status:

1. `platform_admin`
	Can access tenants and users management
	Can create tenants
	Can switch tenant scope from the UI
	Can deactivate tenants
	Can create users with role and tenant assignment
	Can edit existing users
2. `tenant_admin`
	Can access users management
	Can create tenant-scoped users
	Can edit tenant-scoped users inside their tenant
	Can manage tenant-scoped product operations
3. `buyer` and `planner`
	Can create and update products
4. `viewer`
	Read-only product access
	No tenant or user administration screens

Responsibility split:

1. `platform_admin`
	Creates tenants
	Assigns `tenant_admin`
	Can place users into a tenant when bootstrapping or managing accounts
2. `tenant_admin`
	Adds users inside their tenant
	Assigns tenant-scoped roles such as `buyer`, `planner`, and `viewer`
3. `buyer`, `planner`, `viewer`
	Operate only within their assigned tenant scope

## Add User Section Plan

Current UI behavior:

1. Public registration creates a user with default role `viewer`
2. The first privileged account can be bootstrapped manually by promoting a registered user in the database
3. Once a user has `platform_admin`, the UI exposes:
	Tenant management
	User management
	Role assignment for high-level accounts
4. Once a user has `tenant_admin`, the UI exposes:
	Add user inside their own tenant
	Assign tenant-scoped roles
5. Existing users can now be edited from the Users page to change role, tenant assignment, locale, and active status

Bootstrap note:

1. The first admin user can be created through the normal registration flow
2. That user is then manually promoted in MongoDB by updating `role` to `platform_admin`
3. If needed, a `tenant_id` can also be assigned manually during initial setup

This keeps the public signup safe while still allowing the platform to be initialized without a separate seed script.

## Tenant Management Notes

Current behavior:

1. A tenant represents one organisation or workspace on the platform
2. `Switch to` sets the current tenant scope for platform-admin browsing and tenant-scoped requests
3. The selected tenant can be cleared from the top bar to return to platform-wide scope
4. Tenant `Status` indicates whether the tenant is active and available for assignment and scoped operations
5. The current tenant removal behavior is `Deactivate`, not hard delete, so records remain preserved safely

## Agentic AI Roadmap

This project can support several useful agentic workflows beyond a simple chat screen.

Possible next features:

1. Product research agent
	Compare similar products, summarize market trends, and suggest positioning ideas
2. Supplier comparison agent
	Evaluate suppliers on price, quality, lead time, and category fit
3. Catalogue enrichment agent
	Generate descriptions, tags, categories, and structured metadata for uploaded products
4. Tenant operations assistant
	Help tenant admins review low-stock items, stale products, or inactive users
5. Reporting assistant
	Generate summaries for monthly sales, category performance, or product quality trends
6. Image intelligence flow
	Combine product image upload with classification, tagging, and search recommendations

## Recommended Next Milestones

1. Complete the product edit/update flow from the UI
2. Add reactivation for inactive tenants and optional dependency-aware hard delete rules
3. Add richer dashboard metrics for active tenants, AI activity, and revenue
4. Add a proper media upload service for product images
5. Expand the AI module into concrete tenant-facing workflows
6. Add automated backend tests for RBAC and tenant/user management flows
