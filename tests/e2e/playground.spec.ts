import type { Page, Worker } from '@playwright/test'
import { expect, test } from './fixtures'
import { resolveMeteorFixture } from './MeteorFixtures'
import type { RunnerEvent, RunRecord } from '../../src/Playground/RunRecord'

const fixture = resolveMeteorFixture()
interface InspectedRuntime {
  __meteor_devtools_evolved: boolean
  __playgroundCaptured: Array<{ eventType: string; data: RunnerEvent }>
  __meteorDevtoolsFixture: { waitUntilReady(): Promise<unknown> }
  __meteorDevtoolsPlaygroundFixture: { login(label: string): Promise<string> }
  Meteor: {
    connection: {
      _subscriptions: Record<string, { name: string }>
      apply(
        name: string,
        args: unknown[],
        options: { noRetry: true },
        callback: (error: unknown, result?: unknown) => void,
      ): unknown
      subscribe(
        name: string,
        ...args: unknown[]
      ): { subscriptionId: string; stop(): void }
    }
  }
}
interface ExtensionScope {
  chrome: {
    tabs: {
      query(query: {
        active: boolean
        currentWindow: boolean
      }): Promise<Array<{ id?: number }>>
    }
  }
}
const records = (page: Page): Promise<RunRecord[]> =>
  page.evaluate(() =>
    (globalThis as unknown as InspectedRuntime).__playgroundCaptured.flatMap(
      message =>
        message.eventType === 'playground:event' && message.data.kind === 'run'
          ? [message.data.record]
          : [],
    ),
  )
const latest = (page: Page): Promise<RunRecord | undefined> =>
  records(page).then(items => items.at(-1))
const settled = async (page: Page, previousId?: string): Promise<RunRecord> => {
  await expect
    .poll(async () => {
      const run = await latest(page)
      return Boolean(run?.finished && run.request.requestId !== previousId)
    })
    .toBe(true)
  const run = await latest(page)
  if (!run) throw new Error('Expected completed playground run.')
  return run
}

/**
 * Opens the actual packaged panel and supplies only Chrome's inspectedWindow
 * host API. Commands evaluate in the real inspected tab; background ports and
 * content injection run the packaged production code.
 */
const openPanel = async (
  inspected: Page,
  worker: Worker,
  extensionId: string,
): Promise<Page> => {
  await inspected.addInitScript(() => {
    const scope = globalThis as unknown as InspectedRuntime
    scope.__playgroundCaptured = []
    globalThis.addEventListener('message', event => {
      if (
        event.source === globalThis.window &&
        event.data?.source === 'meteor-devtools-evolved'
      )
        scope.__playgroundCaptured.push(event.data)
    })
  })
  await inspected.goto(fixture.url)
  await expect(inspected.getByText(fixture.readinessText)).toBeVisible()
  await inspected.evaluate(() =>
    (
      globalThis as unknown as InspectedRuntime
    ).__meteorDevtoolsFixture.waitUntilReady(),
  )
  await expect
    .poll(() =>
      inspected.evaluate(
        () =>
          (globalThis as unknown as InspectedRuntime).__meteor_devtools_evolved,
      ),
    )
    .toBe(true)
  await inspected.bringToFront()
  const tabId = await worker.evaluate(async () => {
    const tabs = await (
      globalThis as unknown as ExtensionScope
    ).chrome.tabs.query({ active: true, currentWindow: true })
    return tabs[0]?.id
  })
  if (tabId === undefined)
    throw new Error('Inspected browser tab ID unavailable.')
  const panel = await inspected.context().newPage()
  await panel.exposeFunction('__playgroundEvaluate', (source: string) =>
    inspected.evaluate(source),
  )
  await panel.addInitScript(id => {
    const scope = globalThis as unknown as {
      chrome: Record<string, unknown>
      __playgroundEvaluate(source: string): Promise<unknown>
    }
    scope.chrome.devtools = {
      inspectedWindow: {
        tabId: id,
        eval(
          source: string,
          callback?: (value: unknown, exception?: unknown) => void,
        ) {
          void scope
            .__playgroundEvaluate(source)
            .then(value => callback?.(value))
            .catch(() => callback?.(undefined, { isException: true }))
        },
      },
    }
  }, tabId)
  await panel.goto(`chrome-extension://${extensionId}/devtools-panel.html`)
  await panel.getByRole('button', { name: 'Playground', exact: true }).click()
  await expect(
    panel
      .getByRole('status')
      .filter({ hasText: 'Inspected page session ready' }),
  )
    .toBeVisible()
    .catch(async error => {
      const events = await inspected.evaluate(() =>
        (globalThis as unknown as InspectedRuntime).__playgroundCaptured
          .filter(message => message.eventType === 'playground:event')
          .map(message => message.data),
      )
      throw new Error(
        `${error instanceof Error ? error.message : 'Panel handshake failed'}; Playground handshake events: ${JSON.stringify(events)}`,
      )
    })
  await panel
    .getByRole('combobox', { name: 'Target connection', exact: true })
    .selectOption('default')
  return panel
}
const compose = async (
  panel: Page,
  name: string,
  parameters: unknown[] = [],
) => {
  await panel
    .getByRole('combobox', { name: 'Method or publication name', exact: true })
    .fill(name)
  await panel
    .getByRole('textbox', {
      name: 'Parameters (encoded EJSON array)',
      exact: true,
    })
    .fill(JSON.stringify(parameters))
}

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus || page.isClosed()) return
  const run = await latest(page).catch(() => {})
  await info.attach('last-playground-run', {
    body: JSON.stringify(run ?? null, null, 2),
    contentType: 'application/json',
  })
})

test('manual composer dispatches only on Run and correlates selected connections', async ({
  page,
  extensionWorker,
  extensionId,
}) => {
  const panel = await openPanel(page, extensionWorker, extensionId)
  await page.evaluate(() =>
    (
      globalThis as unknown as InspectedRuntime
    ).__meteorDevtoolsPlaygroundFixture.login('Account A'),
  )
  await compose(panel, 'playground.identity')
  expect(await records(page)).toHaveLength(0)
  await panel.getByRole('button', { name: 'Run method', exact: true }).click()
  const first = await settled(page)
  expect(first.request.connectionId).toBe('default')
  expect(first.evidence.data.result).toEqual(
    expect.objectContaining({ userId: 'playground-account-1' }),
  )
  expect(first.method?.writesReflected).toBe(true)
  await expect(panel.getByLabel('Response data', { exact: true })).toBeVisible()
  await expect(panel.getByLabel('Run evidence', { exact: true })).toBeHidden()
  await panel.getByText('Run details', { exact: true }).click()
  await expect(panel.getByLabel('Run evidence', { exact: true })).toBeVisible()
  await panel.getByText('Run details', { exact: true }).click()
  await expect(
    panel.getByRole('combobox', {
      name: 'Method or publication name',
      exact: true,
    }),
  ).toHaveValue('playground.identity')
  const retainedRuns = await records(page)

  expect(new Set(retainedRuns.map(run => run.request.requestId)).size).toBe(1)
  await panel
    .getByRole('combobox', { name: 'Target connection', exact: true })
    .selectOption('connection-1')
  await panel.getByRole('button', { name: 'Run method', exact: true }).click()
  const second = await settled(page, first.request.requestId)
  expect(second.request.connectionId).toBe('connection-1')
  expect(second.evidence.data.result).toEqual(
    expect.objectContaining({ userId: null }),
  )
  expect(second.method?.methodId).toBeDefined()
})

test('shared publication stop leaves an identical application subscription alive', async ({
  page,
  extensionWorker,
  extensionId,
}) => {
  const panel = await openPanel(page, extensionWorker, extensionId)
  const appId = await page.evaluate(
    () =>
      (globalThis as unknown as InspectedRuntime).Meteor.connection.subscribe(
        'fixture.empty',
      ).subscriptionId,
  )
  await panel
    .getByRole('combobox', { name: 'Operation', exact: true })
    .selectOption('subscription')
  await compose(panel, 'fixture.empty')
  await panel
    .getByRole('button', { name: 'Start publication probe', exact: true })
    .click()
  await expect
    .poll(() =>
      latest(page).then(run => ({ phase: run?.phase, reasons: run?.reasons })),
    )
    .toMatchObject({ phase: 'ready' })
    .catch(async () => {
      const run = await latest(page)
      throw new Error(
        `Publication did not become ready: ${JSON.stringify({ phase: run?.phase, reasons: run?.reasons })}`,
      )
    })
  const readyRun = await latest(page)
  const ownId = readyRun?.subscriptionId
  expect(ownId).not.toBe(appId)
  await panel
    .getByRole('button', { name: 'Stop local waiting', exact: true })
    .click()
  await settled(page)
  const ids = await page.evaluate(() =>
    Object.keys(
      (globalThis as unknown as InspectedRuntime).Meteor.connection
        ._subscriptions,
    ),
  )
  expect(ids).toContain(appId)
  expect(ids).not.toContain(ownId)
})

test('readiness timeout stops the probe and navigation never reruns a draft', async ({
  page,
  extensionWorker,
  extensionId,
}) => {
  const panel = await openPanel(page, extensionWorker, extensionId)
  await panel
    .getByRole('combobox', { name: 'Operation', exact: true })
    .selectOption('subscription')
  await panel
    .getByRole('spinbutton', { name: 'Local wait timeout (ms)', exact: true })
    .fill('1000')
  await compose(panel, 'playground.neverReady')
  await panel
    .getByRole('button', { name: 'Start publication probe', exact: true })
    .click()
  const run = await settled(page)
  expect(run.phase).toBe('timed-out')
  const ids = await page.evaluate(() =>
    Object.keys(
      (globalThis as unknown as InspectedRuntime).Meteor.connection
        ._subscriptions,
    ),
  )
  expect(ids).not.toContain(run.subscriptionId)
  await page.reload()
  await page.evaluate(() =>
    (
      globalThis as unknown as InspectedRuntime
    ).__meteorDevtoolsFixture.waitUntilReady(),
  )
  await expect(
    panel
      .getByRole('status')
      .filter({ hasText: 'Inspected page session ready' }),
  ).toBeVisible()
  expect(await records(page)).toHaveLength(0)
  await expect(
    panel.getByRole('button', { name: 'Start publication probe', exact: true }),
  ).toBeDisabled()
})

test('composer preserves EJSON dates, binary data and non-finite values through the server', async ({
  page,
  extensionWorker,
  extensionId,
}) => {
  const panel = await openPanel(page, extensionWorker, extensionId)
  const payload = {
    date: { $date: Date.UTC(2024, 5, 15) },
    binary: {
      $binary: Buffer.from(
        Array.from({ length: 6 }, (_, index) => index),
      ).toString('base64'),
    },
    positiveInfinity: { $InfNaN: 1 },
    negativeInfinity: { $InfNaN: -1 },
    notANumber: { $InfNaN: 0 },
  }
  await compose(panel, 'fixture.echo', [payload])
  await panel.getByRole('button', { name: 'Run method', exact: true }).click()
  const run = await settled(page)
  const expected =
    fixture.id === 'devapp-2.16'
      ? payload
      : expect.objectContaining({ payload })
  expect(run.evidence.data.result).toEqual(expected)
  expect(run.method?.writesReflected).toBe(true)
})

test('duplicate commands and Stop never repeat a dispatched server invocation', async ({
  page,
  extensionWorker,
  extensionId,
}) => {
  const panel = await openPanel(page, extensionWorker, extensionId)
  const key = crypto.randomUUID()
  await compose(panel, 'playground.delayed', [key, 2000])
  await panel.getByRole('button', { name: 'Run method', exact: true }).click()
  await expect
    .poll(() => latest(page).then(run => Boolean(run?.method?.methodId)))
    .toBe(true)
  const invoked = await latest(page)
  if (!invoked) throw new Error('Expected dispatched method.')
  await expect(
    panel.getByRole('button', { name: 'Stop local waiting', exact: true }),
  ).toBeEnabled()
  await page.evaluate(serialized => {
    const scope = globalThis as unknown as {
      __meteor_devtools_evolved_receiveMessage(message: unknown): void
    }
    scope.__meteor_devtools_evolved_receiveMessage({
      source: 'meteor-devtools-evolved',
      eventType: 'playground:command',
      data: JSON.parse(serialized) as unknown,
    })
  }, JSON.stringify(invoked.request))
  await panel
    .getByRole('button', { name: 'Stop local waiting', exact: true })
    .click()
  const stopped = await settled(page)
  expect(stopped.phase).toBe('stopped')
  await expect
    .poll(() => latest(page).then(run => run?.method?.lateEvidence))
    .toBe(true)
  const count = await page.evaluate(
    counterKey =>
      new Promise<unknown>((resolve, reject) => {
        const scope = globalThis as unknown as InspectedRuntime
        scope.Meteor.connection.apply(
          'playground.invocations',
          [counterKey],
          { noRetry: true },
          (error, result) => {
            if (error) reject(error)
            else resolve(result)
          },
        )
      }),
    key,
  )
  expect(count).toBe(1)
  const all = await records(page)
  expect(new Set(all.map(run => run.request.requestId)).size).toBe(1)
})

test('captured and bookmarked Edit actions open passive connection-aware drafts', async ({
  page,
  extensionWorker,
  extensionId,
}) => {
  const panel = await openPanel(page, extensionWorker, extensionId)
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const scope = globalThis as unknown as InspectedRuntime
        scope.Meteor.connection.apply(
          'fixture.echo',
          [{ captured: 'bookmark example' }],
          { noRetry: true },
          error => {
            if (error) reject(error)
            else resolve()
          },
        )
      }),
  )
  await panel.getByRole('button', { name: 'DDP', exact: true }).click()
  await panel
    .getByRole('textbox', { name: 'Search...', exact: true })
    .fill('fixture.echo')
  const captured = panel
    .locator('.group:visible')
    .filter({ hasText: 'fixture.echo' })
    .first()
  await captured.hover()
  await captured
    .getByRole('button', { name: 'Edit in DDP Playground', exact: true })
    .click()
  await expect(
    panel.getByRole('combobox', {
      name: 'Method or publication name',
      exact: true,
    }),
  ).toHaveValue('fixture.echo')
  expect(await records(page)).toHaveLength(0)
  await panel.getByRole('button', { name: 'DDP', exact: true }).click()
  await captured.hover()
  await captured.locator('[data-icon="star-empty"]').click()
  await panel.getByRole('button', { name: 'Bookmarks', exact: true }).click()
  const bookmarked = panel
    .locator('.group:visible')
    .filter({ hasText: 'fixture.echo' })
    .first()
  await bookmarked.hover()
  await bookmarked
    .getByRole('button', { name: 'Edit in DDP Playground', exact: true })
    .click()
  await expect(
    panel.getByRole('textbox', {
      name: 'Parameters (encoded EJSON array)',
      exact: true,
    }),
  ).toHaveValue(/bookmark example/)
  expect(await records(page)).toHaveLength(0)
  await panel.getByRole('button', { name: 'Run method', exact: true }).click()
  const run = await settled(page)
  expect(run.request.connectionId).toBe('default')
  expect(run.evidence.outcome).toBe('success')
})
