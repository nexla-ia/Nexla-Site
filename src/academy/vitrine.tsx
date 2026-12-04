import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { T, display } from './ui';

/* ─── Vitrine "Feito 100% com IA" ──────────────────────────────────
   Vídeos curtos e mudos do que se cria no curso (coluna academy_courses.vitrine, SQL 037).
   Arquivos próprios no bucket público academy-vitrine: nunca o vídeo de uma aula paga.
   Para não pesar no 4G: nada baixa antes do card chegar perto da tela (poster e vídeo),
   e o vídeo só baixa quando a pessoa toca (ou passa o mouse, no computador). */

export type ItemVitrine = { titulo: string; video_url: string; poster_url: string };
export type Depoimento = { nome: string; texto: string; imagem_url: string };

const url = (v: unknown) => (typeof v === 'string' && v.startsWith('https://') ? v : '');
const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/* Lê a coluna sem confiar no formato (jsonb editado à mão, coluna ainda inexistente...) */
export const lerVitrine = (v: unknown): ItemVitrine[] => (Array.isArray(v) ? v : [])
  .map(x => ({ titulo: texto(x?.titulo), video_url: url(x?.video_url), poster_url: url(x?.poster_url) }))
  .filter(x => x.video_url);
export const lerDepoimentos = (v: unknown): Depoimento[] => (Array.isArray(v) ? v : [])
  .map(x => ({ nome: texto(x?.nome), texto: texto(x?.texto), imagem_url: url(x?.imagem_url) }))
  .filter(x => x.texto || x.imagem_url);

/* Liga quando o elemento chega perto da tela (uma vez) */
export function usePertoDaTela<E extends Element>(margem = '200px') {
  const ref = useRef<E>(null);
  const [perto, setPerto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || perto) return;
    if (!('IntersectionObserver' in window)) { setPerto(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setPerto(true); io.disconnect(); } }, { rootMargin: margem });
    io.observe(el);
    return () => io.disconnect();
  }, [perto, margem]);
  return [ref, perto] as const;
}

// Só um vídeo da vitrine tocando por vez
let tocando: HTMLVideoElement | null = null;

/* Um vídeo vertical: poster parado com botão de play; tocar alterna play/pausa.
   `automatico`: toca sozinho (mudo, em loop) enquanto está na tela, para o card da home. */
export function VideoVitrine({ item, automatico = false, className = '', legenda = true }: {
  item: ItemVitrine; automatico?: boolean; className?: string; legenda?: boolean;
}) {
  const [ref, perto] = usePertoDaTela<HTMLDivElement>();
  const video = useRef<HTMLVideoElement>(null);
  const [rodando, setRodando] = useState(false);
  const [pedido, setPedido] = useState(false); // já pediu para tocar: só então o vídeo ganha src

  const tocar = () => {
    const v = video.current;
    if (!v) return;
    if (tocando && tocando !== v) tocando.pause();
    tocando = v;
    v.play().catch(() => undefined);
  };
  useEffect(() => { if (pedido) tocar(); }, [pedido]);

  // Automático: toca quando visível e pausa fora da tela (respeita economia de dados e movimento reduzido)
  useEffect(() => {
    const el = ref.current;
    if (!automatico || !el || !('IntersectionObserver' in window)) return;
    const economia = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (economia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setPedido(true); video.current?.play().catch(() => undefined); }
      else video.current?.pause();
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [automatico]); // eslint-disable-line react-hooks/exhaustive-deps

  const alternar = (e: React.MouseEvent) => {
    if (automatico) return; // no card da home o clique é do link
    e.preventDefault();
    if (!pedido) { setPedido(true); return; }
    if (video.current?.paused) tocar(); else video.current?.pause();
  };
  const passarMouse = () => { if (!automatico && matchMedia('(hover: hover)').matches) { if (!pedido) setPedido(true); else tocar(); } };
  const sairMouse = () => { if (!automatico && matchMedia('(hover: hover)').matches) video.current?.pause(); };

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`} style={{ background: T.dark }}
      onClick={alternar} onMouseEnter={passarMouse} onMouseLeave={sairMouse}
      onKeyDown={e => { if (!automatico && (e.key === 'Enter' || e.key === ' ')) alternar(e as unknown as React.MouseEvent); }}
      tabIndex={automatico ? undefined : 0} role={automatico ? undefined : 'button'} aria-label={automatico ? undefined : `${rodando ? 'Pausar' : 'Assistir'}: ${item.titulo || 'vídeo'}`}>
      {perto && (
        <video ref={video} src={pedido ? item.video_url : undefined} poster={item.poster_url || undefined}
          muted loop playsInline preload="none" disablePictureInPicture
          onPlay={() => setRodando(true)} onPause={() => setRodando(false)}
          className="absolute inset-0 w-full h-full object-cover" />
      )}
      {!automatico && !rodando && (
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)' }}>
            <Play size={20} fill="#FFFFFF" color="#FFFFFF" className="ml-0.5" />
          </span>
        </span>
      )}
      {legenda && item.titulo && (
        <span className="absolute inset-x-0 bottom-0 px-3 pt-8 pb-2.5 text-[12.5px] font-semibold leading-snug text-white pointer-events-none"
          style={{ background: 'linear-gradient(transparent, rgba(2,6,23,0.85))' }}>
          {item.titulo}
        </span>
      )}
    </div>
  );
}

/* Faixa horizontal da página de venda: 3 a 6 vídeos verticais que rolam de lado */
export function FaixaVitrine({ itens }: { itens: ItemVitrine[] }) {
  if (!itens.length) return null;
  return (
    <section>
      <h2 className="font-bold text-[21px]" style={display}>Feito 100% com IA</h2>
      <p className="text-[14.5px] mt-1 mb-4" style={{ color: T.mute }}>Exemplos do que você aprende a criar. Toque para assistir.</p>
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-5 px-5 sm:mx-0 sm:px-0 [scrollbar-width:thin]">
        {itens.map(i => (
          <VideoVitrine key={i.video_url} item={i}
            className="shrink-0 snap-start w-[42vw] max-w-[12.5rem] sm:w-48 aspect-[9/16] rounded-2xl cursor-pointer" />
        ))}
      </div>
    </section>
  );
}
