import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Play, Volume2, VolumeX, X } from 'lucide-react';
import { ease, naTela, grupo, sobe } from './marca';

/* ─── 04 · Clientes reais ────────────────────────────────────────────
   Destaque da Dra. Bruna + grade com os vídeos de src/depoimentos (depoimento2..5).
   Todos abrem no mesmo modal (TestimonialModal), com a Bruna como primeiro item.
   Na página, os vídeos não baixam nada (preload="none" + poster); só tocam no modal. */

type Depoimento = { id: string; src: string; poster: string; name: string; role: string; vertical: boolean };

const _arquivos = import.meta.glob('../depoimentos/depoimento{2,3,4,5}.mp4', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlDe = (n: number) => Object.entries(_arquivos).find(([p]) => p.endsWith(`depoimento${n}.mp4`))?.[1] ?? '';

const BRUNA: Depoimento = {
  id: 'bruna', src: '/video/depoimento-bruna.mp4', poster: '/img/depoimento-bruna-poster.jpg',
  name: 'Dra. Bruna', role: 'Advogada · cliente há mais de 1 ano', vertical: false,
};
const GRADE: Depoimento[] = [
  { n: 2, name: 'Viagem & Milhas' },
  { n: 3, name: 'Centro Terapêutico' },
  { n: 4, name: 'Canal de notícias' },
  { n: 5, name: 'IA de estudos' },
].map(d => ({ id: `d${d.n}`, src: urlDe(d.n), poster: `/img/depoimentos/depoimento${d.n}.jpg`, name: d.name, role: 'Depoimento real', vertical: true }))
  .filter(d => d.src);
export const DEPOIMENTOS: Depoimento[] = [BRUNA, ...GRADE];

function TestimonialCard({ t, onClick }: { t: Depoimento; onClick: () => void }) {
  return (
    <motion.button variants={sobe} onClick={onClick} aria-label={`Assistir depoimento: ${t.name}`}
      className="nx-card group relative overflow-hidden text-left aspect-[9/13] w-full p-0" style={{ background: '#000' }}>
      <img src={t.poster} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="w-14 h-14 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
          style={{ background: 'rgba(47,255,252,0.92)', boxShadow: '0 0 0 10px rgba(47,255,252,0.15)' }}>
          <Play size={20} className="ml-1" fill="#11111F" color="#11111F" />
        </span>
      </span>
      <span className="absolute inset-x-0 bottom-0 p-4 text-[14px] font-semibold"
        style={{ background: 'linear-gradient(transparent, rgba(11,11,22,.95))' }}>
        {t.name}
      </span>
    </motion.button>
  );
}

function TestimonialModal({ items, openIndex, onClose, onIndexChange }: {
  items: Depoimento[]; openIndex: number; onClose: () => void; onIndexChange: (i: number) => void;
}) {
  const [muted, setMuted] = useState(false);
  const active = items[openIndex];

  // Teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && openIndex > 0) onIndexChange(openIndex - 1);
      if (e.key === 'ArrowRight' && openIndex < items.length - 1) onIndexChange(openIndex + 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openIndex, items.length, onClose, onIndexChange]);

  // Trava a rolagem da página
  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = orig; };
  }, []);

  const prev = () => openIndex > 0 && onIndexChange(openIndex - 1);
  const next = () => openIndex < items.length - 1 && onIndexChange(openIndex + 1);
  const botao = { background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.15)' };

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={`Depoimento: ${active.name}`}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(11,11,22,0.94)', backdropFilter: 'blur(24px)' }}
      onClick={onClose} data-lenis-prevent>
      <button onClick={onClose} aria-label="Fechar" autoFocus
        className="absolute top-4 right-4 md:top-6 md:right-6 w-11 h-11 rounded-full flex items-center justify-center text-white" style={botao}>
        <X size={20} />
      </button>

      <div className="absolute top-4 left-4 md:top-6 md:left-6 px-3 py-1.5 rounded-full f-mono text-[11px] font-bold tracking-widest text-white/80" style={botao}>
        {String(openIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
      </div>

      {openIndex > 0 && (
        <button onClick={e => { e.stopPropagation(); prev(); }} aria-label="Anterior"
          className="hidden md:flex absolute left-4 lg:left-10 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full items-center justify-center text-white" style={botao}>
          <ChevronLeft size={22} />
        </button>
      )}
      {openIndex < items.length - 1 && (
        <button onClick={e => { e.stopPropagation(); next(); }} aria-label="Próximo"
          className="hidden md:flex absolute right-4 lg:right-10 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full items-center justify-center text-white" style={botao}>
          <ChevronRight size={22} />
        </button>
      )}

      <motion.div key={active.id}
        initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease }}
        className={`relative rounded-2xl overflow-hidden ${active.vertical ? 'aspect-[9/16] h-[min(85vh,760px)] max-w-full' : 'aspect-video w-[min(92vw,1000px)] max-h-[80vh]'}`}
        style={{ background: '#000', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.7), 0 0 0 1px rgba(47,255,252,0.2)' }}
        onClick={e => e.stopPropagation()}>
        <video key={active.src} src={active.src} poster={active.poster} autoPlay controls playsInline muted={muted}
          className="w-full h-full object-contain" />
        <button onClick={() => setMuted(m => !m)} aria-label={muted ? 'Ativar som' : 'Silenciar'}
          className="absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center text-white"
          style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.18)' }}>
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
        <div className="absolute top-0 left-0 right-14 p-4 pointer-events-none" style={{ background: 'linear-gradient(rgba(0,0,0,0.7), transparent)' }}>
          <p className="f-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: '#2FFFFC' }}>Cliente Nexla</p>
          <p className="f-titulo text-[19px] font-bold text-white leading-tight mt-1">{active.name}</p>
          <p className="text-[13px] text-white/75">{active.role}</p>
        </div>
      </motion.div>

      <div className="md:hidden absolute bottom-6 left-0 right-0 flex items-center justify-center gap-3">
        <button onClick={e => { e.stopPropagation(); prev(); }} disabled={openIndex === 0} aria-label="Anterior"
          className="w-11 h-11 rounded-full flex items-center justify-center text-white disabled:opacity-30" style={botao}>
          <ChevronLeft size={18} />
        </button>
        <button onClick={e => { e.stopPropagation(); next(); }} disabled={openIndex >= items.length - 1} aria-label="Próximo"
          className="w-11 h-11 rounded-full flex items-center justify-center text-white disabled:opacity-30" style={botao}>
          <ChevronRight size={18} />
        </button>
      </div>
    </motion.div>
  );
}

export default function TestimonialsSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <>
      {/* Destaque da Dra. Bruna */}
      <motion.div variants={sobe} className="flex flex-wrap mt-12 md:mt-14 rounded-[28px] overflow-hidden" style={{ border: '1px solid rgba(255,255,255,.1)', background: '#0B0B16' }}>
        <div className="flex-[1_1_480px] min-w-0 relative min-h-[260px] sm:min-h-[340px]">
          <img src={BRUNA.poster} alt="Dra. Bruna, advogada, cliente da Nexla" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 hidden md:block" style={{ background: 'linear-gradient(90deg, transparent 55%, #0B0B16)' }} />
          <button onClick={() => setOpenIndex(0)} aria-label="Assistir o depoimento da Dra. Bruna"
            className="absolute left-6 bottom-6 sm:left-7 sm:bottom-7 w-[76px] h-[76px] rounded-full flex items-center justify-center transition-transform hover:scale-105"
            style={{ background: '#2FFFFC', boxShadow: '0 0 0 12px rgba(47,255,252,.2)' }}>
            <Play size={28} className="ml-1" fill="#11111F" color="#11111F" />
          </button>
        </div>
        <div className="flex-[1_1_420px] min-w-0 p-7 sm:p-12 flex flex-col justify-center gap-5">
          <p className="f-titulo font-semibold leading-[1.2] tracking-[-.01em] m-0" style={{ fontSize: 'clamp(26px, 3.2vw, 36px)' }}>
            <span style={{ color: '#2FFFFC' }}>“</span>É como se literalmente a minha secretária fosse esse serviço.<span style={{ color: '#2FFFFC' }}>”</span>
          </p>
          <p className="text-[16px] leading-relaxed m-0" style={{ color: 'var(--nx-ink2)' }}>
            “Todo compromisso que eu tenho, eu mando nesse número e ele faz os agendamentos para mim.”
          </p>
          <div className="flex items-center gap-3.5">
            <span className="w-[3px] h-10 rounded-sm" style={{ background: '#2FFFFC' }} />
            <div>
              <p className="font-bold text-[17px]">Dra. Bruna</p>
              <p className="text-[14px]" style={{ color: 'var(--nx-ink2)' }}>Advogada · cliente há mais de 1 ano</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Grade com os outros vídeos */}
      <motion.div variants={grupo} initial="hidden" whileInView="show" viewport={naTela}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-5">
        {GRADE.map((t, i) => <TestimonialCard key={t.id} t={t} onClick={() => setOpenIndex(i + 1)} />)}
      </motion.div>

      <AnimatePresence>
        {openIndex !== null && (
          <TestimonialModal items={DEPOIMENTOS} openIndex={openIndex} onClose={() => setOpenIndex(null)} onIndexChange={setOpenIndex} />
        )}
      </AnimatePresence>
    </>
  );
}
