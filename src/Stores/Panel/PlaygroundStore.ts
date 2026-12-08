import { makeAutoObservable, runInAction } from 'mobx'
import { EndpointCatalog } from '../../Playground/Catalog'
import {
  parseCommand,
  type Operation,
  type PlaygroundCommand,
  type RunCommand,
  type SessionIdentity,
} from '../../Playground/Commands'
import {
  PLAYGROUND_LIMITS,
  PLAYGROUND_PROTOCOL_VERSION,
} from '../../Playground/Limits'
import {
  parseParameters,
  serializedBytes,
  validateValue,
} from '../../Playground/Values'
import type { RunRecord } from '../../Playground/RunRecord'

interface PlaygroundConnection {
  id: string
  displayName: string
}

interface PlaygroundLog {
  id: string
  connectionId: string
  content: string
  pageEpoch?: string
  timestamp?: number
  provenance?: 'application' | 'playground'
  internal?: boolean
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : 'The playground operation failed.'

/**
 * Panel-owned drafts and bounded in-memory history. The injected runner owns
 * live Meteor resources; this store only sends explicit commands for the
 * current lease.
 */
export class PlaygroundStore {
  pageEpoch = ''
  panelSessionId = ''
  sessionReady = false
  connections: PlaygroundConnection[] = []
  connectionId = 'default'
  targetConfirmed = true
  kind: Operation['kind'] = 'method'
  name = ''
  parametersText = '[]'
  waitMs: number = PLAYGROUND_LIMITS.waitMs
  runs: RunRecord[] = []
  selectedRunId = ''
  error = ''
  notice = ''
  catalogRevision = 0
  private catalog = new EndpointCatalog()
  private send: ((command: PlaygroundCommand) => void) | undefined
  private renewTimer: ReturnType<typeof setInterval> | undefined
  private requests = new Map<string, RunCommand>()

  constructor() {
    makeAutoObservable<this, 'send' | 'renewTimer' | 'catalog' | 'requests'>(
      this,
      {
        send: false,
        renewTimer: false,
        catalog: false,
        requests: false,
      },
      { autoBind: true },
    )
  }

  connect(send: (command: PlaygroundCommand) => void): void {
    this.send = send
  }

  private identity(): SessionIdentity {
    return {
      version: PLAYGROUND_PROTOCOL_VERSION,
      panelSessionId: this.panelSessionId,
      pageEpoch: this.pageEpoch,
    }
  }

  private command(kind: 'open' | 'renew' | 'close' | 'stop-all'): void {
    if (this.send && this.pageEpoch && this.panelSessionId)
      this.send({ ...this.identity(), kind })
  }

  dispose(): void {
    this.command('close')
    clearInterval(this.renewTimer)
    this.renewTimer = undefined
    this.sessionReady = false
    this.send = undefined
  }

  handleEvent(input: unknown): void {
    if (input === null || typeof input !== 'object') return
    const event = input as Record<string, unknown>

    if (
      event.kind === 'hello' &&
      typeof event.pageEpoch === 'string' &&
      event.pageEpoch &&
      event.pageEpoch.length <= 128
    ) {
      if (event.pageEpoch === this.pageEpoch && this.panelSessionId) {
        this.command('open')
        return
      }
      this.command('close')
      clearInterval(this.renewTimer)
      if (this.pageEpoch) this.targetConfirmed = false
      this.pageEpoch = event.pageEpoch
      this.panelSessionId = crypto.randomUUID()
      this.sessionReady = false
      this.catalog.clear()
      this.catalogRevision += 1
      this.runs = this.runs.map(record =>
        record.finished
          ? record
          : {
              ...record,
              finished: true,
              phase: 'interrupted',
              updatedAt: Date.now(),
              reasons: [
                ...record.reasons,
                'The inspected page changed; previous work will not resume.',
              ],
              evidence: { ...record.evidence, outcome: 'unknown' },
            },
      )
      this.requests.clear()
      this.command('open')
      this.renewTimer = setInterval(
        () => this.command('renew'),
        PLAYGROUND_LIMITS.leaseRenewMs,
      )
      return
    }

    if (
      event.kind === 'session' &&
      event.pageEpoch === this.pageEpoch &&
      event.panelSessionId === this.panelSessionId
    ) {
      this.sessionReady = true
      return
    }

    if (
      event.kind === 'error' &&
      (event.panelSessionId === undefined ||
        event.panelSessionId === this.panelSessionId) &&
      typeof event.message === 'string'
    ) {
      this.error = event.message
      if (typeof event.requestId === 'string') {
        this.requests.delete(event.requestId)
      }
      return
    }

    if (
      event.kind !== 'run' ||
      !event.record ||
      typeof event.record !== 'object'
    )
      return

    const record = event.record as RunRecord

    if (
      !record.request ||
      record.request.pageEpoch !== this.pageEpoch ||
      record.request.panelSessionId !== this.panelSessionId ||
      !this.requests.has(record.request.requestId) ||
      !Number.isInteger(record.sequence)
    )
      return

    const previous = this.runs.find(
      item => item.request.requestId === record.request.requestId,
    )

    if (previous && previous.sequence >= record.sequence) return

    try {
      validateValue(record)
      if (
        !record.evidence ||
        !Array.isArray(record.evidence.completePaths) ||
        !Array.isArray(record.evidence.redactedPaths) ||
        !record.evidence.data ||
        typeof record.evidence.data !== 'object' ||
        typeof record.evidence.truncated !== 'boolean' ||
        typeof record.finished !== 'boolean' ||
        !Array.isArray(record.reasons) ||
        record.reasons.some(reason => typeof reason !== 'string') ||
        !record.authentication ||
        !Number.isFinite(record.startedAt) ||
        !Number.isFinite(record.updatedAt) ||
        typeof record.endpointLabel !== 'string' ||
        serializedBytes(JSON.stringify(record)) > PLAYGROUND_LIMITS.runBytes ||
        JSON.stringify(record.request) !==
          JSON.stringify(this.requests.get(record.request.requestId))
      )
        return
    } catch {
      return
    }

    this.runs = [
      structuredClone(record),
      ...this.runs.filter(
        item => item.request.requestId !== record.request.requestId,
      ),
    ]
    this.trimHistory()
  }

  private trimHistory(): void {
    let bytes = this.runs.reduce(
      (sum, record) => sum + serializedBytes(JSON.stringify(record)),
      0,
    )

    while (
      this.runs.length > PLAYGROUND_LIMITS.historyRuns ||
      bytes > PLAYGROUND_LIMITS.historyBytes
    ) {
      const index = this.runs.findLastIndex(record => record.finished)
      if (index === -1) break
      const removed = this.runs.splice(index, 1)[0]
      if (removed) {
        bytes -= serializedBytes(JSON.stringify(removed))
        this.requests.delete(removed.request.requestId)
      }
    }
  }

  setConnections(connections: PlaygroundConnection[]): void {
    this.connections = connections.map(connection => ({ ...connection }))
    if (!connections.some(connection => connection.id === this.connectionId)) {
      this.targetConfirmed = false
    }
  }

  selectConnection(id: string): void {
    if (!this.connections.some(connection => connection.id === id))
      throw new TypeError('Select an available target connection.')
    this.connectionId = id
    this.targetConfirmed = true
  }

  openDraft(
    operation: Operation,
    connectionId?: string,
    pageEpoch?: string,
  ): void {
    this.kind = operation.kind
    this.name = operation.name
    this.parametersText = JSON.stringify(operation.parameters, null, 2)
    this.targetConfirmed =
      pageEpoch === this.pageEpoch &&
      connectionId !== undefined &&
      this.connections.some(connection => connection.id === connectionId)
    if (connectionId) this.connectionId = connectionId
    this.notice = this.targetConfirmed
      ? 'Captured arguments loaded. Review before running.'
      : 'This capture needs an explicit available target before running.'
  }

  newDraft(): void {
    this.openDraft(
      { kind: 'method', name: '', parameters: [] },
      this.connectionId,
      this.pageEpoch,
    )
  }

  get operation(): Operation {
    return {
      kind: this.kind,
      name: this.name,
      parameters: parseParameters(this.parametersText),
    }
  }

  get selectedRun(): RunRecord | undefined {
    return this.runs.find(
      record => record.request.requestId === this.selectedRunId,
    )
  }

  setField<
    K extends 'name' | 'kind' | 'parametersText' | 'waitMs' | 'selectedRunId',
  >(key: K, value: this[K]): void {
    this[key] = value
  }

  private buildRequest(operation = this.operation): RunCommand {
    if (
      !this.targetConfirmed ||
      !this.connections.some(connection => connection.id === this.connectionId)
    )
      throw new Error('Select an explicit available target connection.')
    if (!this.sessionReady || !this.send)
      throw new Error('Waiting for the inspected page playground session.')
    if (
      [...this.requests.keys()].filter(
        id =>
          !this.runs.find(record => record.request.requestId === id)?.finished,
      ).length >= PLAYGROUND_LIMITS.activeOperations
    )
      throw new Error(
        'Three operations are already active; stop one before running another.',
      )

    const command = parseCommand({
      ...this.identity(),
      kind: 'run',
      requestId: crypto.randomUUID(),
      connectionId: this.connectionId,
      operation,
      mode: 'application',
      authentication: 'current',
      waitMs: this.waitMs,
    })

    if (command.kind !== 'run') throw new Error('Expected a run command.')
    return command
  }

  private dispatch(request: RunCommand): void {
    this.requests.set(request.requestId, request)
    this.selectedRunId = request.requestId
    try {
      this.send?.(request)
    } catch (error) {
      this.requests.delete(request.requestId)
      throw error
    }
  }

  run(): string {
    const request = this.buildRequest()
    this.dispatch(request)
    return request.requestId
  }

  stop(requestId: string): void {
    this.send?.({ ...this.identity(), kind: 'stop', requestId })
  }

  snapshot(requestId: string): void {
    this.send?.({ ...this.identity(), kind: 'snapshot', requestId })
  }

  stopAll(): void {
    this.command('stop-all')
  }

  observeLog(log: PlaygroundLog): void {
    try {
      const value: unknown = JSON.parse(log.content)
      validateValue(value)
      if (!value || typeof value !== 'object' || Array.isArray(value)) return
      let kind: Operation['kind'] | undefined
      if (value.msg === 'method') kind = 'method'
      else if (value.msg === 'sub') kind = 'subscription'
      const name = kind === 'method' ? value.method : value.name
      const parameters = value.params === undefined ? [] : value.params
      if (!kind || typeof name !== 'string' || !Array.isArray(parameters))
        return
      this.catalog.observe({
        pageEpoch: log.pageEpoch ?? this.pageEpoch,
        connectionId: log.connectionId,
        kind,
        name,
        parameters,
        provenance: log.provenance ?? 'application',
        internal: log.internal,
        time: log.timestamp,
      })
      this.catalogRevision += 1
    } catch {
      /* Malformed DDP messages remain traffic, not executable drafts. */
    }
  }

  get catalogEntries() {
    void this.catalogRevision
    return this.catalog.entries(this.pageEpoch, this.connectionId)
  }

  get endpointSuggestions() {
    if (!this.targetConfirmed) return []

    const query = this.name.toLowerCase()

    return this.catalogEntries
      .filter(
        entry =>
          entry.kind === this.kind && entry.name.toLowerCase().includes(query),
      )
      .toReversed()
  }

  /**
   * Resolve against the current scope instead of trusting a rendered suggestion.
   * Selection is a captured draft, never an invocation. Oversized observations
   * may have no sample, or only an older retained sample available.
   */
  selectCatalogEndpoint(name: string): boolean {
    if (!this.targetConfirmed) return false

    const entry = this.catalogEntries.find(
      entry => entry.kind === this.kind && entry.name === name,
    )

    if (!entry) return false

    const sample = entry.examples[0]

    this.openDraft(
      {
        kind: entry.kind,
        name: entry.name,
        parameters: sample?.parameters ?? [],
      },
      this.connectionId,
      this.pageEpoch,
    )
    this.notice = sample
      ? 'Latest retained captured arguments loaded. Review before running.'
      : 'No argument sample was retained. Parameters cleared to []. Enter and review parameters before running.'

    return true
  }

  clearCatalog(): void {
    this.catalog.clear(this.pageEpoch, this.connectionId)
    this.catalogRevision += 1
  }

  async attempt(action: () => unknown | Promise<unknown>): Promise<void> {
    this.error = ''
    try {
      await action()
    } catch (error) {
      runInAction(() => {
        this.error = message(error)
      })
    }
  }
}
