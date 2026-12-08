import type {
  ConnectionDescriptor,
  ConnectionRegistry,
} from '../ConnectionRegistry'
import type { AuthenticationObservation } from '../../Playground/RunRecord'
import type { ExecutionTarget } from './Runner'

type NativeConnection = ExecutionTarget['connection'] & {
  _stream: ExecutionTarget['connection']['_stream'] & {
    rawUrl?: unknown
  }
  userId?(): unknown
}

interface ProviderOptions<TConnection extends object> {
  registry: ConnectionRegistry<TConnection>
  pageUrl?: string
  now?: () => number
}

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object'

const native = (value: unknown): value is NativeConnection => {
  if (
    !object(value) ||
    !object(value._stream) ||
    !object(value._methodInvokers) ||
    !object(value._subscriptions)
  )
    return false
  const stream = value._stream
  return (
    ['apply', 'subscribe', 'status'].every(
      key => typeof value[key] === 'function',
    ) &&
    ['send', 'on'].every(key => typeof stream[key] === 'function') &&
    object(stream.eventCallbacks)
  )
}

const endpoint = (connection: NativeConnection): string | undefined => {
  const raw = connection._stream.rawUrl
  if (typeof raw !== 'string' || raw.length === 0) return undefined
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw
  try {
    const url = new URL(raw)
    if (
      ['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return raw
  } catch {
    /* Unsupported endpoints fall back to the registry display name. */
  }
  return undefined
}

const observeAuthentication = (
  connection: NativeConnection,
  observedAt: number,
): AuthenticationObservation => {
  try {
    if (typeof connection.userId === 'function') {
      const id = connection.userId()
      if (typeof id === 'string') {
        return {
          state: 'authenticated',
          userId: id,
          observedAt,
          provenance:
            'Observed userId() on the selected application connection.',
        }
      }
      if (id === null) {
        return {
          state: 'anonymous',
          observedAt,
          provenance:
            'Observed userId() on the selected application connection.',
        }
      }
    }
  } catch {
    /* Fall back to unknown authentication observation when userId() throws. */
  }
  return {
    state: 'unknown',
    observedAt,
    provenance: 'Authentication is not exposed for this selected connection.',
  }
}

/**
 * Resolves live application connection capabilities from the shared registry.
 */
export const createNativeProvider = <TConnection extends object>({
  registry,
  pageUrl,
  now = Date.now,
}: ProviderOptions<TConnection>) => {
  const endpointLabel = (raw: string): string => {
    if (!pageUrl || !raw.startsWith('/')) return raw
    try {
      const url = new URL(raw, pageUrl)
      url.username = ''
      url.password = ''
      return url.href
    } catch {
      return raw
    }
  }

  const narrow = (
    descriptor: ConnectionDescriptor<TConnection>,
  ): ConnectionDescriptor<NativeConnection> | undefined =>
    native(descriptor.connection)
      ? { ...descriptor, connection: descriptor.connection }
      : undefined

  const resolveTarget = (connectionId: string): ExecutionTarget | undefined => {
    const raw = registry.get(connectionId)
    if (!raw) return undefined
    const descriptor = narrow(raw)
    if (!descriptor) return undefined
    const connection = descriptor.connection
    const selectedEndpoint = endpoint(connection)
    const authentication = observeAuthentication(connection, now())

    return {
      connection,
      endpointLabel: selectedEndpoint
        ? endpointLabel(selectedEndpoint)
        : descriptor.displayName,
      authentication,
      sourceCurrent: () => {
        try {
          return (
            registry.get(connectionId)?.connection === raw.connection &&
            connection.status().connected &&
            endpoint(connection) === selectedEndpoint
          )
        } catch {
          return false
        }
      },
    }
  }

  return { resolveTarget }
}
