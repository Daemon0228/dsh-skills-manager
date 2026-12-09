import { useState } from 'react'
import { ApiError, errorMessage, installSkill, type CatalogSkill, type Existing, type ManagedSkill } from './api'
import { ConfirmDialog } from './ConfirmDialog'
import { styles } from './styles'

type InstallState =
  | { state: 'idle' }
  | { state: 'installing' }
  | { state: 'confirm'; existing: Existing; busy: boolean }
  | { state: 'error'; message: string; retryable: boolean }

/**
 * Install one Catalog Skill. The first request never confirms; if the server
 * answers that the folder exists, the dialog names what is there and only
 * then retries with `confirm: true` (ADR 0004).
 */
export function InstallButton({ skill, installed, onInstalled }: {
  skill: CatalogSkill
  /** The Managed Skill this Catalog Skill is already installed as, if any. */
  installed: ManagedSkill | undefined
  onInstalled: (skill: ManagedSkill) => void
}) {
  const [install, setInstall] = useState<InstallState>({ state: 'idle' })

  async function run(confirm: boolean) {
    setInstall(confirm && install.state === 'confirm' ? { ...install, busy: true } : { state: 'installing' })
    try {
      onInstalled(await installSkill(skill.source, skill.skillId, confirm))
      setInstall({ state: 'idle' })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'confirm' && error.existing) {
        setInstall({ state: 'confirm', existing: error.existing, busy: false })
        return
      }
      setInstall({ state: 'error', message: describeFailure(error), retryable: !(error instanceof ApiError && error.code === 'source-gone') })
    }
  }

  return (
    <div style={styles.actions}>
      {installed && install.state !== 'installing' && <span style={styles.badge}>已安装</span>}
      <button style={styles.button} disabled={install.state === 'installing'} onClick={() => void run(false)}>
        {install.state === 'installing' ? '安装中…' : installed ? '重新安装' : '安装'}
      </button>
      {install.state === 'error' && (
        <span role="alert" style={styles.error}>
          安装失败：{install.message}
          {install.retryable && <button style={styles.button} onClick={() => void run(false)}>重试</button>}
        </span>
      )}
      {install.state === 'confirm' && (
        <ConfirmDialog
          title={`覆盖「${install.existing.name}」？`}
          confirmLabel="覆盖"
          busy={install.busy}
          onConfirm={() => void run(true)}
          onCancel={() => setInstall({ state: 'idle' })}
        >
          <p>技能目录里已有同名文件夹「{install.existing.name}」，覆盖后其中所有文件都会被替换。</p>
          <p>现有：{install.existing.source ? `${install.existing.source}（插件安装）` : '手写的技能（不是本插件安装的）'}</p>
          <p>新的：{skill.source}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

function describeFailure(error: unknown): string {
  if (error instanceof ApiError && error.code === 'source-gone') return 'Skills.sh 上已找不到这个技能（来源已失效）'
  return errorMessage(error)
}
