export const PLAYGROUND_LIMITS = {
  waitMs: 10_000,
  minWaitMs: 1000,
  maxWaitMs: 60_000,
  observationMs: 60_000,
  activeOperations: 3,
  requestBytes: 256 * 1024,
  runFrames: 1000,
  runBytes: 2 * 1024 * 1024,
  documents: 1000,
  historyRuns: 100,
  historyBytes: 20 * 1024 * 1024,
  valueDepth: 50,
  valueCount: 100_000,
  requestLedger: 10_000,
  catalogNames: 500,
  catalogExamples: 3,
  leaseRenewMs: 5000,
  leaseDurationMs: 30_000,
} as const

export const PLAYGROUND_PROTOCOL_VERSION = 1
