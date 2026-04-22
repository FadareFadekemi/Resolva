import { useEffect, useState } from 'react'
import { X, Brain, Ticket, TrendingUp } from 'lucide-react'
import { api } from '../lib/api'

const PRIORITY_COLORS = {
  critical: 'bg-red-500/15 text-red-400',
  high: 'bg-orange-500/15 text-orange-400',
  medium: 'bg-amber-500/15 text-amber-400',
  low: 'bg-gray-500/15 text-gray-400',
}

const STATUS_COLORS = {
  open: 'text-blue-400',
  in_progress: 'text-amber-400',
  resolved: 'text-green-400',
  escalated: 'text-red-400',
}

const PLAN_COLORS = {
  free: 'bg-gray-500/15 text-gray-400 border-gray-500/20',
  pro: 'bg-brand-500/15 text-brand-400 border-brand-500/20',
  enterprise: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/20',
}

export default function CustomerPanel({ customerId, onClose }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!customerId) return
    setLoading(true)
    api.get(`/customers/${customerId}`)
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [customerId])

  const customer = data?.customer
  const memory = data?.memory
  const tickets = data?.tickets || []

  const resolved = tickets.filter(t => t.status === 'resolved').length
  const resolutionRate = tickets.length ? Math.round((resolved / tickets.length) * 100) : 0
  const avgScore = tickets.length
    ? Math.round(tickets.reduce((a, t) => a + (t.priority_score || 0), 0) / tickets.length)
    : 0

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-[480px] bg-[#0d0d14] border-l border-white/5 z-30 flex flex-col shadow-2xl animate-slide-in">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 shrink-0">
        <h2 className="font-semibold text-white">Customer Details</h2>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-colors">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-white/5 rounded-xl animate-pulse" />)}
          </div>
        ) : customer ? (
          <>
            {/* Customer details */}
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-semibold">{customer.name}</h3>
                  <p className="text-sm text-gray-500">{customer.email}</p>
                  {customer.company && <p className="text-xs text-gray-600 mt-0.5">{customer.company}</p>}
                </div>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${PLAN_COLORS[customer.plan] || PLAN_COLORS.free}`}>
                  {customer.plan}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/5">
                <div className="text-center">
                  <p className="text-lg font-bold text-white">{tickets.length}</p>
                  <p className="text-xs text-gray-500">Tickets</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-green-400">{resolutionRate}%</p>
                  <p className="text-xs text-gray-500">Resolution</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-brand-400">{avgScore}</p>
                  <p className="text-xs text-gray-500">Avg Score</p>
                </div>
              </div>
            </div>

            {/* Memory */}
            {memory && (
              <div className="rounded-xl border border-brand-500/15 bg-brand-500/5 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Brain size={14} className="text-brand-400" />
                  <h4 className="text-xs font-semibold text-brand-300 uppercase tracking-wider">AI Memory</h4>
                  {memory.last_updated && (
                    <span className="ml-auto text-xs text-gray-600">
                      Updated {new Date(memory.last_updated).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-300 leading-relaxed">{memory.summary}</p>
              </div>
            )}

            {/* Ticket history */}
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
              <div className="flex items-center gap-2 mb-3">
                <Ticket size={13} className="text-gray-500" />
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Ticket History</h4>
              </div>
              {tickets.length === 0 ? (
                <p className="text-sm text-gray-600">No tickets yet</p>
              ) : (
                <div className="space-y-2">
                  {tickets.map(t => (
                    <div key={t.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors">
                      <div className={`w-1.5 h-1.5 rounded-full mt-2 shrink-0 ${
                        t.status === 'resolved' ? 'bg-green-400' : t.status === 'escalated' ? 'bg-red-400' : 'bg-blue-400'
                      }`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-300 truncate">{t.subject}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`text-xs ${STATUS_COLORS[t.status] || 'text-gray-500'}`}>{t.status}</span>
                          {t.priority && (
                            <span className={`text-xs px-1.5 rounded ${PRIORITY_COLORS[t.priority] || ''}`}>{t.priority}</span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-gray-600 shrink-0">{new Date(t.created_at).toLocaleDateString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-gray-500 text-sm">Customer not found.</p>
        )}
      </div>
    </div>
  )
}
