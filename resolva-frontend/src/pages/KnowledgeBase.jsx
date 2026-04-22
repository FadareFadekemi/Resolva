import { useEffect, useState } from 'react'
import { Plus, Search, Edit2, Trash2, BookOpen, X, ChevronRight } from 'lucide-react'
import { toast } from '../components/Toaster'
import { api } from '../lib/api'

const CATEGORIES = ['billing', 'technical', 'account', 'feature_request', 'other']

const CATEGORY_COLORS = {
  billing: 'bg-indigo-500/15 text-indigo-400',
  technical: 'bg-purple-500/15 text-purple-400',
  account: 'bg-blue-500/15 text-blue-400',
  feature_request: 'bg-green-500/15 text-green-400',
  other: 'bg-gray-500/15 text-gray-400',
}

export default function KnowledgeBase() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [selectedEntry, setSelectedEntry] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [editEntry, setEditEntry] = useState(null)

  const fetchKB = () => {
    api.get('/kb')
      .then(d => { setEntries(d); setLoading(false) })
      .catch(() => setLoading(false))
  }

  useEffect(() => { fetchKB() }, [])

  const handleDelete = async (id) => {
    if (!confirm('Delete this entry?')) return
    await api.del(`/kb/${id}`)
    toast('Entry deleted')
    fetchKB()
    if (selectedEntry?.id === id) setSelectedEntry(null)
  }

  const filtered = entries.filter(e => {
    const matchCat = activeCategory === 'all' || e.category === activeCategory
    const matchSearch = !search ||
      e.question?.toLowerCase().includes(search.toLowerCase()) ||
      e.answer?.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  const grouped = CATEGORIES.reduce((acc, cat) => {
    acc[cat] = filtered.filter(e => e.category === cat)
    return acc
  }, {})

  return (
    <div className="max-w-screen-2xl mx-auto px-6 py-8 h-[calc(100vh-4rem)] flex flex-col">
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-white">Knowledge Base</h1>
          <p className="text-sm text-gray-500 mt-0.5">{entries.length} entries</p>
        </div>
        <button
          onClick={() => { setEditEntry(null); setShowModal(true) }}
          className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors"
        >
          <Plus size={16} /> Add Entry
        </button>
      </div>

      <div className="flex-1 flex gap-4 min-h-0">
        {/* Left panel */}
        <div className="w-80 shrink-0 flex flex-col">
          <div className="relative mb-3">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search entries..."
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600"
            />
          </div>

          {/* Category tabs */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            <button
              onClick={() => setActiveCategory('all')}
              className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${activeCategory === 'all' ? 'bg-brand-500 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
            >
              All ({entries.length})
            </button>
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`text-xs px-2.5 py-1 rounded-lg capitalize transition-colors ${activeCategory === cat ? 'bg-brand-500 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              >
                {cat.replace('_', ' ')} ({entries.filter(e => e.category === cat).length})
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-4">
            {loading ? (
              <div className="space-y-2">
                {[...Array(6)].map((_, i) => <div key={i} className="h-16 bg-white/5 rounded-xl animate-pulse" />)}
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12">
                <BookOpen size={28} className="mx-auto text-gray-700 mb-3" />
                <p className="text-sm text-gray-600">No entries yet</p>
                <button onClick={() => setShowModal(true)} className="text-xs text-brand-400 mt-2 hover:text-brand-300">Add your first article</button>
              </div>
            ) : (
              CATEGORIES.map(cat => {
                const items = grouped[cat]
                if (!items?.length) return null
                return (
                  <div key={cat}>
                    {activeCategory === 'all' && (
                      <p className={`text-xs font-semibold uppercase tracking-wider mb-2 px-1 ${CATEGORY_COLORS[cat]?.split(' ')[1]}`}>
                        {cat.replace('_', ' ')}
                      </p>
                    )}
                    <div className="space-y-1">
                      {items.map(e => (
                        <button
                          key={e.id}
                          onClick={() => setSelectedEntry(e)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center gap-2 ${
                            selectedEntry?.id === e.id ? 'bg-brand-500/15 border border-brand-500/20' : 'hover:bg-white/5'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-gray-200 truncate">{e.question}</p>
                          </div>
                          <ChevronRight size={12} className="text-gray-600 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Right panel */}
        <div className="flex-1 rounded-xl border border-white/5 bg-white/[0.02] p-6 overflow-y-auto">
          {selectedEntry ? (
            <div>
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 pr-4">
                  <span className={`inline-flex text-xs px-2 py-0.5 rounded-md mb-2 ${CATEGORY_COLORS[selectedEntry.category] || ''}`}>
                    {selectedEntry.category?.replace('_', ' ')}
                  </span>
                  <h2 className="text-lg font-semibold text-white">{selectedEntry.question}</h2>
                  <p className="text-xs text-gray-600 mt-1">{new Date(selectedEntry.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => { setEditEntry(selectedEntry); setShowModal(true) }}
                    className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <Edit2 size={12} /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(selectedEntry.id)}
                    className="flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/15 transition-colors"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </div>
              <div className="prose prose-sm max-w-none">
                <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">{selectedEntry.answer}</p>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <BookOpen size={40} className="text-gray-700 mb-4" />
              <h3 className="text-gray-500 font-medium mb-1">Select an entry</h3>
              <p className="text-sm text-gray-700">Choose an article from the left to view it here</p>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <KBModal
          entry={editEntry}
          onClose={() => { setShowModal(false); setEditEntry(null) }}
          onSaved={() => { fetchKB(); setShowModal(false); setEditEntry(null) }}
        />
      )}
    </div>
  )
}

function KBModal({ entry, onClose, onSaved }) {
  const [category, setCategory] = useState(entry?.category || 'billing')
  const [question, setQuestion] = useState(entry?.question || '')
  const [answer, setAnswer] = useState(entry?.answer || '')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!question.trim() || !answer.trim()) { toast('Fill in all fields', 'error'); return }
    setLoading(true)
    try {
      if (entry) {
        await api.patch(`/kb/${entry.id}`, { category, question, answer })
        toast('Entry updated')
      } else {
        await api.post('/kb', { category, question, answer })
        toast('Entry added')
      }
      onSaved()
    } catch {
      toast('Failed to save', 'error')
    }
    setLoading(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-[#0d0d14] rounded-2xl border border-white/10 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-semibold text-white">{entry ? 'Edit Entry' : 'Add KB Entry'}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-brand-500"
            >
              {CATEGORIES.map(c => <option key={c} value={c} className="bg-gray-900 capitalize">{c.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Question</label>
            <input
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="What is the customer asking?"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Answer</label>
            <textarea
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              placeholder="Detailed answer..."
              rows={5}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600 resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-medium transition-colors"
          >
            {loading ? 'Saving...' : entry ? 'Save Changes' : 'Add Entry'}
          </button>
        </form>
      </div>
    </div>
  )
}
