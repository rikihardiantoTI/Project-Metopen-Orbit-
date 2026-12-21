export function Skeleton({ className = '' }) {
  return <span className={`skeleton ${className}`} aria-hidden="true" />
}

export function DashboardSkeleton() {
  return (
    <div className="bento-grid" role="status" aria-label="Memuat ringkasan analitik">
      <div className="panel kpi-panel skeleton-panel"><Skeleton className="sk-label" /><Skeleton className="sk-value" /><Skeleton className="sk-meter" /><Skeleton className="sk-note" /></div>
      <div className="panel responses-panel skeleton-panel"><Skeleton className="sk-label" /><Skeleton className="sk-value" /><div className="sk-donut-row"><Skeleton className="sk-donut" /><div><Skeleton className="sk-line" /><Skeleton className="sk-line" /><Skeleton className="sk-line" /></div></div></div>
      <div className="panel trend-panel skeleton-panel"><Skeleton className="sk-label" /><Skeleton className="sk-chart" /></div>
      <div className="panel topics-panel skeleton-panel"><Skeleton className="sk-label" />{[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="sk-row" />)}</div>
      <div className="panel insight-panel skeleton-panel"><Skeleton className="sk-label" /><Skeleton className="sk-title" /><Skeleton className="sk-line wide" /><Skeleton className="sk-line" /></div>
    </div>
  )
}
