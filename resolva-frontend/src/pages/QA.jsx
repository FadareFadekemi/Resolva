import { useEffect, useState, useRef } from 'react'
import { Plus, Send, Brain, Bot, User, MessageSquare, ChevronDown } from 'lucide-react'
import { toast } from '../components/Toaster'
import { api } from '../lib/api'

function generateSessionId() {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2)}`
}

export default function QA() {
  const [sessions, setSessions] = useState([])
  const [activeSession, setActiveSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [customers, setCustomers] = useState([])
  const [newSessionCustomer, setNewSessionCustomer] = useState('')
  const [showNewSession, setShowNewSession] = useState(false)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    api.get('/customers').then(setCustomers).catch(() => {})
    fetchSessions()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchSessions = () => {
    api.get('/qa/sessions')
      .then(setSessions)
      .catch(() => {})
  }

  const loadSession = (session) => {
    setActiveSession(session)
    setMessages(session.messages || [])
  }

  const startNewSession = () => {
    if (!newSessionCustomer) { toast('Select a customer first', 'error'); return }
    const sessionId = generateSessionId()
    const customer = customers.find(c => c.id === newSessionCustomer)
    const newSession = {
      session_id: sessionId,
      customer_id: newSessionCustomer,
      messages: [],
      customers: { name: customer?.name || 'Customer', email: customer?.email },
    }
    setActiveSession(newSession)
    setMessages([])
    setShowNewSession(false)
    setNewSessionCustomer('')
  }

  const sendMessage = async () => {
    if (!input.trim() || !activeSession || streaming) return
    const question = input.trim()
    setInput('')
    const userMsg = { role: 'user', content: question }
    setMessages(prev => [...prev, userMsg])
    setStreaming(true)

    let aiContent = ''
    const aiMsgIndex = messages.length + 1

    setMessages(prev => [...prev, { role: 'assistant', content: '' }])

    try {
      const response = await api.stream('/qa', {
        customer_id: activeSession.customer_id,
        question,
        session_id: activeSession.session_id,
      })

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const text = decoder.decode(value)
        const lines = text.split('\n')
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              if (data.content) {
                aiContent += data.content
                setMessages(prev => {
                  const updated = [...prev]
                  updated[updated.length - 1] = { role: 'assistant', content: aiContent }
                  return updated
                })
              }
              if (data.status === 'done') {
                setStreaming(false)
                fetchSessions()
              }
            } catch {}
          }
        }
      }
    } catch {
      toast('Failed to send message', 'error')
      setStreaming(false)
    }
  }

  const customer = activeSession
    ? customers.find(c => c.id === activeSession.customer_id) || activeSession.customers
    : null

  return (
    <div className="max-w-screen-2xl mx-auto h-[calc(100vh-4rem)] flex">
      {/* Sidebar */}
      <div className="w-64 shrink-0 border-r border-white/5 flex flex-col">
        <div className="p-4 border-b border-white/5">
          <button
            onClick={() => setShowNewSession(v => !v)}
            className="w-full flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white py-2 rounded-xl text-sm font-medium transition-colors"
          >
            <Plus size={15} /> New Conversation
          </button>
          {showNewSession && (
            <div className="mt-3 space-y-2">
              <div className="relative">
                <select
                  value={newSessionCustomer}
                  onChange={e => setNewSessionCustomer(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-gray-300 outline-none"
                >
                  <option value="" className="bg-gray-900">Select customer...</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id} className="bg-gray-900">{c.name}</option>
                  ))}
                </select>
              </div>
              <button
                onClick={startNewSession}
                className="w-full bg-white/5 hover:bg-white/10 text-gray-300 text-xs py-1.5 rounded-lg transition-colors"
              >
                Start
              </button>
            </div>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 && (
            <p className="text-xs text-gray-600 text-center py-8">No sessions yet</p>
          )}
          {sessions.map(s => {
            const lastMsg = s.messages?.[s.messages.length - 1]
            return (
              <button
                key={s.session_id}
                onClick={() => loadSession(s)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                  activeSession?.session_id === s.session_id
                    ? 'bg-brand-500/15 border border-brand-500/20'
                    : 'hover:bg-white/5'
                }`}
              >
                <p className="text-sm text-gray-200 truncate">{s.customers?.name || 'Customer'}</p>
                {lastMsg && (
                  <p className="text-xs text-gray-600 truncate mt-0.5">{lastMsg.content}</p>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Chat panel */}
      <div className="flex-1 flex flex-col">
        {activeSession ? (
          <>
            {/* Header */}
            <div className="px-5 py-3 border-b border-white/5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center">
                <User size={14} className="text-white" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">{customer?.name || 'Customer'}</p>
                {customer?.plan && (
                  <span className={`text-xs px-1.5 py-0.5 rounded ${
                    customer.plan === 'enterprise' ? 'bg-indigo-500/15 text-indigo-300' :
                    customer.plan === 'pro' ? 'bg-brand-500/15 text-brand-400' :
                    'bg-gray-500/15 text-gray-400'
                  }`}>{customer.plan}</span>
                )}
              </div>
              <div className="ml-auto flex items-center gap-2 text-xs text-brand-400 bg-brand-500/10 border border-brand-500/20 px-3 py-1.5 rounded-full">
                <Brain size={12} />
                Resolva remembers this customer
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <MessageSquare size={32} className="text-gray-700 mb-3" />
                  <p className="text-gray-500 text-sm">Start the conversation</p>
                </div>
              )}
              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center ${
                    msg.role === 'user' ? 'bg-gray-700' : 'bg-brand-600'
                  }`}>
                    {msg.role === 'user' ? <User size={13} /> : <Bot size={13} />}
                  </div>
                  <div className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-brand-500 text-white rounded-tr-sm'
                      : 'bg-white/5 text-gray-200 rounded-tl-sm'
                  }`}>
                    {msg.content}
                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-1 mt-2">
                        <span className="text-xs text-gray-500 bg-white/5 px-1.5 py-0.5 rounded">AI</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="px-5 py-4 border-t border-white/5">
              <div className="flex items-end gap-3 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 focus-within:border-brand-500 transition-colors">
                <textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  placeholder="Type a message..."
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-gray-200 outline-none resize-none placeholder-gray-600"
                />
                <button
                  onClick={sendMessage}
                  disabled={streaming || !input.trim()}
                  className="w-8 h-8 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors shrink-0"
                >
                  <Send size={14} className="text-white" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <MessageSquare size={48} className="text-gray-700 mb-4" />
            <h3 className="text-lg font-semibold text-gray-400 mb-2">No conversation selected</h3>
            <p className="text-sm text-gray-600">Select a session from the left or start a new conversation</p>
          </div>
        )}
      </div>
    </div>
  )
}
