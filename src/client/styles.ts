import type { CSSProperties } from 'react'

const border = '1px solid rgba(128,128,128,0.3)'

const tab: CSSProperties = {
  padding: '4px 12px',
  fontSize: 13,
  border: 'none',
  borderBottom: '2px solid transparent',
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
  opacity: 0.7,
}

export const styles: Record<string, CSSProperties> = {
  column: { display: 'flex', flexDirection: 'column', gap: 12 },
  muted: { fontSize: 13, opacity: 0.7 },
  error: { fontSize: 13, color: '#d4380d', display: 'flex', gap: 8, alignItems: 'center' },
  input: {
    padding: '6px 10px',
    fontSize: 14,
    border,
    borderRadius: 6,
    background: 'transparent',
    color: 'inherit',
    width: '100%',
    boxSizing: 'border-box',
  },
  list: { display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyle: 'none' },
  card: { border, borderRadius: 8, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 },
  cardHeader: { display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  name: { fontSize: 14, fontWeight: 600 },
  meta: { fontSize: 12, opacity: 0.65 },
  description: { fontSize: 13, opacity: 0.85 },
  link: { fontSize: 12, color: 'inherit', opacity: 0.8 },
  tabs: { display: 'flex', gap: 4, borderBottom: border },
  tab,
  tabActive: { ...tab, borderBottomColor: 'currentColor', opacity: 1, fontWeight: 600 },
  actions: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  badge: { fontSize: 12, padding: '1px 6px', borderRadius: 4, border, opacity: 0.8 },
  badgeAttention: { fontSize: 12, padding: '1px 6px', borderRadius: 4, border: '1px solid #d48806', color: '#d48806' },
  warning: { color: '#d4380d', fontWeight: 600 },
  button: {
    padding: '3px 10px',
    fontSize: 12,
    border,
    borderRadius: 4,
    background: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
  },
}
