import { z } from 'zod';

export const PredictionModelIdSchema = z.enum([
  'next_synthetic_only_C_full',
  'next_real_only_C_full',
  'terminal_C_full',
]);

export type PredictionModelId = z.infer<typeof PredictionModelIdSchema>;

export const PredictionEtaRequestSchema = z.object({
  routeId: z.string().min(1).max(32),
  patternId: z.string().min(1).max(64),
  tripId: z.string().min(1).max(128).optional(),
  currentStopId: z.string().min(1).max(64),
  nextStopId: z.string().min(1).max(64).optional(),
  terminalStopId: z.string().min(1).max(64).optional(),
  asOfSec: z.number().int().min(0).max(48 * 3600),
  progressRatio: z.number().min(0).max(1).optional(),
  scheduleDeviationSec: z.number().int().min(-3600).max(14400).optional(),
  modelScope: z.enum(['next_stop', 'terminal', 'both']).default('both'),
});

export type PredictionEtaRequest = z.infer<typeof PredictionEtaRequestSchema>;

export const ExternalFastApiEtaResponseSchema = z.object({
  available: z.boolean(),
  modelId: PredictionModelIdSchema.optional(),
  modelVersion: z.string().optional(),
  nextStopEtaSec: z.number().nonnegative().nullable().optional(),
  terminalEtaSec: z.number().nonnegative().nullable().optional(),
  confidenceLabel: z.string().optional(),
  stalenessSec: z.number().nonnegative().optional(),
});

export interface PredictionModelContractInfo {
  id: PredictionModelId;
  target: 'next_stop' | 'terminal';
  trainingDomain: 'synthetic_sumo' | 'real_avl';
  status: 'online' | 'unavailable';
  description: string;
  unavailableReason: string | null;
}

export interface PublicModelEvaluationEntry {
  source: string;
  url: string;
  modelFamily: string;
  pretrainedWeightsFound: boolean;
  compatibleWithCasablancaCFull: false;
  finding: string;
}

export interface PredictionStatusDto {
  adapterMode: 'external_python_fastapi';
  endpointConfigured: boolean;
  serviceRequired: false;
  serviceReachable: boolean;
  available: boolean;
  message: string;
  models: PredictionModelContractInfo[];
  publicModelInvestigation: PublicModelEvaluationEntry[];
}

export interface PredictionEtaResponseDto {
  available: boolean;
  source: 'XGBoost FastAPI' | 'Indisponible';
  routeId: string;
  patternId: string;
  asOfSec: number;
  nextStopEtaSec: number | null;
  terminalEtaSec: number | null;
  modelIdsUsed: PredictionModelId[];
  unavailableReason: string | null;
}
