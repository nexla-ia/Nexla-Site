import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/* ─── Conversa de exemplo do topo ───────────────────────────────────
   As mensagens entram uma a uma a cada 1,5 s; antes de cada resposta da IA aparecem os 3 pontinhos
   e o status vira "digitando…". No fim, espera ~3 s e passa para o próximo segmento.
   Clicar numa aba fixa o segmento. Fora da tela, pausa. Com movimento reduzido, a conversa fica inteira e parada. */

type Msg = ['in' | 'out', string];
const SEGMENTOS: { label: string; quem: string; hora: string; msgs: Msg[] }[] = [
  {
    label: 'Clínica', quem: 'Assistente da clínica', hora: 'SÁBADO, 22:47', msgs: [
      ['in', 'Boa noite! Tem horário com dermatologista essa semana?'],
      ['out', 'Boa noite! Tem sim. Terça às 9h ou quarta às 15h, qual fica melhor?'],
      ['in', 'Terça às 9h'],
      ['out', 'Agendado: terça, 9h ✓ Te mando um lembrete na segunda.'],
    ],
  },
  {
    label: 'Advocacia', quem: 'Assistente do escritório', hora: 'SEXTA, 21:14', msgs: [
      ['in', 'Boa noite, Dr. Fui demitido hoje e não recebi nada. Vocês atendem trabalhista?'],
      ['out', 'Boa noite! Atendemos sim. Você tinha carteira assinada? Trabalhou lá quanto tempo?'],
      ['in', 'Sim, 3 anos.'],
      ['out', 'Consulta marcada com a Dra.: segunda, 10h ✓ Vou te mandar a lista de documentos.'],
    ],
  },
  {
    label: 'Loja', quem: 'Atendimento da loja', hora: 'DOMINGO, 07:05', msgs: [
      ['in', 'Vocês entregam no Jardim América?'],
      ['out', 'Entregamos sim! Taxa de R$ 8, chega em até 1 hora. Quer ver o catálogo?'],
      ['in', 'Quero'],
      ['out', 'Aqui está. Me diz o item e o tamanho que eu já separo pra você ✓'],
    ],
  },
];
const PASSO_MS = 1500;
const ESPERA_FIM = 2; // passos parados no fim da conversa (2 × 1,5 s ≈ 3 s)

export default function HeroChat() {
  const parado = !!useReducedMotion();
  const [estado, setEstado] = useState({ seg: 0, passo: 0, espera: 0, auto: true });
  const [visivel, setVisivel] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  // Pausa quando sai da tela
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (parado || !visivel) return;
    const t = window.setInterval(() => setEstado(s => {
      const n = SEGMENTOS[s.seg].msgs.length;
      if (s.passo < n) return { ...s, passo: s.passo + 1 };
      if (s.espera < ESPERA_FIM) return { ...s, espera: s.espera + 1 };
      return { ...s, seg: s.auto ? (s.seg + 1) % SEGMENTOS.length : s.seg, passo: 0, espera: 0 };
    }), PASSO_MS);
    return () => window.clearInterval(t);
  }, [parado, visivel]);

  const seg = SEGMENTOS[estado.seg];
  const passo = parado ? seg.msgs.length : estado.passo;
  const proxima = seg.msgs[passo];
  const digitando = !parado && proxima?.[0] === 'out';

  return (
    <div ref={ref} className="w-full flex flex-col items-center gap-4">
      <div role="tablist" aria-label="Segmento da conversa de exemplo" className="flex gap-2 flex-wrap justify-center">
        {SEGMENTOS.map((s, i) => (
          <button key={s.label} role="tab" aria-selected={i === estado.seg} className="nx-aba"
            onClick={() => setEstado({ seg: i, passo: 0, espera: 0, auto: false })}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="w-full max-w-[430px] rounded-[28px] overflow-hidden"
        style={{ background: '#0B141A', border: '1px solid rgba(47,255,252,.25)', boxShadow: '0 40px 100px -20px rgba(0,0,0,.7), 0 0 80px -30px rgba(47,255,252,.5)' }}>
        <div className="flex items-center gap-3 px-5 py-4" style={{ background: '#111B21' }}>
          <div className="w-10 h-10 rounded-full flex items-center justify-center f-mono text-[13px] font-bold shrink-0"
            style={{ background: '#2FFFFC', color: '#11111F' }} aria-hidden>IA</div>
          <div className="min-w-0">
            <div className="font-bold text-[15px]">{seg.quem}</div>
            <div className="text-[12px] font-medium" style={{ color: '#2FFFFC' }} aria-live="polite">{digitando ? 'digitando…' : 'online agora'}</div>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 px-[18px] pt-[18px] pb-[22px] min-h-[340px]">
          <div className="self-center f-mono text-[10.5px] font-bold tracking-[.12em] px-3 py-1.5 rounded-lg" style={{ color: '#8696A0', background: '#182229' }}>{seg.hora}</div>
          {seg.msgs.slice(0, passo).map((m, i) => (
            <div key={`${estado.seg}-${i}`} className={`nx-balao ${m[0] === 'in' ? 'nx-balao-in' : 'nx-balao-out'}`}>{m[1]}</div>
          ))}
          {digitando && (
            <div className="nx-balao nx-balao-out flex gap-[5px]" style={{ padding: '14px 16px' }} aria-label="digitando">
              <span className="nx-ponto" /><span className="nx-ponto" style={{ animationDelay: '.15s' }} /><span className="nx-ponto" style={{ animationDelay: '.3s' }} />
            </div>
          )}
        </div>
      </div>
      <p className="f-mono text-[12px] font-medium" style={{ color: 'var(--nx-mute)' }}>conversa de exemplo · troque o segmento acima</p>
    </div>
  );
}
