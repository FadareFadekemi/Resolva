;(function () {
  'use strict'

  // ── Config ────────────────────────────────────────────────────────────────
  var script = document.currentScript ||
    (function () {
      var scripts = document.getElementsByTagName('script')
      return scripts[scripts.length - 1]
    })()

  var WIDGET_KEY = script.getAttribute('data-widget-key') || ''
  var API_URL = (script.getAttribute('data-api-url') || '').replace(/\/$/, '')

  if (!WIDGET_KEY || !API_URL) {
    console.warn('[Resolva] data-widget-key and data-api-url are required.')
    return
  }

  // ── Session ID ────────────────────────────────────────────────────────────
  var SESSION_KEY = 'resolva_session_' + WIDGET_KEY
  var sessionId = sessionStorage.getItem(SESSION_KEY)
  if (!sessionId) {
    sessionId = 'ws_' + Date.now() + '_' + Math.random().toString(36).slice(2)
    sessionStorage.setItem(SESSION_KEY, sessionId)
  }

  // ── CSS ────────────────────────────────────────────────────────────────────
  var CSS = [
    '*{box-sizing:border-box;margin:0;padding:0}',
    ':host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}',
    '#rvBtn{',
    '  position:fixed;bottom:24px;right:24px;z-index:2147483646;',
    '  width:56px;height:56px;border-radius:50%;',
    '  background:#6366f1;border:none;cursor:pointer;',
    '  display:flex;align-items:center;justify-content:center;',
    '  box-shadow:0 8px 24px rgba(99,102,241,0.45);',
    '  transition:transform 0.2s,box-shadow 0.2s;',
    '}',
    '#rvBtn:hover{transform:scale(1.08);box-shadow:0 12px 32px rgba(99,102,241,0.55)}',
    '#rvBtn svg{pointer-events:none}',
    '#rvPanel{',
    '  position:fixed;bottom:92px;right:24px;z-index:2147483647;',
    '  width:380px;height:520px;max-height:calc(100vh - 110px);',
    '  background:#0a0a0f;border:1px solid rgba(255,255,255,0.08);',
    '  border-radius:16px;box-shadow:0 24px 64px rgba(0,0,0,0.6);',
    '  display:flex;flex-direction:column;overflow:hidden;',
    '  transform:translateY(16px) scale(0.97);opacity:0;',
    '  transition:transform 0.22s cubic-bezier(0.34,1.56,0.64,1),opacity 0.18s ease;',
    '  pointer-events:none;',
    '}',
    '#rvPanel.open{transform:translateY(0) scale(1);opacity:1;pointer-events:all}',
    '#rvHead{',
    '  display:flex;align-items:center;justify-content:space-between;',
    '  padding:14px 16px;border-bottom:1px solid rgba(255,255,255,0.06);',
    '  background:#0d0d14;shrink:0;',
    '}',
    '#rvHead .rv-title{font-size:14px;font-weight:600;color:#fff}',
    '#rvHead .rv-sub{font-size:11px;color:#6b7280;margin-top:1px}',
    '#rvClose{',
    '  width:28px;height:28px;border-radius:8px;border:none;cursor:pointer;',
    '  background:transparent;color:#6b7280;display:flex;align-items:center;justify-content:center;',
    '  transition:background 0.15s,color 0.15s;',
    '}',
    '#rvClose:hover{background:rgba(255,255,255,0.06);color:#fff}',
    '#rvMsgs{',
    '  flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;',
    '  scroll-behavior:smooth;',
    '}',
    '#rvMsgs::-webkit-scrollbar{width:4px}',
    '#rvMsgs::-webkit-scrollbar-track{background:transparent}',
    '#rvMsgs::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.1);border-radius:4px}',
    '.rv-msg{display:flex;gap:8px;align-items:flex-end}',
    '.rv-msg.user{flex-direction:row-reverse}',
    '.rv-avatar{',
    '  width:26px;height:26px;border-radius:50%;shrink:0;',
    '  display:flex;align-items:center;justify-content:center;',
    '  font-size:11px;font-weight:600;color:#fff;flex-shrink:0;',
    '}',
    '.rv-avatar.agent{background:#6366f1}',
    '.rv-avatar.user{background:#374151}',
    '.rv-bubble{',
    '  max-width:78%;padding:10px 13px;border-radius:14px;',
    '  font-size:13px;line-height:1.5;word-break:break-word;',
    '}',
    '.rv-bubble.agent{background:rgba(255,255,255,0.05);color:#e5e7eb;border-radius:14px 14px 14px 4px}',
    '.rv-bubble.user{background:#6366f1;color:#fff;border-radius:14px 14px 4px 14px}',
    '.rv-typing{display:flex;gap:4px;align-items:center;padding:12px 14px}',
    '.rv-dot{width:6px;height:6px;border-radius:50%;background:#6366f1;animation:rvBounce 1.2s infinite}',
    '.rv-dot:nth-child(2){animation-delay:0.2s}',
    '.rv-dot:nth-child(3){animation-delay:0.4s}',
    '@keyframes rvBounce{0%,80%,100%{transform:scale(0.7);opacity:0.4}40%{transform:scale(1);opacity:1}}',
    '.rv-empty{',
    '  flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;',
    '  text-align:center;padding:32px 16px;',
    '}',
    '.rv-empty-icon{',
    '  width:44px;height:44px;border-radius:12px;',
    '  background:rgba(99,102,241,0.12);border:1px solid rgba(99,102,241,0.2);',
    '  display:flex;align-items:center;justify-content:center;margin-bottom:12px;',
    '}',
    '.rv-empty h3{font-size:14px;font-weight:600;color:#fff;margin-bottom:4px}',
    '.rv-empty p{font-size:12px;color:#6b7280;line-height:1.5}',
    '#rvFoot{',
    '  padding:12px;border-top:1px solid rgba(255,255,255,0.06);',
    '  background:#0d0d14;display:flex;gap:8px;align-items:flex-end;',
    '}',
    '#rvInput{',
    '  flex:1;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);',
    '  border-radius:12px;padding:9px 12px;font-size:13px;color:#e5e7eb;',
    '  outline:none;resize:none;font-family:inherit;max-height:100px;',
    '  transition:border-color 0.15s;',
    '}',
    '#rvInput:focus{border-color:#6366f1}',
    '#rvInput::placeholder{color:#4b5563}',
    '#rvSend{',
    '  width:36px;height:36px;border-radius:10px;border:none;cursor:pointer;',
    '  background:#6366f1;color:#fff;display:flex;align-items:center;justify-content:center;',
    '  transition:background 0.15s,opacity 0.15s;flex-shrink:0;',
    '}',
    '#rvSend:hover{background:#4f46e5}',
    '#rvSend:disabled{opacity:0.4;cursor:not-allowed}',
    '#rvErr{',
    '  margin:0 12px 10px;padding:8px 12px;border-radius:10px;',
    '  background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.2);',
    '  font-size:12px;color:#f87171;',
    '}',
  ].join('\n')

  // ── SVG icons ──────────────────────────────────────────────────────────────
  function svgChat() {
    return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
  }
  function svgClose() {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
  }
  function svgSend() {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>'
  }
  function svgBot() {
    return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="15" x2="8" y2="15"/><line x1="16" y1="15" x2="16" y2="15"/></svg>'
  }
  function svgUser() {
    return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
  }

  // ── Build DOM in Shadow Root ────────────────────────────────────────────────
  var host = document.createElement('div')
  document.body.appendChild(host)
  var shadow = host.attachShadow({ mode: 'open' })

  var style = document.createElement('style')
  style.textContent = CSS
  shadow.appendChild(style)

  // Button
  var btn = document.createElement('button')
  btn.id = 'rvBtn'
  btn.setAttribute('aria-label', 'Open Resolva support chat')
  btn.innerHTML = svgChat()
  shadow.appendChild(btn)

  // Panel
  var panel = document.createElement('div')
  panel.id = 'rvPanel'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', 'Resolva Support Chat')
  panel.innerHTML = [
    '<div id="rvHead">',
    '  <div>',
    '    <div class="rv-title">Resolva Support</div>',
    '    <div class="rv-sub">Powered by AI</div>',
    '  </div>',
    '  <button id="rvClose" aria-label="Close chat">' + svgClose() + '</button>',
    '</div>',
    '<div id="rvMsgs"></div>',
    '<div id="rvFoot">',
    '  <textarea id="rvInput" rows="1" placeholder="Type a message..."></textarea>',
    '  <button id="rvSend" aria-label="Send message">' + svgSend() + '</button>',
    '</div>',
  ].join('')
  shadow.appendChild(panel)

  var msgsEl = shadow.getElementById('rvMsgs')
  var inputEl = shadow.getElementById('rvInput')
  var sendBtn = shadow.getElementById('rvSend')
  var closeBtn = shadow.getElementById('rvClose')

  // ── State ──────────────────────────────────────────────────────────────────
  var open = false
  var streaming = false
  var messages = [] // {role, content}

  // ── Toggle panel ───────────────────────────────────────────────────────────
  function togglePanel() {
    open = !open
    if (open) {
      panel.classList.add('open')
      btn.innerHTML = svgClose()
      if (messages.length === 0) renderEmpty()
      inputEl.focus()
    } else {
      panel.classList.remove('open')
      btn.innerHTML = svgChat()
    }
  }

  btn.addEventListener('click', togglePanel)
  closeBtn.addEventListener('click', function () {
    if (open) togglePanel()
  })

  // ── Render helpers ─────────────────────────────────────────────────────────
  function renderEmpty() {
    msgsEl.innerHTML = [
      '<div class="rv-empty">',
      '  <div class="rv-empty-icon">' + svgBot() + '</div>',
      '  <h3>How can we help?</h3>',
      '  <p>Ask us anything. Our AI support agent is ready to assist you.</p>',
      '</div>',
    ].join('')
  }

  function clearEmpty() {
    var emptyEl = msgsEl.querySelector('.rv-empty')
    if (emptyEl) emptyEl.remove()
  }

  function clearError() {
    var errEl = shadow.getElementById('rvErr')
    if (errEl) errEl.remove()
  }

  function showError(msg) {
    clearError()
    var err = document.createElement('div')
    err.id = 'rvErr'
    err.textContent = msg
    panel.insertBefore(err, shadow.getElementById('rvFoot'))
  }

  function scrollToBottom() {
    msgsEl.scrollTop = msgsEl.scrollHeight
  }

  function createMsgEl(role) {
    var wrap = document.createElement('div')
    wrap.className = 'rv-msg ' + role

    var avatar = document.createElement('div')
    avatar.className = 'rv-avatar ' + role
    avatar.innerHTML = role === 'agent' ? svgBot() : svgUser()

    var bubble = document.createElement('div')
    bubble.className = 'rv-bubble ' + role

    if (role === 'agent') {
      wrap.appendChild(avatar)
      wrap.appendChild(bubble)
    } else {
      wrap.appendChild(avatar)
      wrap.appendChild(bubble)
    }
    return { wrap: wrap, bubble: bubble }
  }

  function appendMessage(role, content) {
    clearEmpty()
    var el = createMsgEl(role)
    el.bubble.textContent = content
    msgsEl.appendChild(el.wrap)
    scrollToBottom()
    return el.bubble
  }

  function showTyping() {
    clearEmpty()
    var wrap = document.createElement('div')
    wrap.className = 'rv-msg agent'
    wrap.id = 'rvTyping'

    var avatar = document.createElement('div')
    avatar.className = 'rv-avatar agent'
    avatar.innerHTML = svgBot()

    var typing = document.createElement('div')
    typing.className = 'rv-bubble agent rv-typing'
    typing.innerHTML = '<div class="rv-dot"></div><div class="rv-dot"></div><div class="rv-dot"></div>'

    wrap.appendChild(avatar)
    wrap.appendChild(typing)
    msgsEl.appendChild(wrap)
    scrollToBottom()
  }

  function removeTyping() {
    var t = shadow.getElementById('rvTyping')
    if (t) t.remove()
  }

  // ── Send message ───────────────────────────────────────────────────────────
  function sendMessage() {
    var text = inputEl.value.trim()
    if (!text || streaming) return
    clearError()
    inputEl.value = ''
    autoResize()
    streaming = true
    sendBtn.disabled = true

    messages.push({ role: 'user', content: text })
    appendMessage('user', text)
    showTyping()

    fetch(API_URL + '/widget/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ widget_key: WIDGET_KEY, question: text, session_id: sessionId }),
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        removeTyping()
        var bubbleEl = appendMessage('agent', '')
        var aiContent = ''

        var reader = res.body.getReader()
        var decoder = new TextDecoder()

        function pump() {
          return reader.read().then(function (result) {
            if (result.done) {
              messages.push({ role: 'agent', content: aiContent })
              streaming = false
              sendBtn.disabled = false
              return
            }
            var chunk = decoder.decode(result.value, { stream: true })
            var lines = chunk.split('\n')
            for (var i = 0; i < lines.length; i++) {
              var line = lines[i]
              if (line.indexOf('data: ') === 0) {
                try {
                  var data = JSON.parse(line.slice(6))
                  if (data.content) {
                    aiContent += data.content
                    bubbleEl.textContent = aiContent
                    scrollToBottom()
                  }
                  if (data.status === 'done') {
                    messages.push({ role: 'agent', content: aiContent })
                    streaming = false
                    sendBtn.disabled = false
                    return
                  }
                } catch (_) {}
              }
            }
            return pump()
          })
        }
        return pump()
      })
      .catch(function (err) {
        removeTyping()
        streaming = false
        sendBtn.disabled = false
        showError('Something went wrong. Please try again.')
        console.error('[Resolva]', err)
      })
  }

  sendBtn.addEventListener('click', sendMessage)

  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  })

  // ── Auto-resize textarea ───────────────────────────────────────────────────
  function autoResize() {
    inputEl.style.height = 'auto'
    inputEl.style.height = Math.min(inputEl.scrollHeight, 100) + 'px'
  }

  inputEl.addEventListener('input', autoResize)

  // ── Keyboard accessibility ─────────────────────────────────────────────────
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && open) togglePanel()
  })
})()
