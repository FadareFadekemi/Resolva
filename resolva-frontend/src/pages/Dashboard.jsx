import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { TrendingUp, TrendingDown, Ticket, Bot, AlertTriangle, Clock, Database, ChevronRight } from 'lucide-react'
import { SkeletonCard, SkeletonTable } from '../components/SkeletonLoader'
import TicketDetailPanel from '../components/TicketDetailPanel'
import { toast } from '../components/Toaster'
import { api } from '../lib/api'

const CATEGORY_COLORS = {
  billing: '#6366f1',
  technical: '#8b5cf6',
  account: '#a78bfa',
  feature_request: '#c4b5fd',
  other: '#4b5563',
}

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

function MetricCard({ icon: Icon, label, value, sub, color = 'text-white', trend }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] p-5 hover:bg-white/[0.04] transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center bg-brand-500/10`}>
          <Icon size={18} className="text-brand-400" />
        </div>
        {trend !== undefined && (
          trend >= 0
            ? <TrendingUp size={14} className="text-green-400" />
            : <TrendingDown size={14} className="text-red-400" />
        )}
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-sm text-gray-500 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-gray-600 mt-1">{sub}</p>}
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [analytics, setAnalytics] = useState(null)
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedTicketId, setSelectedTicketId] = useState(null)
  const [seeding, setSeeding] = useState(false)

  const fetchData = () => {
    setLoading(true)
    Promise.all([
      api.get('/analytics'),
      api.get('/tickets'),
    ])
      .then(([a, t]) => {
        setAnalytics(a)
        setTickets(t)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const handleSeed = async () => {
    setSeeding(true)
    try {
      await api.get('/seed')
      toast('Demo data loaded successfully')
      fetchData()
    } catch {
      toast('Failed to seed data', 'error')
    }
    setSeeding(false)
  }

  const pieData = analytics
    ? Object.entries(analytics.tickets_by_category || {}).map(([name, value]) => ({ name, value }))
    : []

  const recentTickets = tickets.slice(0, 8)

  return (
    <div className="max-w-screen-2xl mx-auto px-6 py-8">
      {/* Seed banner */}
      {!loading && tickets.length === 0 && (
        <div className="mb-6 flex items-center justify-between bg-brand-500/10 border border-brand-500/20 rounded-xl px-5 py-4">
          <div className="flex items-center gap-3">
            <Database size={18} className="text-brand-400" />
            <div>
              <p className="text-sm font-medium text-white">No data yet</p>
              <p className="text-xs text-gray-500">Load demo data to explore Resolva</p>
            </div>
          </div>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg transition-colors"
          >
            {seeding ? 'Seeding...' : 'Seed demo data'}
          </button>
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Real-time support operations overview</p>
        </div>
      </div>

      {/* Metrics */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <MetricCard icon={Ticket} label="Total Tickets" value={analytics?.total_tickets ?? 0} />
          <MetricCard
            icon={Bot}
            label="AI Resolution Rate"
            value={`${analytics?.resolution_rate ?? 0}%`}
            color={(analytics?.resolution_rate ?? 0) >= 70 ? 'text-green-400' : 'text-amber-400'}
          />
          <MetricCard
            icon={AlertTriangle}
            label="Escalated"
            value={analytics?.escalated ?? 0}
            color={(analytics?.escalated ?? 0) > 10 ? 'text-red-400' : 'text-white'}
          />
          <MetricCard
            icon={Clock}
            label="Avg Response Time"
            value={`${analytics?.avg_resolution_time_seconds ?? 0}s`}
          />
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <div className="lg:col-span-2 rounded-xl border border-white/5 bg-white/[0.02] p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Ticket Volume (Last 30 Days)</h3>
          {loading ? (
            <div className="h-48 bg-white/5 rounded-lg animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={analytics?.tickets_last_30_days || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6b7280' }} tickFormatter={d => d.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: '#9ca3af' }}
                />
                <Line type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-xl border border-white/5 bg-white/[0.02] p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">By Category</h3>
          {loading || pieData.length === 0 ? (
            <div className="h-48 bg-white/5 rounded-lg animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] || '#4b5563'} />
                  ))}
                </Pie>
                <Legend formatter={v => <span style={{ fontSize: 11, color: '#9ca3af' }}>{v}</span>} />
                <Tooltip contentStyle={{ background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent tickets */}
      <div className="rounded-xl border border-white/5 bg-white/[0.02]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h3 className="text-sm font-semibold text-gray-300">Recent Tickets</h3>
          <button onClick={() => navigate('/tickets')} className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
            View all <ChevronRight size={12} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                {['ID', 'Customer', 'Subject', 'Category', 'Priority', 'Status', 'Created'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            {loading ? (
              <SkeletonTable rows={5} />
            ) : (
              <tbody>
                {recentTickets.map(t => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTicketId(t.id)}
                    className="border-b border-white/5 hover:bg-white/5 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-gray-500 font-mono">{t.id.slice(0, 8)}…</td>
                    <td className="px-4 py-3 text-sm text-gray-300">{t.customers?.name || '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-300 max-w-[200px] truncate">{t.subject}</td>
                    <td className="px-4 py-3">
                      {t.category && <span className="text-xs px-2 py-0.5 rounded bg-brand-500/10 text-brand-400">{t.category}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {t.priority && <span className={`text-xs px-2 py-0.5 rounded ${PRIORITY_COLORS[t.priority] || ''}`}>{t.priority}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {t.status && <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[t.status] || ''}`}>{t.status}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{new Date(t.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {recentTickets.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-gray-600">
                      No tickets yet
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
            agentStatuses={{}}
            isStreaming={false}
            onClose={() => setSelectedTicketId(null)}
          />
        </>
      )}
    </div>
  )
}
