import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig, useInView, useMotionValue, useTransform, animate } from 'framer-motion';
import Lenis from 'lenis';
import { ArrowRight, Instagram, Menu, MessageCircle, Minus, Plus, X } from 'lucide-react';
import HeroChat from './home/HeroChat';
import CalculadoraPerda from './home/CalculadoraPerda';
import DemoChat from './home/DemoChat';
import TestimonialsSection from './home/Depoimentos';
import { whats, MSG, LOGO, ease, naTela, grupo, sobe } from './home/marca';
import './home/home.css';

/* ─── nexla.com.br · home ────────────────────────────────────────────
   Identidade da marca: fundo #0B0B16, destaque ciano #2FFFFC, Josefin Sans + Instrument Sans + JetBrains Mono.
   Design aprovado: claude.ai/artifact/7W345NEAnkEc7xFP3b5mkv. Os estilos ficam em home/home.css (só a home carrega). */

const MENU = [
  { id: 'solucoes', label: 'Soluções' },
  { id: 'calculadora', label: 'Calculadora' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'academy', label: 'Academy' },
  { id: 'faq', label: 'Dúvidas' },
];

const MARQUEE = ['Responde em segundos', 'Agenda no Google Agenda', 'Faz a triagem', 'Cobra a mensalidade', 'Lança prazos e audiências', 'Envia lembretes', 'Passa para a equipe quando precisa'];

const CLIENTES_TOPO = [
  { src: '/img/clientes/bruna.jpg', alt: 'Dra. Bruna' },
  { src: '/img/clientes/viagemilhas.jpg', alt: 'Cliente da Viagem & Milhas' },
  { src: '/img/clientes/centro-terapeutico.jpg', alt: 'Cliente do Centro Terapêutico' },
  { src: '/img/clientes/canal-noticias.jpg', alt: 'Cliente do canal de notícias' },
];

const PASSOS = [
  { n: '01', titulo: 'Diagnóstico', texto: 'Uma conversa para entender como o seu atendimento funciona hoje e onde estão as perdas.' },
  { n: '02', titulo: 'Implantação', texto: 'A IA aprende os seus serviços, preços e regras, e entra no seu número com a sua cara.' },
  { n: '03', titulo: 'Acompanhamento', texto: 'A gente acompanha as conversas e ajusta. Suporte de gente de verdade, rápido.' },
];

const FAQ = [
  { q: 'Preciso trocar o número do WhatsApp?', a: 'Não. A IA entra no número que os seus clientes já conhecem, e a sua equipe continua vendo e respondendo as conversas.' },
  { q: 'E se a IA não souber responder?', a: 'Ela passa a conversa para a sua equipe na hora, com o resumo do que o cliente pediu. Ninguém fica sem resposta.' },
  { q: 'Quanto tempo leva para ficar pronto?', a: 'Depende do tamanho do atendimento e das integrações. No diagnóstico a gente já te passa o prazo do seu caso.' },
  { q: 'Quanto custa?', a: 'Plano mensal, com implantação que pode ser parcelada. O valor depende do volume de conversas e das integrações, e você recebe a proposta logo depois do diagnóstico.' },
];

const externo = { target: '_blank', rel: 'noopener noreferrer' } as const;

/* Contador que sobe quando aparece ("30+", "15+") */
function AnimatedCounter({ target }: { target: string }) {
  const numero = parseInt(target.replace(/\D/g, ''), 10);
  const sufixo = target.replace(/\d/g, '');
  const valor = useMotionValue(0);
  const texto = useTransform(valor, v => `${Math.round(v)}${sufixo}`);
  const ref = useRef<HTMLSpanElement>(null);
  const visto = useInView(ref, { once: true, margin: '-50px' });
  useEffect(() => {
    if (!visto) return;
    const c = animate(valor, numero, { duration: 1.6, ease: 'easeOut' });
    return () => c.stop();
  }, [visto, numero, valor]);
  return <motion.span ref={ref}>{texto}</motion.span>;
}

/* Seção com entrada: o conteúdo sobe com fade, filhos com 80 ms entre si */
function Secao({ id, fundo, className = '', children }: { id?: string; fundo?: 'alt'; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`relative scroll-mt-16 py-20 md:py-[104px] ${className}`} style={fundo === 'alt' ? { background: 'var(--nx-bg2)' } : undefined}>
      <motion.div className="nx-wrap relative" variants={grupo} initial="hidden" whileInView="show" viewport={naTela}>
        {children}
      </motion.div>
    </section>
  );
}
const Rotulo = ({ children }: { children: React.ReactNode }) => <motion.p variants={sobe} className="nx-k">{children}</motion.p>;
const Titulo = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <motion.h2 variants={sobe} className={`nx-h2 ${className}`}>{children}</motion.h2>;
const Lead = ({ children }: { children: React.ReactNode }) => <motion.p variants={sobe} className="nx-lead">{children}</motion.p>;

function Marca({ tamanho = 32 }: { tamanho?: number }) {
  const simbolo = Math.round(tamanho * 1.45); // o PNG do símbolo tem bastante margem em volta
  return (
    <span className="flex items-center gap-1.5">
      <img src={LOGO} alt="" width={simbolo} height={simbolo} style={{ width: simbolo, height: simbolo, margin: -tamanho * 0.2 }} className="object-contain" />
      <span className="f-titulo font-light text-white" style={{ fontSize: tamanho * 0.66, letterSpacing: '.34em', paddingTop: 4 }}>NEXLA</span>
    </span>
  );
}

export default function App() {
  const [menuAberto, setMenuAberto] = useState(false);
  const [mostrarFlutuante, setMostrarFlutuante] = useState(false);
  const [faqAberta, setFaqAberta] = useState(0);
  const topo = useRef<HTMLElement>(null);
  const lenis = useRef<Lenis | null>(null);

  /* Lenis (rolagem suave) continua */
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const l = new Lenis({ duration: 1.2, easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    lenis.current = l;
    let id = 0;
    const raf = (t: number) => { l.raf(t); id = requestAnimationFrame(raf); };
    id = requestAnimationFrame(raf);
    return () => { l.destroy(); lenis.current = null; cancelAnimationFrame(id); };
  }, []);

  /* Botão "Falar no WhatsApp" aparece depois que o topo sai da tela */
  useEffect(() => {
    const el = topo.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setMostrarFlutuante(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const irPara = (e: React.MouseEvent, id: string) => {
    const alvo = document.getElementById(id);
    if (!alvo) return;
    e.preventDefault();
    setMenuAberto(false);
    if (lenis.current) lenis.current.scrollTo(alvo, { offset: -72 });
    else alvo.scrollIntoView({ behavior: 'smooth' });
    history.replaceState(null, '', `#${id}`);
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="nx min-h-screen overflow-x-clip">

      {/* ── 1. Menu fixo em vidro ───────────────────────────────── */}
      <header className="fixed top-0 inset-x-0 z-40" style={{ background: 'rgba(11,11,22,.72)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,.07)' }}>
        <div className="nx-wrap flex items-center justify-between gap-5 min-h-[72px]">
          <a href="#inicio" onClick={e => irPara(e, 'inicio')} aria-label="Nexla, início"><Marca /></a>
          <nav aria-label="Seções" className="hidden lg:flex gap-7 text-[15px] font-medium">
            {MENU.map(m => (
              <a key={m.id} href={`#${m.id}`} onClick={e => irPara(e, m.id)} className="transition-colors hover:text-[color:var(--nx-cyan)]" style={{ color: '#C9C9DC' }}>{m.label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden sm:block">
              <a className="nx-btn nx-btn-1" style={{ minHeight: 44, padding: '0 22px', fontSize: 15 }} href={whats(MSG.topo)} {...externo}>Falar com a Nexla</a>
            </span>
            <button onClick={() => setMenuAberto(v => !v)} aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menuAberto} aria-controls="menu-celular"
              className="lg:hidden w-11 h-11 rounded-full flex items-center justify-center" style={{ color: '#fff', border: '1px solid rgba(255,255,255,.14)' }}>
              {menuAberto ? <X size={22} strokeWidth={1.75} /> : <Menu size={22} strokeWidth={1.75} />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menuAberto && (
            <motion.nav id="menu-celular" aria-label="Seções" className="lg:hidden overflow-hidden"
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease }}
              style={{ borderTop: '1px solid rgba(255,255,255,.07)' }}>
              <div className="nx-wrap py-3 flex flex-col">
                {MENU.map(m => (
                  <a key={m.id} href={`#${m.id}`} onClick={e => irPara(e, m.id)} className="py-3.5 text-[17px] font-medium" style={{ color: '#E2E2EE', borderBottom: '1px solid rgba(255,255,255,.06)' }}>{m.label}</a>
                ))}
                <a className="nx-btn nx-btn-1 mt-4 mb-2" href={whats(MSG.topo)} {...externo}>Falar com a Nexla</a>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main>
      {/* ── 2. Topo ─────────────────────────────────────────────── */}
      <section id="inicio" ref={topo} className="relative overflow-hidden pt-[72px]" style={{ background: 'var(--nx-bg2)' }}>
        <div className="nx-grade" />
        <div className="nx-brilho" style={{ width: 620, height: 620, right: -120, top: -160, background: 'rgba(47,255,252,.22)' }} />
        <div className="nx-brilho" style={{ width: 420, height: 420, left: -160, bottom: -140, background: 'rgba(47,120,255,.16)', animationDelay: '-6s' }} />
        <motion.div className="nx-wrap relative flex flex-wrap items-center gap-14 pt-14 md:pt-24 pb-16 md:pb-[72px]"
          variants={grupo} initial="hidden" animate="show">
          <div className="flex-[1_1_520px] min-w-0">
            <motion.p variants={sobe} className="nx-k">
              <span className="w-2 h-2 rounded-full" style={{ background: '#2FFFFC', boxShadow: '0 0 12px #2FFFFC' }} />IA no WhatsApp · Automação · Sistemas
            </motion.p>
            <motion.h1 variants={sobe} className="f-titulo font-bold m-0 leading-none tracking-[-.025em]" style={{ fontSize: 'clamp(42px, 6.4vw, 72px)' }}>
              Seu WhatsApp nunca mais fica <span className="nx-gradiente-texto">sem resposta.</span>
            </motion.h1>
            <motion.p variants={sobe} className="nx-lead" style={{ fontSize: 'clamp(17px, 1.7vw, 19px)' }}>
              A Nexla cria assistentes de IA que atendem, agendam e cobram pelo seu WhatsApp, 24 horas por dia. Para clínicas, escritórios e comércios que não podem perder cliente por demora.
            </motion.p>
            <motion.div variants={sobe} className="flex gap-3.5 flex-wrap mt-8">
              <a className="nx-btn nx-btn-1" href={whats(MSG.topo)} {...externo}>Quero isso no meu WhatsApp <ArrowRight size={18} strokeWidth={2.2} /></a>
              <a className="nx-btn nx-btn-2" href="#calculadora" onClick={e => irPara(e, 'calculadora')}>Quanto eu perco hoje?</a>
            </motion.div>
            <motion.div variants={sobe} className="flex items-center gap-3.5 mt-8 flex-wrap">
              <div className="flex">
                {CLIENTES_TOPO.map((c, i) => (
                  <img key={c.src} src={c.src} alt={c.alt} width={40} height={40} className="w-10 h-10 rounded-full object-cover"
                    style={{ border: '2px solid #11111F', marginLeft: i ? -12 : 0 }} />
                ))}
              </div>
              <p className="text-[14px] font-medium leading-snug" style={{ color: '#C9C9DC' }}>
                <b className="text-white">15+ empresas</b> atendendo com a Nexla todo mês<br />Top 10 mundial no NASA Space Apps
              </p>
            </motion.div>
          </div>
          <motion.div variants={sobe} className="flex-[1_1_400px] min-w-0">
            <HeroChat />
          </motion.div>
        </motion.div>

        {/* Faixa correndo */}
        <div className="relative overflow-hidden py-[22px]" style={{ borderTop: '1px solid rgba(255,255,255,.07)', borderBottom: '1px solid rgba(255,255,255,.07)', background: 'rgba(0,0,0,.25)' }}>
          <p className="sr-only">{MARQUEE.join(', ')}.</p>
          <div className="nx-marquee f-titulo font-semibold text-[18px] whitespace-nowrap" style={{ color: '#D6D6E6' }} aria-hidden>
            {[0, 1].map(k => MARQUEE.map(t => (
              <span key={`${k}-${t}`} className="flex gap-12"><span>{t}</span><span style={{ color: '#2FFFFC' }}>✦</span></span>
            )))}
          </div>
        </div>
      </section>

      {/* ── 3. 01 · Soluções (bento) ───────────────────────────── */}
      <Secao id="solucoes">
        <Rotulo>01 · Soluções</Rotulo>
        <Titulo>Uma IA treinada para o seu negócio</Titulo>
        <Lead>Cada segmento tem as perguntas, os prazos e as regras dele. A gente chega sabendo.</Lead>

        <motion.div variants={grupo} className="grid md:grid-cols-2 gap-[18px] mt-12 md:mt-[52px]">
          <motion.article variants={sobe} className="nx-card overflow-hidden flex flex-col md:row-span-2">
            <div className="relative h-[240px] md:h-[300px]">
              <img src="/img/clinica.jpg" alt="Recepção de clínica" loading="lazy" className="w-full h-full object-cover" />
              <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, transparent 40%, #14142A)' }} />
            </div>
            <div className="p-7 md:px-[30px] md:pb-8 flex flex-col gap-3 flex-1">
              <p className="f-mono text-[12px] font-bold tracking-[.16em]" style={{ color: '#2FFFFC' }}>CLÍNICAS · CLINISAC</p>
              <h3 className="f-titulo font-bold text-[30px] md:text-[32px] leading-[1.08] m-0">Agenda cheia, recepção leve</h3>
              <p className="text-[16px] leading-relaxed m-0" style={{ color: 'var(--nx-ink2)' }}>Triagem, agendamento, confirmação e lembrete pelo WhatsApp, com painel para a equipe assumir a conversa quando precisar.</p>
              <a className="nx-link mt-auto pt-2.5" href="https://www.clinisac.com.br/" {...externo}>Conhecer o CliniSac →</a>
            </div>
          </motion.article>

          <motion.article variants={sobe} className="nx-card overflow-hidden flex flex-col">
            <img src="/img/advosac-painel.jpg" alt="Painel do AdvoSac, com dados fictícios" loading="lazy" className="w-full h-[150px] object-cover object-left-top" style={{ background: '#fff' }} />
            <div className="p-6 md:px-7 md:pb-7 flex flex-col gap-2.5">
              <p className="f-mono text-[12px] font-bold tracking-[.16em]" style={{ color: '#2FFFFC' }}>ADVOCACIA · ADVOSAC</p>
              <h3 className="f-titulo font-bold text-[26px] leading-[1.1] m-0">O cliente das 22h não fica sem resposta</h3>
              <p className="text-[15px] leading-relaxed m-0" style={{ color: 'var(--nx-ink2)' }}>Atende, faz a triagem do caso e marca a consulta. Quem advoga continua sendo você.</p>
              <a className="nx-link pt-1" href={whats(MSG.advosac)} {...externo}>Conhecer o AdvoSac →</a>
            </div>
          </motion.article>

          <motion.article variants={sobe} className="nx-card p-6 md:px-7 md:pb-7 flex flex-col gap-2.5">
            <p className="f-mono text-[12px] font-bold tracking-[.16em]" style={{ color: '#2FFFFC' }}>COMÉRCIO E SERVIÇOS · NEXSAC</p>
            <h3 className="f-titulo font-bold text-[26px] leading-[1.1] m-0">Pedido e orçamento na hora</h3>
            <p className="text-[15px] leading-relaxed m-0" style={{ color: 'var(--nx-ink2)' }}>Horário, preço e entrega respondidos no pico, com a conversa indo para o setor certo.</p>
            <ul className="flex gap-2 flex-wrap mt-1.5" aria-label="Segmentos">
              {['Lojas', 'Barbearias', 'Restaurantes', 'Imobiliárias'].map(s => (
                <li key={s} className="text-[13px] font-medium px-3 py-1.5 rounded-full" style={{ border: '1px solid rgba(47,255,252,.35)' }}>{s}</li>
              ))}
            </ul>
            <a className="nx-link pt-1" href={whats(MSG.nexsac)} {...externo}>Conhecer o NexSAC →</a>
          </motion.article>
        </motion.div>

        <motion.div variants={grupo} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-[18px] mt-[18px]">
          {[
            { k: '/automação', t: 'Processos que rodam sozinhos', d: 'Planilhas, notas, cobranças e relatórios no n8n.' },
            { k: '/sistemas', t: 'Sistemas e apps sob medida', d: 'Do painel interno ao app na App Store e no Google Play.' },
            { k: '/integrações', t: 'Tudo conversando', d: 'CRM, ERP, agenda, banco e pagamentos integrados.' },
          ].map(c => (
            <motion.div key={c.k} variants={sobe} className="nx-card px-7 py-6">
              <p className="f-mono text-[12px] font-bold" style={{ color: '#2FFFFC' }}>{c.k}</p>
              <p className="f-titulo font-bold text-[20px] mt-2.5">{c.t}</p>
              <p className="text-[14.5px] leading-normal mt-1.5" style={{ color: 'var(--nx-ink2)' }}>{c.d}</p>
            </motion.div>
          ))}
        </motion.div>
      </Secao>

      {/* ── Demo com IA real dos 11 setores ────────────────────── */}
      <Secao id="experimente" fundo="alt">
        <Rotulo>Teste agora</Rotulo>
        <Titulo>Converse agora com um agente da Nexla</Titulo>
        <Lead>Escolha um setor e mande uma mensagem. Quem responde é a IA de verdade.</Lead>
        <motion.div variants={sobe} className="mt-10 md:mt-12">
          <DemoChat />
        </motion.div>
      </Secao>

      {/* ── 4. 02 · Calculadora ────────────────────────────────── */}
      <section id="calculadora" className="relative overflow-hidden scroll-mt-16 py-20 md:py-[104px]">
        <div className="nx-brilho" style={{ width: 520, height: 520, left: '50%', top: '10%', background: 'rgba(47,255,252,.12)' }} />
        <motion.div className="nx-wrap relative" variants={sobe} initial="hidden" whileInView="show" viewport={naTela}>
          <CalculadoraPerda />
        </motion.div>
      </section>

      {/* ── 5. 03 · Como funciona ──────────────────────────────── */}
      <Secao id="como-funciona" fundo="alt">
        <Rotulo>03 · Como funciona</Rotulo>
        <Titulo>Do primeiro papo ao WhatsApp atendendo</Titulo>
        <motion.div variants={grupo} className="grid md:grid-cols-3 gap-[18px] mt-12 md:mt-[52px]">
          {PASSOS.map(p => (
            <motion.div key={p.n} variants={sobe} className="nx-card p-[30px]">
              <span className="nx-vazado" aria-hidden>{p.n}</span>
              <h3 className="f-titulo font-bold text-[22px] mt-[18px]">{p.titulo}</h3>
              <p className="text-[15px] leading-relaxed mt-2" style={{ color: 'var(--nx-ink2)' }}>{p.texto}</p>
            </motion.div>
          ))}
        </motion.div>
      </Secao>

      {/* ── 6. 04 · Clientes reais ─────────────────────────────── */}
      <Secao id="clientes">
        <Rotulo>04 · Clientes reais</Rotulo>
        <Titulo>Quem usa, conta</Titulo>
        <TestimonialsSection />
      </Secao>

      {/* ── 7. 05 · Nexla Academy ──────────────────────────────── */}
      <Secao id="academy" fundo="alt">
        <div className="flex flex-wrap justify-between items-end gap-6">
          <div>
            <Rotulo>05 · Nexla Academy</Rotulo>
            <Titulo>Aprenda a criar com IA</Titulo>
            <Lead>Cursos gravados por quem usa IA todo dia em projetos reais. Aulas curtas, com tarefa prática em cada uma.</Lead>
          </div>
          <motion.a variants={sobe} className="nx-btn nx-btn-2" href="/academy/">Ver todos os cursos <ArrowRight size={18} strokeWidth={2.2} /></motion.a>
        </div>
        <motion.div variants={grupo} className="grid md:grid-cols-2 gap-[18px] mt-12">
          {[
            { href: '/academy/curso/videos-com-claude', img: '/img/academy-zumbi.jpg', alt: 'Cena da série Apocalipse Zumbi em Vilhena', pos: '50% 30%', selo: 'INSCRIÇÕES ABERTAS', seloFundo: '#2FFFFC',
              titulo: 'Primeiro Cliente com IA', texto: 'Crie vídeos e séries com IA, monte seu portfólio e feche o primeiro cliente. A série do zumbi em Vilhena foi feita assim.', cta: '1ª aula grátis →' },
            // Curso de Roblox ainda não cadastrado: leva à vitrine da Academy. Quando existir, trocar por /academy/curso/<slug>
            { href: '/academy/', img: '/img/academy-roblox.jpg', alt: 'Jogo Missão Sistema Solar no Roblox', pos: '50% 50%', selo: 'PRÉ-VENDA', seloFundo: '#FFFFFF',
              titulo: 'Seu Jogo no Roblox com IA', texto: 'Com o Akira: da ideia ao jogo publicado, com loja, sem escrever código na mão. O Missão Sistema Solar foi feito assim.', cta: 'Garantir na pré-venda →' },
          ].map(c => (
            <motion.a key={c.titulo} variants={sobe} href={c.href} className="nx-card group block overflow-hidden text-white">
              <div className="relative h-[220px] md:h-[260px] overflow-hidden">
                <img src={c.img} alt={c.alt} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" style={{ objectPosition: c.pos }} />
                <span className="absolute left-4 top-4 f-mono text-[11px] font-bold tracking-[.12em] px-3 py-[7px] rounded-full" style={{ background: c.seloFundo, color: '#11111F' }}>{c.selo}</span>
              </div>
              <div className="px-7 pt-[26px] pb-[30px]">
                <h3 className="f-titulo font-bold text-[28px] leading-[1.1] m-0">{c.titulo}</h3>
                <p className="text-[15px] leading-relaxed mt-2.5 mb-[18px]" style={{ color: 'var(--nx-ink2)' }}>{c.texto}</p>
                <span className="nx-link">{c.cta}</span>
              </div>
            </motion.a>
          ))}
        </motion.div>
      </Secao>

      {/* ── 8. 06 · Sobre / NASA ───────────────────────────────── */}
      <section id="sobre" className="relative overflow-hidden min-h-[460px] flex items-end scroll-mt-16">
        <img src="/img/nexla-sobre.jpg" alt="Equipe Nexla no NASA Space Apps Challenge" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(11,11,22,.96) 30%, rgba(11,11,22,.55))' }} />
        <motion.div className="nx-wrap relative w-full py-20" variants={grupo} initial="hidden" whileInView="show" viewport={naTela}>
          <Rotulo>06 · Sobre</Rotulo>
          <Titulo className="max-w-[640px]">De Vilhena para o Top 10 do mundo</Titulo>
          <Lead>A Nexla nasceu em 2025 em Rondônia. Levou o 1º lugar regional e ficou entre os 10 melhores do mundo no NASA Space Apps Challenge. Hoje atende empresas de todo o Brasil com a mesma engenharia.</Lead>
          <motion.dl variants={sobe} className="flex gap-10 flex-wrap mt-9">
            {[{ v: '30+', l: 'projetos entregues' }, { v: '15+', l: 'clientes com mensalidade' }, { v: 'Top 10', l: 'NASA Space Apps' }].map(n => (
              <div key={n.l} className="flex flex-col-reverse">
                <dt className="text-[14px] font-medium" style={{ color: '#C9C9DC' }}>{n.l}</dt>
                <dd className="f-titulo font-bold text-[44px] m-0" style={{ color: '#2FFFFC' }}>{/\d/.test(n.v) && n.v.endsWith('+') ? <AnimatedCounter target={n.v} /> : n.v}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>
      </section>

      {/* ── 9. 07 · Dúvidas ────────────────────────────────────── */}
      <Secao id="faq">
        <div className="flex flex-wrap gap-12">
          <div className="flex-[1_1_320px] min-w-0">
            <Rotulo>07 · Dúvidas</Rotulo>
            <Titulo>Antes de você perguntar</Titulo>
          </div>
          <motion.div variants={sobe} className="flex-[2_1_520px] min-w-0" style={{ borderTop: '1px solid rgba(255,255,255,.1)' }}>
            {FAQ.map((f, i) => {
              const aberta = faqAberta === i;
              return (
                <div key={f.q} style={{ borderBottom: '1px solid rgba(255,255,255,.1)' }}>
                  <h3 className="m-0">
                    <button className="nx-faq" aria-expanded={aberta} aria-controls={`faq-${i}`} id={`faq-b-${i}`} onClick={() => setFaqAberta(aberta ? -1 : i)}>
                      <span>{f.q}</span>
                      <span className="shrink-0" style={{ color: '#2FFFFC' }} aria-hidden>{aberta ? <Minus size={20} /> : <Plus size={20} />}</span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {aberta && (
                      <motion.div id={`faq-${i}`} role="region" aria-labelledby={`faq-b-${i}`} className="overflow-hidden"
                        initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }}>
                        <p className="text-[16px] leading-relaxed max-w-[640px] -mt-1.5 mb-6" style={{ color: 'var(--nx-ink2)' }}>{f.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </motion.div>
        </div>
      </Secao>

      {/* ── 10. Chamada final ──────────────────────────────────── */}
      <section id="contato" className="relative overflow-hidden py-24 md:py-[120px] scroll-mt-16" style={{ background: 'var(--nx-bg2)' }}>
        <div className="nx-grade" />
        <div className="nx-brilho" style={{ width: 700, height: 400, left: '20%', bottom: -200, background: 'rgba(47,255,252,.25)' }} />
        <motion.div className="nx-wrap relative text-center flex flex-col items-center" variants={grupo} initial="hidden" whileInView="show" viewport={naTela}>
          <motion.h2 variants={sobe} className="nx-h2 max-w-[860px]" style={{ fontSize: 'clamp(36px, 6vw, 64px)' }}>Quanto cliente o seu WhatsApp perdeu essa semana?</motion.h2>
          <motion.p variants={sobe} className="nx-lead text-center">Em 20 minutos a gente olha o seu atendimento e mostra, no seu caso, o que a IA resolveria.</motion.p>
          <motion.div variants={sobe} className="flex gap-3.5 flex-wrap justify-center mt-10">
            <a className="nx-btn nx-btn-1" href={whats(MSG.contato)} {...externo}>Conversar no WhatsApp <ArrowRight size={18} strokeWidth={2.2} /></a>
            <a className="nx-btn nx-btn-2" href="#calculadora" onClick={e => irPara(e, 'calculadora')}>Fazer a conta primeiro</a>
          </motion.div>
        </motion.div>
      </section>
      </main>

      {/* ── 11. Rodapé ─────────────────────────────────────────── */}
      {/* pb maior: o botão fixo do WhatsApp não cobre o texto do rodapé */}
      <footer className="pt-9 pb-24" style={{ borderTop: '1px solid rgba(255,255,255,.08)', background: 'var(--nx-bg)' }}>
        <div className="nx-wrap flex flex-wrap gap-5 justify-between items-center text-[14px]" style={{ color: '#9A9AB4' }}>
          <Marca tamanho={26} />
          <nav aria-label="Rodapé" className="flex gap-6 flex-wrap">
            <a href="#solucoes" onClick={e => irPara(e, 'solucoes')} className="hover:text-white" style={{ color: 'var(--nx-ink2)' }}>Soluções</a>
            <a href="/academy/" className="hover:text-white" style={{ color: 'var(--nx-ink2)' }}>Academy</a>
            <a href="https://www.instagram.com/nexla_ia/" {...externo} className="inline-flex items-center gap-1.5 hover:text-white" style={{ color: 'var(--nx-ink2)' }}><Instagram size={15} /> Instagram</a>
            <a href="/academy/privacidade" className="hover:text-white" style={{ color: 'var(--nx-ink2)' }}>Privacidade</a>
          </nav>
          <p>Nexla Automação e Inteligência Artificial Ltda · Vilhena, RO · {new Date().getFullYear()}</p>
        </div>
      </footer>

      {/* ── 12. WhatsApp fixo (depois que o topo sai da tela) ─── */}
      <AnimatePresence>
        {mostrarFlutuante && (
          <motion.a href={whats(MSG.topo)} {...externo} className="nx-btn nx-btn-1 fixed z-30 right-4 bottom-4 sm:right-6 sm:bottom-6"
            style={{ boxShadow: '0 14px 40px rgba(47,255,252,.4)' }}
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.3, ease }}>
            <MessageCircle size={19} strokeWidth={2.2} /> Falar no WhatsApp
          </motion.a>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
