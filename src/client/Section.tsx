import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { errorMessage, getStatus, listManaged, type ManagedSkill, type Status } from './api'
import { ManagedView } from './ManagedView'
import { SearchView } from './SearchView'
import { styles } from './styles'

type Load<T> = { state: 'loading' } | { state: 'ok'; value: T } | { state: 'error'; message: string }
type Tab = 'search' | 'managed'

export function Section() {
  const [status, setStatus] = useState<Load<Status>>({ state: 'loading' })
  const [managed, setManaged] = useState<Load<ManagedSkill[]>>({ state: 'loading' })
  const [tab, setTab] = useState<Tab>('search')

  const refreshManaged = useCallback(() => {
    listManaged()
      .then(value => setManaged({ state: 'ok', value }))
      .catch((error: unknown) => setManaged({ state: 'error', message: errorMessage(error) }))
  }, [])

  useEffect(() => {
    getStatus()
      .then(value => setStatus({ state: 'ok', value }))
      .catch((error: unknown) => setStatus({ state: 'error', message: errorMessage(error) }))
    refreshManaged()
  }, [refreshManaged])

  const managedSkills = managed.state === 'ok' ? managed.value : []

  return (
    <div style={styles.column}>
      {status.state === 'loading' && <div style={styles.muted}>加载中…</div>}
      {status.state === 'error' && <div role="alert" style={styles.error}>无法连接插件后端：{status.message}</div>}
      {status.state === 'ok' && (
        <div style={styles.muted}>
          技能目录：<code>{status.value.skillsRoot}</code>
        </div>
      )}
      <div role="tablist" style={styles.tabs}>
        <TabButton active={tab === 'search'} onClick={() => setTab('search')}>搜索</TabButton>
        <TabButton active={tab === 'managed'} onClick={() => setTab('managed')}>
          已安装{managed.state === 'ok' ? `（${managedSkills.length}）` : ''}
        </TabButton>
      </div>
      {/* Both views stay mounted so switching tabs keeps the search query and results. */}
      <div hidden={tab !== 'search'}>
        <SearchView managed={managedSkills} onInstalled={refreshManaged} />
      </div>
      <div hidden={tab !== 'managed'}>
        {managed.state === 'loading' && <div style={styles.muted}>加载中…</div>}
        {managed.state === 'error' && (
          <div role="alert" style={styles.error}>
            无法读取已安装的技能：{managed.message}
            <button style={styles.button} onClick={refreshManaged}>重试</button>
          </div>
        )}
        {managed.state === 'ok' && <ManagedView skills={managed.value} onChanged={refreshManaged} />}
      </div>
    </div>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button role="tab" aria-selected={active} style={active ? styles.tabActive : styles.tab} onClick={onClick}>
      {children}
    </button>
  )
}
