import { useState } from 'react';
import { ArrowRight, Mail, User, Phone, ShieldCheck, PlayCircle, CreditCard, Zap } from 'lucide-react';
import { T, display, campoCls, AuthLayout, ListaPainel, Campo, Mensagem, soDigitos, mascaraWhats } from './ui';
import { Link, parametro, BASE } from './router';
import { lerOrigem } from './rastreio';
import { evento } from './pixel';
import { supabase, erroAuth, marcarNovoLogin, desmarcarNovoLogin } from './supabase';
import { Caixa } from './CriarConta';

/* ─── /rapido — entrada rápida para quem vem do anúncio ─────────────────────
 * Comprar (?modo=compra) e a aula de amostra (?modo=amostra) não pedem mais senha nem Google:
 * só nome, e-mail e WhatsApp. A conta é criada na hora com uma senha aleatória e a pessoa
 * segue direto para o ?voltar= (a tela de pagamento ou a aula). Depois, um aviso no app pede
 * para ela criar a senha dela (user_metadata.senha_pendente), para entrar em outro aparelho.
 * Por quê: dentro do navegador do Instagram/Facebook o "Entrar com Google" é bloqueado pelo Google,
 * e senha + termos + Google antes de pagar travava quem vinha dos anúncios (0 cadastros em 137 visitas). */

const senhaAleatoria = () => {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(36).padStart(2, '0')).join('') + 'Aa1!';
};

const TEXTOS = {
  compra: {
    titulo: 'Falta pouco para começar',
    sub: 'Seus dados para liberar o acesso. Depois é só escolher Pix ou cartão.',
    botao: 'Continuar para o pagamento',
    painel: <>Seu acesso sai <span style={{ color: '#A5B4FC' }}>assim que o pagamento é aprovado</span>.</>,
  },
  amostra: {
    titulo: 'Assista à aula grátis',
    sub: 'Só seus dados para liberar a aula. Sem senha, sem cartão.',
    botao: 'Assistir agora',
    painel: <>A aula de amostra é <span style={{ color: '#A5B4FC' }}>grátis e sem compromisso</span>.</>,
  },
};

const VANTAGENS = [
  { icon: Zap,         titulo: 'Sem senha agora',           sub: 'Você cria a sua depois, com calma' },
  { icon: CreditCard,  titulo: 'Pix ou cartão em até 12x',  sub: 'Pagamento pelo Mercado Pago' },
  { icon: ShieldCheck, titulo: 'Garantia de 7 dias',        sub: 'Não gostou, devolvemos o valor' },
  { icon: PlayCircle,  titulo: 'Estude pelo celular',       sub: 'Progresso salvo aula a aula' },
];

export default function AcessoRapido() {
  const modo = parametro('modo') === 'amostra' ? 'amostra' : 'compra';
  const t = TEXTOS[modo];
  const voltar = parametro('voltar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [whats, setWhats] = useState('');
  const [marketing, setMarketing] = useState(false);
  const [erro, setErro] = useState('');
  const [jaTemConta, setJaTemConta] = useState(false);
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const entrar = `/entrar${voltar ? `?voltar=${encodeURIComponent(voltar)}` : ''}`;

  const continuar = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(''); setJaTemConta(false);
    if (nome.trim().split(/\s+/).length < 2) return setErro('Informe seu nome e sobrenome.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro('Informe um e-mail válido.');
    if (soDigitos(whats).length < 10) return setErro('Informe um WhatsApp válido com DDD.');
    setErro(''); setEnviando(true);
    marcarNovoLogin();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: senhaAleatoria(),
      options: {
        emailRedirectTo: `${window.location.origin}/academy${voltar && /^\/[\w\-/]*$/.test(voltar) ? voltar : '/painel'}`,
        data: {
          nome: nome.trim(), whatsapp: `55${soDigitos(whats)}`, consentimento_marketing: marketing,
          utm: lerOrigem(), senha_pendente: true, cadastro_rapido: modo,
        },
      },
    });
    setEnviando(false);
    if (error) {
      desmarcarNovoLogin();
      const m = error.message.toLowerCase();
      if (m.includes('already registered') || m.includes('already been registered')) { setJaTemConta(true); return; }
      return setErro(erroAuth(error.message));
    }
    evento('CompleteRegistration', { content_name: 'Nexla Academy', status: true }, data.user?.id); // Meta Pixel
    if (modo === 'amostra') evento('Lead', { content_name: 'Aula de amostra' });
    // Com sessão, o main.tsx leva para o ?voltar= sozinho
    if (!data.session) setAviso(`Enviamos um link para ${email.trim()}. Abra o e-mail para continuar.`);
  };

  return (
    <AuthLayout painel={<>
      <h1 className="font-bold leading-[1.08] mb-5" style={{ ...display, fontSize: 'clamp(34px,3.2vw,46px)' }}>{t.painel}</h1>
      <p className="text-[16px] leading-relaxed mb-10" style={{ color: T.darkMute }}>
        Sem baixar nada e sem criar senha agora: em menos de um minuto você está dentro.
      </p>
      <ListaPainel itens={VANTAGENS} />
    </>}>
      <h2 className="font-bold leading-tight mb-2" style={{ ...display, fontSize: 'clamp(28px,3vw,34px)' }}>{t.titulo}</h2>
      <p className="text-[15px] mb-8" style={{ color: T.mute }}>{t.sub}</p>

      <form onSubmit={continuar} noValidate className="space-y-5">
        <Campo label="Nome completo" icon={User}>
          <input className={campoCls} placeholder="Seu nome e sobrenome" value={nome}
            onChange={e => setNome(e.target.value)} autoComplete="name" />
        </Campo>
        <Campo label="E-mail" icon={Mail}>
          <input type="email" className={campoCls} placeholder="seu@email.com" value={email} inputMode="email"
            onChange={e => setEmail(e.target.value)} autoComplete="email" />
        </Campo>
        <Campo label="WhatsApp" icon={Phone}>
          <input className={campoCls} placeholder="(00) 00000-0000" value={whats} inputMode="tel"
            onChange={e => setWhats(mascaraWhats(e.target.value))} autoComplete="tel" />
        </Campo>

        <Caixa marcado={marketing} onChange={setMarketing}>
          Quero receber novidades e ofertas da Nexla por e-mail e WhatsApp. <span style={{ color: '#94A3B8' }}>(opcional)</span>
        </Caixa>

        {jaTemConta ? (
          <div className="rounded-[10px] px-4 py-3 text-[14px] leading-relaxed" style={{ background: 'var(--a-soft)', color: T.ink2 }}>
            Esse e-mail já tem conta na Academy.{' '}
            <Link para={entrar} className="font-semibold underline underline-offset-2" style={{ color: T.accent }}>Entre para continuar</Link>
            {' '}ou <Link para="/recuperar" className="font-semibold underline underline-offset-2" style={{ color: T.accent }}>crie uma senha nova</Link>.
          </div>
        ) : <Mensagem erro={erro} aviso={aviso} />}

        <button type="submit" disabled={enviando}
          className="acad-btn w-full h-12 rounded-[10px] inline-flex items-center justify-center gap-2.5 text-[15px] font-semibold text-white">
          {enviando ? 'Um instante…' : <>{t.botao} <ArrowRight size={17} strokeWidth={2} className="acad-arrow" /></>}
        </button>

        <p className="text-[12.5px] leading-relaxed text-center" style={{ color: T.mute }}>
          Ao continuar, você aceita os <a href={`${BASE}/termos`} target="_blank" rel="noopener" className="underline underline-offset-2">Termos de uso</a> e
          a <a href={`${BASE}/privacidade`} target="_blank" rel="noopener" className="underline underline-offset-2">Política de privacidade</a>.
        </p>
      </form>

      <p className="text-[14.5px] text-center mt-7" style={{ color: T.mute }}>
        Já tem conta?{' '}
        <Link para={entrar} className="font-semibold hover:underline underline-offset-4" style={{ color: T.accent }}>Entrar</Link>
      </p>
    </AuthLayout>
  );
}
