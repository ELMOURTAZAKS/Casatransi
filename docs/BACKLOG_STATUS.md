# CasaTransit Backlog & Environment Status (`#1`–`#19`)

Updated for zero-config autonomous startup (`BlinkTagInc/node-gtfs`, automatic Casablanca GTFS acquisition, writable local SQLite fallback, and optional XGBoost service).

## 1. Completed & Verified in This Workspace
- **Zero-Config Autonomous Backend & `node-gtfs` Ingestion**:
  - `GTFS_FEED_PATH` defaults automatically to a verified writable local path (`server/data/gtfs/casabus-gtfs.zip`, with automatic `os.tmpdir()` fallback if read-only) and automatically downloads & checksums the public `SpaghettDev/CasaTransport-GTFS` / MobilityDatabase `mdb-3463` archive when absent.
  - `GTFS_SQLITE_PATH` automatically creates and populates the SQLite database using **`gtfs` (`BlinkTagInc/node-gtfs` v4.21)** + `gtfs-types` + `@turf/turf` (`62` routes, `1,855` stops, `20,954` valid monotonic trips / `36,766` total trips, `676,617` stop_times, `62` street shapes).
  - Express binds port `3000` non-blockingly while background GTFS bootstrap initializes; client hooks auto-poll cleanly on cold boot.
- **Lines Explorer & Line Intelligence Connected to Live APIs**:
  - `/lines` renders all `62` Casablanca bus routes with search (route, terminus, stop), calendar service/date filtering, and dense table/card views.
  - `/lines/:id` renders route variants, Turf-oriented MapLibre GTFS geometry + scheduled timetable bus animation (`Animation horaire GTFS (non GPS)`), ordered stop travel times, and Apache ECharts diagrams (Stringline, Inter-stop Travel Profile, Hourly Frequency).
- **Optional XGBoost FastAPI Adapter & Public Model Investigation (`#8` / `CT-07`)**:
  - `XGBOOST_SERVICE_URL` and credentials are strictly optional; the application starts and runs normally without an external ML host.
  - Evaluated public GitHub/HuggingFace XGBoost bus ETA repositories (`docs/XGBOOST_PUBLIC_MODEL_INVESTIGATION.md`); none provide compatible Casablanca `C_full` weights, so the UI and `/api/v1/prediction/*` transparently report `Indisponible` without blocking or fabricating ETAs.

## 2. External Artifacts Still Absent from Container (Disclosed Honestly)
| Ticket(s) | Requirement | Status & Missing External Artifact |
| --- | --- | --- |
| `#2` (`CT-01`), `#4` (`CT-03`), `#7` (`CT-06`) | Spring Boot 3 (Java 21) + PostgreSQL + MongoDB production target | Deferred (`java`, `mvn`, `docker`, `psql`, `mongod` absent in sandbox; Express + `node-gtfs` modular monolith serves as drop-in interim API). |
| `#3` (`CT-02`) canonical cert | Official Java MobilityData `gtfs-validator` execution | JRE absent; `node-gtfs` import report + TypeScript structural validator ran instead and disclose exact counts. |
| `#5` (`CT-04`) | Read-only MongoDB research archive recovery (`73A`/`73B`, `72A-D`) | Private MongoDB handoff URI/credentials not present in container. |
| `#8` (`CT-07`) trained weights | Casablanca `C_full` XGBoost `.json`/`.ubj` binaries & FastAPI host | Optional; adapter returns `Indisponible` cleanly without blocking or fabricating ETAs. |
| `#11`–`#19` (`CT-10`–`CT-18`) | Live SUMO/TraCI & OR-Tools CP-SAT execution | Python companion binaries/models not connected; `/api/v1/simulation/status` and `/api/v1/optimization/status` expose honest availability. |
