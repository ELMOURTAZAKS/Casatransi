# CasaTransit Backlog & Environment Status (`#1`–`#19`)

Updated for autonomous startup (`BlinkTagInc/node-gtfs`, automatic Casablanca GTFS acquisition, writable local SQLite fallback, modular Express backend, and optional XGBoost service).

## 1. Completed & Verified Workspaces & Architecture
- **Unified Operating Context & Routing (`src/store/useTransitStore.ts`, `src/lib/routing/appRoutes.ts`, `src/App.tsx`)**:
  - Centralized operating date (`operatingDate`), service clock (`operatingClockSec`), clock ticker, data source mode, and deep-linkable URL routing supporting `/overview`, `/lines`, `/lines/:id`, `/control`, `/incidents`, `/trips/:tripId`, and `/vehicles/:vehicleId`.
- **Backend Persistence & Corrected GTFS Calculations (`server/`)**:
  - Express + SQLite (`BlinkTagInc/node-gtfs`) backend with automated GTFS feed download and indexation.
  - Complete persistent incident management module (`/api/v1/incidents`) with Zod DTO validation, lifecycle state machines (`open` -> `acknowledged` -> `resolved` -> `closed`), notes, and audit logs.
  - Corrected monotonic trip counts, per-stop dwell calculations, running durations, and schedule validation.
- **Redesigned Dashboard (`Vue d’ensemble` — `OverviewView.tsx`)**:
  - Interactive Apache ECharts visualizations for network hourly load and top corridors.
  - Synchronized date presets, clock presets, GTFS validity notice, searchable 62-line operational status table, and persisted incidents.
- **Line Intelligence Workspace (`Lignes & Détails` — `LinesExplorerView.tsx`, `LineDetailWorkspace.tsx`, ECharts)**:
  - Catalog of all `62` Casablanca bus routes with search, service calendar filtering, MapLibre + Turf geometry, scheduled timetable bus animation, ordered stops travel table, and ECharts diagrams (Stringline with preserved user zoom, travel profile, headway frequencies).
- **Redesigned Control Center (`Poste de contrôle` — `ControlCenterView.tsx`, `CasablancaMap.tsx`, `RouteExplorer.tsx`)**:
  - Dynamic selector for all 62 network routes, MapLibre + Turf animated vehicles, basemap style switcher, stop inspection, route ladder, and vehicle/trip inspection.
- **Dedicated Trip & Vehicle Detail Views (`/trips/:tripId`, `TripVehicleDetailView.tsx`)**:
  - Complete trip timetable breakdown, Turf map preview, progressive status, stop sequence table, linked incidents, and honest `Indisponible` status for real physical GPS telemetry.
- **Incident Management Workspace (`Incidents` — `IncidentsView.tsx`)**:
  - Full CRUD linked to persistent SQLite backend, severity/status filters, creation modal, and note addition.
- **XGBoost FastAPI & Optional ML Integration (`#8` / `CT-07`)**:
  - `/api/v1/prediction/eta` adapter raccorded to verified FastAPI contracts (`/health`, `/v1/features`, `/v1/eta`) with graceful fallback to `Indisponible` when the ML service is offline.

## 2. External Artifacts Still Absent from Container (Disclosed Honestly)
| Ticket(s) | Requirement | Status & Missing External Artifact |
| --- | --- | --- |
| `#2` (`CT-01`), `#4` (`CT-03`), `#7` (`CT-06`) | Spring Boot 3 (Java 21) + PostgreSQL + MongoDB production target | Deferred (`java`, `mvn`, `docker`, `psql`, `mongod` absent in sandbox; Express + `node-gtfs` modular monolith serves as interim API). |
| `#3` (`CT-02`) cert | Official Java MobilityData `gtfs-validator` execution | JRE absent; `node-gtfs` import report + TypeScript structural validator ran instead. |
| `#5` (`CT-04`) | Read-only MongoDB research archive recovery (`73A`/`73B`, `72A-D`) | Private MongoDB handoff URI/credentials not present in container. |
| `#8` (`CT-07`) | Trained weights / FastAPI container | Optional; adapter returns `Indisponible` cleanly without blocking or fabricating ETAs. |
| `#11`–`#19` (`CT-10`–`CT-18`) | Live SUMO/TraCI & OR-Tools CP-SAT execution | Python companion binaries/models not connected; status endpoints report honest availability. |
