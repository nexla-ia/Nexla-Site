import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Award, PlayCircle, ShieldCheck } from 'lucide-react';
import { T, LOGO, display, ease } from './ui';
import { LayoutPublico } from './AppLayout';
import { Link } from './router';
import { supabase, antesDoLancamento, diaHora, CAMPOS_LANCAMENTO, type Lancamento } from './supabase';
import { lerPreco, precoComLancamento, type Preco } from './dados';
import { reais } from './Compra';
import { lerVitrine, VideoVitrine, type ItemVitrine } from './vitrine';

/* Home da Academy para quem não entrou (/academy/): vitrine dos cursos publicados, lidos do banco.
 * Curso em pré-venda ganha o selo "Pré-venda", a data de lançamento e, se tiver vitrine, o 1º vídeo
 * tocando no lugar da capa. Cada card leva à página de venda (/curso/:slug), aberta para visitante.
 * Login fica em /entrar. */
type CursoHome = { id: string; slug: string; titulo: string; subtitulo: string | null; capa: string | null; ordem: number } & Lancamento;
type Item = CursoHome & { preco: Preco | null; video: ItemVitrine | null };

const BENEFICIOS = [
  { icone: PlayCircle, texto: 'Aula grátis antes de comprar' },
  { icone: Award, texto: 'Certificado ao concluir' },
  { icone: ShieldCheck, texto: '7 dias de garantia' },
];

function useCatalogo() {
  const [itens, setItens] = useState<Item[] | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const [cursos, produtos, vitrines] = await Promise.all([
        supabase.from('academy_courses').select(`id, slug, titulo, subtitulo, capa, ordem, ${CAMPOS_LANCAMENTO}`).eq('publicado', true).order('ordem'),
        supabase.from('academy_products').select('course_id, preco, preco_promocional, selo').eq('tipo', 'curso').eq('ativo', true),
        supabase.from('academy_courses').select('id, vitrine').eq('publicado', true), // sem o 037: erro, segue sem vídeo
      ]);
      if (!vivo) return;
      const precos = new Map(((produtos.data ?? []) as { course_id: string; preco: number; preco_promocional: number | null; selo: string | null }[])
        .map(p => [p.course_id, lerPreco(p)]));
      const videos = new Map(((vitrines.error ? [] : vitrines.data ?? []) as { id: string; vitrine: unknown }[])
        .map(v => [v.id, lerVitrine(v.vitrine)[0] ?? null]));
      setItens(((cursos.data ?? []) as CursoHome[]).map(c => ({
        ...c, preco: precoComLancamento(c, precos.get(c.id) ?? null), video: videos.get(c.id) ?? null,
      })));
    })();
    return () => { vivo = false; };
  }, []);
  return itens;
}

function CardCurso({ c }: { c: Item }) {
  const parado = useReducedMotion();
  const preLancamento = antesDoLancamento(c);
  const prevenda = preLancamento && !!c.prevenda && !!c.preco;
  const selo = prevenda ? 'Pré-venda' : preLancamento ? 'Em breve' : c.preco?.de != null ? c.preco.selo : null;
  // Pré-venda com vídeo na vitrine: o trecho toca no lugar da capa
  const comVideo = preLancamento && c.video;
  return (
    <motion.div initial={parado ? false : { opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, ease }}>
      <Link para={`/curso/${c.slug}`} className="group flex flex-col h-full rounded-2xl overflow-hidden transition-shadow hover:shadow-xl"
        style={{ background: T.card, border: `1px solid ${T.rule}` }}>
        <div className="relative aspect-video overflow-hidden" style={{ background: T.dark }}>
          {comVideo ? (
            <VideoVitrine item={c.video!} automatico legenda={false} className="absolute inset-0" />
          ) : c.capa ? (
            <div className="absolute inset-0 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.04]"
              style={{ backgroundImage: `url("${c.capa}")` }} />
          ) : (
            <img src={LOGO} alt="" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 object-contain opacity-90" />
          )}
          {selo && (
            <span className="absolute top-3 left-3 text-[12px] font-bold rounded-md px-2 py-1 text-white"
              style={{ background: prevenda ? 'var(--a-orange, #F97316)' : 'rgba(79,70,229,0.92)' }}>{selo}</span>
          )}
        </div>
        <div className="flex-1 flex flex-col p-5">
          <h3 className="font-bold text-[18px] leading-snug transition-colors group-hover:text-[color:var(--a-accent)]" style={display}>{c.titulo}</h3>
          {c.subtitulo && <p className="text-[14px] leading-relaxed mt-1.5 line-clamp-3" style={{ color: T.ink2 }}>{c.subtitulo}</p>}
          <div className="mt-auto pt-4 flex items-end justify-between gap-3">
            <div className="leading-tight">
              {preLancamento && c.lancamento_em && (
                <span className="block text-[12.5px] font-semibold mb-1" style={{ color: prevenda ? 'var(--a-orange, #F97316)' : T.accent }}>
                  Lança em {diaHora(c.lancamento_em)}
                </span>
              )}
              {c.preco ? (
                <>
                  {c.preco.de != null && <span className="block text-[12.5px]" style={{ color: T.mute }}>De <s>{reais(c.preco.de)}</s> por</span>}
                  <span className="block font-bold text-[20px]" style={{ ...display, color: c.preco.valor === 0 ? 'var(--a-green)' : T.ink }}>
                    {c.preco.valor === 0 ? 'Grátis' : reais(c.preco.valor)}
                  </span>
                </>
              ) : <span className="block font-semibold text-[15px]" style={{ color: T.mute }}>Em breve</span>}
            </div>
            <span className="inline-flex items-center gap-1 text-[14px] font-semibold shrink-0" style={{ color: T.accent }}>
              {prevenda ? 'Garantir vaga' : 'Ver curso'} <ArrowRight size={15} strokeWidth={2} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function HomePublica() {
  const itens = useCatalogo();
  return (
    <LayoutPublico>
      <section className="max-w-3xl">
        <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}
          className="font-bold leading-[1.05]" style={{ ...display, fontSize: 'clamp(34px,5vw,56px)' }}>
          Aprenda a criar com <span style={{ color: T.accent }}>IA</span>
        </motion.h1>
        <p className="text-[17px] leading-relaxed mt-4" style={{ color: T.ink2 }}>
          Cursos gravados, direto ao ponto, para criar com inteligência artificial. Assista no celular ou no computador, no seu ritmo.
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 mt-5 text-[14px]" style={{ color: T.mute }}>
          {BENEFICIOS.map(b => (
            <li key={b.texto} className="inline-flex items-center gap-2"><b.icone size={16} strokeWidth={1.75} style={{ color: T.accent }} /> {b.texto}</li>
          ))}
        </ul>
      </section>

      <section className="mt-10 md:mt-14">
        {itens === null ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {[0, 1, 2].map(i => <div key={i} className="rounded-2xl aspect-[4/3] animate-pulse" style={{ background: T.card, border: `1px solid ${T.rule}` }} />)}
          </div>
        ) : itens.length ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {itens.map(c => <CardCurso key={c.id} c={c} />)}
          </div>
        ) : (
          <p className="text-[15px]" style={{ color: T.mute }}>Novos cursos em breve.</p>
        )}
      </section>
    </LayoutPublico>
  );
}
