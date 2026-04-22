import { useState, useEffect } from 'react'
import { X, Send, ChevronDown } from 'lucide-react'
import AgentPipeline from './AgentPipeline'
import { toast } from './Toaster'
import { api } from '../lib/api'

export default function SubmitTicketModal({ onClose, onTicketCreated }) {
  const [customers, setCustomers] = useState([])
  const [customerId, setCustomerId] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [agentStatuses, setAgentStatuses] = useState({})
  const [isStreaming, setIsStreaming] = useState(false)
  const [done, setDone] = useState(false)
  const [finalTicket, setFinalTicket] = useState(null)

  useEffect(() => {
    api.get('/customers').then(setCustomers).catch(() => {})
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!customerId || !subject || !body) {
      toast('Please fill in all fields', 'error')
      return
    }
    setLoading(true)
    setAgentStatuses({})
    setIsStreaming(true)
    setDone(false)
    setFinalTicket(null)

    try {
      const response = await api.stream('/tickets/submit', { customer_id: customerId, subject, body })

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done: streamDone, value } = await reader.read()
        if (streamDone) break

        const text = decoder.decode(value)
        const lines = text.split('\n')
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              if (data.agent) {
                setAgentStatuses(prev => ({ ...prev, [data.agent]: data }))
              }
              if (data.status === 'done') {
                setDone(true)
                setFinalTicket(data.ticket)
                setIsStreaming(false)
                toast(
                  data.ticket?.status === 'escalated'
                    ? 'Ticket escalated to human agent'
                    : 'Ticket resolved by AI',
                  data.ticket?.status === 'escalated' ? 'info' : 'success'
                )
                if (onTicketCreated) onTicketCreated()
              }
            } catch {}
          }
        }
      }
    } catch (err) {
      toast('Failed to submit ticket', 'error')
      setIsStreaming(false)
    }
    setLoading(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-[#0d0d14] rounded-2xl border border-white/10 shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-semibold text-white">Submit New Ticket</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!done ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Customer select */}
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Customer</label>
                <div className="relative">
                  <select
                    value={customerId}
                    onChange={e => setCustomerId(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-brand-500 appearance-none"
                  >
                    <option value="" className="bg-gray-900">Select a customer...</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id} className="bg-gray-900">
                        {c.name} ({c.email}) — {c.plan}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Brief description of the issue"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600"
                />
              </div>

              {/* Body */}
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Message</label>
                <textarea
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  placeholder="Detailed description of the problem..."
                  rows={4}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600 resize-none"
                />
              </div>

              {/* Pipeline progress */}
              {isStreaming && (
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                  <p className="text-xs text-gray-500 mb-3 uppercase tracking-wider font-medium">Agent Pipeline</p>
                  <AgentPipeline agentStatuses={agentStatuses} isStreaming={isStreaming} />
                </div>
              )}

              <button
                type="submit"
                disabled={loading || isStreaming}
                className="w-full flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2.5 rounded-xl text-sm font-medium transition-colors"
              >
                <Send size={14} />
                {isStreaming ? 'Processing...' : 'Submit to Agent'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <AgentPipeline agentStatuses={agentStatuses} isStreaming={false} />
              {finalTicket && (
                <div className={`rounded-xl border p-4 ${finalTicket.status === 'escalated' ? 'border-red-500/20 bg-red-500/5' : 'border-green-500/20 bg-green-500/5'}`}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2 text-gray-400">
                    {finalTicket.status === 'escalated' ? 'Escalated' : 'Resolved'}
                  </p>
                  <p className="text-sm text-gray-300">{finalTicket.resolution || finalTicket.escalation_reason}</p>
                </div>
              )}
              <button onClick={onClose} className="w-full bg-white/5 hover:bg-white/10 text-gray-300 py-2.5 rounded-xl text-sm font-medium transition-colors">
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
