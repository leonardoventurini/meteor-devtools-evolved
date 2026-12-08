import type { RunCommand } from './Commands'
import type { MethodPhase, MethodRun } from './MethodRun'
import type { EncodedValue } from './Values'

export interface EvidenceSnapshot {
  data: Record<string, EncodedValue>
  /**
   * Complete observed subtrees, expressed against the normalized evidence root.
   * A field may be complete even if its containing capture was truncated.
   */
  completePaths: string[]
  redactedPaths: string[]
  truncated: boolean
  documentBaseline: 'known' | 'unknown'
  boundary?: 'readiness' | 'manual'
  outcome: 'pending' | 'success' | 'error' | 'unknown'
}

export interface AuthenticationObservation {
  state: 'anonymous' | 'authenticated' | 'unknown'
  userId?: EncodedValue
  observedAt: number
  provenance: string
}

export interface RunRecord {
  request: RunCommand
  sequence: number
  startedAt: number
  updatedAt: number
  phase: MethodPhase | 'ready' | 'limit-exceeded'
  finished: boolean
  endpointLabel: string
  authentication: AuthenticationObservation
  evidence: EvidenceSnapshot
  method?: MethodRun
  baseline?: EvidenceSnapshot
  readiness?: EvidenceSnapshot
  reasons: string[]
  subscriptionId?: string
}

export type RunnerEvent =
  | { kind: 'hello'; pageEpoch: string }
  | { kind: 'session'; panelSessionId: string; pageEpoch: string }
  | { kind: 'run'; record: RunRecord }
  | {
      kind: 'error'
      panelSessionId?: string
      requestId?: string
      message: string
    }
