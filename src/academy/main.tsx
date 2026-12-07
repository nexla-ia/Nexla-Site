import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import Login from './Login';
import CriarConta from './CriarConta';
import AcessoRapido from './AcessoRapido';
import Painel from './Painel';
import Curso from './Curso';
import PaginaCurso from './PaginaCurso';
import HomePublica from './HomePublica';
import Certificado from './Certificado';
import Certificados from './Certificados';
import Perfil from './Perfil';
import Explorar from './Explorar';
import { Comprar, RetornoCompra } from './Compra';
// Área admin em arquivos separados: o aluno não baixa esse código
const AdminCursos = lazy(() => import('./admin/AdminCursos'));
const AdminCurso = lazy(() => import('./admin/AdminCurso'));
const VisaoGeral = lazy(() => import('./admin/VisaoGeral'));
const AdminComunidade = lazy(() => import('./admin/AdminComunidade'));
const AdminVendas = lazy(() => import('./admin/Vendas'));
const AdminMetricas = lazy(() => import('./admin/Metricas'));
const AdminLeads = lazy(() => import('./admin/Leads'));
import { Carregando } from './AppLayout';
import { useRota, navegar, parametro } from './router';
import { useSessao, useEhAdmin, useSessaoUnica, supabaseConfigurado, marcarNovoLogin } from './supabase';
import { iniciarTema } from './tema';
import { sincronizarPreferencias } from './preferencias';
import Legal from './Legal';
import Validar from './Validar';
import { EsqueciSenha, NovaSenha } from './Recuperar';
import CompletarCadastro, { useCadastroPendente } from './CompletarCadastro';
import { capturarOrigem, registrarVisita, salvarOrigemNoPerfil } from './rastreio';
import { iniciarPixel, evento } from './pixel';
import '../index.css';
import './academy.css';

/* Nexla Academy → nexla.com.br/academy
 * Sem login: / é a vitrine dos cursos (HomePublica), /entrar o login e /criar-conta o cadastro (aceitam ?voltar=...
 * para continuar de onde parou), /recuperar pede o link de nova senha. /nova-senha abre pelo link do e-mail (o Supabase já conecta a conta).
 * Públicas para todos (com ou sem login, inclusive admin): /termos, /privacidade e /validar(/:codigo).
 * /curso/:slug também abre sem login: é a página de venda (destino dos anúncios), com layout público.
 * Depois de entrar, o aluno cai em "Meus cursos" (que mostra todos os cursos disponíveis se ainda não tiver nenhum).
 * Do aluno (exigem login): /painel, /cursos, /comprar/:slug, /compra/:id, /certificado/:slug, /certificados, /perfil.
 * Admin (role = 'admin'): só a área admin — /admin, /admin/cursos, /admin/curso/:id, /admin/vendas, /admin/comunidade —
 * mais /curso/:slug para o "Ver como aluno". */
const TITULOS: Record<string, string> = {
  '/': 'Entrar', '/entrar': 'Entrar', '/criar-conta': 'Criar conta', '/rapido': 'Falta pouco', '/painel': 'Meus cursos',
  '/termos': 'Termos de uso', '/privacidade': 'Política de privacidade', '/validar': 'Validar certificado',
  '/recuperar': 'Recuperar senha', '/nova-senha': 'Nova senha',
  '/perfil': 'Meu perfil', '/certificados': 'Meus certificados', '/cursos': 'Explorar cursos',
  '/admin': 'Visão geral · Admin', '/admin/cursos': 'Cursos · Admin', '/admin/comunidade': 'Comunidade · Admin', '/admin/vendas': 'Vendas · Admin',
  '/admin/metricas': 'Métricas · Admin', '/admin/leads': 'Leads · Admin',
};

/* Para onde ir depois de entrar: o ?voltar= (só caminhos internos da Academy, nunca uma tela de acesso) ou o padrão */
const destinoVoltar = () => {
  const v = parametro('voltar');
  return v && /^\/[\w\-/]*$/.test(v) && !v.startsWith('//') && !['/', '/entrar', '/criar-conta', '/recuperar', '/rapido'].includes(v) ? v : null;
};

function Academy() {
  const rota = useRota();
  const sessao = useSessao();
  const telaAcesso = rota === '/' || rota === '/entrar' || rota === '/criar-conta' || rota === '/recuperar' || rota === '/rapido';
  const novaSenha = rota === '/nova-senha';
  const validar = rota === '/validar' || rota.startsWith('/validar/');
  const publica = rota === '/termos' || rota === '/privacidade' || validar;
  const curso = rota.match(/^\/curso\/([\w-]+)$/)?.[1];
  const certificado = rota.match(/^\/certificado\/([\w-]+)$/)?.[1];
  const comprar = rota.match(/^\/comprar\/([\w-]+)$/)?.[1];
  const retornoCompra = rota.match(/^\/compra\/([\w-]+)$/)?.[1];
  const adminCurso = rota.match(/^\/admin\/curso\/([\w-]+)$/)?.[1];
  const admin = useEhAdmin(sessao);
  useSessaoUnica(sessao); // 1 dispositivo por conta
  const [pendente, cadastroCompleto] = useCadastroPendente(sessao, admin); // conta nova pelo Google sem WhatsApp
  const uid = sessao?.user.id ?? null;
  useEffect(() => { sincronizarPreferencias(uid); }, [uid]); // tema e preferências de estudo salvos na conta

  useEffect(() => {
    if (sessao === undefined) return;
    // Logado na tela de acesso → admin vai ao painel admin; aluno volta para onde ia ou "Meus cursos"
    if (sessao && telaAcesso && admin !== undefined) {
      navegar(admin ? '/admin' : destinoVoltar() ?? '/painel', { substituir: true });
    }
    // Deslogado em qualquer outra tela → login, guardando para onde ia
    // (menos a página do curso, que o visitante vê como página de venda)
    if (!sessao && !telaAcesso && !publica && !novaSenha && !curso) navegar(`/entrar?voltar=${encodeURIComponent(rota)}`, { substituir: true });
    // Admin só usa a área admin (e as páginas de curso, pelo "Ver como aluno")
    if (sessao && admin && !telaAcesso && !publica && !novaSenha && !rota.startsWith('/admin') && !rota.startsWith('/curso/')) navegar('/admin', { substituir: true });
    // Aluno não tem área admin (os dados já seriam bloqueados pelo banco; aqui só não mostra a tela vazia)
    if (sessao && admin === false && rota.startsWith('/admin')) navegar('/painel', { substituir: true });
  }, [sessao, telaAcesso, publica, novaSenha, admin, rota, curso]);

  // Funil: registra a visita de cada página (menos de quem é admin e da área admin)
  useEffect(() => {
    if (sessao === undefined || (sessao && admin === undefined) || admin || rota.startsWith('/admin')) return;
    registrarVisita(rota, sessao?.user.id);
    if (sessao) salvarOrigemNoPerfil(sessao.user.id);
    iniciarPixel(sessao ? { email: sessao.user.email, id: sessao.user.id } : null); // Meta Pixel (só na 1ª vez)
    evento('PageView');
  }, [rota, sessao, admin]);

  useEffect(() => {
    const home = rota === '/' && sessao === null; // visitante na home vê a vitrine, não o login
    document.title = home ? 'Nexla Academy · Aprenda a criar com IA'
      : `${TITULOS[rota] ?? (curso ? 'Curso' : certificado ? 'Certificado' : 'Nexla Academy')} | Nexla Academy`;
  }, [rota, curso, certificado, sessao]);

  if (validar) return <Validar codigo={rota.startsWith('/validar/') ? decodeURIComponent(rota.slice(9)) : undefined} />;
  if (publica) return <Legal doc={rota === '/termos' ? 'termos' : 'privacidade'} />;
  if (sessao === undefined) return <Carregando />;
  if (novaSenha) return <NovaSenha sessao={sessao} />;
  if (!sessao) {
    if (rota === '/recuperar') return <EsqueciSenha />;
    if (rota === '/criar-conta') return <CriarConta />;
    if (rota === '/rapido') return <AcessoRapido />;
    if (rota === '/entrar') return <Login />;
    // Links antigos para o login (/?voltar=...) continuam abrindo o login
    if (rota === '/') return parametro('voltar') ? <Login /> : <HomePublica />;
    if (curso) return <PaginaCurso key={curso} sessao={null} slug={curso} nome="" />;
    return <Carregando />;
  }
  if (telaAcesso || admin === undefined) return <Carregando />;
  if (admin && !rota.startsWith('/admin') && !rota.startsWith('/curso/')) return <Carregando />;
  if (!admin && rota.startsWith('/admin')) return <Carregando />;
  if (pendente === undefined) return <Carregando />;
  if (pendente) return <CompletarCadastro sessao={sessao} aoConcluir={cadastroCompleto} />;
  const telaAdmin =
    rota === '/admin' ? <VisaoGeral sessao={sessao} />
    : rota === '/admin/cursos' ? <AdminCursos sessao={sessao} />
    : rota === '/admin/vendas' ? <AdminVendas sessao={sessao} />
    : rota === '/admin/metricas' ? <AdminMetricas sessao={sessao} />
    : rota === '/admin/leads' ? <AdminLeads sessao={sessao} />
    : rota === '/admin/comunidade' ? <AdminComunidade sessao={sessao} />
    : adminCurso ? <AdminCurso key={adminCurso} sessao={sessao} id={adminCurso} />
    : null;
  if (telaAdmin) return <Suspense fallback={<Carregando />}>{telaAdmin}</Suspense>;
  if (comprar) return <Comprar key={comprar} sessao={sessao} slug={comprar} />;
  if (retornoCompra) return <RetornoCompra key={retornoCompra} sessao={sessao} id={retornoCompra} />;
  if (rota === '/cursos') return <Explorar sessao={sessao} />;
  if (rota === '/perfil') return <Perfil sessao={sessao} />;
  if (rota === '/certificados') return <Certificados sessao={sessao} />;
  if (certificado) return <Certificado key={certificado} sessao={sessao} slug={certificado} />;
  if (curso) return <Curso key={curso} sessao={sessao} slug={curso} />;
  return <Painel sessao={sessao} />;
}

/* Aviso quando faltam VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY no deploy */
function NaoConfigurado() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#F1F5F9', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <div className="max-w-md text-center rounded-2xl p-8" style={{ background: '#FFFFFF', border: '1px solid rgba(15,23,42,0.10)' }}>
        <p className="font-bold text-[20px]" style={{ color: '#0F172A' }}>A Nexla Academy está em manutenção</p>
        <p className="text-[14.5px] mt-2" style={{ color: '#475569' }}>Volte em alguns minutos. Se o problema continuar, fale com a gente no WhatsApp.</p>
        <p className="text-[12px] mt-5" style={{ color: '#94A3B8' }}>Configuração do Supabase ausente neste deploy.</p>
      </div>
    </div>
  );
}

iniciarTema();
capturarOrigem(); // origem (UTM) da primeira visita
// Veio pelo link de nova senha: este aparelho assume a conta (senão a trava de 1 aparelho desconectaria no meio da troca)
if (window.location.pathname.endsWith('/nova-senha') && /type=recovery|code=/.test(window.location.hash + window.location.search)) marcarNovoLogin();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {supabaseConfigurado ? <Academy /> : <NaoConfigurado />}
  </StrictMode>
);
