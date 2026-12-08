import React from 'react'
import { observer } from 'mobx-react-lite'
import { usePanelStore } from '@/Stores/PanelStore'
import { Hideable } from '@/Utils/Hideable'
import { RequestEditor } from './RequestEditor'
import { RunResults } from './RunResults'
import { Catalog } from './Catalog'
import styles from './Playground.module.css'

const PLAYGROUND_GUIDE_URL =
  'https://github.com/leonardoventurini/meteor-devtools-evolved/blob/main/docs/ddp-playground.md#quick-start'

export const Playground = observer(({ isVisible }: { isVisible: boolean }) => {
  const panel = usePanelStore()
  const store = panel.playgroundStore
  const activeRuns = store.runs.filter(run => !run.finished).length

  return (
    <Hideable isVisible={isVisible}>
      <div className={`mde-content ${styles.root}`}>
        <div className={styles.workspaceHeader}>
          <h1>DDP Playground</h1>
          <a
            href={PLAYGROUND_GUIDE_URL}
            target='_blank'
            rel='noopener noreferrer'
          >
            Open Playground guide
          </a>
        </div>
        {activeRuns > 0 && (
          <div className={styles.actions}>
            <span role='status'>
              {activeRuns} active {activeRuns === 1 ? 'run' : 'runs'}
            </span>
            <button onClick={store.stopAll}>
              Stop all playground operations
            </button>
          </div>
        )}
        {store.error && (
          <p className={styles.error} role='alert'>
            {store.error}
          </p>
        )}
        {store.notice && (
          <p className={styles.notice} role='status'>
            {store.notice}
          </p>
        )}
        <div className={styles.runLayout}>
          <RequestEditor
            store={store}
            onSelectConnection={connectionId =>
              panel.setActiveConnectionId(connectionId)
            }
          />
          <RunResults store={store} />
        </div>
        <div className={styles.secondaryTools}>
          <details>
            <summary>Browse observed endpoints</summary>
            <Catalog store={store} />
          </details>
        </div>
      </div>
    </Hideable>
  )
})
