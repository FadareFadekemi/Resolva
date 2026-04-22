import { useEffect, useState } from 'react'
import { Plus, Search, Filter, Trash2, ChevronDown } from 'lucide-react'
import TicketDetailPanel from '../components/TicketDetailPanel'
import SubmitTicketModal from '../components/SubmitTicketModal'
import { SkeletonTable } from '../components/SkeletonLoader'
import { toast } from '../components/Toaster'
import { api } from '../lib/api'

const PRIORITY_COLORS = {
  critical: 'bg-red-500/15 text-red-400',
  high: 'bg-orange-500/15 text-orange-400',
  medium: 'bg-amber-500/15 text-amber-400',
  low: 'bg-gray-500/15 text-gray-400',
}

const STATUS_COLORS = {
  open: 'bg-blue-500/15 text-blue-400',
  in_progress: 'bg-amber-500/15 text-amber-400',
  resolved: 'bg-green-500/15 text-green-400',
  escalated: 'bg-red-500/15 text-red-400',
}

export default function Tickets() {
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [selectedTicketId, setSelectedTicketId] = useState(null)
  const [agentStatuses, setAgentStatuses] = useState({})
  const [isStreaming, setIsStreaming] = useState(false)
  const [showModal, setShowModal] = useState(false)

  const fetchTickets = () => {
    const params = new URLSearchParams()
    if (filterStatus) params.set('status', filterStatus)
    if (filterPriority) params.set('priority', filterPriority)
    if (filterCategory) params.set('category', filterCategory)
    setLoading(true)
    api.get(`/tickets?${params}`)
      .then(d => { setTickets(d); setLoading(false) })
      .catch(() => setLoading(false))
  }

  useEffect(() => { fetchTickets() }, [filterStatus, filterPriority, filterCategory])

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    if (!confirm('Delete this ticket?')) return
    await api.del(`/tickets/${id}`)
    toast('Ticket deleted')
    fetchTickets()
    if (selectedTicketId === id) setSelectedTicketId(null)
  }

  const filtered = tickets.filter(t =>
    !search ||
    t.subject?.toLowerCase().includes(search.toLowerCase()) ||
    t.customers?.name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="max-w-screen-2xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Tickets</h1>
          <p className="text-sm text-gray-500 mt-0.5">{filtered.length} tickets</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors"
        >
          <Plus size={16} />
          Submit New Ticket
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tickets..."
            className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600"
          />
        </div>
        {[
          { value: filterStatus, setter: setFilterStatus, placeholder: 'Status', options: ['open', 'in_progress', 'resolved', 'escalated'] },
          { value: filterPriority, setter: setFilterPriority, placeholder: 'Priority', options: ['critical', 'high', 'medium', 'low'] },
          { value: filterCategory, setter: setFilterCategory, placeholder: 'Category', options: ['billing', 'technical', 'account', 'feature_request', 'other'] },
        ].map(({ value, setter, placeholder, options }) => (
          <div key={placeholder} className="relative">
            <select
              value={value}
              onChange={e => setter(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl pl-3 pr-8 py-2 text-sm text-gray-300 outline-none focus:border-brand-500 appearance-none"
            >
              <option value="" className="bg-gray-900">{placeholder}</option>
              {options.map(o => <option key={o} value={o} className="bg-gray-900">{o}</option>)}
            </select>
            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-white/5 bg-white/[0.02] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                {['ID', 'Customer', 'Subject', 'Category', 'Priority', 'Score', 'Status', 'Source', 'Created', ''].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            {loading ? (
              <SkeletonTable rows={8} />
            ) : (
              <tbody>
                {filtered.map(t => (
                  <tr
                    key={t.id}
                    onClick={() => { setSelectedTicketId(t.id); setAgentStatuses({}); setIsStreaming(false) }}
                    className={`border-b border-white/5 hover:bg-white/[0.03] cursor-pointer transition-colors ${selectedTicketId === t.id ? 'bg-brand-500/5' : ''}`}
                  >
                    <td className="px-4 py-3 text-xs text-gray-500 font-mono">{t.id.slice(0, 8)}…</td>
                    <td className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap">{t.customers?.name || '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-300 max-w-[180px]">
                      <p className="truncate">{t.subject}</p>
                    </td>
                    <td className="px-4 py-3">
                      {t.category && <span className="text-xs px-2 py-0.5 rounded bg-brand-500/10 text-brand-400">{t.category}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {t.priority && <span className={`text-xs px-2 py-0.5 rounded ${PRIORITY_COLORS[t.priority] || ''}`}>{t.priority}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{t.priority_score ?? '—'}</td>
                    <td className="px-4 py-3">
                      {t.status && <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[t.status] || ''}`}>{t.status}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{t.source || 'dashboard'}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{new Date(t.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={e => handleDelete(e, t.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/10 text-gray-600 hover:text-red-400 transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-16 text-center text-gray-600">
                      <Ticket size={32} className="mx-auto mb-3 opacity-30" />
                      <p>No tickets found</p>
                    </td>
                  </tr>
                )}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {selectedTicketId && (
        <>
          <div className="fixed inset-0 bg-black/30 z-20" onClick={() => setSelectedTicketId(null)} />
          <TicketDetailPanel
            ticketId={selectedTicketId}
            agentStatuses={agentStatuses}
            isStreaming={isStreaming}
            onClose={() => setSelectedTicketId(null)}
            onStatusChange={(id, status) => setTickets(prev => prev.map(t => t.id === id ? { ...t, status } : t))}
          />
        </>
      )}

      {showModal && (
        <SubmitTicketModal
          onClose={() => setShowModal(false)}
          onTicketCreated={fetchTickets}
        />
      )}
    </div>
  )
}
