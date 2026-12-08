/* eslint-disable unicorn/no-this-outside-of-class -- Native stream mocks preserve their receivers. */
import { describe, expect, it, vi } from 'vitest'
import { createConnectionRegistry } from '../src/Injectors/ConnectionRegistry'
import { createNativeProvider } from '../src/Injectors/Playground/NativeProvider'
import type { StreamCallback } from '../src/Injectors/Playground/StreamObserver'

const connection = () => {
  let connected = true
  let userId: string | null = 'account'

  const stream = {
    rawUrl: 'https://selected.example',
    eventCallbacks: {} as Record<string, StreamCallback[] | undefined>,
    on(event: string, callback: StreamCallback) {
      ;(this.eventCallbacks[event] ??= []).push(callback)
    },
    send: vi.fn(),
  }

  return {
    _stream: stream,
    _methodInvokers: {},
    _subscriptions: {},
    status: () => ({ connected }),
    userId: () => userId,
    setUserId: (value: string | null) => {
      userId = value
    },
    setConnected: (value: boolean) => {
      connected = value
    },
    subscribe: vi.fn(() => ({ subscriptionId: 'sub', stop: vi.fn() })),
    apply: vi.fn(),
  }
}

const setup = (pageUrl?: string) => {
  const source = connection()
  const registry = createConnectionRegistry<object>(source)
  const provider = createNativeProvider({
    registry,
    pageUrl,
  })

  return {
    source,
    registry,
    provider,
  }
}

describe('native playground targets', () => {
  it('labels relative endpoints with their actual page origin without URL credentials', () => {
    // eslint-disable-next-line unicorn/prefer-https -- HTTP fixture origins must retain their actual scheme.
    const state = setup('http://user:password@meteor.example:2200/page')
    state.source._stream.rawUrl = '/'

    expect(state.provider.resolveTarget('default')?.endpointLabel).toBe(
      // eslint-disable-next-line unicorn/prefer-https -- Metadata must not silently upgrade the selected endpoint.
      'http://meteor.example:2200/',
    )
  })

  it('resolves exact connection authentication and leaves missing or throwing targets unknown or undefined', () => {
    const state = setup()
    const withoutUserId: Omit<ReturnType<typeof connection>, 'userId'> & {
      userId?: () => unknown
    } = connection()
    delete withoutUserId.userId

    const throwing = connection()
    throwing.userId = () => {
      throw new Error('Unavailable userId')
    }

    const withoutId = state.registry.register(withoutUserId).id
    const throwingId = state.registry.register(throwing).id
    const nonNativeId = state.registry.register({}).id

    expect(
      state.provider.resolveTarget('default')?.authentication,
    ).toMatchObject({
      state: 'authenticated',
      userId: 'account',
    })
    expect(state.provider.resolveTarget(withoutId)?.authentication.state).toBe(
      'unknown',
    )
    expect(state.provider.resolveTarget(throwingId)?.authentication.state).toBe(
      'unknown',
    )
    expect(state.provider.resolveTarget(nonNativeId)).toBeUndefined()
    expect(state.provider.resolveTarget('missing')).toBeUndefined()

    state.source.setUserId(null)
    expect(state.provider.resolveTarget('default')?.authentication.state).toBe(
      'anonymous',
    )
  })

  it('tracks whether the selected application connection remains current', () => {
    const state = setup()
    const target = state.provider.resolveTarget('default')!

    expect(target.sourceCurrent?.()).toBe(true)

    state.source.setConnected(false)
    expect(target.sourceCurrent?.()).toBe(false)

    state.source.setConnected(true)
    expect(target.sourceCurrent?.()).toBe(true)

    state.source._stream.rawUrl = 'https://changed.example'
    expect(target.sourceCurrent?.()).toBe(false)
  })
})
