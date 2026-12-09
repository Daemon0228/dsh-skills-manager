import { useEffect, useState } from 'react'
import { describeSkill, errorMessage, searchSkills, type CatalogSkill, type ManagedSkill } from './api'
import { InstallButton } from './InstallButton'
import { styles } from './styles'

const MIN_QUERY_LENGTH = 2
const DEBOUNCE_MS = 300

type SearchState =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ok'; query: string; skills: CatalogSkill[] }
  | { state: 'error'; message: string }

export function SearchView({ managed, onInstalled }: { managed: ManagedSkill[]; onInstalled: () => void }) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<SearchState>({ state: 'idle' })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const q = query.trim()
    if (q.length < MIN_QUERY_LENGTH) {
      setResult({ state: 'idle' })
      return
    }
    // Show loading at once so results for the previous query never sit next to the new one.
    setResult({ state: 'loading' })
    let cancelled = false
    const timer = setTimeout(() => {
      searchSkills(q)
        .then(skills => !cancelled && setResult({ state: 'ok', query: q, skills }))
        .catch((error: unknown) => !cancelled && setResult({ state: 'error', message: errorMessage(error) }))
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, retryCount])

  return (
    <div style={styles.column}>
      <input
        style={styles.input}
        type="search"
        placeholder="搜索 Skills.sh 技能，至少 2 个字符"
        value={query}
        onChange={event => setQuery(event.target.value)}
      />
      {result.state === 'idle' && <div style={styles.muted}>输入关键词开始搜索。</div>}
      {result.state === 'loading' && <div style={styles.muted}>正在搜索…</div>}
      {result.state === 'error' && (
        <div role="alert" style={styles.error}>
          <span>搜索失败：{result.message}</span>
          <button style={styles.button} onClick={() => setRetryCount(n => n + 1)}>重试</button>
        </div>
      )}
      {result.state === 'ok' && result.skills.length === 0 && (
        <div style={styles.muted}>没有找到与「{result.query}」相关的技能。</div>
      )}
      {result.state === 'ok' && result.skills.length > 0 && (
        <ul style={styles.list}>
          {result.skills.map(skill => (
            <SkillCard
              key={`${skill.source}/${skill.skillId}`}
              skill={skill}
              installed={managed.find(m => m.source === skill.source && m.skillId === skill.skillId)}
              onInstalled={onInstalled}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function SkillCard({ skill, installed, onInstalled }: { skill: CatalogSkill; installed: ManagedSkill | undefined; onInstalled: () => void }) {
  return (
    <li style={styles.card}>
      <div style={styles.cardHeader}>
        <span style={styles.name}>{skill.name}</span>
        <span style={styles.meta}>{skill.source}</span>
        <span style={styles.meta}>{skill.installs.toLocaleString('zh-CN')} 次安装</span>
      </div>
      <Description source={skill.source} skillId={skill.skillId} />
      <a style={styles.link} href={skill.pageUrl} target="_blank" rel="noreferrer noopener">在 Skills.sh 查看</a>
      <InstallButton skill={skill} installed={installed} onInstalled={onInstalled} />
    </li>
  )
}

function Description({ source, skillId }: { source: string; skillId: string }) {
  const [text, setText] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    describeSkill(source, skillId)
      .then(description => !cancelled && setText(description))
      .catch(() => !cancelled && setText(null))
    return () => {
      cancelled = true
    }
  }, [source, skillId])

  if (text === undefined) return <div style={styles.muted}>简介加载中…</div>
  if (text === null) return <div style={styles.muted}>简介暂不可用</div>
  return <div style={styles.description}>{text}</div>
}
