import { useEffect, useState } from 'react'
import { getStatus, type Status } from './api'
import { SearchView } from './SearchView'
import { styles } from './styles'

type Load<T> = { state: 'loading' } | { state: 'ok'; value: T } | { state: 'error'; message: string }

export function Section() {
  const [status, setStatus] = useState<Load<Status>>({ state: 'loading' })

  useEffect(() => {
    getStatus()
      .then(value => setStatus({ state: 'ok', value }))
      .catch((error: unknown) => setStatus({ state: 'error', message: error instanceof Error ? error.message : String(error) }))
  }, [])

  return (
    <div style={styles.column}>
      {status.state === 'loading' && <div style={styles.muted}>加载中…</div>}
      {status.state === 'error' && <div role="alert" style={styles.error}>无法连接插件后端：{status.message}</div>}
      {status.state === 'ok' && (
        <div style={styles.muted}>
          技能目录：<code>{status.value.skillsRoot}</code>
        </div>
      )}
      <SearchView />
    </div>
  )
}
