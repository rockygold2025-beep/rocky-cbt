import { AlertCircle, CheckCircle2, LoaderCircle } from 'lucide-react'

export function Notice({ type = 'error', children }) {
  if (!children) return null
  const Icon = type === 'success' ? CheckCircle2 : AlertCircle
  return <div className={`notice ${type}`} role="status"><Icon size={17} /><span>{children}</span></div>
}
export function Spinner({ label = 'Loading…' }) {
  return <div className="spinner-wrap"><LoaderCircle className="spin" size={24} /><span>{label}</span></div>
}
export function EmptyState({ title, text, action }) {
  return <div className="empty-state"><div className="empty-icon">◇</div><h3>{title}</h3><p>{text}</p>{action}</div>
}
export function StatCard({ label, value, detail, icon: Icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top"><span>{label}</span>{Icon && <span className="stat-icon"><Icon size={18} /></span>}</div>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  )
}