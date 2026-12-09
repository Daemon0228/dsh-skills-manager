import type { ManagedSkill } from './api'
import { styles } from './styles'

/** The 已安装 view: every Managed Skill with its Source, install time and Skills.sh page. */
export function ManagedView({ skills }: { skills: ManagedSkill[] }) {
  if (skills.length === 0) return <div style={styles.muted}>还没有通过本插件安装的技能。在「搜索」里找到技能后点「安装」。</div>
  return (
    <ul style={styles.list}>
      {skills.map(skill => (
        <li key={skill.name} style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.name}>{skill.name}</span>
            <span style={styles.meta}>{skill.source}</span>
          </div>
          <div style={styles.meta}>安装于 {formatTime(skill.installedAt)}</div>
          <a style={styles.link} href={skill.pageUrl} target="_blank" rel="noreferrer noopener">在 Skills.sh 查看</a>
        </li>
      ))}
    </ul>
  )
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false })
}
