export function SkeletonLine({ className = '' }) {
  return <div className={`h-4 bg-white/5 rounded animate-pulse ${className}`} />
}

export function SkeletonCard({ className = '' }) {
  return (
    <div className={`rounded-xl border border-white/5 bg-white/[0.02] p-5 space-y-3 ${className}`}>
      <SkeletonLine className="w-1/3" />
      <SkeletonLine className="w-2/3" />
      <SkeletonLine className="w-1/2" />
    </div>
  )
}

export function SkeletonRow() {
  return (
    <tr className="border-b border-white/5">
      {[...Array(6)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-white/5 rounded animate-pulse" style={{ width: `${60 + Math.random() * 40}%` }} />
        </td>
      ))}
    </tr>
  )
}

export function SkeletonTable({ rows = 5 }) {
  return (
    <tbody>
      {[...Array(rows)].map((_, i) => <SkeletonRow key={i} />)}
    </tbody>
  )
}
