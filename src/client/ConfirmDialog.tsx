import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { ReactNode } from 'react'

/** DSH's Modal with 取消 / a confirm action; used before every Overwrite, Update and uninstall. */
export function ConfirmDialog(props: {
  title: string
  children: ReactNode
  confirmLabel: string
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { title, children, confirmLabel, busy, onConfirm, onCancel } = props
  return (
    <Modal
      open
      tone="warning"
      title={title}
      closeLabel="取消"
      onClose={() => !busy && onCancel()}
      footer={
        <>
          <Button variant="outline" disabled={busy} onClick={onCancel}>取消</Button>
          <Button variant="primary" disabled={busy} onClick={onConfirm}>{busy ? '处理中…' : confirmLabel}</Button>
        </>
      }
    >
      {children}
    </Modal>
  )
}
