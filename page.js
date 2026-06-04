'use client';
import { useState, useRef, useEffect } from 'react';

const RESPOSTAS_RAPIDAS = [
  { label: 'Primeiro contato', texto: 'Oi, quero saber mais sobre os tratamentos' },
  { label: 'Pergunta sobre lentes', texto: 'Tenho medo de ficar artificial com as lentes' },
  { label: 'Dúvida de valor', texto: 'Quanto custa fazer lente nos dentes?' },
  { label: 'Quer agendar', texto: 'Quero marcar uma consulta, como funciona?' },
  { label: 'Experiência ruim', texto: 'Já fiz lente antes e não gostei do resultado' },
  { label: 'Sem tempo', texto: 'Trabalho muito, não sei se consigo ir' },
];

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(null);
  const [context, setContext] = useState('');
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text) => {
    const userText = text || input.trim();
    if (!userText || loading) return;

    const userMessage = { role: 'user', content: userText };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    const apiMessages = context
      ? [{ role: 'user', content: `[Contexto do atendimento: ${context}]\n\nMensagem do lead: ${userText}` }, ]
      : newMessages;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
      });
      const data = await res.json();
      const assistantText = data.content?.[0]?.text || 'Erro ao gerar resposta.';
      setMessages([...newMessages, { role: 'assistant', content: assistantText }]);
    } catch {
      setMessages([...newMessages, { role: 'assistant', content: 'Erro de conexão. Tente novamente.' }]);
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const clearChat = () => {
    setMessages([]);
    setContext('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg: #f5f0e8;
          --bg-card: #fdfaf4;
          --ink: #1c1f1a;
          --ink-soft: #4a4f47;
          --ink-mute: #8a8f87;
          --green: #2d5f4f;
          --green-deep: #1d3f33;
          --green-light: #e4ede9;
          --gold: #b8935a;
          --gold-light: #f5ede0;
          --line: rgba(28,31,26,0.1);
          --radius: 16px;
          --radius-sm: 10px;
        }

        html, body { height: 100%; }

        body {
          font-family: 'DM Sans', sans-serif;
          background: var(--bg);
          color: var(--ink);
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }

        /* HEADER */
        .header {
          background: var(--green-deep);
          padding: 0 24px;
          height: 64px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          position: sticky;
          top: 0;
          z-index: 100;
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }

        .header-left {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .avatar {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: linear-gradient(135deg, var(--gold) 0%, #d4a870 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Fraunces', serif;
          font-style: italic;
          font-size: 17px;
          color: white;
          font-weight: 400;
          flex-shrink: 0;
        }

        .header-info .name {
          font-family: 'Fraunces', serif;
          font-size: 15px;
          font-weight: 400;
          color: white;
          line-height: 1.2;
        }

        .header-info .sub {
          font-size: 11px;
          color: rgba(255,255,255,0.5);
          letter-spacing: 0.05em;
        }

        .status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #4ade80;
          display: inline-block;
          margin-right: 5px;
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        .btn-clear {
          background: rgba(255,255,255,0.08);
          border: 1px solid rgba(255,255,255,0.12);
          color: rgba(255,255,255,0.6);
          padding: 6px 14px;
          border-radius: 8px;
          font-size: 12px;
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          transition: all 0.2s;
          letter-spacing: 0.03em;
        }

        .btn-clear:hover {
          background: rgba(255,255,255,0.14);
          color: rgba(255,255,255,0.9);
        }

        /* LAYOUT */
        .main {
          flex: 1;
          display: flex;
          flex-direction: column;
          max-width: 720px;
          width: 100%;
          margin: 0 auto;
          padding: 0 16px;
        }

        /* CONTEXT BAR */
        .context-bar {
          margin: 16px 0 8px;
          background: var(--gold-light);
          border: 1px solid rgba(184,147,90,0.25);
          border-radius: var(--radius-sm);
          padding: 10px 14px;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .context-label {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--gold);
          white-space: nowrap;
        }

        .context-input {
          flex: 1;
          background: none;
          border: none;
          outline: none;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          color: var(--ink);
          placeholder-color: var(--ink-mute);
        }

        .context-input::placeholder { color: var(--ink-mute); }

        /* QUICK REPLIES */
        .quick-section {
          margin: 8px 0 12px;
        }

        .quick-label {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--ink-mute);
          margin-bottom: 8px;
        }

        .quick-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .pill {
          background: var(--bg-card);
          border: 1px solid var(--line);
          border-radius: 20px;
          padding: 5px 12px;
          font-size: 12px;
          color: var(--ink-soft);
          cursor: pointer;
          transition: all 0.15s;
          font-family: 'DM Sans', sans-serif;
          white-space: nowrap;
        }

        .pill:hover {
          background: var(--green-light);
          border-color: var(--green);
          color: var(--green-deep);
        }

        /* MESSAGES */
        .messages {
          flex: 1;
          overflow-y: auto;
          padding: 8px 0 16px;
          display: flex;
          flex-direction: column;
          gap: 16px;
          min-height: 200px;
          max-height: calc(100vh - 380px);
        }

        .messages::-webkit-scrollbar { width: 4px; }
        .messages::-webkit-scrollbar-track { background: transparent; }
        .messages::-webkit-scrollbar-thumb { background: var(--line); border-radius: 2px; }

        /* EMPTY STATE */
        .empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 48px 24px;
          text-align: center;
          gap: 12px;
          flex: 1;
        }

        .empty-icon {
          font-family: 'Fraunces', serif;
          font-style: italic;
          font-size: 3rem;
          color: var(--gold);
          line-height: 1;
          font-weight: 300;
        }

        .empty-title {
          font-family: 'Fraunces', serif;
          font-size: 1.3rem;
          font-weight: 400;
          color: var(--ink);
        }

        .empty-sub {
          font-size: 13px;
          color: var(--ink-mute);
          max-width: 320px;
          line-height: 1.5;
        }

        /* MESSAGE BUBBLES */
        .msg-row {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .msg-row.user { align-items: flex-end; }
        .msg-row.assistant { align-items: flex-start; }

        .msg-badge {
          font-size: 10px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          font-weight: 600;
          color: var(--ink-mute);
          padding: 0 4px;
        }

        .bubble {
          max-width: 85%;
          padding: 12px 16px;
          border-radius: var(--radius);
          font-size: 14px;
          line-height: 1.55;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .bubble.user {
          background: var(--green);
          color: white;
          border-bottom-right-radius: 4px;
        }

        .bubble.assistant {
          background: var(--bg-card);
          border: 1px solid var(--line);
          color: var(--ink);
          border-bottom-left-radius: 4px;
          position: relative;
        }

        .copy-btn {
          position: absolute;
          top: 8px;
          right: 8px;
          background: var(--green-light);
          border: 1px solid rgba(45,95,79,0.2);
          border-radius: 6px;
          padding: 4px 8px;
          font-size: 11px;
          font-weight: 600;
          color: var(--green);
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          letter-spacing: 0.05em;
          transition: all 0.15s;
          white-space: nowrap;
        }

        .copy-btn:hover { background: var(--green); color: white; }
        .copy-btn.copied { background: var(--green); color: white; }

        .bubble.assistant { padding-top: 32px; }

        /* LOADING */
        .loading-bubble {
          background: var(--bg-card);
          border: 1px solid var(--line);
          border-radius: var(--radius);
          border-bottom-left-radius: 4px;
          padding: 14px 18px;
          display: flex;
          gap: 5px;
          align-items: center;
          align-self: flex-start;
        }

        .dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--gold);
          animation: bounce 1.2s infinite;
        }

        .dot:nth-child(2) { animation-delay: 0.15s; }
        .dot:nth-child(3) { animation-delay: 0.3s; }

        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-6px); opacity: 1; }
        }

        /* INPUT AREA */
        .input-area {
          padding: 12px 0 24px;
          border-top: 1px solid var(--line);
          background: var(--bg);
        }

        .input-wrapper {
          display: flex;
          gap: 10px;
          align-items: flex-end;
          background: var(--bg-card);
          border: 1.5px solid var(--line);
          border-radius: var(--radius);
          padding: 10px 12px;
          transition: border-color 0.2s;
        }

        .input-wrapper:focus-within {
          border-color: var(--green);
        }

        .input-field {
          flex: 1;
          background: none;
          border: none;
          outline: none;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          color: var(--ink);
          resize: none;
          min-height: 22px;
          max-height: 120px;
          line-height: 1.5;
        }

        .input-field::placeholder { color: var(--ink-mute); }

        .send-btn {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: var(--green);
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: all 0.15s;
        }

        .send-btn:hover { background: var(--green-deep); transform: scale(1.05); }
        .send-btn:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }

        .send-icon {
          width: 16px;
          height: 16px;
          fill: none;
          stroke: white;
          stroke-width: 2;
          stroke-linecap: round;
          stroke-linejoin: round;
        }

        .input-hint {
          font-size: 11px;
          color: var(--ink-mute);
          margin-top: 6px;
          text-align: center;
          letter-spacing: 0.03em;
        }

        /* FOOTER */
        .footer {
          background: var(--green-deep);
          padding: 10px 24px;
          text-align: center;
          font-size: 11px;
          color: rgba(255,255,255,0.3);
          letter-spacing: 0.1em;
        }

        @media (max-width: 480px) {
          .main { padding: 0 12px; }
          .bubble { max-width: 92%; }
          .quick-pills { gap: 5px; }
          .pill { font-size: 11px; padding: 4px 10px; }
        }
      `}</style>

      {/* HEADER */}
      <header className="header">
        <div className="header-left">
          <div className="avatar">S</div>
          <div className="header-info">
            <div className="name">Sol — Secretária IA</div>
            <div className="sub">
              <span className="status-dot" />
              Clínica Dra. Graziela Brito · CRO-SC 25315
            </div>
          </div>
        </div>
        <button className="btn-clear" onClick={clearChat}>Nova conversa</button>
      </header>

      {/* MAIN */}
      <main className="main">

        {/* CONTEXT BAR */}
        <div className="context-bar">
          <span className="context-label">Contexto</span>
          <input
            className="context-input"
            placeholder="Ex: veio do anúncio de lentes, mulher ~35 anos, perguntou sobre naturalidade..."
            value={context}
            onChange={(e) => setContext(e.target.value)}
          />
        </div>

        {/* QUICK REPLIES */}
        <div className="quick-section">
          <div className="quick-label">Situações comuns</div>
          <div className="quick-pills">
            {RESPOSTAS_RAPIDAS.map((r) => (
              <button key={r.label} className="pill" onClick={() => sendMessage(r.texto)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* MESSAGES */}
        <div className="messages">
          {messages.length === 0 && !loading && (
            <div className="empty-state">
              <div className="empty-icon">Sol</div>
              <div className="empty-title">Pronta para atender</div>
              <div className="empty-sub">
                Cole a mensagem do lead ou escolha uma situação comum acima. Vou gerar a resposta ideal para copiar no WhatsApp.
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`msg-row ${msg.role}`}>
              <div className="msg-badge">
                {msg.role === 'user' ? '💬 Lead' : '🌿 Sol — resposta sugerida'}
              </div>
              <div className={`bubble ${msg.role}`}>
                {msg.role === 'assistant' && (
                  <button
                    className={`copy-btn ${copied === i ? 'copied' : ''}`}
                    onClick={() => copyText(msg.content, i)}
                  >
                    {copied === i ? '✓ Copiado' : 'Copiar'}
                  </button>
                )}
                {msg.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="msg-row assistant">
              <div className="msg-badge">🌿 Sol está digitando...</div>
              <div className="loading-bubble">
                <div className="dot" />
                <div className="dot" />
                <div className="dot" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* INPUT */}
        <div className="input-area">
          <div className="input-wrapper">
            <textarea
              ref={textareaRef}
              className="input-field"
              placeholder="Cole a mensagem do lead aqui..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              onInput={(e) => {
                e.target.style.height = 'auto';
                e.target.style.height = e.target.scrollHeight + 'px';
              }}
            />
            <button className="send-btn" onClick={() => sendMessage()} disabled={loading || !input.trim()}>
              <svg className="send-icon" viewBox="0 0 24 24">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
          <div className="input-hint">Enter para enviar · Shift+Enter para nova linha</div>
        </div>
      </main>

      <footer className="footer">
        Dra. Graziela Brito · CRO-SC 25315 · Garopaba/SC · Uso interno
      </footer>
    </>
  );
}
