import { useEffect, useState } from 'react'
import { Search, User, ChevronRight, Building2, Mail, TicketIcon } from 'lucide-react'
import CustomerPanel from '../components/CustomerPanel'
import { SkeletonTable } from '../components/SkeletonLoader'
import { api } from '../lib/api'

const PLAN_COLORS = {
  free: 'bg-gray-500/15 text-gray-400 border-gray-500/20',
  pro: 'bg-brand-500/15 text-brand-400 border-brand-500/20',
  enterprise: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/20',
}

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  useEffect(() => {
    api.get('/customers')
      .then(d => { setCustomers(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  const filtered = customers.filter(c =>
    !search ||
    c.name?.toLowerCase().includes(search.toLowerCase()) ||
    c.email?.toLowerCase().includes(search.toLowerCase()) ||
    c.company?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="max-w-screen-2xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Customers</h1>
          <p className="text-sm text-gray-500 mt-0.5">{customers.length} customers</p>
        </div>
      </div>

      <div className="relative mb-5 max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search customers..."
          className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600"
        />
      </div>

      <div className="rounded-xl border border-white/5 bg-white/[0.02] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                {['Customer', 'Email', 'Company', 'Plan', 'Member Since', ''].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            {loading ? (
              <SkeletonTable rows={5} />
            ) : (
              <tbody>
                {filtered.map(c => (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`border-b border-white/5 hover:bg-white/[0.03] cursor-pointer transition-colors ${selectedId === c.id ? 'bg-brand-500/5' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center shrink-0">
                          <User size={14} className="text-white" />
                        </div>
                        <span className="text-sm font-medium text-gray-200">{c.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-400">{c.email}</td>
                    <td className="px-4 py-3 text-sm text-gray-400">{c.company || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${PLAN_COLORS[c.plan] || PLAN_COLORS.free}`}>
                        {c.plan}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(c.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <ChevronRight size={14} className="text-gray-600" />
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-16 text-center">
                      <User size={32} className="mx-auto text-gray-700 mb-3" />
                      <p className="text-gray-600 text-sm">No customers found</p>
                    </td>
                  </tr>
                )}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {selectedId && (
        <>
          <div className="fixed inset-0 bg-black/30 z-20" onClick={() => setSelectedId(null)} />
          <CustomerPanel customerId={selectedId} onClose={() => setSelectedId(null)} />
        </>
      )}
    </div>
  )
}
