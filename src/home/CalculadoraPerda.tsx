import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { whats, MSG } from './marca';

/* ─── Calculadora: quanto o WhatsApp sem resposta custa ─────────────
   clientes/mês = a × 4,3 × b/100 · perda/mês = clientes × c · perda/ano = × 12 */

declare global { interface Window { fbq?: (...args: unknown[]) => void } }

const brl = (v: number) => Math.round(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0, minimumFractionDigits: 0 });

function Slider({ id, rotulo, valor, texto, min, max, passo, onChange }: {
  id: string; rotulo: string; valor: number; texto: string; min: number; max: number; passo: number; onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex justify-between items-baseline gap-4 mb-1.5">
        <label htmlFor={id} className="font-semibold text-[15px]">{rotulo}</label>
        <output htmlFor={id} className="f-mono font-bold text-[15px] shrink-0" style={{ color: 'var(--nx-cyan)' }}>{texto}</output>
      </div>
      <input id={id} type="range" className="nx-range" min={min} max={max} step={passo} value={valor}
        onChange={e => onChange(Number(e.target.value))} aria-valuetext={texto} />
    </div>
  );
}

export default function CalculadoraPerda() {
  const [a, setA] = useState(30);
  const [b, setB] = useState(10);
  const [c, setC] = useState(300);
  const contou = useRef(false);
  // Meta Pixel: uma vez, quando o visitante mexe num slider (só dispara se o Pixel estiver na página)
  const mexeu = (set: (v: number) => void) => (v: number) => {
    set(v);
    if (!contou.current) { contou.current = true; window.fbq?.('trackCustom', 'CalculadoraUsada'); }
  };

  const clientes = (a * 4.3 * b) / 100;
  const mes = clientes * c;

  return (
    <div className="flex flex-wrap gap-12 items-center">
      <div className="flex-[1_1_420px] min-w-0">
        <p className="nx-k">02 · Calculadora</p>
        <h2 className="nx-h2">Quanto o seu WhatsApp está deixando na mesa?</h2>
        <p className="nx-lead">Mexa nos números do seu negócio. A conta considera só as mensagens que chegam quando ninguém pode responder.</p>
        <div className="flex flex-col gap-7 mt-9">
          <Slider id="calc-a" rotulo="Mensagens fora do horário por semana" valor={a} texto={String(a)} min={5} max={200} passo={5} onChange={mexeu(setA)} />
          <Slider id="calc-b" rotulo="Quantas viram cliente quando respondidas" valor={b} texto={`${b}%`} min={2} max={40} passo={1} onChange={mexeu(setB)} />
          <Slider id="calc-c" rotulo="Quanto vale um cliente para você" valor={c} texto={brl(c)} min={50} max={5000} passo={50} onChange={mexeu(setC)} />
        </div>
      </div>

      <div className="flex-[1_1_380px] min-w-0">
        <div className="rounded-[28px] p-7 sm:p-10" aria-live="polite"
          style={{ background: 'linear-gradient(160deg, rgba(47,255,252,.16), rgba(47,255,252,.02) 60%)', border: '1px solid rgba(47,255,252,.35)', boxShadow: '0 30px 80px -30px rgba(47,255,252,.45)' }}>
          <p className="f-mono text-[12px] font-bold tracking-[.16em]" style={{ color: 'var(--nx-cyan)' }}>VOCÊ PODE ESTAR PERDENDO</p>
          <p className="f-titulo font-bold mt-4 leading-none tracking-[-.02em] break-words" style={{ fontSize: 'clamp(44px, 7vw, 72px)' }}>{brl(mes)}</p>
          <p className="text-[17px] font-medium mt-2" style={{ color: '#C9C9DC' }}>por mês · <b className="text-white">{brl(mes * 12)}</b> por ano</p>
          <div className="h-px my-6" style={{ background: 'rgba(255,255,255,.12)' }} />
          <p className="text-[15px] leading-relaxed" style={{ color: '#C9C9DC' }}>
            São cerca de <b className="text-white">{Math.max(1, Math.round(clientes))} clientes por mês</b> que mandaram mensagem e não tiveram resposta a tempo.
          </p>
          <a className="nx-btn nx-btn-1 w-full mt-6" href={whats(MSG.calculadora)} target="_blank" rel="noopener noreferrer">
            Quero recuperar esses clientes <ArrowRight size={18} strokeWidth={2.2} />
          </a>
          <p className="text-[12.5px] mt-3.5" style={{ color: 'var(--nx-mute)' }}>Estimativa ilustrativa com os números que você escolheu.</p>
        </div>
      </div>
    </div>
  );
}
