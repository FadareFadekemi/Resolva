import { useEffect, useState } from 'react'
import { X, User, Brain, Tag, AlertTriangle, CheckCircle, Clock, MessageSquare } from 'lucide-react'
import AgentPipeline from './AgentPipeline'
import { toast } from './Toaster'
import { api } from '../lib/api'

const PRIORITY_COLORS = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/20',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/20',
  medium: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
  low: 'bg-gray-500/15 text-gray-400 border-gray-500/20',
}

const STATUS_COLORS = {
  open: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
  in_progress: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
  resolved: 'bg-green-500/15 text-green-400 border-green-500/20',
  escalated: 'bg-red-500/15 text-red-400 border-red-500/20',
}

const PLAN_COLORS = {
  free: 'bg-gray-500/15 text-gray-400 border-gray-500/20',
  pro: 'bg-brand-500/15 text-brand-400 border-brand-500/20',
  enterprise: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/20',
}

function Badge({ label, colorClass }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${colorClass}`}>
      {label}
    </span>
  )
}

export default function TicketDetailPanel({ ticketId, agentStatuses, isStreaming, onClose, onStatusChange }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!ticketId) return
    setLoading(true)
    api.get(`/tickets/${ticketId}`)
      .then(d => {
        setData(d)
        setStatus(d.ticket?.status || '')
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [ticketId])

  // Refresh after streaming completes
  useEffect(() => {
    if (!isStreaming && ticketId && data) {
      api.get(`/tickets/${ticketId}`)
        .then(d => {
          setData(d)
          setStatus(d.ticket?.status || '')
        })
    }
  }, [isStreaming])

  const handleStatusChange = async (newStatus) => {
    setStatus(newStatus)
    await api.patch(`/tickets/${ticketId}/status`, { status: newStatus })
    toast('Status updated')
    if (onStatusChange) onStatusChange(ticketId, newStatus)
  }

  const ticket = data?.ticket
  const interactions = data?.interactions || []
  const customer = ticket?.customers

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-[480px] bg-[#0d0d14] border-l border-white/5 z-30 flex flex-col shadow-2xl animate-slide-in">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 shrink-0">
        <h2 className="font-semibold text-white">Ticket Details</h2>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-colors">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-20 bg-white/5 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : ticket ? (
          <>
            {/* Customer card */}
            {customer && (
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 space-y-2">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center">
                    <User size={14} className="text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{customer.name}</p>
                    <p className="text-xs text-gray-500">{customer.email}</p>
                  </div>
                  <div className="ml-auto">
                    <Badge label={customer.plan} colorClass={PLAN_COLORS[customer.plan] || PLAN_COLORS.free} />
                  </div>
                </div>
                {customer.company && (
                  <p className="text-xs text-gray-500">Company: {customer.company}</p>
                )}
              </div>
            )}

            {/* Ticket info */}
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 space-y-3">
              <h3 className="text-sm font-semibold text-white">{ticket.subject}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{ticket.body}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {ticket.category && <Badge label={ticket.category} colorClass="bg-brand-500/15 text-brand-400 border-brand-500/20" />}
                {ticket.priority && <Badge label={ticket.priority} colorClass={PRIORITY_COLORS[ticket.priority] || ''} />}
                {ticket.priority_score != null && (
                  <Badge label={`Score: ${ticket.priority_score}`} colorClass="bg-gray-500/15 text-gray-400 border-gray-500/20" />
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Tag size={13} className="text-gray-600" />
                <select
                  value={status}
                  onChange={e => handleStatusChange(e.target.value)}
                  className="text-xs bg-transparent text-gray-300 border-0 outline-none cursor-pointer"
                >
                  {['open', 'in_progress', 'resolved', 'escalated'].map(s => (
                    <option key={s} value={s} className="bg-gray-900">{s.replace('_', ' ')}</option>
                  ))}
                </select>
                <Badge label={status} colorClass={STATUS_COLORS[status] || ''} />
              </div>
            </div>

            {/* Agent pipeline */}
            {(Object.keys(agentStatuses).length > 0 || isStreaming) && (
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Agent Pipeline</h4>
                <AgentPipeline agentStatuses={agentStatuses} isStreaming={isStreaming} />
              </div>
            )}

            {/* Resolution / Escalation */}
            {ticket.resolution && (
              <div className={`rounded-xl border p-4 ${ticket.status === 'escalated' ? 'border-red-500/20 bg-red-500/5' : 'border-green-500/20 bg-green-500/5'}`}>
                <div className="flex items-center gap-2 mb-2">
                  {ticket.status === 'escalated' ? (
                    <AlertTriangle size={15} className="text-red-400" />
                  ) : (
                    <CheckCircle size={15} className="text-green-400" />
                  )}
                  <h4 className="text-xs font-semibold text-gray-300 uppercase tracking-wider">
                    {ticket.status === 'escalated' ? 'Escalated' : 'AI Resolution'}
                  </h4>
                </div>
                <p className="text-sm text-gray-300 leading-relaxed">{ticket.resolution}</p>
                {ticket.escalation_reason && (
                  <p className="text-xs text-red-400 mt-2">Reason: {ticket.escalation_reason}</p>
                )}
                {ticket.assigned_to && (
                  <p className="text-xs text-gray-500 mt-1">Assigned to: {ticket.assigned_to.replace('_', ' ')}</p>
                )}
              </div>
            )}

            {/* Interactions */}
            {interactions.length > 0 && (
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare size={13} className="text-gray-500" />
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Interactions</h4>
                </div>
                <div className="space-y-3">
                  {interactions.map(i => (
                    <div key={i.id} className={`flex gap-2 ${i.role === 'customer' ? '' : 'flex-row-reverse'}`}>
                      <div className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${
                        i.role === 'customer' ? 'bg-gray-700 text-gray-300' : i.role === 'agent' ? 'bg-brand-600 text-white' : 'bg-gray-800 text-gray-500'
                      }`}>
                        {i.role === 'customer' ? 'C' : i.role === 'agent' ? 'A' : 'S'}
                      </div>
                      <div className={`flex-1 rounded-xl px-3 py-2 text-sm ${
                        i.role === 'customer' ? 'bg-white/5 text-gray-300' : 'bg-brand-500/10 text-gray-200'
                      }`}>
                        {i.content}
                        <p className="text-xs text-gray-600 mt-1">
                          {new Date(i.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-gray-500 text-sm">Ticket not found.</p>
        )}
      </div>
    </div>
  )
}
