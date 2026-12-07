# ADR-001: Interim Retention of React/Vite Frontend

- **Status**: Accepted (Temporary / Transitional)
- **Context**: `ELMOURTAZAKS/Casatransi` Issues #1 (`CT-00`) and #2 (`CT-01`)
- **Decision**: Retain the existing React 19 + TypeScript + Vite + Zustand + MapLibre GL frontend workspace in `/src` while executing scope cleanup and prioritizing transportation line/stop/vehicle workflows (`CT-05`, `CT-08`, `CT-09`), instead of immediately rewriting the UI to Angular.

## Rationale
1. **Approved Scope Change**: Issue #1 (`CT-00`) explicitly authorizes retaining the React preview initially to avoid unnecessary rewriting while focusing on real transit workflows, line details, bus movement, and ETA clarity.
2. **Adapter Isolation**: Domain fixtures and state mutations remain isolated behind `src/data/mockAdapter.ts`, `src/lib/*`, and `src/store/useTransitStore.ts` so UI components do not bind directly to backend transport specifics and can later target Spring Boot REST/SSE endpoints (`/api/v1/...`) or migrate to Angular incrementally.
3. **Scope Hygiene**: In accordance with `CT-00` and `CT-01`, the passenger application (`PublicPassengerView`, `?view=public`, public favorites, and public incident broadcasting) and staff authentication/role-switching (`rolePreview`, `TeamMember`, role-change flows) have been removed cleanly from the React app.

## Consequences & Revisit Trigger
- **Positive**: Zero rewrite delay for the Lines Explorer (`/lines`), Line Intelligence (`/lines/:id`), ordered stop travel-time tables, and MapLibre bus tracking.
- **Revisit Trigger**: Once the Spring Boot 3 modular monolith, PostgreSQL, and Python FastAPI service are runnable in an environment with Java 21 + Docker, evaluate whether to connect this React client to `/api/v1/*` directly or execute the Angular migration milestone.
