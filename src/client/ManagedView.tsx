import { useState } from 'react'
import { ApiError, checkUpdates, errorMessage, uninstallSkill, updateSkill, type ManagedSkill, type UpdateCheck } from './api'
import { ConfirmDialog } from './ConfirmDialog'
import { styles } from './styles'

type CheckState =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'done'; checks: Map<string, UpdateCheck> }
  | { state: 'error'; message: string }

/** The 已安装 view: every Managed Skill with its Source, install time and Skills.sh page, plus update checks. */
export function ManagedView({ skills, onChanged }: { skills: ManagedSkill[]; onChanged: () => void }) {
  const [check, setCheck] = useState<CheckState>({ state: 'idle' })

  function runCheck() {
    setCheck({ state: 'checking' })
    checkUpdates()
      .then(checks => setCheck({ state: 'done', checks: new Map(checks.map(c => [c.name, c])) }))
      .catch((error: unknown) => setCheck({ state: 'error', message: errorMessage(error) }))
  }

  /** After an update the skill is up to date with no Local Modification, so record that without a new check. */
  function markUpdated(name: string) {
    if (check.state === 'done') {
      const checks = new Map(check.checks)
      checks.set(name, { name, status: 'up-to-date', localModification: false })
      setCheck({ state: 'done', checks })
    }
    onChanged()
  }

  if (skills.length === 0) return <div style={styles.muted}>还没有通过本插件安装的技能。在「搜索」里找到技能后点「安装」。</div>
  return (
    <div style={styles.column}>
      <div style={styles.actions}>
        <button style={styles.button} disabled={check.state === 'checking'} onClick={runCheck}>
          {check.state === 'checking' ? '正在检查…' : '检查更新'}
        </button>
        {check.state === 'error' && (
          <span role="alert" style={styles.error}>检查更新失败：{check.message}</span>
        )}
      </div>
      <ul style={styles.list}>
        {skills.map(skill => (
          <ManagedCard
            key={skill.name}
            skill={skill}
            check={check.state === 'done' ? check.checks.get(skill.name) : undefined}
            onUpdated={() => markUpdated(skill.name)}
            onUninstalled={onChanged}
            onRetryCheck={runCheck}
          />
        ))}
      </ul>
    </div>
  )
}

type ActionState =
  | { state: 'idle' }
  | { state: 'confirm'; busy: boolean }
  | { state: 'error'; message: string }

function ManagedCard({ skill, check, onUpdated, onUninstalled, onRetryCheck }: {
  skill: ManagedSkill
  check: UpdateCheck | undefined
  onUpdated: () => void
  onUninstalled: () => void
  onRetryCheck: () => void
}) {
  const [update, setUpdate] = useState<ActionState>({ state: 'idle' })
  const [removal, setRemoval] = useState<ActionState>({ state: 'idle' })

  async function confirmUpdate() {
    setUpdate({ state: 'confirm', busy: true })
    try {
      await updateSkill(skill.name, true)
      setUpdate({ state: 'idle' })
      onUpdated()
    } catch (error) {
      const message = error instanceof ApiError && error.code === 'source-gone' ? 'Skills.sh 上已找不到这个技能，已保留当前版本' : errorMessage(error)
      setUpdate({ state: 'error', message })
    }
  }

  async function confirmUninstall() {
    setRemoval({ state: 'confirm', busy: true })
    try {
      await uninstallSkill(skill.name, true)
      // The card disappears once the list refreshes, so there is no state to reset.
      onUninstalled()
    } catch (error) {
      const message = error instanceof ApiError && error.code === 'not-managed' ? '这个技能已不在技能目录里，或已不是本插件管理的技能' : errorMessage(error)
      setRemoval({ state: 'error', message })
      if (error instanceof ApiError && error.code === 'not-managed') onUninstalled()
    }
  }

  return (
    <li style={styles.card}>
      <div style={styles.cardHeader}>
        <span style={styles.name}>{skill.name}</span>
        <span style={styles.meta}>{skill.source}</span>
        {check && <CheckBadge check={check} />}
      </div>
      <div style={styles.meta}>
        安装于 {formatTime(skill.installedAt)}
        {skill.updatedAt !== skill.installedAt && ` · 更新于 ${formatTime(skill.updatedAt)}`}
      </div>
      <a style={styles.link} href={skill.pageUrl} target="_blank" rel="noreferrer noopener">在 Skills.sh 查看</a>
      <div style={styles.actions}>
        {check?.status === 'update-available' && (
          <button style={styles.button} onClick={() => setUpdate({ state: 'confirm', busy: false })}>更新</button>
        )}
        <button style={styles.button} onClick={() => setRemoval({ state: 'confirm', busy: false })}>卸载</button>
        {check?.status === 'error' && (
          <>
            <span role="alert" style={styles.error}>检查失败：{check.message}</span>
            <button style={styles.button} onClick={onRetryCheck}>重试</button>
          </>
        )}
      </div>
      {update.state === 'error' && <div role="alert" style={styles.error}>更新失败：{update.message}</div>}
      {removal.state === 'error' && <div role="alert" style={styles.error}>卸载失败：{removal.message}</div>}
      {removal.state === 'confirm' && (
        <ConfirmDialog
          title={`卸载「${skill.name}」？`}
          confirmLabel="卸载"
          busy={removal.busy}
          onConfirm={() => void confirmUninstall()}
          onCancel={() => setRemoval({ state: 'idle' })}
        >
          <p>将删除技能文件夹「{skill.name}」及其中的所有文件，DSH 之后不会再发现这个技能。</p>
          {check?.localModification && (
            <p style={styles.warning}>这个技能的文件被手动改过，这些改动也会一起删除。</p>
          )}
        </ConfirmDialog>
      )}
      {update.state === 'confirm' && (
        <ConfirmDialog
          title={`更新「${skill.name}」？`}
          confirmLabel="更新"
          busy={update.busy}
          onConfirm={() => void confirmUpdate()}
          onCancel={() => setUpdate({ state: 'idle' })}
        >
          <p>将从 Skills.sh 下载 {skill.source} 的最新版本，替换这个技能文件夹里的所有文件。</p>
          {check?.localModification && (
            <p style={styles.warning}>这个技能的文件被手动改过，更新后这些改动会丢失。</p>
          )}
        </ConfirmDialog>
      )}
    </li>
  )
}

function CheckBadge({ check }: { check: UpdateCheck }) {
  const label = {
    'up-to-date': '已是最新',
    'update-available': '有更新',
    'source-gone': '来源已失效',
    error: '检查失败',
  }[check.status]
  return (
    <>
      <span style={check.status === 'up-to-date' ? styles.badge : styles.badgeAttention}>{label}</span>
      {check.localModification && <span style={styles.badgeAttention}>本地已修改</span>}
    </>
  )
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false })
}
