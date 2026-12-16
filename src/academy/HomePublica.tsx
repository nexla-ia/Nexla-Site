import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { supabase, antesDoLancamento, CAMPOS_LANCAMENTO, type Lancamento } from './supabase';
import { BASE, navegar } from './router';
import { lerVitrine, type ItemVitrine } from './vitrine';
import { eventoCustom } from './pixel';
import './home-publica.css';

/* Home da Academy para quem não entrou (/academy/). Login fica em /entrar.
 * Os cursos vêm do banco (publicados), sem preço: o preço fica na página do curso.
 * A faixa "Feito 100% com IA" usa vídeos próprios e curtos (public/academy/video) mais os da coluna
 * vitrine de cada curso (SQL 037). Nunca vídeo de aula paga. */

const IMG = '/academy/img/';
const VID = '/academy/video/';
const ease = [0.2, 0.7, 0.2, 1] as const;

type Curso = {
  id: string; slug: string; titulo: string; subtitulo: string | null; capa: string | null; ordem: number;
  categoria: string | null; categorias: string[] | null; instrutor: string | null; vitrine?: unknown;
} & Lancamento;
type Card = Curso & { aulas: number | null };

/* ─── Dados ───────────────────────────────────────────────────── */
function useCursos() {
  const [cursos, setCursos] = useState<Card[] | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const campos = `id, slug, titulo, subtitulo, capa, ordem, categoria, categorias, instrutor, ${CAMPOS_LANCAMENTO}`;
      const ler = (sel: string) => supabase.from('academy_courses').select(sel).eq('publicado', true).order('ordem');
      let r = await ler(`${campos}, vitrine`);
      if (r.error) r = await ler(campos); // banco sem o 037: segue sem os vídeos da vitrine
      const lista = (r.data ?? []) as unknown as Curso[];
      // Quantas aulas cada curso tem (só os títulos são públicos: a ementa do 037)
      const contagens = await Promise.all(lista.map(c =>
        supabase.rpc('academy_ementa_publica', { p_slug: c.slug }).then(x => (x.error ? null : (x.data as unknown[] | null)?.length ?? null))));
      if (vivo) setCursos(lista.map((c, i) => ({ ...c, aulas: contagens[i] || null })));
    })();
    return () => { vivo = false; };
  }, []);
  return cursos;
}

/* ─── Peças ───────────────────────────────────────────────────── */
const semMovimento = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const economiaDeDados = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/* Link interno que também avisa o Pixel */
function Ir({ para, className, style, children, slug, acao, local, rotulo }: {
  para: string; className?: string; style?: React.CSSProperties; children: React.ReactNode;
  slug?: string; acao: 'ver-curso' | 'criar-conta'; local: string; rotulo?: string;
}) {
  return (
    <a href={BASE + para} className={className} style={style} aria-label={rotulo}
      onClick={e => {
        eventoCustom('CliqueCurso', { slug: slug ?? null, acao, local });
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navegar(para);
      }}>
      {children}
    </a>
  );
}

/* Rola até uma seção da página sem mudar a rota */
function irPara(e: React.MouseEvent, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  el.scrollIntoView({ behavior: semMovimento() ? 'auto' : 'smooth' });
}

/* Vídeo mudo em loop que só baixa e toca enquanto está na tela. Sem animação ou com economia de dados: só o poster. */
function VideoNaTela({ src, poster, alt }: { src: string; poster: string; alt: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ligado, setLigado] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v || semMovimento() || economiaDeDados() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setLigado(true); v.play().catch(() => undefined); } else v.pause();
    }, { threshold: 0.35 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  useEffect(() => { if (ligado) ref.current?.play().catch(() => undefined); }, [ligado]);
  return (
    <video ref={ref} src={ligado ? src : undefined} poster={poster} muted loop playsInline preload="none"
      disablePictureInPicture aria-label={alt} />
  );
}

/* Seção que sobe ao entrar na tela (uma vez) */
function Sobe({ children, atraso = 0, className, style, item = false }: {
  children: React.ReactNode; atraso?: number; className?: string; style?: React.CSSProperties; item?: boolean;
}) {
  const M = item ? motion.li : motion.div;
  return (
    <M className={className} style={style} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.8, ease, delay: atraso }}>
      {children}
    </M>
  );
}

function Marca() {
  return (
    <span className="flex items-center gap-2.5 sm:gap-3">
      <img src={`${IMG}simbolo-nexla.png`} alt="" width={30} height={30} style={{ width: 30, height: 30 }} />
      <span className="t hidden sm:inline" style={{ fontWeight: 300, fontSize: 19, letterSpacing: '.3em', paddingTop: 3 }}>NEXLA</span>
      <span className="m" style={{ fontWeight: 700, fontSize: 12, letterSpacing: '.16em', color: '#2FFFFC', border: '1px solid rgba(47,255,252,.4)', padding: '5px 9px', borderRadius: 8 }}>ACADEMY</span>
    </span>
  );
}

/* ─── Conteúdo fixo (textos do design) ────────────────────────── */
const MENU = [
  { id: 'cursos', label: 'Cursos' },
  { id: 'ganhar', label: 'Ganhar dinheiro' },
  { id: 'instrutores', label: 'Instrutores' },
  { id: 'duvidas', label: 'Dúvidas' },
];

type ItemFaixa = { tipo: 'v' | 'h'; selo: string; claro?: boolean; poster: string; video?: string; alt: string };
const FAIXA: ItemFaixa[] = [
  { tipo: 'v', selo: 'SÉRIE', poster: `${IMG}poster-serie-zumbi-ep1.jpg`, video: `${VID}serie-zumbi-ep1.mp4`, alt: 'Episódio 1 do Apocalipse Zumbi em Vilhena, feito com IA' },
  { tipo: 'h', selo: 'JOGO NO ROBLOX', claro: true, poster: `${IMG}poster-roblox-gameplay.jpg`, alt: 'Jogo Missão Sistema Solar no Roblox, feito com IA' },
  { tipo: 'v', selo: 'SÉRIE', poster: `${IMG}poster-serie-zumbi-cena.jpg`, video: `${VID}serie-zumbi-cena.mp4`, alt: 'Cena do Apocalipse Zumbi em Vilhena, feita com IA' },
  { tipo: 'h', selo: 'LOJA EM ROBUX', claro: true, poster: `${IMG}poster-roblox-arsenal.jpg`, alt: 'Loja de itens em Robux do jogo no Roblox' },
];

const GANHAR = [
  { k: '/vídeos para empresas', t: 'Padaria, barbearia, loja de roupa', d: 'Vídeo com personagem e voz por IA para o Instagram delas. Você entrega em horas e cobra por mês.' },
  { k: '/conteúdo próprio', t: 'Sua série, seus seguidores', d: 'Uma série que prende o público vira vitrine. Foi a do zumbi que trouxe um cliente pagando por um vídeo.' },
  { k: '/jogos', t: 'Jogo com loja em Robux', d: 'Você publica de graça no Roblox, coloca itens à venda e o Roblox faz a cobrança.' },
];

const EM_BREVE = [
  { k: '/apps', t: 'Aplicativos com o Claude', d: 'Do protótipo ao app publicado na loja.' },
  { k: '/sites', t: 'Sites que vendem', d: 'Landing pages e sites para clientes, no ar no mesmo dia.' },
  { k: '/sistemas', t: 'Sistemas e automações', d: 'Painéis, CRMs e automações para empresas.' },
];

const PASSOS = [
  { t: 'Crie sua conta grátis', d: 'Em 30 segundos, com e-mail ou Google.' },
  { t: 'Assista à 1ª aula', d: 'De graça, antes de decidir comprar.' },
  { t: 'Faça as tarefas', d: 'Cada aula termina com algo para criar, e você mostra no grupo.' },
  { t: 'Venda o seu serviço', d: 'Portfólio pronto, pacote montado e abordagem do primeiro cliente.' },
];

const INSTRUTORES = [
  { nome: 'Alisson Amorim', papel: 'FUNDADOR · NEXLA IA', foto: `${IMG}instrutor-alisson.jpg`, bio: ['22 anos, engenheiro da computação.', 'Trabalha com IA desde 2022 e criou a série Apocalipse Zumbi, gravada em Vilhena e feita inteira com IA.'] },
  { nome: 'Akira Ishigami', papel: 'DESENVOLVEDOR DE AUTOMAÇÕES · NEXLA IA', foto: `${IMG}instrutor-akira.jpg?v=2`, bio: ['21 anos, cursando Engenharia de Software.', 'Cria agentes de IA e automações para empresas e ensina a fazer jogos no Roblox com o Claude.'] },
];

const FAQ = [
  { q: 'Preciso saber programar, editar ou animar?', a: 'Não. A série do zumbi e o jogo do Roblox foram feitos dando ordens para a IA. O curso mostra cada passo na tela.' },
  { q: 'Preciso pagar o Claude e as outras ferramentas?', a: 'Dá para começar no plano gratuito. Nas aulas a gente mostra quando vale a pena pagar e qual plano escolher.' },
  { q: 'Funciona pelo celular?', a: 'As aulas você assiste no celular. Para produzir, o computador ajuda bastante.' },
  { q: 'Tem idade mínima?', a: 'Sim, 18 anos. As ferramentas de IA que usamos, como o Claude, exigem conta de maior de idade.' },
  { q: 'Vou ganhar dinheiro garantido?', a: 'Não existe garantia. A IA faz quase todo o trabalho, mas quem oferece e vende é você, e o curso ensina como.' },
];

/* ─── Seções ──────────────────────────────────────────────────── */
function Topo({ criarConta }: { criarConta: string }) {
  return (
    <header className="sticky top-0 z-20" style={{ background: 'rgba(11,11,22,.72)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,.07)' }}>
      <div className="ah-wrap flex items-center justify-between gap-3 sm:gap-5" style={{ minHeight: 72 }}>
        <a href={`${BASE}/`} onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: semMovimento() ? 'auto' : 'smooth' }); }} aria-label="Nexla Academy, início">
          <Marca />
        </a>
        <nav aria-label="Seções" className="hidden lg:flex gap-[26px]" style={{ font: "500 15px 'Instrument Sans'" }}>
          {MENU.map(m => <a key={m.id} href={`#${m.id}`} onClick={e => irPara(e, m.id)} style={{ color: '#C9C9DC' }} className="hover:!text-white">{m.label}</a>)}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2.5">
          <a href={`${BASE}/entrar`} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); navegar('/entrar'); }}
            className="inline-flex items-center px-3" style={{ font: "600 15px 'Instrument Sans'", minHeight: 44 }}>Entrar</a>
          <Ir para={criarConta} acao="criar-conta" local="topo" className="ah-btn ah-btn-1" style={{ minHeight: 44, padding: '0 18px', fontSize: 15 }}>
            <span>Criar conta<span className="hidden sm:inline"> grátis</span></span>
          </Ir>
        </div>
      </div>
    </header>
  );
}

function Hero({ criarConta }: { criarConta: string }) {
  return (
    <section className="relative overflow-hidden" style={{ background: '#11111F' }}>
      <div className="ah-grade" />
      <div className="ah-brilho" style={{ width: 600, height: 600, right: -100, top: -120, background: 'rgba(47,255,252,.2)' }} />
      <div className="ah-wrap relative flex flex-wrap items-center gap-10 pt-14 pb-16 sm:pt-[88px] sm:pb-24">
        <div style={{ flex: '1 1 540px', minWidth: 0 }}>
          <Sobe><p className="ah-k">Nexla Academy · cursos de IA na prática</p></Sobe>
          <Sobe atraso={0.08}>
            <h1 className="t" style={{ fontWeight: 700, fontSize: 'clamp(40px, 7vw, 70px)', lineHeight: 1.02, margin: 0, letterSpacing: '-.025em' }}>
              Aprenda a criar com o Claude. <span className="ah-gradiente">E a cobrar por isso.</span>
            </h1>
          </Sobe>
          <Sobe atraso={0.16}>
            <p className="ah-lead" style={{ fontSize: 'clamp(16px, 1.8vw, 19px)' }}>
              Séries animadas, jogos, aplicativos, sites e sistemas: tudo feito com IA, sem saber programar nem animar. Cursos gravados por quem fatura com isso de verdade.
            </p>
          </Sobe>
          <Sobe atraso={0.24} className="flex flex-wrap gap-3.5 mt-8 sm:mt-[34px]">
            <Ir para={criarConta} acao="criar-conta" local="hero" className="ah-btn ah-btn-1">Criar conta e ver a 1ª aula grátis →</Ir>
            <a href="#cursos" onClick={e => irPara(e, 'cursos')} className="ah-btn ah-btn-2">Ver os cursos</a>
          </Sobe>
          <Sobe atraso={0.32}>
            <ul className="flex flex-wrap gap-x-[22px] gap-y-2 mt-7 p-0 list-none" style={{ font: "500 14px 'Instrument Sans'", color: '#C9C9DC' }}>
              <li>✓ Aula grátis antes de comprar</li><li>✓ Certificado ao concluir</li><li>✓ 7 dias de garantia</li>
            </ul>
          </Sobe>
        </div>
        <Sobe atraso={0.2} className="ah-palco" style={{ flex: '1 1 420px', minWidth: 0 }}>
          <div role="group" aria-label="Cenas de séries feitas com IA" className="absolute inset-0">
            <div className="ah-cel" style={{ '--r': '-8deg', left: '4%', top: 60, animationDelay: '-1s' } as React.CSSProperties}>
              <VideoNaTela src={`${VID}serie-zumbi-cena.mp4`} poster={`${IMG}poster-serie-zumbi-cena.jpg`} alt="Cena do Apocalipse Zumbi em Vilhena" />
            </div>
            <div className="ah-cel" style={{ '--r': '7deg', right: '4%', top: 70, animationDelay: '-2.5s' } as React.CSSProperties}>
              <img src={`${IMG}hero-zumbi-3.jpg`} alt="Cena do episódio 1 da série" loading="eager" />
            </div>
            <div className="ah-cel ah-cel-centro" style={{ '--r': '0deg' } as React.CSSProperties}>
              <VideoNaTela src={`${VID}serie-zumbi-ep1.mp4`} poster={`${IMG}poster-serie-zumbi-ep1.jpg`} alt="Episódio 1 do Apocalipse Zumbi em Vilhena" />
              <div className="m absolute" style={{ left: 12, right: 12, bottom: 12, fontWeight: 700, fontSize: 11, letterSpacing: '.1em', background: 'rgba(11,11,22,.85)', padding: '8px 10px', borderRadius: 10 }}>
                ▶ APOCALIPSE ZUMBI · 100% IA
              </div>
            </div>
          </div>
        </Sobe>
      </div>
    </section>
  );
}

function FeitoComIA({ extras }: { extras: ItemVitrine[] }) {
  const itens: ItemFaixa[] = [
    ...FAIXA,
    ...extras.map(v => ({ tipo: 'v' as const, selo: '100% IA', poster: v.poster_url, video: v.video_url, alt: v.titulo || 'Vídeo feito com IA' })),
  ];
  const cartao = (it: ItemFaixa, i: number, copia: boolean) => (
    <div key={`${copia ? 'c' : 'o'}${i}`} className={`ah-mq-item ${it.tipo === 'v' ? 'ah-mq-v' : 'ah-mq-h'}`}>
      {it.video
        ? <VideoNaTela src={it.video} poster={it.poster} alt={copia ? '' : it.alt} />
        : <img src={it.poster} alt={copia ? '' : it.alt} loading="lazy" />}
      <span className="ah-selo absolute" style={{ left: 10, top: 10, background: it.claro ? '#fff' : '#2FFFFC', color: '#11111F' }}>{it.selo}</span>
    </div>
  );
  return (
    <section className="overflow-hidden pt-16 pb-20 sm:pt-[72px] sm:pb-[88px]">
      <Sobe className="ah-wrap flex flex-wrap justify-between items-end gap-5 mb-[34px]">
        <div>
          <p className="ah-k">Feito 100% com IA</p>
          <h2 className="ah-h2" style={{ fontSize: 'clamp(30px, 4vw, 40px)' }}>Sem câmera, sem ator, sem código na mão</h2>
        </div>
        <p className="ah-cinza m-0" style={{ font: "400 16px/1.5 'Instrument Sans'", maxWidth: 420 }}>
          Tudo aqui foi criado com o Claude e ferramentas de IA. É exatamente o que você aprende a fazer.
        </p>
      </Sobe>
      <div className="ah-mq-trilho">
        <div className="ah-mq">
          {itens.map((it, i) => cartao(it, i, false))}
          <div aria-hidden="true" className="contents">{itens.map((it, i) => cartao(it, i, true))}</div>
        </div>
      </div>
    </section>
  );
}

function Ganhar() {
  return (
    <section id="ganhar" className="relative overflow-hidden py-20 sm:py-24" style={{ background: '#11111F' }}>
      <div className="ah-brilho" style={{ width: 520, height: 520, left: -120, top: '20%', background: 'rgba(47,255,252,.1)' }} />
      <div className="ah-wrap relative">
        <Sobe>
          <p className="ah-k">Isso vira dinheiro</p>
          <h2 className="ah-h2" style={{ maxWidth: 760 }}>Tem empresa na sua cidade esperando alguém que saiba fazer isso</h2>
        </Sobe>
        <div className="grid gap-[18px] mt-12" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {GANHAR.map((g, i) => (
            <Sobe key={g.k} atraso={i * 0.08} className="ah-card" style={{ padding: 30 }}>
              <div className="m" style={{ fontWeight: 700, fontSize: 13, color: '#2FFFFC' }}>{g.k}</div>
              <h3 className="t" style={{ fontWeight: 700, fontSize: 24, lineHeight: 1.15, margin: '12px 0 0' }}>{g.t}</h3>
              <p className="ah-cinza" style={{ font: "400 15px/1.55 'Instrument Sans'", margin: '8px 0 0' }}>{g.d}</p>
            </Sobe>
          ))}
        </div>
        <Sobe className="flex flex-wrap items-center gap-[22px] mt-[22px]"
          style={{ borderRadius: 22, padding: '26px 30px', border: '1px solid rgba(47,255,252,.3)', background: 'linear-gradient(90deg, rgba(47,255,252,.12), rgba(47,255,252,.02))' }}>
          <div className="t" style={{ fontWeight: 700, fontSize: 46, lineHeight: 1, color: '#2FFFFC' }}>R$ 50 mil+</div>
          <p style={{ font: "400 16px/1.5 'Instrument Sans'", color: '#D6D6E6', flex: '1 1 300px', margin: 0 }}>
            faturados com IA em 2026 pelo Alisson, que ensina aqui exatamente o caminho que ele usa. Resultado dele, não promessa: quem oferece e vende é você.
          </p>
        </Sobe>
      </div>
    </section>
  );
}

function CardCurso({ c }: { c: Card }) {
  const breve = antesDoLancamento(c);
  const prevenda = breve && !!c.prevenda;
  const selo = prevenda ? 'PRÉ-VENDA' : breve ? 'EM BREVE' : 'DISPONÍVEL';
  const trilha = (c.categorias?.[0] ?? c.categoria ?? '').trim();
  const professor = c.instrutor?.trim().split(/\s+/)[0];
  const detalhe = [c.aulas ? `${c.aulas} ${c.aulas === 1 ? 'aula' : 'aulas'}` : '', professor ? `com ${professor}` : ''].filter(Boolean).join(' · ');
  return (
    <article className="ah-card overflow-hidden flex flex-col w-full">
      <div className="relative" style={{ height: 230, background: '#11111F' }}>
        {c.capa
          ? <img src={c.capa} alt="" loading="lazy" className="w-full h-full object-cover" style={{ objectPosition: '50% 30%' }} />
          : <img src={`${IMG}simbolo-nexla.png`} alt="" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 opacity-80" />}
        <span className="ah-selo absolute" style={{ left: 16, top: 16, background: selo === 'DISPONÍVEL' ? '#2FFFFC' : '#fff', color: '#11111F' }}>{selo}</span>
      </div>
      <div className="flex-1 flex flex-col" style={{ padding: '26px 28px 30px' }}>
        {trilha && <div className="m uppercase" style={{ fontWeight: 700, fontSize: 12, color: '#2FFFFC', letterSpacing: '.14em' }}>{trilha}</div>}
        <h3 className="t" style={{ fontWeight: 700, fontSize: 28, lineHeight: 1.1, margin: '10px 0 0' }}>{c.titulo}</h3>
        {c.subtitulo && <p className="ah-cinza" style={{ font: "400 15px/1.55 'Instrument Sans'", margin: '10px 0 0' }}>{c.subtitulo}</p>}
        {detalhe && <p style={{ font: "500 14px 'Instrument Sans'", color: '#8A8AA6', margin: '8px 0 0' }}>{detalhe}</p>}
        <div className="mt-auto pt-[18px] flex items-center justify-between gap-3 flex-wrap">
          <span style={{ font: "600 14px 'Instrument Sans'", color: '#C9C9DC' }}>▶ 1ª aula grátis</span>
          <Ir para={`/curso/${c.slug}`} slug={c.slug} acao="ver-curso" local="cursos" rotulo={`${prevenda ? 'Garantir vaga' : 'Ver o curso'}: ${c.titulo}`}
            className={`ah-btn ah-btn-p ${prevenda ? 'ah-btn-3' : 'ah-btn-1'}`}>
            {prevenda ? 'Garantir vaga →' : 'Ver o curso →'}
          </Ir>
        </div>
      </div>
    </article>
  );
}

function Trilhas({ cursos }: { cursos: Card[] | null }) {
  return (
    <section id="cursos" className="py-20 sm:py-24">
      <div className="ah-wrap">
        <Sobe>
          <p className="ah-k">O que você aprende a criar</p>
          <h2 className="ah-h2">Uma ferramenta, várias profissões</h2>
          <p className="ah-lead">Com o Claude dá para fazer muito mais do que conversar. Cada trilha é um curso curto, com tarefa prática em cada aula.</p>
        </Sobe>
        <div className="grid md:grid-cols-2 gap-[18px] mt-12">
          {cursos === null
            ? [0, 1].map(i => <div key={i} className="ah-card animate-pulse" style={{ height: 470 }} aria-hidden="true" />)
            : cursos.map((c, i) => <Sobe key={c.id} atraso={(i % 2) * 0.08} className="flex"><CardCurso c={c} /></Sobe>)}
        </div>
        <div className="grid gap-[18px] mt-[18px]" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))' }}>
          {EM_BREVE.map((t, i) => (
            <Sobe key={t.k} atraso={i * 0.08} className="ah-card" style={{ padding: '26px 28px' }}>
              <div className="flex justify-between items-center gap-2.5">
                <div className="m" style={{ fontWeight: 700, fontSize: 12, color: '#2FFFFC' }}>{t.k}</div>
                <span className="ah-selo" style={{ border: '1px solid rgba(255,255,255,.2)', color: '#C9C9DC' }}>EM BREVE</span>
              </div>
              <h3 className="t" style={{ fontWeight: 700, fontSize: 22, margin: '12px 0 0' }}>{t.t}</h3>
              <p className="ah-cinza" style={{ font: "400 14.5px/1.5 'Instrument Sans'", margin: '6px 0 0' }}>{t.d}</p>
            </Sobe>
          ))}
        </div>
      </div>
    </section>
  );
}

function ComoFunciona() {
  return (
    <section className="py-20 sm:py-24" style={{ background: '#11111F' }}>
      <div className="ah-wrap">
        <Sobe>
          <p className="ah-k">Como funciona</p>
          <h2 className="ah-h2">Do zero ao primeiro cliente</h2>
        </Sobe>
        <ol className="grid gap-[18px] mt-12 p-0 list-none" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          {PASSOS.map((p, i) => (
            <Sobe key={p.t} item atraso={i * 0.08} className="ah-card" style={{ padding: 28 }}>
              <div className="ah-vazado" aria-hidden="true">{String(i + 1).padStart(2, '0')}</div>
              <h3 className="t" style={{ fontWeight: 700, fontSize: 21, margin: '16px 0 0' }}>{p.t}</h3>
              <p className="ah-cinza" style={{ font: "400 15px/1.55 'Instrument Sans'", margin: '8px 0 0' }}>{p.d}</p>
            </Sobe>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Instrutores() {
  return (
    <section id="instrutores" className="py-20 sm:py-24">
      <div className="ah-wrap">
        <Sobe>
          <p className="ah-k">Quem ensina</p>
          <h2 className="ah-h2">Gente que usa IA todo dia, em projeto de verdade</h2>
        </Sobe>
        <div className="grid gap-[18px] mt-12" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))' }}>
          {INSTRUTORES.map((p, i) => (
            <Sobe key={p.nome} atraso={i * 0.08} className="ah-card flex flex-col sm:flex-row gap-[22px] items-start" style={{ padding: 28 }}>
              <img src={p.foto} alt={p.nome} loading="lazy" width={96} height={96}
                style={{ width: 96, height: 96, borderRadius: '50%', objectFit: 'cover', border: '2px solid #2FFFFC', flex: 'none' }} />
              <div>
                <h3 className="t" style={{ fontWeight: 700, fontSize: 24, margin: 0 }}>{p.nome}</h3>
                <div className="m" style={{ fontWeight: 600, fontSize: 13, color: '#2FFFFC', marginTop: 4 }}>
                  {p.papel.split(' · ').map((parte, j) => (
                    <span key={j} className="whitespace-nowrap">{j > 0 && ' · '}{parte}</span>
                  ))}
                </div>
                {p.bio.map((linha, j) => (
                  <p key={j} className="ah-cinza" style={{ font: "400 15px/1.55 'Instrument Sans'", margin: j === 0 ? '12px 0 0' : '6px 0 0' }}>{linha}</p>
                ))}
              </div>
            </Sobe>
          ))}
        </div>
      </div>
    </section>
  );
}

function Duvidas() {
  const [aberta, setAberta] = useState(0);
  return (
    <section id="duvidas" className="py-20 sm:py-24" style={{ background: '#11111F' }}>
      <div className="ah-wrap flex flex-wrap gap-8 sm:gap-12">
        <Sobe style={{ flex: '1 1 320px', minWidth: 0 }}>
          <p className="ah-k">Dúvidas</p>
          <h2 className="ah-h2">Antes de você perguntar</h2>
        </Sobe>
        <Sobe style={{ flex: '2 1 520px', minWidth: 0, borderTop: '1px solid rgba(255,255,255,.1)' }}>
          {FAQ.map((f, i) => {
            const aberto = aberta === i;
            return (
              <div key={f.q} style={{ borderBottom: '1px solid rgba(255,255,255,.1)' }}>
                <h3 className="m-0" style={{ font: 'inherit' }}>
                  <button type="button" className="ah-faq" aria-expanded={aberto} aria-controls={`duvida-${i}`} id={`duvida-b-${i}`}
                    onClick={() => setAberta(aberto ? -1 : i)}>
                    <span>{f.q}</span>
                    <span className="m" aria-hidden="true" style={{ color: '#2FFFFC', fontSize: 20 }}>{aberto ? '−' : '+'}</span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {aberto && (
                    <motion.div id={`duvida-${i}`} role="region" aria-labelledby={`duvida-b-${i}`}
                      initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease }} style={{ overflow: 'hidden' }}>
                      <p className="ah-cinza" style={{ font: "400 16px/1.6 'Instrument Sans'", margin: '-6px 0 24px', maxWidth: 640 }}>{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Sobe>
      </div>
    </section>
  );
}

function ChamadaFinal({ criarConta }: { criarConta: string }) {
  return (
    <section className="relative overflow-hidden py-24 sm:py-[120px]">
      <div className="ah-grade" />
      <div className="ah-brilho" style={{ width: 700, height: 400, left: '20%', bottom: -200, background: 'rgba(47,255,252,.25)' }} />
      <Sobe className="ah-wrap relative text-center flex flex-col items-center">
        <h2 className="ah-h2" style={{ fontSize: 'clamp(38px, 6vw, 60px)', maxWidth: 820 }}>A primeira aula é por nossa conta.</h2>
        <p className="ah-lead" style={{ textAlign: 'center' }}>Crie a conta, assista e decida depois. Se comprar e não gostar, tem 7 dias de garantia.</p>
        <Ir para={criarConta} acao="criar-conta" local="final" className="ah-btn ah-btn-1 mt-9">Criar conta grátis →</Ir>
      </Sobe>
    </section>
  );
}

function Rodape() {
  const interno = (para: string) => (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); navegar(para); };
  return (
    <footer style={{ borderTop: '1px solid rgba(255,255,255,.08)' }} className="py-8">
      <div className="ah-wrap flex flex-wrap gap-[18px] justify-between items-center" style={{ font: "400 14px 'Instrument Sans'", color: '#9A9AB4' }}>
        <span>Nexla Academy · uma frente da Nexla Automação e Inteligência Artificial · Vilhena, RO</span>
        <nav aria-label="Links" className="flex gap-[22px]" style={{ color: '#B4B4CC' }}>
          <a href="https://www.nexla.com.br/" className="hover:!text-white">nexla.com.br</a>
          <a href={`${BASE}/termos`} onClick={interno('/termos')} className="hover:!text-white">Termos</a>
          <a href={`${BASE}/privacidade`} onClick={interno('/privacidade')} className="hover:!text-white">Privacidade</a>
        </nav>
      </div>
    </footer>
  );
}

/* ─── Página ──────────────────────────────────────────────────── */
export default function HomePublica() {
  const cursos = useCursos();

  // Fontes da marca (o resto da Academy usa outras) e fundo escuro enquanto a home está aberta
  useEffect(() => {
    const id = 'ah-fontes';
    if (!document.getElementById(id)) {
      const l = document.createElement('link');
      l.id = id; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;600;700&family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap';
      document.head.appendChild(l);
    }
    const fundo = document.body.style.background;
    document.body.style.background = '#0B0B16';
    const cor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const corAntes = cor?.content;
    if (cor) cor.content = '#0B0B16';
    return () => { document.body.style.background = fundo; if (cor && corAntes) cor.content = corAntes; };
  }, []);

  // "Criar conta" já volta para o primeiro curso disponível, onde está a 1ª aula grátis
  const primeiro = cursos?.find(c => !antesDoLancamento(c)) ?? cursos?.[0];
  const criarConta = primeiro ? `/rapido?modo=amostra&voltar=${encodeURIComponent(`/curso/${primeiro.slug}`)}` : '/criar-conta';
  const extras = (cursos ?? []).flatMap(c => lerVitrine(c.vitrine)).slice(0, 6);

  return (
    <MotionConfig reducedMotion="user">
      <div className="ah">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:p-3 focus:rounded-lg" style={{ background: '#2FFFFC', color: '#11111F' }}>Pular para o conteúdo</a>
        <Topo criarConta={criarConta} />
        <main id="conteudo">
          <Hero criarConta={criarConta} />
          <FeitoComIA extras={extras} />
          <Ganhar />
          <Trilhas cursos={cursos} />
          <ComoFunciona />
          <Instrutores />
          <Duvidas />
          <ChamadaFinal criarConta={criarConta} />
        </main>
        <Rodape />
      </div>
    </MotionConfig>
  );
}
