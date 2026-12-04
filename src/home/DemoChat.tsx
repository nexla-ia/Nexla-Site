import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Dumbbell, HardHat, Store, Stethoscope, Plane, UtensilsCrossed, Scissors, Scale, Calculator, Wand2, Sparkles,
  RefreshCw, Send,
} from 'lucide-react';

/* ─── Demo com IA real dos 11 setores ───────────────────────────────
   Movida do App.tsx sem mudar a lógica nem as chamadas (webhooks do n8n): só as cores, para a identidade nova. */
const ease = [0.16, 1, 0.3, 1] as const;
const C = {
  bg: '#0B0B16', surface: '#16162A', soft: '#11111F',
  indigo: '#2FFFFC', violet: '#22D3EE', green: '#4ADE80',
  text: '#FFFFFF', muted: '#B4B4CC', border: 'rgba(255,255,255,0.09)',
} as const;

const AGENTS = [
  { id:'academia',     name:'Academia',         icon:Dumbbell,        desc:'Atende alunos, vende planos e tira dúvidas',          url:'https://n8n.nexladesenvolvimento.com.br/webhook/academia',       welcome:'Olá! Sou o agente da academia. Como posso te ajudar hoje?' },
  { id:'construcao',   name:'Construção',       icon:HardHat,         desc:'Orçamentos, materiais e dúvidas técnicas',            url:'https://n8n.nexladesenvolvimento.com.br/webhook/construcao',     welcome:'Oi! Posso ajudar com orçamentos, materiais ou prazos. O que precisa?' },
  { id:'loja',         name:'Loja',             icon:Store,           desc:'Atendimento, produtos e pedidos',                     url:'https://n8n.nexladesenvolvimento.com.br/webhook/entrada',        welcome:'Olá! Bem-vindo à nossa loja. Está procurando algo específico?' },
  { id:'clinica',      name:'Clínica',          icon:Stethoscope,     desc:'Agendamento, triagem e dúvidas',                      url:'https://n8n.nexladesenvolvimento.com.br/webhook/clinica',        welcome:'Oi! Sou o agente da clínica. Quer agendar uma consulta ou tirar uma dúvida?' },
  { id:'manicure',     name:'Manicure',         icon:Sparkles,        desc:'Agendamento e dúvidas sobre serviços',                url:'https://n8n.nexladesenvolvimento.com.br/webhook/manicure',       welcome:'Oi! Quer agendar um horário ou conhecer os serviços?' },
  { id:'turismo',      name:'Turismo',          icon:Plane,           desc:'Pacotes, destinos e reservas',                        url:'https://n8n.nexladesenvolvimento.com.br/webhook/turismo',        welcome:'Olá! Pra onde você quer viajar?' },
  { id:'restaurante',  name:'Restaurante',      icon:UtensilsCrossed, desc:'Cardápio, pedidos e reservas',                        url:'https://n8n.nexladesenvolvimento.com.br/webhook/comida',         welcome:'Olá! Quer ver o cardápio ou fazer um pedido?' },
  { id:'barbearia',    name:'Barbearia',        icon:Scissors,        desc:'Agendamento de cortes e serviços',                    url:'https://n8n.nexladesenvolvimento.com.br/webhook/barbearia',      welcome:'Fala, chefe! Bora marcar um corte?' },
  { id:'advocacia',    name:'Advocacia',        icon:Scale,           desc:'Triagem jurídica e agendamento',                      url:'https://n8n.nexladesenvolvimento.com.br/webhook/advocacia',      welcome:'Olá! Em que posso te ajudar juridicamente?' },
  { id:'contabilidade',name:'Contabilidade',    icon:Calculator,      desc:'Dúvidas fiscais e atendimento',                       url:'https://n8n.nexladesenvolvimento.com.br/webhook/contabilidade',  welcome:'Olá! Posso ajudar com dúvidas fiscais, impostos ou abertura de empresa.' },
  { id:'custom',       name:'Crie seu agente',  icon:Wand2,           desc:'Monte um agente do zero — diga o que ele faz',        url:'https://n8n.nexladesenvolvimento.com.br/webhook/CriaAgenteTeste',welcome:'Vamos criar um agente do zero! Me conte: qual o nome do seu negócio e o que ele faz?' },
] as const;
type Agent = typeof AGENTS[number];

function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getUserId(): string {
  if (typeof window === 'undefined') return newId();
  try {
    const k = 'nexla_demo_user_id';
    let id = localStorage.getItem(k);
    if (!id) { id = newId(); localStorage.setItem(k, id); }
    return id;
  } catch {
    return newId();
  }
}

async function callAgent(url: string, message: string, sessionId: string, userId: string): Promise<string> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      message,
      timestamp: new Date().toISOString(),
      sessionId,
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  try {
    const data = JSON.parse(text);
    if (Array.isArray(data) && data[0]) {
      const first = data[0];
      return first.output || first.reply || first.message || first.text || JSON.stringify(first);
    }
    if (data?.output) return data.output;
    if (data?.reply)  return data.reply;
    if (data?.message)return data.message;
    if (data?.text)   return data.text;
    if (typeof data === 'string') return data;
    return JSON.stringify(data);
  } catch {
    return text || 'Sem resposta.';
  }
}

/* ─── Demo Chat — Product OS aesthetic ──────────────────────── */
const SUGGESTIONS = ['Como funciona?', 'Quais os preços?', 'Quero saber mais'];

export default function DemoChat() {
  const [selected, setSelected] = useState<Agent>(AGENTS[0]);
  const [messages, setMessages] = useState<{ role: 'user' | 'bot'; text: string }[]>([]);
  const [input, setInput]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [sessionId, setSessionId] = useState<string>(() => newId());
  const userIdRef = useRef<string>(getUserId());
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLInputElement>(null);

  /* Reset when agent changes */
  useEffect(() => {
    setMessages([{ role: 'bot', text: selected.welcome }]);
    setSessionId(newId());
    setInput('');
  }, [selected]);

  /* Auto-scroll to bottom */
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const sendText = async (text: string) => {
    if (!text || loading) return;
    setMessages(m => [...m, { role: 'user', text }]);
    setInput('');
    setLoading(true);
    try {
      const reply = await callAgent(selected.url, text, sessionId, userIdRef.current);
      setMessages(m => [...m, { role: 'bot', text: reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'erro desconhecido';
      setMessages(m => [...m, { role: 'bot', text: `⚠ Não consegui responder agora (${msg}). Tente novamente em alguns segundos.` }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    sendText(input.trim());
  };

  const reset = () => {
    setMessages([{ role: 'bot', text: selected.welcome }]);
    setSessionId(newId());
    setInput('');
    // Limpa a memória de todas as IAs (fire-and-forget)
    fetch('https://n8n.nexladesenvolvimento.com.br/webhook/memoraria', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: userIdRef.current,
        timestamp: new Date().toISOString(),
      }),
    }).catch(() => { /* silently ignore */ });
  };

  const ActiveIcon = selected.icon;
  const showSuggestions = messages.length <= 1 && !loading;

  return (
    <div className="grid lg:grid-cols-[340px_minmax(0,1fr)] gap-4 lg:gap-6 items-start min-w-0">

      {/* ══════ Agent Launcher (sidebar) ══════ */}
      <aside className="relative min-w-0">
        {/* Section label with line decoration */}
        <div className="hidden lg:flex items-center gap-3 mb-4">
          <div className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${C.indigo}40, transparent)` }} />
          <p className="font-mono text-[10px] tracking-[0.22em] uppercase whitespace-nowrap" style={{ color: C.indigo }}>
            11 setores
          </p>
          <div className="h-px flex-1" style={{ background: `linear-gradient(-90deg, ${C.indigo}40, transparent)` }} />
        </div>

        <div className="relative">
          <div className="flex lg:grid lg:grid-cols-2 gap-2 overflow-x-auto lg:overflow-x-visible pb-1 -mx-1 px-1 lg:mx-0 [&::-webkit-scrollbar]:hidden [scrollbar-width:none]">
            {AGENTS.map((a) => {
              const Icon = a.icon;
              const active = selected.id === a.id;
              return (
                <motion.button key={a.id}
                  onClick={() => setSelected(a)}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  className="group/agent relative shrink-0 flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all"
                  style={{
                    background: active ? `${C.indigo}0F` : C.surface,
                    border: `1px solid ${active ? `${C.indigo}55` : C.border}`,
                    boxShadow: active
                      ? `0 8px 24px -10px ${C.indigo}55, inset 1px 0 0 ${C.indigo}`
                      : 'none',
                  }}
                >
                  {/* Icon tile */}
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-all"
                    style={{
                      background: active
                        ? `linear-gradient(135deg, ${C.indigo}, ${C.violet})`
                        : `${C.indigo}10`,
                      color: active ? '#11111F' : C.indigo,
                      boxShadow: active ? `0 6px 16px -4px ${C.indigo}66, inset 0 1px 0 rgba(255,255,255,0.2)` : 'none',
                    }}>
                    <Icon size={16} strokeWidth={active ? 2.2 : 2} />
                  </div>

                  {/* Name */}
                  <span className="text-[13px] font-semibold whitespace-nowrap leading-tight"
                    style={{ color: C.text, fontFamily: "'Instrument Sans', sans-serif" }}>
                    {a.name}
                  </span>

                  {/* Active indicator */}
                  {active && (
                    <motion.div
                      layoutId="agentActive"
                      className="hidden lg:block w-1.5 h-1.5 rounded-full shrink-0 ml-auto"
                      style={{ background: C.indigo, boxShadow: `0 0 0 3px ${C.indigo}25` }}
                    />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Footer label */}
          <div className="hidden lg:flex items-center gap-1.5 mt-4 px-3 py-2 rounded-lg font-mono text-[10px]"
            style={{ background: 'rgba(255,255,255,0.04)', color: C.muted }}>
            <span style={{ color: C.green }}>●</span>
            <span>Todos os agentes online</span>
          </div>
        </div>
      </aside>

      {/* ══════ Chat Window (product mockup) ══════ */}
      <div className="relative min-w-0">
        {/* Floating ambient glow behind window */}
        <div aria-hidden className="absolute -inset-2 rounded-3xl opacity-50 pointer-events-none"
          style={{ background: `radial-gradient(circle at 50% 50%, ${C.indigo}15, transparent 60%)` }} />

        <div className="relative flex flex-col rounded-2xl overflow-hidden"
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            boxShadow: '0 40px 100px -30px rgba(0,0,0,0.6), 0 16px 40px -16px rgba(79,70,229,0.18), inset 0 1px 0 rgba(255,255,255,0.06)',
            height: 'clamp(460px, 70vh, 680px)',
          }}>

          {/* ─── Browser chrome: traffic lights + URL bar ─── */}
          <div className="flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2.5"
            style={{
              background: `linear-gradient(180deg, #17172B, ${C.soft})`,
              borderBottom: `1px solid ${C.border}`,
            }}>
            <div className="flex gap-1.5 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#FF5F57' }} />
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#FEBC2E' }} />
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#28C840' }} />
            </div>
            <div className="flex-1 flex items-center gap-2 px-2.5 md:px-3 py-1 rounded-md mx-1 md:mx-2 min-w-0 overflow-hidden"
              style={{ background: C.surface, border: `1px solid ${C.border}` }}>
              <span className="w-1.5 h-1.5 rounded-full shrink-0 pulse-dot" style={{ background: C.green }} />
              <span className="font-mono text-[10.5px] tracking-tight truncate min-w-0" style={{ color: C.muted }}>
                <span style={{ color: '#8A8AA6' }}>nexla.ai</span>
                <span style={{ color: C.text }}>/voce/esta/testando/nossos/</span>
                <span style={{ color: C.indigo }}>agentes</span>
              </span>
            </div>
            <motion.span
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:inline-flex items-center gap-1 font-mono text-[9px] font-bold tracking-widest uppercase shrink-0"
              style={{ color: C.green }}>
              <span className="w-1 h-1 rounded-full" style={{ background: C.green }} />
              LIVE
            </motion.span>
          </div>

          {/* ─── Agent header ─── */}
          <div className="relative px-5 py-4 flex items-center gap-3"
            style={{
              borderBottom: `1px solid ${C.border}`,
              background: `linear-gradient(135deg, ${C.indigo}08 0%, transparent 50%, ${C.violet}06 100%)`,
            }}>
            <motion.div
              key={selected.id}
              initial={{ scale: 0.6, rotate: -20, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: `linear-gradient(135deg, ${C.indigo}, ${C.violet})`,
                color: '#11111F',
                boxShadow: `0 10px 24px -6px ${C.indigo}66, inset 0 1px 0 rgba(255,255,255,0.25)`,
              }}>
              <ActiveIcon size={19} strokeWidth={2.2} />
            </motion.div>

            <div className="flex-1 min-w-0">
              <p className="font-display font-bold text-[15px] leading-tight tracking-tight" style={{ color: C.text }}>
                Agente {selected.name}
              </p>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="font-mono text-[10px] flex items-center gap-1.5" style={{ color: C.green }}>
                  <span className="w-1.5 h-1.5 rounded-full pulse-dot" style={{ background: C.green }} />
                  ONLINE
                </span>
                <span className="opacity-30 hidden sm:inline">·</span>
                <span className="font-mono text-[10px] hidden sm:inline" style={{ color: C.muted }}>IA Nexla</span>
                <span className="opacity-30 hidden md:inline">·</span>
                <span className="font-mono text-[10px] hidden md:inline" style={{ color: C.muted }}>resposta &lt; 3s</span>
              </div>
            </div>

            <motion.button onClick={reset}
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 350, damping: 20 }}
              title="Limpa a conversa e reseta a memória da IA"
              className="group inline-flex items-center gap-2 shrink-0 px-3 md:px-3.5 py-1.5 md:py-2 rounded-full text-[12px] md:text-[12.5px] font-semibold"
              style={{
                color: C.indigo,
                background: `${C.indigo}0A`,
                border: `1px solid ${C.indigo}30`,
              }}>
              <RefreshCw size={13} className="transition-transform duration-500 group-hover:-rotate-180" />
              <span className="hidden sm:inline">Reiniciar conversa</span>
              <span className="sm:hidden">Reiniciar</span>
            </motion.button>
          </div>

          {/* ─── Messages ─── */}
          <div ref={scrollRef}
            data-lenis-prevent
            className="agent-scroll flex-1 overflow-y-auto overflow-x-hidden px-3 md:px-5 py-5 space-y-4 relative min-w-0"
            style={{
              background: `radial-gradient(ellipse at 50% 0%, ${C.indigo}08, transparent 55%), linear-gradient(180deg, ${C.bg}, ${C.surface})`,
            }}>
            {/* Subtle dot grid pattern */}
            <div aria-hidden className="absolute inset-0 opacity-[0.025] pointer-events-none"
              style={{
                backgroundImage: `radial-gradient(${C.text} 1px, transparent 1px)`,
                backgroundSize: '22px 22px',
              }} />

            <AnimatePresence initial={false}>
              {messages.map((m, i) => {
                const isUser = m.role === 'user';
                const prev = messages[i - 1];
                const isFirstInGroup = !prev || prev.role !== m.role;
                return (
                  <motion.div key={`${sessionId}-${i}`}
                    initial={{ opacity: 0, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.35, ease }}
                    className={`relative flex items-end gap-2 ${isUser ? 'justify-end pl-9' : 'justify-start pr-9'} ${!isFirstInGroup ? 'mt-1' : ''}`}
                  >
                    {!isUser && (
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-opacity ${isFirstInGroup ? 'opacity-100' : 'opacity-0'}`}
                        style={isFirstInGroup ? {
                          background: `linear-gradient(135deg, ${C.indigo}, ${C.violet})`,
                          color: '#11111F',
                          boxShadow: `0 4px 10px -3px ${C.indigo}55`,
                        } : undefined}>
                        {isFirstInGroup && <ActiveIcon size={12} strokeWidth={2.3} />}
                      </div>
                    )}
                    <div className="flex flex-col min-w-0 max-w-[82%]" style={{ alignItems: isUser ? 'flex-end' : 'flex-start' }}>
                      {isFirstInGroup && (
                        <span className="font-mono text-[10px] mb-1 px-1" style={{ color: C.muted }}>
                          {isUser ? 'Você' : `Agente ${selected.name}`}
                        </span>
                      )}
                      <div className="px-4 py-2.5 text-[14px] leading-[1.55] whitespace-pre-wrap break-words"
                        style={isUser
                          ? {
                              background: `linear-gradient(135deg, ${C.indigo}, ${C.violet})`,
                              color: '#11111F',
                              borderRadius: isFirstInGroup ? '18px 18px 6px 18px' : '18px 6px 6px 18px',
                              boxShadow: `0 8px 20px -10px ${C.indigo}55, inset 0 1px 0 rgba(255,255,255,0.15)`,
                            }
                          : {
                              background: C.surface,
                              color: C.text,
                              border: `1px solid ${C.border}`,
                              borderRadius: isFirstInGroup ? '18px 18px 18px 6px' : '6px 18px 18px 6px',
                              boxShadow: 'none',
                            }}>
                        {m.text}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {loading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                className="relative flex items-end gap-2 justify-start pr-9">
                <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${C.indigo}, ${C.violet})`,
                    color: '#11111F',
                    boxShadow: `0 4px 10px -3px ${C.indigo}55`,
                  }}>
                  <ActiveIcon size={12} />
                </div>
                <div className="px-4 py-3 flex items-center gap-1.5"
                  style={{
                    background: C.surface,
                    border: `1px solid ${C.border}`,
                    borderRadius: '18px 18px 18px 6px',
                    boxShadow: 'none',
                  }}>
                  {[0, 1, 2].map(i => (
                    <motion.span key={i}
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: C.indigo }}
                      animate={{ y: [0, -4, 0], opacity: [0.3, 1, 0.3] }}
                      transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {/* Quick suggestion chips */}
            {showSuggestions && (
              <motion.div
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="relative pl-9">
                <p className="font-mono text-[10px] tracking-[0.18em] uppercase mb-2" style={{ color: C.muted }}>
                  ↳ Sugestões para começar
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s, i) => (
                    <motion.button key={s}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.4 + i * 0.08 }}
                      whileHover={{ scale: 1.04, y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => sendText(s)}
                      className="px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-all"
                      style={{
                        background: `linear-gradient(135deg, ${C.surface}, ${C.bg})`,
                        border: `1px solid ${C.indigo}25`,
                        color: C.indigo,
                        boxShadow: `0 2px 8px -3px ${C.indigo}25`,
                      }}>
                      {s}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}
          </div>

          {/* ─── Input bar ─── */}
          <form onSubmit={send}
            className="flex items-center gap-2 px-3 md:px-4 py-3"
            style={{ borderTop: `1px solid ${C.border}`, background: C.surface }}>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Pergunte algo..."
              disabled={loading}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full text-[14px] outline-none disabled:opacity-50"
              style={{
                background: C.bg,
                border: `1px solid ${C.border}`,
                color: C.text,
              }}
            />
            <motion.button
              type="submit"
              disabled={!input.trim() || loading}
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.05, rotate: -8 }}
              transition={{ type: 'spring', stiffness: 350, damping: 20 }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                background: `linear-gradient(135deg, ${C.indigo}, ${C.violet})`,
                color: '#11111F',
                boxShadow: `0 8px 20px -4px ${C.indigo}66, inset 0 1px 0 rgba(255,255,255,0.25)`,
              }}
              aria-label="Enviar mensagem">
              <Send size={15} />
            </motion.button>
          </form>

        </div>
      </div>
    </div>
  );
}
