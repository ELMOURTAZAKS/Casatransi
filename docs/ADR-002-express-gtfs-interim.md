# ADR-002: Interim Node.js / Express Modular Backend & Complete Casablanca GTFS Import

- **Status**: Accepted (interim execution target for Google AI Studio full-stack Node.js runtime)
- **Date**: 2026-12-07
- **Related**: `ADR-001-react-interim.md`, `BACKLOG_STATUS.md`, Issues `#2`–`#10`

## Context
The target CasaTransit production architecture specifies a Java 21 / Spring Boot 3 modular monolith backed by PostgreSQL, MongoDB, and a Python companion (XGBoost, SUMO/TraCI, OR-Tools CP-SAT). Because Java, Maven, Docker, PostgreSQL, and MongoDB runtimes are unavailable inside the AI Studio sandbox, previous work stalled without a live backend or complete Casablanca GTFS catalog.

## Decisions
1. **Modular Node.js / Express Monolith (`server.ts` + `server/modules/*`)**:
   - Implemented separate server domain modules for `transport`, `scheduling`, `telemetry`, `prediction`, `analytics`, `simulation`, and `optimization`.
   - Exposed clean REST endpoints under `/api/v1/*` with Zod request/response validation and parameterized queries so Spring Boot controllers can replace the Express layer without refactoring React UI components.
   - Excluded passenger routes and staff authentication per project scope; avoided exposing unauthenticated administrative mutation routes.

2. **Casablanca Bus GTFS Import (`SpaghettDev/CasaTransport-GTFS`, MobilityDatabase `mdb-3463`)**:
   - Imported the complete `gtfs-bus.zip` feed (`62` routes, `1,855` stops, `45,276` shape points, `36,766` trips, `676,617` stop_times, `3` weekday/weekend calendars).
   - **Evaluation of `BlinkTagInc/node-gtfs`**: `gtfs@5.0.0-beta.2` requires `node >= 24.22.3` (container runs `v22.23.5`), and `gtfs@4.15.0` relies on native `better-sqlite3`. Using Node 22's built-in `node:sqlite` (`DatabaseSync`) paired with `adm-zip`, `csv-parse`, and `@turf/turf` avoids native addon build failures while providing fast indexed SQLite storage.
   - **Data Quality & Validation Disclosure**: Executed a TypeScript structural GTFS validator (`server/modules/transport/gtfsValidator.ts`) supporting overnight `>= 24:00:00` times, coordinate checks, and stop-time monotonicity. Out of `36,766` upstream trips, `20,954` monotonic trips are valid across all `62` routes, while `10,618` non-monotonic and `5,194` single-stop trips (consistent with SpaghettDev's documented CasaBus night export anomalies) are flagged and excluded from travel-time/animation math. **Canonical Java MobilityData `gtfs-validator` was not executed** due to missing JRE.

3. **Visualization, Scheduled Animation & Prediction Honesty**:
   - Retained MapLibre GL JS and upgraded geodesic calculations/shape orientation/interpolation to `@turf/turf`.
   - Integrated Apache ECharts (`echarts`) for interactive GTFS stringline diagrams, inter-stop travel profiles, and hourly departure frequency curves.
   - Scheduled bus movement on the map is explicitly labeled `Animation horaire GTFS (théorique · non GPS)` and strictly separated from live AVL telemetry (`/api/v1/telemetry/availability` reports `unavailable`).
   - Built a server-side HTTP adapter (`server/modules/prediction/prediction.adapter.ts`) for an optional external Python FastAPI service (`XGBOOST_SERVICE_URL`) preserving `next_synthetic_only_C_full`, `next_real_only_C_full`, and `terminal_C_full` contracts. When unconfigured or missing trained weights, the API explicitly returns `Indisponible` and never fabricates ETA estimates or invokes LLMs.

## Consequences
- Every Line Intelligence screen (`/lines`, `/lines/:id`) operates on live REST APIs backed by the complete 62-route Casablanca bus network.
- Replacing Express with Spring Boot + PostgreSQL later requires changing only the base URL/controller deployment behind `/api/v1/*`.
