# Public Pretrained XGBoost Transit Model Investigation

## Objective
Evaluate whether publicly available pretrained XGBoost transportation / ETA models on GitHub or HuggingFace can be deployed safely in CasaTransit as a drop-in substitute for the missing Casablanca `C_full` binaries (`next_synthetic_only_C_full`, `next_real_only_C_full`, `terminal_C_full`), avoiding manual user provisioning of an external FastAPI host.

## Investigated Repositories & Registries

| Source | Model Family | Pretrained Weights Committed? | Feature / Domain Compatibility with CasaTransit `C_full` | Verdict |
| --- | --- | --- | --- | --- |
| `HopelessBhai/bus-tt-prediction-using-piml` (GitHub) | XGBoost + ANN / PINN / Phy-LSTM | **No** (`outputs/models` is training output, not published) | **Incompatible**: trained on 100 m road-section travel-time CSVs with physics/traffic section features absent from static GTFS. | Not deployable; training pipeline reference only. |
| `Nixxx19/routeml` (GitHub) | LightGBM (Go API) | **No compatible XGBoost weights** | **Incompatible**: synthetic delivery ETA domain (`distance`, weather/traffic multipliers), non-XGBoost model family, non-GTFS urban bus stop sequences. | Excluded. |
| HuggingFace Hub (`xgboost`, `tabular-regression`, transit/ETA queries) | XGBoost / Tabular | **None for Casablanca / GTFS ETA** | **Incompatible**: tabular GBDT bus ETA weights are inherently bound to a city's stop topology, link speeds, and AVL schema. | Excluded. |

## Engineering Decision
1. **No Foreign Model Substitution**: Deploying weights trained on another city's road links or synthetic delivery formulas would silently fabricate meaningless ETA numbers for CasaBus routes.
2. **Optional External FastAPI Adapter**: `XGBOOST_SERVICE_URL` and credentials remain strictly optional. CasaTransit starts cleanly, imports and serves all 62 real Casablanca GTFS bus routes via `node-gtfs`, and marks ML ETA endpoints explicitly `Indisponible` (both in API responses and UI panels) until verified Casablanca-trained `.json`/`.ubj` artifacts are supplied.
