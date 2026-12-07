import {
  ExternalFastApiEtaResponseSchema,
  type PredictionEtaRequest,
  type PredictionEtaResponseDto,
  type PredictionModelContractInfo,
  type PredictionStatusDto,
  type PublicModelEvaluationEntry,
} from './prediction.dto.ts';

const MODEL_CONTRACTS: Omit<PredictionModelContractInfo, 'status' | 'unavailableReason'>[] = [
  {
    id: 'next_synthetic_only_C_full',
    target: 'next_stop',
    trainingDomain: 'synthetic_sumo',
    description: 'Estimation temps au prochain arrêt entraînée sur observations synthétiques SUMO (archive C_full).',
  },
  {
    id: 'next_real_only_C_full',
    target: 'next_stop',
    trainingDomain: 'real_avl',
    description: 'Estimation temps au prochain arrêt entraînée sur observations AVL réelles (archive C_full).',
  },
  {
    id: 'terminal_C_full',
    target: 'terminal',
    trainingDomain: 'real_avl',
    description: 'Estimation temps restant jusqu’au terminus (archive C_full).',
  },
];

export const PUBLIC_XGBOOST_INVESTIGATION: PublicModelEvaluationEntry[] = [
  {
    source: 'HopelessBhai/bus-tt-prediction-using-piml (GitHub)',
    url: 'https://github.com/HopelessBhai/bus-tt-prediction-using-piml',
    modelFamily: 'XGBoost / Phy-LSTM',
    pretrainedWeightsFound: false,
    compatibleWithCasablancaCFull: false,
    finding:
      'Pipeline d’entraînement sur tronçons de 100 m uniquement ; aucun poids pré-entraîné (.json/.ubj) publié et schéma de features incompatible avec Casablanca C_full.',
  },
  {
    source: 'Nixxx19/routeml (GitHub)',
    url: 'https://github.com/Nixxx19/routeml',
    modelFamily: 'LightGBM',
    pretrainedWeightsFound: false,
    compatibleWithCasablancaCFull: false,
    finding:
      'Moteur ETA livraison entraîné sur données synthétiques génériques (API Go / LightGBM) ; ni XGBoost ni adapté au réseau urbain CasaBus.',
  },
  {
    source: 'HuggingFace Hub (xgboost / tabular-regression)',
    url: 'https://huggingface.co/models?other=xgboost',
    modelFamily: 'XGBoost',
    pretrainedWeightsFound: false,
    compatibleWithCasablancaCFull: false,
    finding:
      'Aucun modèle XGBoost pré-entraîné open-weight n’est compatible GTFS multi-villes ou calibré sur les vitesses/arrêts de Casablanca ; substitution exclue.',
  },
];

export class PredictionAdapter {
  private readonly serviceUrl: string | null;
  private readonly timeoutMs: number;

  constructor(serviceUrl: string | null, timeoutMs = 2500) {
    this.serviceUrl = serviceUrl;
    this.timeoutMs = timeoutMs;
  }

  async getStatus(): Promise<PredictionStatusDto> {
    if (!this.serviceUrl) {
      const reason =
        'Service XGBoost optionnel non configuré. L’application fonctionne pleinement sur le GTFS Casablanca réel ; aucune estimation ML n’est fabriquée.';
      return {
        adapterMode: 'external_python_fastapi',
        endpointConfigured: false,
        serviceRequired: false,
        serviceReachable: false,
        available: false,
        message: reason,
        models: MODEL_CONTRACTS.map((m) => ({
          ...m,
          status: 'unavailable',
          unavailableReason: reason,
        })),
        publicModelInvestigation: PUBLIC_XGBOOST_INVESTIGATION,
      };
    }

    try {
      const res = await fetch(`${this.serviceUrl}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!res.ok) {
        const reason = `Service XGBoost FastAPI joignable mais statut HTTP ${res.status}.`;
        return {
          adapterMode: 'external_python_fastapi',
          endpointConfigured: true,
          serviceRequired: false,
          serviceReachable: false,
          available: false,
          message: reason,
          models: MODEL_CONTRACTS.map((m) => ({
            ...m,
            status: 'unavailable',
            unavailableReason: reason,
          })),
          publicModelInvestigation: PUBLIC_XGBOOST_INVESTIGATION,
        };
      }

      const payload = (await res.json()) as {
        loaded_models?: string[];
      };
      const loaded = new Set(payload.loaded_models ?? []);

      const models: PredictionModelContractInfo[] = MODEL_CONTRACTS.map((m) => {
        const online = loaded.has(m.id);
        return {
          ...m,
          status: online ? 'online' : 'unavailable',
          unavailableReason: online
            ? null
            : `Artefact modèle ${m.id} non chargé sur le serveur FastAPI.`,
        };
      });

      const anyOnline = models.some((m) => m.status === 'online');
      return {
        adapterMode: 'external_python_fastapi',
        endpointConfigured: true,
        serviceRequired: false,
        serviceReachable: true,
        available: anyOnline,
        message: anyOnline
          ? 'Adaptateur FastAPI XGBoost connecté.'
          : 'Serveur FastAPI connecté mais aucun artefact modèle C_full chargé.',
        models,
        publicModelInvestigation: PUBLIC_XGBOOST_INVESTIGATION,
      };
    } catch {
      const reason =
        'Service Python FastAPI XGBoost injoignable (délai expiré ou service arrêté).';
      return {
        adapterMode: 'external_python_fastapi',
        endpointConfigured: true,
        serviceRequired: false,
        serviceReachable: false,
        available: false,
        message: reason,
        models: MODEL_CONTRACTS.map((m) => ({
          ...m,
          status: 'unavailable',
          unavailableReason: reason,
        })),
        publicModelInvestigation: PUBLIC_XGBOOST_INVESTIGATION,
      };
    }
  }

  async predictEta(req: PredictionEtaRequest): Promise<PredictionEtaResponseDto> {
    if (!this.serviceUrl) {
      return {
        available: false,
        source: 'Indisponible',
        routeId: req.routeId,
        patternId: req.patternId,
        asOfSec: req.asOfSec,
        nextStopEtaSec: null,
        terminalEtaSec: null,
        modelIdsUsed: [],
        unavailableReason:
          'Service XGBoost optionnel non configuré et aucun modèle public compatible disponible. Aucune estimation fictive générée.',
      };
    }

    try {
      const res = await fetch(`${this.serviceUrl}/v1/predict/eta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!res.ok) {
        return {
          available: false,
          source: 'Indisponible',
          routeId: req.routeId,
          patternId: req.patternId,
          asOfSec: req.asOfSec,
          nextStopEtaSec: null,
          terminalEtaSec: null,
          modelIdsUsed: [],
          unavailableReason: `Erreur du service externe FastAPI (HTTP ${res.status}).`,
        };
      }

      const raw = await res.json();
      const parsed = ExternalFastApiEtaResponseSchema.safeParse(raw);
      if (!parsed.success || !parsed.data.available) {
        return {
          available: false,
          source: 'Indisponible',
          routeId: req.routeId,
          patternId: req.patternId,
          asOfSec: req.asOfSec,
          nextStopEtaSec: null,
          terminalEtaSec: null,
          modelIdsUsed: [],
          unavailableReason:
            'Réponse FastAPI invalide ou modèle indisponible pour ce contexte.',
        };
      }

      return {
        available: true,
        source: 'XGBoost FastAPI',
        routeId: req.routeId,
        patternId: req.patternId,
        asOfSec: req.asOfSec,
        nextStopEtaSec: parsed.data.nextStopEtaSec ?? null,
        terminalEtaSec: parsed.data.terminalEtaSec ?? null,
        modelIdsUsed: parsed.data.modelId ? [parsed.data.modelId] : [],
        unavailableReason: null,
      };
    } catch {
      return {
        available: false,
        source: 'Indisponible',
        routeId: req.routeId,
        patternId: req.patternId,
        asOfSec: req.asOfSec,
        nextStopEtaSec: null,
        terminalEtaSec: null,
        modelIdsUsed: [],
        unavailableReason:
          'Échec de communication avec le service externe Python FastAPI XGBoost.',
      };
    }
  }
}
