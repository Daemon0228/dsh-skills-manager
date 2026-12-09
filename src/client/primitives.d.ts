/**
 * The slice of DSH's UI primitives this plugin uses. DSH ships no types for
 * them; props mirror how DSH's own settings plugins call them.
 */
declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType, ReactNode } from 'react'

  export const Modal: ComponentType<{
    open: boolean
    onClose: () => void
    title?: ReactNode
    description?: ReactNode
    closeLabel?: string
    tone?: 'warning' | 'danger'
    footer?: ReactNode
    children?: ReactNode
  }>

  export const Button: ComponentType<{
    variant?: 'primary' | 'outline' | 'danger' | 'ghost'
    disabled?: boolean
    onClick?: () => void
    children?: ReactNode
  }>
}
