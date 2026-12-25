/**
 * Trust Contract (MEE Spec Module 4).
 *
 * Governs agent autonomy based on demonstrated reliability.
 */

export type BreachSeverity = 'S0' | 'S1' | 'S2' | 'S3' | 'S4'

export type AutonomyLevel = 'probation' | 'restricted' | 'supervised' | 'trusted' | 'full'

export type StoryScope = 'trivial' | 'moderate' | 'complex'

export type BreachEvent = {
  severity: BreachSeverity
  description: string
  timestamp: string
}

export type TrustEarning = {
  scope: StoryScope
  storyId: string
  timestamp: string
}

export type CalibrationMetrics = {
  n: number
  overall_brier: number | null
  bands: Record<string, { n: number; accuracy: number; brier_score: number }>
}

export type TrustState = {
  score: number
  level: AutonomyLevel
  breaches: Record<BreachSeverity, number>
  storiesVerified: number
  commends: number
  calibrationScore?: number
  calibrationMetrics?: CalibrationMetrics
  history: Array<{ delta: number; reason: string; timestamp: string }>
}

const BREACH_PENALTIES: Record<BreachSeverity, number> = {
  S0: -0.01,
  S1: -0.05,
  S2: -0.15,
  S3: -0.50,
  S4: -1.00,
}

const SCOPE_REWARDS: Record<StoryScope, number> = {
  trivial: 0.02,
  moderate: 0.05,
  complex: 0.10,
}

export function computeCalibrationScore(metrics: CalibrationMetrics): number | undefined {
  const brier = metrics.overall_brier
  if (!Number.isSafeInteger(metrics.n) || metrics.n <= 0) return undefined
  if (brier === null || !Number.isFinite(brier) || brier < 0 || brier > 1) return undefined
  if (brier < 0.1) return 0.95 // excellent
  if (brier < 0.2) return 0.80 // good
  if (brier < 0.3) return 0.60 // acceptable
  return Math.max(0, 0.40 - (brier - 0.3) * 0.5) // poor, decaying
}

function observedCalibration(metrics?: CalibrationMetrics): Pick<TrustState, 'calibrationMetrics' | 'calibrationScore'> {
  // A persisted empty aggregate used 0 for both absence and a perfect score.
  if (metrics?.n === 0) return { calibrationMetrics: { n: 0, overall_brier: null, bands: {} }, calibrationScore: undefined }
  return { calibrationMetrics: metrics, calibrationScore: metrics && computeCalibrationScore(metrics) }
}

function currentCalibration(state: TrustState): Pick<TrustState, 'calibrationMetrics' | 'calibrationScore'> {
  return state.calibrationMetrics ? observedCalibration(state.calibrationMetrics) : { calibrationScore: state.calibrationScore }
}

export function getAutonomyLevel(score: number, calibrationScore?: number): AutonomyLevel {
  let adjustedScore = score
  if (calibrationScore !== undefined) {
    if (calibrationScore >= 0.75) {
      adjustedScore += 0.1 // boost for well-calibrated agents
    } else if (calibrationScore < 0.4) {
      adjustedScore = Math.max(0, adjustedScore - 0.2) // penalty for miscalibrated agents
    }
  }
  if (adjustedScore >= 1.5) return 'full'
  if (adjustedScore >= 1.0) return 'trusted'
  if (adjustedScore >= 0.5) return 'supervised'
  if (adjustedScore >= 0.2) return 'restricted'
  return 'probation'
}

export function createTrustContract(initialScore = 0.5, calibrationMetrics?: CalibrationMetrics): TrustState {
  const calibration = observedCalibration(calibrationMetrics)
  return {
    score: initialScore,
    level: getAutonomyLevel(initialScore, calibration.calibrationScore),
    breaches: { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0 },
    storiesVerified: 0,
    commends: 0,
    ...calibration,
    history: [],
  }
}

export function recordBreach(state: TrustState, event: BreachEvent): TrustState {
  const penalty = BREACH_PENALTIES[event.severity]
  const newScore = event.severity === 'S4'
    ? 0
    : Math.max(0, state.score + penalty)

  const breaches = { ...state.breaches }
  breaches[event.severity]++
  const calibration = currentCalibration(state)

  return {
    ...state,
    score: Math.round(newScore * 1000) / 1000,
    ...calibration,
    level: getAutonomyLevel(newScore, calibration.calibrationScore),
    breaches,
    history: [...state.history, {
      delta: penalty,
      reason: `${event.severity}: ${event.description}`,
      timestamp: event.timestamp,
    }],
  }
}

export function recordVerification(state: TrustState, earning: TrustEarning): TrustState {
  const reward = SCOPE_REWARDS[earning.scope]
  const newScore = state.score + reward
  const calibration = currentCalibration(state)

  return {
    ...state,
    score: Math.round(newScore * 1000) / 1000,
    ...calibration,
    level: getAutonomyLevel(newScore, calibration.calibrationScore),
    storiesVerified: state.storiesVerified + 1,
    history: [...state.history, {
      delta: reward,
      reason: `verified ${earning.scope}: ${earning.storyId}`,
      timestamp: earning.timestamp,
    }],
  }
}

export function recordCommend(state: TrustState, reason: string, timestamp: string): TrustState {
  const newScore = state.score + 0.20
  const calibration = currentCalibration(state)

  return {
    ...state,
    score: Math.round(newScore * 1000) / 1000,
    ...calibration,
    level: getAutonomyLevel(newScore, calibration.calibrationScore),
    commends: state.commends + 1,
    history: [...state.history, {
      delta: 0.20,
      reason: `commend: ${reason}`,
      timestamp,
    }],
  }
}

export function updateCalibration(state: TrustState, metrics: CalibrationMetrics): TrustState {
  const calibration = observedCalibration(metrics)
  return {
    ...state,
    ...calibration,
    level: getAutonomyLevel(state.score, calibration.calibrationScore),
  }
}
