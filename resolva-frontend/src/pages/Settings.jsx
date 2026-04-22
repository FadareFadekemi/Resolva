import { useEffect, useState } from 'react'
import { Save, Mail, User, AlertTriangle, Globe, CheckCircle, Key, Copy, RefreshCw } from 'lucide-react'
import { toast } from '../components/Toaster'
import { api } from '../lib/api'

function Field({ label, description, icon: Icon, type = 'text', value, onChange, placeholder }) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
        {Icon && <Icon size={14} className="text-gray-500" />}
        {label}
      </label>
      {description && <p className="text-xs text-gray-600">{description}</p>}
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-brand-500 placeholder-gray-600 transition-colors"
      />
    </div>
  )
}

export default function Settings() {
  const [form, setForm] = useState({
    from_email: '',
    from_name: '',
    escalation_email: '',
    dashboard_url: '',
    widget_key: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [generatingKey, setGeneratingKey] = useState(false)

  useEffect(() => {
    api.get('/settings')
      .then(d => {
        setForm({
          from_email: d.from_email || '',
          from_name: d.from_name || '',
          escalation_email: d.escalation_email || '',
          dashboard_url: d.dashboard_url || '',
          widget_key: d.widget_key || '',
        })
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setSaved(false)
    try {
      await api.patch('/settings', {
        from_email: form.from_email,
        from_name: form.from_name,
        escalation_email: form.escalation_email,
        dashboard_url: form.dashboard_url,
      })
      toast('Settings saved')
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      toast('Failed to save settings', 'error')
    }
    setSaving(false)
  }

  const handleGenerateKey = async () => {
    setGeneratingKey(true)
    try {
      const d = await api.post('/settings/generate-widget-key', {})
      setForm(prev => ({ ...prev, widget_key: d.widget_key || '' }))
      toast('New widget key generated')
    } catch {
      toast('Failed to generate widget key', 'error')
    }
    setGeneratingKey(false)
  }

  const handleCopyKey = () => {
    if (!form.widget_key) return
    navigator.clipboard.writeText(form.widget_key)
    toast('Widget key copied')
  }

  const apiUrl = import.meta.env.VITE_API_URL || 'https://api.yourcompany.com'
  const embedCode = form.widget_key
    ? `<script src="https://yourcdn.com/resolva-widget.js" data-widget-key="${form.widget_key}" data-api-url="${apiUrl}"></script>`
    : ''

  const set = (key) => (val) => setForm(prev => ({ ...prev, [key]: val }))

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Configure email and branding for your organisation</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 bg-white/5 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Email identity */}
          <section className="rounded-xl border border-white/5 bg-white/[0.02] p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Email Identity</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                How Resolva appears in emails sent to your customers. Use a verified SendGrid sender address.
              </p>
            </div>

            <Field
              label="From Email"
              description="Customers reply to this address. Must be verified in SendGrid."
              icon={Mail}
              type="email"
              value={form.from_email}
              onChange={set('from_email')}
              placeholder="support@yourcompany.com"
            />

            <Field
              label="From Name"
              description="Display name shown in the inbox — e.g. 'Acme Support'."
              icon={User}
              value={form.from_name}
              onChange={set('from_name')}
              placeholder="Resolva Support"
            />
          </section>

          {/* Escalation */}
          <section className="rounded-xl border border-white/5 bg-white/[0.02] p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Escalation</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Where Resolva sends alerts when a ticket cannot be resolved automatically.
              </p>
            </div>

            <Field
              label="Escalation Email"
              description="Your team inbox or on-call email. Can be the same as From Email."
              icon={AlertTriangle}
              type="email"
              value={form.escalation_email}
              onChange={set('escalation_email')}
              placeholder="team@yourcompany.com"
            />
          </section>

          {/* Dashboard */}
          <section className="rounded-xl border border-white/5 bg-white/[0.02] p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Dashboard</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Used to generate direct ticket links inside escalation emails.
              </p>
            </div>

            <Field
              label="Dashboard URL"
              description="The public URL of your Resolva frontend. No trailing slash."
              icon={Globe}
              value={form.dashboard_url}
              onChange={set('dashboard_url')}
              placeholder="https://resolva.yourcompany.com"
            />
          </section>

          {/* Widget key */}
          <section className="rounded-xl border border-white/5 bg-white/[0.02] p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Chat Widget</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Embed the Resolva chat widget on any webpage using your widget key.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
                <Key size={14} className="text-gray-500" />
                Widget Key
              </label>
              <p className="text-xs text-gray-600">Pass this key via the data-widget-key attribute in the embed script.</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={form.widget_key || ''}
                  placeholder="No key generated yet"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-400 font-mono outline-none placeholder-gray-600"
                />
                <button
                  type="button"
                  onClick={handleCopyKey}
                  disabled={!form.widget_key}
                  title="Copy key"
                  className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <Copy size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleGenerateKey}
                  disabled={generatingKey}
                  title="Generate new key"
                  className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <RefreshCw size={15} className={generatingKey ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>

            {form.widget_key && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-400">Embed Code</label>
                <div className="relative">
                  <pre className="bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-gray-400 font-mono overflow-x-auto whitespace-pre-wrap break-all">
                    {embedCode}
                  </pre>
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard.writeText(embedCode); toast('Embed code copied') }}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/5 text-gray-500 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <Copy size={12} />
                  </button>
                </div>
                <p className="text-xs text-gray-600">Paste this snippet before the closing &lt;/body&gt; tag on your website.</p>
              </div>
            )}
          </section>

          {/* Info callout */}
          <div className="flex gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-300">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold">SendGrid API Key</span> stays in your server's{' '}
              <code className="bg-white/10 px-1 rounded">.env</code> file — it's a secret and is never stored in the database.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-colors"
          >
            {saved ? (
              <><CheckCircle size={15} /> Saved</>
            ) : (
              <><Save size={15} /> {saving ? 'Saving...' : 'Save Settings'}</>
            )}
          </button>
        </form>
      )}
    </div>
  )
}
