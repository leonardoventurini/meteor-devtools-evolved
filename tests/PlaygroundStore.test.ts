import { afterEach, describe, expect, it, vi } from 'vitest'
import { PlaygroundStore } from '../src/Stores/Panel/PlaygroundStore'
import type { PlaygroundCommand } from '../src/Playground/Commands'
import { CATALOG_SAMPLE_BYTES } from '../src/Playground/Catalog'
import type { EncodedValue } from '../src/Playground/Values'

afterEach(() => vi.useRealTimers())
const setup = () => {
  const commands: PlaygroundCommand[] = []
  const store = new PlaygroundStore()
  store.connect(command => commands.push(command))
  store.setConnections([
    { id: 'default', displayName: 'Default' },
    { id: 'second', displayName: 'Second' },
  ])
  store.handleEvent({ kind: 'hello', pageEpoch: 'page' })
  store.handleEvent({
    kind: 'session',
    pageEpoch: 'page',
    panelSessionId: store.panelSessionId,
  })
  return { store, commands }
}
describe('playground panel lifecycle and drafts', () => {
  it('opens an explicit session and renews until disposed', () => {
    vi.useFakeTimers()
    const { store, commands } = setup()
    expect(commands[0]).toMatchObject({ kind: 'open', pageEpoch: 'page' })
    vi.advanceTimersByTime(5000)
    expect(commands.at(-1)?.kind).toBe('renew')
    store.dispose()
    expect(commands.at(-1)?.kind).toBe('close')
    const count = commands.length
    vi.advanceTimersByTime(10_000)
    expect(commands).toHaveLength(count)
  })
  it('opens captures without executing and routes fresh invocations to their connection', () => {
    const { store, commands } = setup()
    store.openDraft(
      { kind: 'method', name: 'echo', parameters: [1] },
      'second',
      'page',
    )
    expect(commands.filter(command => command.kind === 'run')).toHaveLength(0)
    store.run()
    expect(commands.at(-1)).toMatchObject({
      kind: 'run',
      connectionId: 'second',
      operation: { name: 'echo', parameters: [1] },
    })
    store.dispose()
  })
  it('requires an explicit target for stale or unavailable captured connections', () => {
    const { store, commands } = setup()
    store.openDraft(
      { kind: 'method', name: 'echo', parameters: [] },
      'second',
      'old-page',
    )
    expect(() => store.run()).toThrow(/target/i)
    expect(commands.filter(command => command.kind === 'run')).toHaveLength(0)
    store.selectConnection('default')
    store.run()
    expect(commands.at(-1)).toMatchObject({ connectionId: 'default' })
    store.dispose()
  })
  it('preserves draft content across page changes while invalidating its target', () => {
    const { store } = setup()
    store.openDraft(
      { kind: 'subscription', name: 'items', parameters: [{ owner: 7 }] },
      'second',
      'page',
    )
    store.handleEvent({ kind: 'hello', pageEpoch: 'next-page' })
    expect(store.name).toBe('items')
    expect(store.parametersText).toContain('owner')
    expect(store.targetConfirmed).toBe(false)
    expect(store.sessionReady).toBe(false)
    store.dispose()
  })
  it('does not accept unrelated or malformed events', () => {
    const { store } = setup()
    store.handleEvent({
      kind: 'session',
      pageEpoch: 'page',
      panelSessionId: 'other',
    })
    store.handleEvent({ kind: 'run', record: { request: null } })
    expect(store.runs).toHaveLength(0)
    expect(store.sessionReady).toBe(true)
    store.dispose()
  })
  it('bounds and separates catalog observations without executing guessed names', () => {
    const { store, commands } = setup()
    store.observeLog({
      id: '1',
      connectionId: 'second',
      content: JSON.stringify({
        msg: 'method',
        method: 'observed',
        params: [2],
      }),
    })
    store.selectConnection('second')
    expect(store.catalogEntries[0]).toMatchObject({
      name: 'observed',
      applicationCount: 1,
    })
    expect(commands.filter(command => command.kind === 'run')).toHaveLength(0)
    store.dispose()
  })
})

const observe = (
  store: PlaygroundStore,
  name: string,
  parameters: EncodedValue[] = [],
  options: {
    kind?: 'method' | 'subscription'
    connectionId?: string
    pageEpoch?: string
    timestamp?: number
  } = {},
): void => {
  const kind = options.kind ?? 'method'

  store.observeLog({
    id: name,
    connectionId: options.connectionId ?? 'default',
    pageEpoch: options.pageEpoch ?? 'page',
    timestamp: options.timestamp,
    content: JSON.stringify({
      msg: kind === 'method' ? 'method' : 'sub',
      ...(kind === 'method' ? { method: name } : { name }),
      params: parameters,
    }),
  })
}

describe('request editor observed endpoint suggestions', () => {
  it('filters names by case-insensitive substring, operation and target, newest first', () => {
    const { store } = setup()

    store.selectConnection('default')
    observe(store, 'records.read', [], { timestamp: 1 })
    observe(store, 'records.update', [], { timestamp: 2 })
    observe(store, 'other', [], { timestamp: 3 })
    observe(store, 'records.subscription', [], { kind: 'subscription' })
    observe(store, 'records.remote', [], { connectionId: 'second' })
    observe(store, 'records.stale', [], { pageEpoch: 'previous-page' })
    store.setField('name', 'CORDS.')

    expect(store.endpointSuggestions.map(entry => entry.name)).toEqual([
      'records.update',
      'records.read',
    ])
    store.setField('kind', 'subscription')
    expect(store.endpointSuggestions.map(entry => entry.name)).toEqual([
      'records.subscription',
    ])
    store.dispose()
  })

  it('loads the latest retained EJSON sample without executing a request', () => {
    const { store, commands } = setup()
    const latest: EncodedValue[] = [{ $date: 123 }, { $binary: 'AQI=' }]

    store.selectConnection('default')
    observe(store, 'records.read', [1])
    observe(store, 'records.read', latest)
    observe(store, 'records.read', ['x'.repeat(CATALOG_SAMPLE_BYTES)])

    expect(store.selectCatalogEndpoint('records.read')).toBe(true)
    expect(store.name).toBe('records.read')
    expect(JSON.parse(store.parametersText)).toEqual(latest)
    expect(commands.filter(command => command.kind === 'run')).toEqual([])
    store.dispose()
  })

  it('uses empty parameters and explains when no sample was retained', () => {
    const { store } = setup()

    store.selectConnection('default')
    store.setField('parametersText', '["unrelated"]')
    observe(store, 'large', ['x'.repeat(CATALOG_SAMPLE_BYTES)])

    expect(store.selectCatalogEndpoint('large')).toBe(true)
    expect(store.name).toBe('large')
    expect(JSON.parse(store.parametersText)).toEqual([])
    expect(store.notice).toMatch(/no .*?(sample|argument)|not retained/i)
    store.dispose()
  })

  it('treats captured empty arguments as an available sample', () => {
    const { store } = setup()

    store.selectConnection('default')
    observe(store, 'empty')

    expect(store.selectCatalogEndpoint('empty')).toBe(true)
    expect(JSON.parse(store.parametersText)).toEqual([])
    expect(store.notice).toMatch(/captured arguments loaded/i)
    store.dispose()
  })

  it('rejects stale selections and requires a confirmed target', () => {
    const { store } = setup()

    observe(store, 'local', [1])
    observe(store, 'publication', [2], { kind: 'subscription' })
    store.openDraft({ kind: 'method', name: 'manual', parameters: [9] })
    expect(store.endpointSuggestions).toEqual([])
    expect(store.selectCatalogEndpoint('local')).toBe(false)
    store.selectConnection('default')
    expect(store.selectCatalogEndpoint('publication')).toBe(false)
    store.selectConnection('second')
    expect(store.selectCatalogEndpoint('local')).toBe(false)
    store.selectConnection('default')
    store.handleEvent({ kind: 'hello', pageEpoch: 'next-page' })
    store.selectConnection('default')
    expect(store.selectCatalogEndpoint('local')).toBe(false)
    expect(store.name).toBe('manual')
    expect(JSON.parse(store.parametersText)).toEqual([9])
    store.dispose()
  })

  it('preserves edited parameters when typing an observed name manually', () => {
    const { store } = setup()

    store.selectConnection('default')
    observe(store, 'known', [1])
    store.setField('parametersText', '["edited"]')
    store.setField('name', 'known')

    expect(store.parametersText).toBe('["edited"]')
    store.dispose()
  })
})

import type { RunCommand } from '../src/Playground/Commands'
import type { RunRecord } from '../src/Playground/RunRecord'
import { createMethodRun } from '../src/Playground/MethodRun'
const recordFor = (request: RunCommand, sequence = 1): RunRecord => ({
  request,
  sequence,
  startedAt: 1,
  updatedAt: 2,
  phase: 'settled',
  finished: true,
  endpointLabel: 'Fixture connection',
  authentication: { state: 'anonymous', observedAt: 1, provenance: 'fixture' },
  evidence: {
    data: { result: request.operation.parameters },
    outcome: 'success',
    completePaths: [''],
    redactedPaths: [],
    truncated: false,
    documentBaseline: 'known',
  },
  method: {
    ...createMethodRun(1),
    phase: 'settled',
    resultSeen: true,
    writesReflected: true,
    outcome: 'success',
  },
  reasons: [],
})
const runCommand = (commands: PlaygroundCommand[]): RunCommand => {
  const request = commands.at(-1)
  if (request?.kind !== 'run') throw new Error('Expected run.')
  return request
}
describe('playground run evidence and orchestration', () => {
  it('correlates updates, rejects malformed evidence, and preserves late evidence', () => {
    const { store, commands } = setup()
    store.setField('name', 'echo')
    store.run()
    const record = recordFor(runCommand(commands))
    store.handleEvent({ kind: 'run', record: { ...record, evidence: null } })
    expect(store.runs).toHaveLength(0)
    store.handleEvent({ kind: 'run', record })
    store.handleEvent({
      kind: 'run',
      record: { ...record, sequence: 0, endpointLabel: 'stale' },
    })
    expect(store.runs[0]?.endpointLabel).toBe('Fixture connection')
    store.handleEvent({
      kind: 'run',
      record: {
        ...record,
        sequence: 2,
        method: { ...record.method, lateEvidence: true },
      },
    })
    expect(store.runs).toHaveLength(1)
    expect(store.runs[0]?.method?.lateEvidence).toBe(true)
    store.dispose()
  })
  it('enforces three operation slots and releases rejected commands', () => {
    const { store, commands } = setup()
    store.setField('name', 'echo')
    for (let index = 0; index < 3; index++) store.run()
    expect(() => store.run()).toThrow(/Three/)
    const rejected = runCommand(commands)
    store.handleEvent({
      kind: 'error',
      panelSessionId: store.panelSessionId,
      requestId: rejected.requestId,
      message: 'Rejected',
    })
    expect(() => store.run()).not.toThrow()
    store.dispose()
  })
  it('evicts finished history to the configured run count', () => {
    const { store, commands } = setup()
    store.setField('name', 'echo')
    for (let index = 0; index < 102; index++) {
      store.run()
      store.handleEvent({
        kind: 'run',
        record: recordFor(runCommand(commands)),
      })
    }
    expect(store.runs).toHaveLength(100)
    store.dispose()
  })
})
