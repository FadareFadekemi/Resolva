import { CheckCircle, Circle, XCircle, Loader2 } from 'lucide-react'

const AGENTS = [
  { key: 'classifier', label: 'Classifier', description: 'Categorising and scoring ticket priority' },
  { key: 'memory', label: 'Memory', description: 'Loading customer history and past tickets' },
  { key: 'kb_search', label: 'KB Search', description: 'Searching knowledge base and web' },
  { key: 'resolution', label: 'Resolution', description: 'Generating AI response' },
  { key: 'memory_update', label: 'Memory Update', description: 'Updating customer profile' },
  { key: 'tracker', label: 'Tracker', description: 'Saving result to database' },
]

export default function AgentPipeline({ agentStatuses = {}, isStreaming = false }) {
  const completedAgents = Object.keys(agentStatuses)
  const currentIndex = completedAgents.length

  return (
    <div className="space-y-2">
      {AGENTS.map((agent, i) => {
        const isDone = agentStatuses[agent.key] !== undefined
        const isActive = !isDone && i === currentIndex && isStreaming
        const isEscalated = isDone && agentStatuses[agent.key]?.result?.escalation_required

        return (
          <div
            key={agent.key}
            className={`flex items-center gap-3 p-3 rounded-lg border transition-all duration-300 ${
              isDone
                ? isEscalated
                  ? 'border-red-500/20 bg-red-500/5'
                  : 'border-green-500/20 bg-green-500/5'
                : isActive
                ? 'border-brand-500/30 bg-brand-500/5'
                : 'border-white/5 bg-white/[0.02]'
            }`}
          >
            <div className="shrink-0">
              {isDone ? (
                isEscalated ? (
                  <XCircle size={18} className="text-red-400" />
                ) : (
                  <CheckCircle size={18} className="text-green-400" />
                )
              ) : isActive ? (
                <Loader2 size={18} className="text-brand-400 animate-spin" />
              ) : (
                <Circle size={18} className="text-gray-600" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-medium ${isDone ? 'text-gray-200' : isActive ? 'text-brand-300' : 'text-gray-500'}`}>
                {agent.label}
              </p>
              <p className="text-xs text-gray-600 truncate">{agent.description}</p>
            </div>
            {isDone && agentStatuses[agent.key]?.result?.category && (
              <span className="text-xs text-gray-400 shrink-0">
                {agentStatuses[agent.key].result.category}
              </span>
            )}
            {isDone && agentStatuses[agent.key]?.result?.priority_score !== undefined && (
              <span className="text-xs text-gray-400 shrink-0">
                {agentStatuses[agent.key].result.priority_score}/100
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
