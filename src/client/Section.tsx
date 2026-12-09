import { useEffect, useState } from 'react'
import { getStatus, type Status } from './api'

type Load<T> = { state: 'loading' } | { state: 'ok'; value: T } | { state: 'error'; message: string }

export function Section() {
  const [status, setStatus] = useState<Load<Status>>({ state: 'loading' })

  useEffect(() => {
    getStatus()
      .then(value => setStatus({ state: 'ok', value }))
      .catch((error: unknown) => setStatus({ state: 'error', message: String(error) }))
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>技能管理</h2>
      {status.state === 'loading' && <div>加载中…</div>}
      {status.state === 'error' && <div role="alert">无法连接插件后端：{status.message}</div>}
      {status.state === 'ok' && (
        <div style={{ fontSize: 13, opacity: 0.8 }}>
          技能目录：<code>{status.value.skillsRoot}</code>
        </div>
      )}
    </div>
  )
}
