import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Archive, ArrowDown, ArrowLeft, ArrowUp, Check, CheckCircle2, CircleDashed, Copy, Eye, Link2, Rocket, Send, FileText, ImageIcon, Layers, ListVideo, Paperclip, Pencil, Plus,
  Settings, Trash2, Upload, Users, Video, X,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { T, display, ease } from '../ui';
import { Carregando } from '../AppLayout';
import { Link, navegar, parametro } from '../router';
import { supabase, tempoTotal, plural, categoriasDe, antesDoLancamento, diaHora, type Lancamento } from '../supabase';
import AbaAlunos from './AbaAlunos';
import { CartaoVenda } from './Vendas';
import { CartaoBonus, CartaoInstrutor, CartaoPerguntas } from './BonusFaq';
import { CartaoVitrine, CartaoDepoimentos } from './VitrineAdmin';
import { SoAdmin, AdminLayout, gerarSlug, inputCls, Rotulo, Chave, botaoPrimario, botaoSecundario, CAPA_PADRAO, SalvarTudo, type ParteSalvavel } from './comum';

/* ─── Tipos ─────────────────────────────────────────────────────── */
type Material = { id: string; nome: string; arquivo: string; tamanho: number | null };
type AulaA = { id: string; titulo: string; descricao: string | null; ordem: number; duracao_seg: number; gratuita: boolean; video_id: string | null; academy_lesson_materials: Material[] };
type ModuloA = { id: string; titulo: string; ordem: number; academy_lessons: AulaA[] };
type CursoA = {
  id: string; slug: string; titulo: string; subtitulo: string | null; descricao: string | null; capa: string | null;
  publicado: boolean; arquivado?: boolean | null; ordem: number; destaque: boolean; categorias: string[] | null; nivel: string | null; instrutor: string | null;
  aprendizados: string[]; certificado: boolean; carga_horaria_h: number | null; academy_modules: ModuloA[];
} & Lancamento;

type Aba = 'aulas' | 'alunos' | 'config' | 'publicacao';
const MATERIAIS = 'academy-materiais';
const CAPAS = 'academy-capas';
const SELECT = 'id, slug, titulo, subtitulo, descricao, capa, publicado, arquivado, ordem, destaque, categorias, nivel, instrutor, aprendizados, certificado, carga_horaria_h, '
  + 'lancamento_em, antecipado_dias, prevenda, prevenda_preco, '
  + 'academy_modules(id, titulo, ordem, academy_lessons(id, titulo, descricao, ordem, duracao_seg, gratuita, video_id, academy_lesson_materials(id, nome, arquivo, tamanho)))';
const NIVEIS = [{ v: '', t: 'Não informar' }, { v: 'iniciante', t: 'Iniciante' }, { v: 'intermediario', t: 'Intermediário' }, { v: 'avancado', t: 'Avançado' }];

const ordenar = (c: CursoA): CursoA => ({
  ...c,
  aprendizados: c.aprendizados ?? [],
  academy_modules: [...c.academy_modules].sort((a, b) => a.ordem - b.ordem)
    .map(m => ({ ...m, academy_lessons: [...m.academy_lessons].sort((a, b) => a.ordem - b.ordem) })),
});
const kb = (n: number | null) => (n == null ? '' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const totalAulas = (c: CursoA) => c.academy_modules.reduce((s, m) => s + m.academy_lessons.length, 0);
const tempoAulas = (c: CursoA) => tempoTotal(c.academy_modules.reduce((s, m) => s + m.academy_lessons.reduce((x, a) => x + a.duracao_seg, 0), 0));

/* Reordena: troca o item de posição e regrava a ordem 1..n de quem mudou */
async function mover<X extends { id: string; ordem: number }>(tabela: string, itens: X[], i: number, delta: number) {
  const j = i + delta;
  if (j < 0 || j >= itens.length) return;
  const nova = [...itens];
  [nova[i], nova[j]] = [nova[j], nova[i]];
  await Promise.all(nova.map((x, k) => (x.ordem !== k + 1 ? supabase.from(tabela).update({ ordem: k + 1 }).eq('id', x.id) : null)));
}

function Cartao({ titulo, sub, children, perigo = false }: { titulo: string; sub?: string; children: React.ReactNode; perigo?: boolean }) {
  return (
    <section className="rounded-2xl p-6 md:p-7 grid md:grid-cols-[14rem_1fr] gap-5 md:gap-8"
      style={{ background: T.card, border: `1px solid ${perigo ? 'rgba(185,28,28,0.25)' : T.rule}` }}>
      <div>
        <h3 className="font-bold text-[16.5px]" style={{ ...display, color: perigo ? 'var(--a-red)' : T.ink }}>{titulo}</h3>
        {sub && <p className="text-[13px] mt-1 leading-relaxed" style={{ color: T.mute }}>{sub}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/* ─── Novo curso: só nome e endereço, o resto é na aba Configurações ── */
function NovoCurso() {
  const [titulo, setTitulo] = useState('');
  const [slug, setSlug] = useState('');
  const [manual, setManual] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !slug) return setErro('Informe o nome do curso.');
    setSalvando(true); setErro('');
    const { data, error } = await supabase.from('academy_courses').insert({ titulo: titulo.trim(), slug, publicado: false, ordem: 99 }).select('id').single();
    if (!error && data) await supabase.from('academy_modules').insert({ course_id: data.id, titulo: 'Módulo 1', ordem: 1 });
    setSalvando(false);
    if (error) return setErro(error.code === '23505' ? 'Já existe um curso com esse endereço.' : 'Não foi possível criar o curso.');
    navegar(`/admin/curso/${data.id}?aba=config`, { substituir: true });
  };

  return (
    <form onSubmit={criar} className="max-w-xl rounded-2xl p-6 md:p-7 space-y-5" style={{ background: T.card, border: `1px solid ${T.rule}` }}>
      <Rotulo texto="Nome do curso">
        <input className={inputCls} value={titulo} autoFocus placeholder="Ex.: Planilha no Automático"
          onChange={e => { setTitulo(e.target.value); if (!manual) setSlug(gerarSlug(e.target.value)); }} />
      </Rotulo>
      <Rotulo texto="Endereço" dica={`nexla.com.br/academy/curso/${slug || '...'}`}>
        <input className={inputCls} value={slug} onChange={e => { setManual(true); setSlug(gerarSlug(e.target.value)); }} />
      </Rotulo>
      <p className="text-[13px]" style={{ color: T.mute }}>O curso nasce como rascunho, com um módulo. Depois você completa foto, descrição e módulos em Configurações.</p>
      {erro && <p className="text-[13.5px]" style={{ color: 'var(--a-red)' }}>{erro}</p>}
      <button type="submit" disabled={salvando} className={botaoPrimario}>{salvando ? 'Criando…' : 'Criar curso'}</button>
    </form>
  );
}

/* Duração real do vídeo no Bunny (a função academy-video lê da página do player).
   É essa duração que o banco usa para exigir que o aluno assista 70% antes de concluir a aula. */
function useDuracaoVideo(aulaId: string, videoId: string) {
  const [estado, setEstado] = useState<{ seg: number | null; lendo: boolean; falhou: boolean }>({ seg: null, lendo: false, falhou: false });
  useEffect(() => {
    const id = videoId.trim();
    setEstado({ seg: null, lendo: false, falhou: false });
    if (!/^[0-9a-f-]{36}$/i.test(id)) return;
    let vivo = true;
    const t = window.setTimeout(async () => {
      setEstado({ seg: null, lendo: true, falhou: false });
      const { data } = await supabase.functions.invoke('academy-video', { body: { aula: aulaId, video: id } });
      if (!vivo) return;
      const seg = Number(data?.duracao_seg);
      setEstado(seg > 0 ? { seg, lendo: false, falhou: false } : { seg: null, lendo: false, falhou: true });
    }, 500);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [aulaId, videoId]);
  return estado;
}

const tempoVideo = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* ─── Editor de aula (janela) ────────────────────────────────────── */
function EditorAula({ aula, modulos, moduloAtual, onFechar, onSalvo }: {
  aula: AulaA; modulos: ModuloA[]; moduloAtual: string; onFechar: () => void; onSalvo: () => void;
}) {
  const [titulo, setTitulo] = useState(aula.titulo);
  const [descricao, setDescricao] = useState(aula.descricao ?? '');
  const [segundos, setSegundos] = useState(aula.duracao_seg); // lida do vídeo; à mão só se não der para ler
  const [minutos, setMinutos] = useState(String(Math.round(aula.duracao_seg / 60)));
  const [gratuita, setGratuita] = useState(aula.gratuita);
  const [videoId, setVideoId] = useState(aula.video_id ?? '');
  const duracao = useDuracaoVideo(aula.id, videoId);
  // Achou a duração no vídeo: é ela que vale (segundos exatos)
  useEffect(() => { if (duracao.seg !== null) setSegundos(duracao.seg); }, [duracao.seg]);
  const [moduloId, setModuloId] = useState(moduloAtual);
  const [materiais, setMateriais] = useState(aula.academy_lesson_materials);
  const [enviando, setEnviando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const salvar = async () => {
    if (!titulo.trim()) return setErro('Informe o título da aula.');
    setSalvando(true); setErro('');
    const destino = modulos.find(m => m.id === moduloId);
    const { error } = await supabase.from('academy_lessons').update({
      titulo: titulo.trim(), descricao: descricao.trim() || null,
      duracao_seg: Math.max(0, segundos),
      gratuita, video_id: videoId.trim() || null,
      ...(moduloId !== moduloAtual && destino ? { module_id: moduloId, ordem: destino.academy_lessons.length + 1 } : {}),
    }).eq('id', aula.id);
    setSalvando(false);
    if (error) return setErro('Não foi possível salvar a aula.');
    onSalvo();
  };

  const anexar = async (arquivos: FileList | null) => {
    if (!arquivos?.length) return;
    setEnviando(true); setErro('');
    for (const f of Array.from(arquivos)) {
      const caminho = `${aula.id}/${Date.now()}-${f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_')}`;
      const up = await supabase.storage.from(MATERIAIS).upload(caminho, f, { upsert: false });
      if (up.error) { setErro(`Falha ao enviar "${f.name}" (limite de 50 MB).`); continue; }
      const { data, error } = await supabase.from('academy_lesson_materials')
        .insert({ lesson_id: aula.id, nome: f.name, arquivo: caminho, tamanho: f.size }).select('id, nome, arquivo, tamanho').single();
      if (error) { await supabase.storage.from(MATERIAIS).remove([caminho]); setErro(`Falha ao registrar "${f.name}".`); continue; }
      setMateriais(m => [...m, data as Material]);
    }
    setEnviando(false);
  };

  const remover = async (m: Material) => {
    if (!window.confirm(`Apagar o material "${m.nome}"?`)) return;
    await supabase.storage.from(MATERIAIS).remove([m.arquivo]);
    await supabase.from('academy_lesson_materials').delete().eq('id', m.id);
    setMateriais(ms => ms.filter(x => x.id !== m.id));
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-4 overflow-y-auto"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: 'rgba(15,23,42,0.55)' }}>
      <motion.div role="dialog" aria-modal="true" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.3, ease }}
        className="relative w-full max-w-2xl rounded-2xl p-6 md:p-7 my-8" style={{ background: T.card }}>
        <button onClick={onFechar} aria-label="Fechar" className="absolute top-4 right-4 w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-100" style={{ color: T.mute }}>
          <X size={18} strokeWidth={1.75} />
        </button>
        <h2 className="font-bold text-[20px] mb-5" style={display}>Editar aula</h2>
        <div className="space-y-5">
          <Rotulo texto="Título da aula"><input className={inputCls} value={titulo} onChange={e => setTitulo(e.target.value)} /></Rotulo>
          <Rotulo texto="Módulo">
            <select className={inputCls} value={moduloId} onChange={e => setModuloId(e.target.value)}>
              {modulos.map((m, i) => <option key={m.id} value={m.id}>{i + 1}. {m.titulo}</option>)}
            </select>
          </Rotulo>
          <div>
            <Rotulo texto="ID do vídeo (Bunny Stream)" dica="Cole o ID do vídeo (Video ID / GUID) da biblioteca do Bunny Stream. A duração vem do próprio vídeo. Aula só com material? Deixe em branco: o aluno vê os arquivos para baixar no lugar do vídeo.">
              <input className={inputCls} value={videoId} placeholder="ex.: 3f2a9c1e-..." onChange={e => setVideoId(e.target.value)} />
            </Rotulo>
            {duracao.lendo && <p className="text-[12.5px] mt-1.5" style={{ color: T.mute }}>Lendo a duração do vídeo…</p>}
            {duracao.seg !== null && (
              <p className="text-[12.5px] mt-1.5 font-medium" style={{ color: 'var(--a-green)' }}>
                Duração: {tempoVideo(duracao.seg)} (lida do vídeo). O aluno precisa assistir 70% para concluir.
              </p>
            )}
            {duracao.falhou && (
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <p className="text-[12.5px] flex-1 min-w-[14rem]" style={{ color: 'var(--a-amber)' }}>
                  Não deu para ler a duração deste vídeo. Confira o ID ou informe os minutos.
                </p>
                <div className="w-32">
                  <Rotulo texto="Duração (min)">
                    <input className={inputCls} inputMode="decimal" value={minutos}
                      onChange={e => { setMinutos(e.target.value); setSegundos(Math.max(0, Math.round(Number(e.target.value.replace(',', '.')) * 60) || 0)); }} />
                  </Rotulo>
                </div>
              </div>
            )}
          </div>
          <Rotulo texto="Descrição (aparece abaixo do vídeo)">
            <textarea className="acad-field w-full rounded-[10px] px-3.5 py-3 text-[14.5px] leading-relaxed" rows={4} value={descricao} onChange={e => setDescricao(e.target.value)} />
          </Rotulo>
          <Chave ligado={gratuita} onChange={setGratuita} texto={gratuita ? 'Aula grátis (qualquer conta assiste)' : 'Só para alunos matriculados'} />

          <div className="pt-5" style={{ borderTop: `1px solid ${T.rule}` }}>
            <p className="text-[13px] font-semibold mb-2.5" style={{ color: T.ink2 }}>Materiais para baixar</p>
            {materiais.length === 0 && <p className="text-[13.5px] mb-3" style={{ color: T.mute }}>Nenhum material nesta aula.</p>}
            <ul className="space-y-2 mb-3">
              {materiais.map(m => (
                <li key={m.id} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: 'var(--a-soft2)', border: `1px solid ${T.rule}` }}>
                  <FileText size={16} strokeWidth={1.75} style={{ color: T.accent }} />
                  <span className="flex-1 min-w-0 text-[14px] truncate">{m.nome}</span>
                  <span className="text-[12px] shrink-0" style={{ color: T.mute }}>{kb(m.tamanho)}</span>
                  <button onClick={() => remover(m)} aria-label={`Apagar ${m.nome}`} className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-red-50" style={{ color: 'var(--a-red)' }}>
                    <Trash2 size={15} strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
            <label className={`${botaoSecundario} cursor-pointer`} style={{ color: T.ink, border: `1px dashed ${T.rule}` }}>
              <Upload size={16} strokeWidth={1.75} /> {enviando ? 'Enviando…' : 'Anexar arquivos (planilha, PDF…)'}
              <input type="file" multiple className="sr-only" disabled={enviando} onChange={e => { anexar(e.target.files); e.target.value = ''; }} />
            </label>
          </div>

          {erro && <p className="text-[13.5px]" style={{ color: 'var(--a-red)' }}>{erro}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onFechar} className={botaoSecundario} style={{ color: T.mute, border: `1px solid ${T.rule}` }}>Cancelar</button>
            <button onClick={salvar} disabled={salvando} className={botaoPrimario}>{salvando ? 'Salvando…' : 'Salvar aula'}</button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Aba Aulas: os vídeos do curso separados por módulo ─────────── */
function AbaAulas({ curso, recarregar, irConfig }: { curso: CursoA; recarregar: () => Promise<void>; irConfig: () => void }) {
  const [editando, setEditando] = useState<{ aula: AulaA; modulo: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const acao = async (fn: () => PromiseLike<unknown>) => { setOcupado(true); await fn(); await recarregar(); setOcupado(false); };

  const novaAula = async (m: ModuloA) => {
    setOcupado(true);
    const { data } = await supabase.from('academy_lessons')
      .insert({ module_id: m.id, titulo: 'Nova aula', ordem: m.academy_lessons.length + 1 })
      .select('id, titulo, descricao, ordem, duracao_seg, gratuita, video_id').single();
    await recarregar(); setOcupado(false);
    if (data) setEditando({ aula: { ...(data as Omit<AulaA, 'academy_lesson_materials'>), academy_lesson_materials: [] }, modulo: m.id });
  };
  const apagarAula = (a: AulaA) => window.confirm(`Apagar a aula "${a.titulo}"? O progresso e os comentários dos alunos nela também serão apagados.`)
    && acao(() => supabase.from('academy_lessons').delete().eq('id', a.id));

  const iconeBtn = 'w-8 h-8 rounded-md flex items-center justify-center hover:bg-slate-100 disabled:opacity-30';

  if (curso.academy_modules.length === 0) {
    return (
      <div className="rounded-2xl p-10 text-center" style={{ background: T.card, border: `1px dashed ${T.rule}` }}>
        <Layers size={28} strokeWidth={1.5} className="mx-auto" style={{ color: T.mute }} />
        <p className="font-semibold mt-3">Crie os módulos do curso primeiro</p>
        <p className="text-[14px] mt-1" style={{ color: T.mute }}>As aulas ficam organizadas dentro dos módulos.</p>
        <button onClick={irConfig} className={`${botaoPrimario} mt-5`}><Settings size={16} /> Ir para Configurações → Módulos</button>
      </div>
    );
  }

  return (
    <div className="space-y-5" style={{ opacity: ocupado ? 0.7 : 1 }}>
      {curso.academy_modules.map((m, mi) => (
        <section key={m.id} className="rounded-2xl overflow-hidden" style={{ background: T.card, border: `1px solid ${T.rule}` }}>
          <div className="flex items-center justify-between gap-3 px-5 py-3.5" style={{ background: 'var(--a-soft2)', borderBottom: `1px solid ${T.rule}` }}>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: T.accent }}>Módulo {mi + 1}</p>
              <h3 className="font-bold text-[16px] truncate" style={display}>{m.titulo}</h3>
            </div>
            <span className="text-[12.5px] shrink-0" style={{ color: T.mute }}>{m.academy_lessons.length} aula{m.academy_lessons.length === 1 ? '' : 's'}</span>
          </div>

          {m.academy_lessons.length === 0 && <p className="px-5 py-4 text-[13.5px]" style={{ color: T.mute }}>Nenhuma aula neste módulo.</p>}
          <ul>
            {m.academy_lessons.map((a, ai) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-2.5" style={ai ? { borderTop: `1px solid ${T.rule}` } : undefined}>
                {(() => {
                  const so = !a.video_id && a.academy_lesson_materials.length > 0; // aula só de material
                  return (
                    <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: a.video_id ? 'rgba(34,197,94,0.1)' : so ? 'rgba(79,70,229,0.08)' : 'rgba(245,158,11,0.12)', color: a.video_id ? 'var(--a-green)' : so ? T.accent : 'var(--a-amber)' }}
                      title={a.video_id ? 'Com vídeo' : so ? 'Aula de material' : 'Sem vídeo'}>
                      {so ? <FileText size={16} strokeWidth={1.75} /> : <Video size={16} strokeWidth={1.75} />}
                    </span>
                  );
                })()}
                <button onClick={() => setEditando({ aula: a, modulo: m.id })} className="flex-1 min-w-0 text-left">
                  <span className="block text-[14.5px] font-medium truncate" style={{ color: T.ink }}>{ai + 1}. {a.titulo}</span>
                  <span className="flex flex-wrap items-center gap-x-2.5 text-[12px]" style={{ color: T.mute }}>
                    {!a.video_id ? (a.academy_lesson_materials.length > 0 ? 'Material' : '') : a.duracao_seg < 60 ? `${a.duracao_seg} s` : `${Math.round(a.duracao_seg / 60)} min`}
                    {a.gratuita && <span className="font-semibold" style={{ color: T.accent }}>grátis</span>}
                    {!a.video_id && !a.academy_lesson_materials.length && <span style={{ color: 'var(--a-amber)' }}>sem vídeo</span>}
                    {a.academy_lesson_materials.length > 0 && <span className="inline-flex items-center gap-1"><Paperclip size={12} /> {a.academy_lesson_materials.length}</span>}
                  </span>
                </button>
                <button className={iconeBtn} disabled={ai === 0 || ocupado} onClick={() => acao(() => mover('academy_lessons', m.academy_lessons, ai, -1))} aria-label="Subir aula"><ArrowUp size={15} /></button>
                <button className={iconeBtn} disabled={ai === m.academy_lessons.length - 1 || ocupado} onClick={() => acao(() => mover('academy_lessons', m.academy_lessons, ai, 1))} aria-label="Descer aula"><ArrowDown size={15} /></button>
                <button className={iconeBtn} onClick={() => setEditando({ aula: a, modulo: m.id })} aria-label="Editar aula" style={{ color: T.accent }}><Pencil size={14} /></button>
                <button className={iconeBtn} disabled={ocupado} onClick={() => apagarAula(a)} aria-label="Apagar aula" style={{ color: 'var(--a-red)' }}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
          <div className="px-4 py-3" style={{ borderTop: `1px solid ${T.rule}` }}>
            <button disabled={ocupado} onClick={() => novaAula(m)} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold px-2 h-8 rounded-md hover:bg-slate-50" style={{ color: T.accent }}>
              <Plus size={15} strokeWidth={2} /> Adicionar aula neste módulo
            </button>
          </div>
        </section>
      ))}

      <AnimatePresence>
        {editando && <EditorAula key={editando.aula.id} aula={editando.aula} modulos={curso.academy_modules} moduloAtual={editando.modulo}
          onFechar={() => setEditando(null)} onSalvo={async () => { setEditando(null); await recarregar(); }} />}
      </AnimatePresence>
    </div>
  );
}

/* ─── Categorias do curso: etiquetas com #, uma ou várias ─────────── */
const MAX_CATEGORIAS = 5;
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function CampoCategorias({ valor, onChange, usadas }: { valor: string[]; onChange: (v: string[]) => void; usadas: string[] }) {
  const [texto, setTexto] = useState('');
  const tem = (t: string) => valor.some(v => semAcento(v) === semAcento(t));
  // Aceita uma ou várias separadas por vírgula; usa a grafia que já existe em outro curso ("automacao" vira "Automação")
  const adicionar = (bruto: string) => {
    setTexto('');
    const nova = [...valor];
    for (const parte of bruto.split(/[,;]/)) {
      const t = parte.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim().slice(0, 30);
      if (t && nova.length < MAX_CATEGORIAS && !nova.some(v => semAcento(v) === semAcento(t))) nova.push(usadas.find(u => semAcento(u) === semAcento(t)) ?? t);
    }
    if (nova.length !== valor.length) onChange(nova);
  };
  const sugestoes = usadas.filter(u => !tem(u) && (!texto.trim() || semAcento(u).includes(semAcento(texto.replace(/^#+/, '').trim()))));
  const cheio = valor.length >= MAX_CATEGORIAS;

  return (
    <div>
      <span className="block text-[13px] font-semibold mb-1.5" style={{ color: T.ink2 }}>Categorias</span>
      <div className="acad-field w-full min-h-11 rounded-[10px] px-2 py-1.5 flex flex-wrap items-center gap-1.5 focus-within:border-[#4F46E5]">
        {valor.map(t => (
          <span key={t} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-md text-[13.5px] font-medium" style={{ background: 'var(--a-soft)', color: T.ink }}>
            #{t}
            <button type="button" onClick={() => onChange(valor.filter(v => v !== t))} aria-label={`Tirar a categoria ${t}`}
              className="w-5 h-5 rounded flex items-center justify-center hover:bg-slate-100" style={{ color: T.mute }}>
              <X size={13} strokeWidth={2} />
            </button>
          </span>
        ))}
        {!cheio && (
          <input value={texto} aria-label="Nova categoria" placeholder={valor.length ? 'Adicionar outra' : 'Ex.: Atendimento (aperte Enter)'}
            className="flex-1 min-w-[10rem] h-7 bg-transparent px-1.5 text-[14.5px] focus:outline-none"
            onChange={e => { if (/[,;]/.test(e.target.value)) adicionar(e.target.value); else setTexto(e.target.value); }}
            onKeyDown={e => {
              if (e.key === 'Enter') { e.preventDefault(); adicionar(texto); }
              else if (e.key === 'Backspace' && !texto && valor.length) onChange(valor.slice(0, -1));
            }}
            onBlur={() => adicionar(texto)} />
        )}
      </div>
      {!cheio && sugestoes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span className="text-[12px] mr-1" style={{ color: T.mute }}>Usadas em outros cursos:</span>
          {sugestoes.slice(0, 12).map(u => (
            <button key={u} type="button" onMouseDown={e => e.preventDefault()} onClick={() => adicionar(u)}
              className="h-7 px-2.5 rounded-md text-[12.5px] font-medium transition-colors hover:bg-slate-50"
              style={{ color: T.accent, border: `1px solid ${T.rule}` }}>
              + #{u}
            </button>
          ))}
        </div>
      )}
      <span className="block text-[12px] mt-1.5" style={{ color: T.mute }}>
        {cheio ? `Até ${MAX_CATEGORIAS} categorias por curso.` : 'Escreva e aperte Enter. O curso aparece em cada categoria e nos filtros do Explorar.'}
      </span>
    </div>
  );
}

/* ─── Aba Configurações ──────────────────────────────────────────── */
function AbaConfig({ curso, recarregar }: { curso: CursoA; recarregar: () => Promise<void> }) {
  const [f, setF] = useState({
    titulo: curso.titulo, slug: curso.slug, subtitulo: curso.subtitulo ?? '', descricao: curso.descricao ?? '',
    categorias: categoriasDe(curso), nivel: curso.nivel ?? '', instrutor: curso.instrutor ?? '',
    aprendizados: curso.aprendizados.join('\n'), destaque: curso.destaque,
    ordem: String(curso.ordem),
  });
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState({ erro: '', ok: '' });
  const [salvoF, setSalvoF] = useState(() => JSON.stringify(f)); // informações como estão gravadas
  // Cartões que se registram para o botão Salvar único (preços, perguntas, instrutor)
  const [partes, setPartes] = useState<Record<string, ParteSalvavel>>({});
  const registrar = useCallback((id: string, parte: ParteSalvavel | null) => setPartes(x => {
    const resto = { ...x };
    if (parte) resto[id] = parte; else delete resto[id];
    return resto;
  }), []);
  const [enviandoCapa, setEnviandoCapa] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const muda = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(x => ({ ...x, [k]: v }));
  // Categorias já usadas em outros cursos, sugeridas no campo para não escrever a mesma de jeitos diferentes
  const [categorias, setCategorias] = useState<string[]>([]);
  useEffect(() => {
    supabase.from('academy_courses').select('categorias').then(({ data }) =>
      setCategorias([...new Set((data ?? []).flatMap(d => categoriasDe(d as { categorias: string[] | null })))].sort((a, b) => a.localeCompare(b, 'pt-BR'))));
  }, []);

  // Informações e vitrine (devolve o erro ou null)
  const salvarInfo = async (): Promise<string | null> => {
    if (!f.titulo.trim() || !f.slug) return 'Nome e endereço são obrigatórios.';
    const { error } = await supabase.from('academy_courses').update({
      titulo: f.titulo.trim(), slug: f.slug, subtitulo: f.subtitulo.trim() || null, descricao: f.descricao.trim() || null,
      categorias: f.categorias, categoria: f.categorias[0] ?? null, nivel: f.nivel || null, instrutor: f.instrutor.trim() || null,
      aprendizados: f.aprendizados.split('\n').map(s => s.trim()).filter(Boolean),
      destaque: f.destaque, ordem: Number(f.ordem) || 0,
      // Todo curso emite certificado; a carga horária é a soma da duração das aulas (calculada ao emitir)
      certificado: true, carga_horaria_h: null,
    }).eq('id', curso.id);
    if (error) return error.code === '23505' ? 'Já existe outro curso com esse endereço.' : 'Não foi possível salvar as informações do curso.';
    setSalvoF(JSON.stringify(f));
    return null;
  };

  // Um botão só: grava as informações e todos os cartões que mudaram
  const mudouInfo = JSON.stringify(f) !== salvoF;
  const pendentes = [...(mudouInfo ? ['informações'] : []), ...Object.values(partes).filter(x => x.mudou).map(x => x.nome)];
  const salvar = async () => {
    if (!pendentes.length) return;
    setSalvando(true); setMsg({ erro: '', ok: '' });
    const erros: string[] = [];
    if (mudouInfo) { const e = await salvarInfo(); if (e) erros.push(e); }
    for (const parte of Object.values(partes).filter(x => x.mudou)) { const e = await parte.salvar(); if (e) erros.push(e); }
    setSalvando(false);
    setMsg(erros.length ? { erro: erros.join(' '), ok: '' } : { erro: '', ok: 'Tudo salvo.' });
    if (mudouInfo) await recarregar();
  };
  // Saindo da página com algo sem salvar: o navegador pergunta antes
  useEffect(() => {
    if (!pendentes.length) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [pendentes.length]);

  const trocarCapa = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    if (arquivo.size > 5 * 1024 * 1024) return setMsg({ erro: 'A foto pode ter no máximo 5 MB.', ok: '' });
    setEnviandoCapa(true); setMsg({ erro: '', ok: '' });
    const ext = arquivo.name.split('.').pop()?.toLowerCase() || 'jpg';
    const caminho = `${curso.id}/capa-${Date.now()}.${ext}`;
    const up = await supabase.storage.from(CAPAS).upload(caminho, arquivo, { upsert: true, contentType: arquivo.type });
    if (up.error) { setEnviandoCapa(false); return setMsg({ erro: 'Não foi possível enviar a foto (JPG, PNG ou WebP até 5 MB).', ok: '' }); }
    const url = supabase.storage.from(CAPAS).getPublicUrl(caminho).data.publicUrl;
    await supabase.from('academy_courses').update({ capa: url }).eq('id', curso.id);
    if (curso.capa?.includes(`/${CAPAS}/`)) await supabase.storage.from(CAPAS).remove([curso.capa.split(`/${CAPAS}/`)[1]]);
    setEnviandoCapa(false);
    await recarregar();
  };
  const tirarCapa = async () => {
    if (!curso.capa || !window.confirm('Remover a foto do curso?')) return;
    if (curso.capa.includes(`/${CAPAS}/`)) await supabase.storage.from(CAPAS).remove([curso.capa.split(`/${CAPAS}/`)[1]]);
    await supabase.from('academy_courses').update({ capa: null }).eq('id', curso.id);
    await recarregar();
  };

  // Módulos
  const acao = async (fn: () => PromiseLike<unknown>) => { setOcupado(true); await fn(); await recarregar(); setOcupado(false); };
  const novoModulo = () => acao(() => supabase.from('academy_modules').insert({ course_id: curso.id, titulo: `Módulo ${curso.academy_modules.length + 1}`, ordem: curso.academy_modules.length + 1 }));
  const renomear = (m: ModuloA, t: string) => t.trim() && t.trim() !== m.titulo && acao(() => supabase.from('academy_modules').update({ titulo: t.trim() }).eq('id', m.id));
  const apagarModulo = (m: ModuloA) => window.confirm(m.academy_lessons.length
    ? `Apagar o módulo "${m.titulo}" e as ${m.academy_lessons.length} aulas dele? O progresso dos alunos nessas aulas também será apagado.`
    : `Apagar o módulo "${m.titulo}"?`) && acao(() => supabase.from('academy_modules').delete().eq('id', m.id));


  const iconeBtn = 'w-8 h-8 rounded-md flex items-center justify-center hover:bg-slate-100 disabled:opacity-30';

  return (
    <SalvarTudo.Provider value={registrar}>
    <div className="space-y-5">
      <Cartao titulo="Foto do curso" sub="Aparece nos blocos da vitrine e do painel. Use uma imagem horizontal (16:9), JPG, PNG ou WebP até 5 MB.">
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="w-full sm:w-72 aspect-[16/9] rounded-xl overflow-hidden flex items-center justify-center shrink-0" style={{ background: CAPA_PADRAO }}>
            {curso.capa ? <img src={curso.capa} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={28} strokeWidth={1.5} style={{ color: 'rgba(224,231,255,0.5)' }} />}
          </div>
          <div className="flex flex-col gap-2.5">
            <label className={`${botaoSecundario} cursor-pointer`} style={{ color: T.ink, border: `1px solid ${T.rule}` }}>
              <Upload size={16} strokeWidth={1.75} /> {enviandoCapa ? 'Enviando…' : curso.capa ? 'Trocar foto' : 'Enviar foto'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={enviandoCapa}
                onChange={e => { trocarCapa(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {curso.capa && <button onClick={tirarCapa} className="text-[13.5px] font-medium text-left px-1 hover:underline underline-offset-4" style={{ color: 'var(--a-red)' }}>Remover foto</button>}
          </div>
        </div>
      </Cartao>

      <Cartao titulo="Informações" sub="Nome, endereço e os textos que o aluno lê sobre o curso.">
        <div className="space-y-5">
          <div className="grid md:grid-cols-2 gap-5">
            <Rotulo texto="Nome do curso"><input className={inputCls} value={f.titulo} onChange={e => muda('titulo', e.target.value)} /></Rotulo>
            <Rotulo texto="Endereço" dica={`nexla.com.br/academy/curso/${f.slug}`}>
              <input className={inputCls} value={f.slug} onChange={e => muda('slug', gerarSlug(e.target.value))} />
            </Rotulo>
          </div>
          <Rotulo texto="Promessa curta (subtítulo)" dica="Uma frase. Aparece embaixo do nome nos blocos.">
            <input className={inputCls} value={f.subtitulo} onChange={e => muda('subtitulo', e.target.value)} />
          </Rotulo>
          <Rotulo texto="Sobre o curso" dica="Texto completo: para quem é, o que resolve, como funciona.">
            <textarea className="acad-field w-full rounded-[10px] px-3.5 py-3 text-[14.5px] leading-relaxed" rows={5} value={f.descricao} onChange={e => muda('descricao', e.target.value)} />
          </Rotulo>
          <Rotulo texto="O que o aluno vai aprender" dica="Um item por linha.">
            <textarea className="acad-field w-full rounded-[10px] px-3.5 py-3 text-[14.5px] leading-relaxed" rows={4} value={f.aprendizados}
              placeholder={'Montar um agente de atendimento no WhatsApp\nAutomatizar confirmações de agenda'} onChange={e => muda('aprendizados', e.target.value)} />
          </Rotulo>
          <CampoCategorias valor={f.categorias} onChange={v => muda('categorias', v)} usadas={categorias} />
          <div className="grid md:grid-cols-2 gap-5">
            <Rotulo texto="Nível">
              <select className={inputCls} value={f.nivel} onChange={e => muda('nivel', e.target.value)}>
                {NIVEIS.map(n => <option key={n.v} value={n.v}>{n.t}</option>)}
              </select>
            </Rotulo>
            <Rotulo texto="Instrutor"><input className={inputCls} value={f.instrutor} onChange={e => muda('instrutor', e.target.value)} /></Rotulo>
          </div>
        </div>
      </Cartao>

      <CartaoVitrine cursoId={curso.id} />
      <CartaoInstrutor cursoId={curso.id} />
      <CartaoBonus cursoId={curso.id} />
      <CartaoPerguntas cursoId={curso.id} />
      <CartaoDepoimentos cursoId={curso.id} />

      <Cartao titulo="Módulos" sub="As partes do curso. As aulas de cada módulo você organiza na aba Aulas.">
        <ul className="space-y-2" style={{ opacity: ocupado ? 0.6 : 1 }}>
          {curso.academy_modules.map((m, i) => (
            <li key={m.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5" style={{ border: `1px solid ${T.rule}` }}>
              <span className="text-[12.5px] font-semibold w-7 text-center" style={{ color: T.mute }}>{i + 1}</span>
              <input defaultValue={m.titulo} key={m.titulo} onBlur={e => renomear(m, e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                className="flex-1 min-w-0 bg-transparent font-medium text-[14.5px] px-2 h-9 rounded-md hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                aria-label="Nome do módulo" />
              <span className="text-[12px] shrink-0 hidden sm:block" style={{ color: T.mute }}>{plural(m.academy_lessons.length, 'aula', 'aulas')}</span>
              <button className={iconeBtn} disabled={i === 0 || ocupado} onClick={() => acao(() => mover('academy_modules', curso.academy_modules, i, -1))} aria-label="Subir módulo"><ArrowUp size={15} /></button>
              <button className={iconeBtn} disabled={i === curso.academy_modules.length - 1 || ocupado} onClick={() => acao(() => mover('academy_modules', curso.academy_modules, i, 1))} aria-label="Descer módulo"><ArrowDown size={15} /></button>
              <button className={iconeBtn} disabled={ocupado} onClick={() => apagarModulo(m)} aria-label="Apagar módulo" style={{ color: 'var(--a-red)' }}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
        <button disabled={ocupado} onClick={novoModulo} className={`${botaoSecundario} mt-3`} style={{ color: T.accent, border: '1px dashed rgba(79,70,229,0.4)' }}>
          <Plus size={16} strokeWidth={2} /> Adicionar módulo
        </button>
        <p className="text-[12.5px] mt-2" style={{ color: T.mute }}>Clique no nome para renomear. Salva sozinho ao sair do campo.</p>
      </Cartao>

      <Cartao titulo="Vitrine" sub="Como o curso aparece em Explorar cursos. Publicar, arquivar e apagar ficam na aba Publicação.">
        <div className="space-y-4">
          <Chave ligado={f.destaque} onChange={v => muda('destaque', v)} texto="Curso em destaque (selo na vitrine)" />
          <div className="w-40"><Rotulo texto="Ordem na vitrine" dica="Menor aparece primeiro."><input type="number" className={inputCls} value={f.ordem} onChange={e => muda('ordem', e.target.value)} /></Rotulo></div>
        </div>
      </Cartao>

      <CartaoVenda cursoId={curso.id} tituloCurso={curso.titulo} />

      <div className="sticky bottom-4 z-10 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ background: 'var(--a-vidro)', border: `1px solid ${T.rule}`, boxShadow: '0 12px 30px -16px rgba(15,23,42,0.35)', backdropFilter: 'blur(8px)' }}>
        <span className="text-[13.5px]" style={{ color: msg.erro ? 'var(--a-red)' : pendentes.length ? 'var(--a-amber)' : msg.ok ? 'var(--a-green)' : T.mute }}>
          {msg.erro || (pendentes.length ? `Alterações não salvas: ${pendentes.join(', ')}` : msg.ok || 'Tudo salvo. A foto e os módulos salvam na hora.')}
        </span>
        <button onClick={salvar} disabled={salvando || !pendentes.length} className={`${botaoPrimario} disabled:opacity-50 disabled:cursor-not-allowed`}>
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
      </div>

    </div>
    </SalvarTudo.Provider>
  );
}

/* ─── Confirmação de apagar o curso: mostra o que some e pede o nome do curso ── */
function ConfirmarApagar({ curso, onFechar }: { curso: CursoA; onFechar: () => void }) {
  const [alunos, setAlunos] = useState<number | null>(null);
  const [pedidos, setPedidos] = useState<number | null>(null);
  const [digitado, setDigitado] = useState('');
  const [apagando, setApagando] = useState(false);
  const [erro, setErro] = useState('');
  const confere = digitado.trim().toLowerCase() === curso.titulo.trim().toLowerCase();
  const aulas = totalAulas(curso);
  const materiais = curso.academy_modules.flatMap(m => m.academy_lessons.flatMap(a => a.academy_lesson_materials.map(x => x.arquivo)));

  useEffect(() => {
    supabase.from('academy_enrollments').select('user_id', { count: 'exact', head: true }).eq('course_id', curso.id).eq('ativo', true)
      .then(({ count }) => setAlunos(count ?? 0));
    supabase.from('academy_orders').select('id', { count: 'exact', head: true }).eq('course_id', curso.id)
      .then(({ count }) => setPedidos(count ?? 0));
  }, [curso.id]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !apagando) onFechar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [apagando, onFechar]);

  const apagar = async () => {
    if (!confere || apagando) return;
    setApagando(true); setErro('');
    const { error } = await supabase.from('academy_courses').delete().eq('id', curso.id);
    if (error) { setApagando(false); return setErro('Não foi possível apagar o curso. Tente de novo em instantes.'); }
    // Arquivos que ficariam soltos no Storage: materiais das aulas e a foto de capa
    if (materiais.length) await supabase.storage.from(MATERIAIS).remove(materiais);
    if (curso.capa?.includes(`/${CAPAS}/`)) await supabase.storage.from(CAPAS).remove([curso.capa.split(`/${CAPAS}/`)[1]]);
    navegar('/admin/cursos');
  };

  const itens = [
    `${plural(curso.academy_modules.length, 'módulo', 'módulos')} e ${plural(aulas, 'aula', 'aulas')}${materiais.length ? `, com ${plural(materiais.length, 'material', 'materiais')} para baixar` : ''}`,
    alunos ? `O acesso de ${plural(alunos, 'aluno', 'alunos')}, com o progresso e os certificados` : '',
    'As avaliações, os preços, os cupons só deste curso e a página de vendas',
  ].filter(Boolean);

  return (
    <motion.div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-4 overflow-y-auto"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: 'rgba(15,23,42,0.55)' }}
      onMouseDown={e => { if (e.target === e.currentTarget && !apagando) onFechar(); }}>
      <motion.div role="alertdialog" aria-modal="true" aria-labelledby="apagar-titulo"
        initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }} transition={{ duration: 0.3, ease }}
        className="relative w-full max-w-md rounded-2xl p-6 md:p-7 my-8" style={{ background: T.card, color: T.ink }}>
        <h2 id="apagar-titulo" className="font-bold text-[20px]" style={display}>Apagar este curso?</h2>
        <p className="text-[14px] mt-2 leading-relaxed" style={{ color: T.mute }}>
          <strong style={{ color: T.ink }}>{curso.titulo}</strong> será apagado para sempre. Isso não pode ser desfeito.
        </p>

        <p className="text-[13px] font-semibold mt-5 mb-2" style={{ color: T.ink2 }}>Será apagado junto</p>
        <ul className="space-y-1.5 text-[13.5px]" style={{ color: T.ink2 }}>
          {itens.map(t => (
            <li key={t} className="flex gap-2.5"><span className="mt-[7px] w-1 h-1 rounded-full shrink-0" style={{ background: 'var(--a-red)' }} />{t}</li>
          ))}
        </ul>
        {!!pedidos && (
          <p className="text-[13px] mt-3 leading-relaxed" style={{ color: T.mute }}>
            {pedidos === 1 ? 'O pedido de venda continua' : `Os ${pedidos} pedidos de venda continuam`} no histórico de Vendas.
          </p>
        )}
        {curso.publicado && (
          <p className="text-[13px] mt-3 leading-relaxed" style={{ color: T.mute }}>
            Só quer tirar do ar? Use Arquivar: o curso sai do catálogo, quem comprou continua assistindo e nada é apagado.
          </p>
        )}

        <label className="block mt-5">
          <span className="block text-[13px] mb-2" style={{ color: T.ink2 }}>
            Para confirmar, digite o nome do curso: <strong>{curso.titulo}</strong>
          </span>
          <input className={inputCls} value={digitado} autoFocus autoComplete="off" spellCheck={false} disabled={apagando}
            onChange={e => setDigitado(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') apagar(); }} />
        </label>

        {erro && <p className="text-[13.5px] mt-3" style={{ color: 'var(--a-red)' }}>{erro}</p>}
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onFechar} disabled={apagando} className={botaoSecundario} style={{ color: T.mute, border: `1px solid ${T.rule}` }}>Cancelar</button>
          <button onClick={apagar} disabled={!confere || apagando}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[10px] text-[14.5px] font-semibold text-white transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: '#DC2626' }}>
            <Trash2 size={15} strokeWidth={1.75} /> {apagando ? 'Apagando…' : 'Apagar curso'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Lançamento: data, pré-venda (preço especial) e acesso antecipado ─── */
const DIAS_ANTES = [0, 1, 2, 3, 5, 7, 14];
// Data/hora do banco ↔ campo "datetime-local" (no fuso de quem está usando)
const paraCampoData = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const numeroBR = (v: string) => Number(v.replace(/\./g, '').replace(',', '.'));
const reaisBR = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function JanelaLancamento({ curso, onFechar, onSalvo }: { curso: CursoA; onFechar: () => void; onSalvo: () => void }) {
  const [data, setData] = useState(() => paraCampoData(curso.lancamento_em));
  const [prevenda, setPrevenda] = useState(!!curso.prevenda);
  const [preco, setPreco] = useState(curso.prevenda_preco != null ? String(curso.prevenda_preco).replace('.', ',') : '');
  const [dias, setDias] = useState(curso.antecipado_dias ?? 0);
  const [normal, setNormal] = useState<number | null>(null); // preço de venda atual (para comparar)
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const agendado = antesDoLancamento(curso);

  useEffect(() => {
    supabase.from('academy_products').select('preco, preco_promocional').eq('course_id', curso.id).eq('tipo', 'curso').maybeSingle()
      .then(({ data: p }) => setNormal(p ? Number(p.preco_promocional ?? p.preco) : null));
  }, [curso.id]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !salvando) onFechar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [salvando, onFechar]);

  const quando = data ? new Date(data) : null;
  const especial = preco.trim() ? numeroBR(preco) : null;
  const abreCompradores = quando ? new Date(quando.getTime() - dias * 86400000) : null;

  const gravar = async (campos: Lancamento) => {
    setSalvando(true); setErro('');
    const { error } = await supabase.from('academy_courses').update(campos).eq('id', curso.id);
    setSalvando(false);
    if (error) return setErro('Não foi possível salvar. Confira se o 033_lancamento.sql foi rodado no Supabase.');
    onSalvo();
  };
  const salvar = () => {
    if (!quando || Number.isNaN(quando.getTime())) return setErro('Escolha a data e a hora do lançamento.');
    if (quando.getTime() <= Date.now()) return setErro('Escolha uma data no futuro.');
    if (prevenda && especial !== null && !(especial >= 0)) return setErro('Preço da pré-venda inválido.');
    if (prevenda && especial !== null && normal !== null && especial >= normal) return setErro(`O preço da pré-venda precisa ser menor que o preço normal (${reaisBR(normal)}).`);
    gravar({ lancamento_em: quando.toISOString(), prevenda, prevenda_preco: prevenda ? especial : null, antecipado_dias: prevenda ? dias : 0 });
  };
  // Tirar a data: o curso fica aberto para todos na hora
  const liberarAgora = () => gravar({ lancamento_em: null, prevenda: false, prevenda_preco: null, antecipado_dias: 0 });

  const etapas = quando && !Number.isNaN(quando.getTime()) ? [
    `Até ${diaHora(quando)}: o curso aparece como "Em breve"${prevenda ? ' e já pode ser comprado na pré-venda' : ', sem botão de compra'}.`,
    ...(prevenda && especial ? [`Na pré-venda custa ${reaisBR(especial)}${normal ? ` (o normal é ${reaisBR(normal)}, que aparece riscado)` : ''}.`] : []),
    ...(prevenda ? [dias > 0 ? `Quem comprar na pré-venda assiste a partir de ${diaHora(abreCompradores!)}.` : 'Quem comprar na pré-venda assiste a partir do lançamento.'] : []),
    `Em ${diaHora(quando)}: o curso abre sozinho para todos${prevenda && especial ? ' e o preço volta ao normal' : ''}.`,
  ] : [];

  return (
    <motion.div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-4 overflow-y-auto"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: 'rgba(15,23,42,0.55)' }}
      onMouseDown={e => { if (e.target === e.currentTarget && !salvando) onFechar(); }}>
      <motion.div role="dialog" aria-modal="true" aria-labelledby="lancar-titulo"
        initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }} transition={{ duration: 0.3, ease }}
        className="relative w-full max-w-lg rounded-2xl p-6 md:p-7 my-8" style={{ background: T.card, color: T.ink }}>
        <button onClick={onFechar} aria-label="Fechar" className="absolute top-4 right-4 w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-100" style={{ color: T.mute }}>
          <X size={18} strokeWidth={1.75} />
        </button>
        <h2 id="lancar-titulo" className="font-bold text-[20px]" style={display}>Lançamento do curso</h2>
        <p className="text-[13.5px] mt-1" style={{ color: T.mute }}>Até a data, o curso fica como "Em breve". Na data, abre sozinho.</p>

        <div className="space-y-5 mt-6">
          <Rotulo texto="Data e hora do lançamento">
            <input type="datetime-local" className={inputCls} value={data} onChange={e => setData(e.target.value)} />
          </Rotulo>

          <div className="pt-5 space-y-4" style={{ borderTop: `1px solid ${T.rule}` }}>
            <Chave ligado={prevenda} onChange={setPrevenda} texto="Pré-venda: vender antes da data" />
            {prevenda && (
              <div className="grid sm:grid-cols-2 gap-5">
                <Rotulo texto="Preço da pré-venda (R$)" dica={normal !== null ? `Vazio = preço normal (${reaisBR(normal)}).` : 'Vazio = preço normal.'}>
                  <input className={inputCls} inputMode="decimal" placeholder="Ex.: 29,90" value={preco} onChange={e => setPreco(e.target.value)} />
                </Rotulo>
                <Rotulo texto="Quem comprar antes assiste">
                  <select className={inputCls} value={dias} onChange={e => setDias(Number(e.target.value))}>
                    {DIAS_ANTES.map(d => <option key={d} value={d}>{d === 0 ? 'Só no lançamento' : d === 1 ? '1 dia antes' : `${d} dias antes`}</option>)}
                  </select>
                </Rotulo>
              </div>
            )}
          </div>

          {etapas.length > 0 && (
            <div className="rounded-xl p-4" style={{ background: 'var(--a-soft2)', border: `1px solid ${T.rule}` }}>
              <p className="text-[13px] font-semibold mb-2" style={{ color: T.ink2 }}>Como vai ficar</p>
              <ul className="space-y-1.5 text-[13.5px] leading-relaxed" style={{ color: T.ink2 }}>
                {etapas.map(t => <li key={t} className="flex gap-2.5"><span className="mt-[8px] w-1 h-1 rounded-full shrink-0" style={{ background: T.accent }} />{t}</li>)}
              </ul>
            </div>
          )}
          {!curso.publicado && (
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--a-amber)' }}>
              O curso ainda não está publicado: para aparecer como "Em breve" no catálogo, publique na aba Publicação.
            </p>
          )}
          {prevenda && normal === null && (
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--a-amber)' }}>
              O curso ainda não tem preço: defina em Configurações → Venda para a pré-venda funcionar.
            </p>
          )}

          {erro && <p className="text-[13.5px]" style={{ color: 'var(--a-red)' }}>{erro}</p>}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {agendado && (
              <button onClick={liberarAgora} disabled={salvando} className="text-[13.5px] font-semibold hover:underline underline-offset-4 mr-auto" style={{ color: T.mute }}>
                Tirar a data e abrir agora
              </button>
            )}
            <div className="flex gap-3 ml-auto">
              <button onClick={onFechar} disabled={salvando} className={botaoSecundario} style={{ color: T.mute, border: `1px solid ${T.rule}` }}>Cancelar</button>
              <button onClick={salvar} disabled={salvando} className={botaoPrimario}>{salvando ? 'Salvando…' : agendado ? 'Salvar lançamento' : 'Agendar lançamento'}</button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Confirmação de arquivar ─────────────────────────────────────── */
function ConfirmarArquivar({ titulo, ocupado, onFechar, onConfirmar }: { titulo: string; ocupado: boolean; onFechar: () => void; onConfirmar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !ocupado) onFechar(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [ocupado, onFechar]);
  return (
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,0.55)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { if (!ocupado) onFechar(); }}>
      <motion.div role="dialog" aria-modal="true" aria-label="Arquivar curso" onClick={e => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-6" style={{ background: T.card, color: T.ink, border: `1px solid ${T.rule}` }}
        initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.2, ease }}>
        <h2 className="font-bold text-[19px] leading-snug" style={display}>Arquivar “{titulo}”?</h2>
        <ul className="mt-4 space-y-2 text-[14px] leading-relaxed" style={{ color: T.ink2 }}>
          <li className="flex gap-2.5"><span className="mt-[9px] w-1 h-1 rounded-full shrink-0" style={{ background: T.mute }} />Sai de Explorar cursos e para de vender.</li>
          <li className="flex gap-2.5"><span className="mt-[9px] w-1 h-1 rounded-full shrink-0" style={{ background: T.mute }} />Quem já comprou continua assistindo normalmente.</li>
          <li className="flex gap-2.5"><span className="mt-[9px] w-1 h-1 rounded-full shrink-0" style={{ background: T.mute }} />Nada é apagado: dá para publicar de novo quando quiser.</li>
        </ul>
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onFechar} disabled={ocupado} className={botaoSecundario} style={{ color: T.mute, border: `1px solid ${T.rule}` }}>Cancelar</button>
          <button onClick={onConfirmar} disabled={ocupado} className={botaoPrimario}>
            <Archive size={15} strokeWidth={1.75} /> {ocupado ? 'Arquivando…' : 'Arquivar'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Aba Publicação: situação, conferência, lançamento, link e apagar ── */
const SITUACOES = {
  rascunho:  { titulo: 'Rascunho',  texto: 'Só você vê este curso. Publique quando estiver pronto.', cor: '#94A3B8' },
  publicado: { titulo: 'No ar',     texto: 'Aparece em Explorar cursos e está à venda.', cor: '#22C55E' },
  arquivado: { titulo: 'Arquivado', texto: 'Fora do catálogo e sem vendas. Quem já comprou continua assistindo.', cor: '#F59E0B' },
} as const;

/* Linha de opção (estilo lista de configurações) */
function LinhaOpcao({ icone: Icone, titulo, texto, perigo = false, children }: {
  icone: typeof Send; titulo: string; texto: React.ReactNode; perigo?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 px-5 md:px-6 py-4">
      <div className="flex items-start gap-3.5 flex-1 min-w-0">
        <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={perigo ? { background: 'rgba(220,38,38,0.08)', color: 'var(--a-red)' } : { background: 'var(--a-soft)', color: T.ink2 }}>
          <Icone size={17} strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="text-[14.5px] font-semibold" style={{ color: perigo ? 'var(--a-red)' : T.ink }}>{titulo}</p>
          <p className="text-[13px] leading-relaxed mt-0.5 break-words" style={{ color: T.mute }}>{texto}</p>
        </div>
      </div>
      <div className="shrink-0 sm:pl-0 pl-[3.125rem]">{children}</div>
    </div>
  );
}
const botaoLinha = 'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-[13.5px] font-semibold transition-colors hover:bg-[var(--a-soft)] disabled:opacity-50';

function AbaPublicacao({ curso, recarregar, irPara }: { curso: CursoA; recarregar: () => Promise<void>; irPara: (a: Aba) => void }) {
  const [lancando, setLancando] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [arquivando, setArquivando] = useState(false);
  const [mudando, setMudando] = useState(false);
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [preco, setPreco] = useState<number | null | undefined>(undefined); // undefined = carregando; null = sem preço

  useEffect(() => {
    supabase.from('academy_products').select('preco, preco_promocional').eq('course_id', curso.id).eq('tipo', 'curso').maybeSingle()
      .then(({ data }) => setPreco(data ? Number(data.preco_promocional ?? data.preco) : null));
  }, [curso.id]);

  // Publicar / arquivar: grava na hora (não depende do Salvar das Configurações)
  const mudarStatus = async (publicado: boolean) => {
    setMudando(true); setErro('');
    const { error } = await supabase.from('academy_courses').update({ publicado, arquivado: !publicado }).eq('id', curso.id);
    setMudando(false);
    if (error) return setErro('Não foi possível salvar agora. Tente de novo.');
    setArquivando(false);
    await recarregar();
  };
  const publicar = () => {
    if (!totalAulas(curso)) return setErro('Adicione pelo menos uma aula antes de publicar.');
    mudarStatus(true);
  };

  const chave = curso.publicado ? 'publicado' : curso.arquivado ? 'arquivado' : 'rascunho';
  const sit = SITUACOES[chave];
  const agendado = antesDoLancamento(curso);
  const aulas = curso.academy_modules.flatMap(m => m.academy_lessons);
  const vazias = aulas.filter(a => !a.video_id && !a.academy_lesson_materials.length).length;
  const link = `${window.location.origin}/academy/curso/${curso.slug}`;

  // Conferência antes de publicar (só a aula é obrigatória; o resto é recomendação)
  const itens = [
    { ok: aulas.length > 0 && !vazias, texto: !aulas.length ? 'Nenhuma aula ainda' : vazias ? `${plural(vazias, 'aula sem vídeo nem material', 'aulas sem vídeo nem material')}` : `${plural(aulas.length, 'aula', 'aulas')} com conteúdo`, ir: 'aulas' as Aba },
    { ok: !!curso.capa, texto: curso.capa ? 'Foto de capa' : 'Sem foto de capa', ir: 'config' as Aba },
    { ok: !!curso.descricao?.trim(), texto: curso.descricao?.trim() ? 'Descrição da página de vendas' : 'Sem descrição', ir: 'config' as Aba },
    { ok: preco != null, texto: preco === undefined ? 'Preço' : preco === null ? 'Sem preço definido' : preco === 0 ? 'Curso gratuito' : `Preço: ${reaisAdmin(preco)}`, ir: 'config' as Aba },
  ];
  const pendentes = itens.filter(i => !i.ok).length;

  const lancamento = agendado
    ? `Lança em ${diaHora(curso.lancamento_em!)}.${curso.prevenda ? ' Pré-venda ligada.' : ' Até lá aparece como "Em breve".'}`
    : curso.lancamento_em ? `Lançado em ${diaHora(curso.lancamento_em)}.` : 'Sem data marcada: abre assim que for publicado.';

  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); setCopiado(true); window.setTimeout(() => setCopiado(false), 2000); } catch { /* sem permissão */ }
  };

  return (
    <div className="space-y-5">
      {/* Situação + ação principal */}
      <section className="rounded-2xl overflow-hidden" style={{ background: T.card, border: `1px solid ${T.rule}` }}>
        <div className="p-5 md:p-7 flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex-1 min-w-0">
            <p className="inline-flex items-center gap-2 text-[13px] font-medium" style={{ color: T.mute }}>
              <span className="w-2 h-2 rounded-full" style={{ background: sit.cor }} /> Situação do curso
            </p>
            <h2 className="font-bold text-[26px] leading-tight mt-1.5" style={display}>{sit.titulo}</h2>
            <p className="text-[14.5px] leading-relaxed mt-1" style={{ color: T.mute }}>{sit.texto}</p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            {chave === 'publicado' ? (
              <>
                <a href={link} target="_blank" rel="noopener" className={`${botaoSecundario}`} style={{ color: T.ink, border: `1px solid ${T.rule}` }}>
                  <Eye size={16} strokeWidth={1.75} /> Ver página
                </a>
                <button onClick={() => { setErro(''); setArquivando(true); }} disabled={mudando} className={botaoSecundario} style={{ color: T.ink, border: `1px solid ${T.rule}` }}>
                  <Archive size={16} strokeWidth={1.75} /> Arquivar
                </button>
              </>
            ) : (
              <button onClick={publicar} disabled={mudando} className={`${botaoPrimario} h-12 px-6 text-[15px] disabled:opacity-60`}>
                <Send size={17} strokeWidth={1.75} /> {mudando ? 'Publicando…' : chave === 'arquivado' ? 'Publicar de novo' : 'Publicar curso'}
              </button>
            )}
          </div>
        </div>
        {erro && <p className="px-5 md:px-7 -mt-2 pb-5 text-[13.5px]" style={{ color: 'var(--a-red)' }}>{erro}</p>}

        {/* Conferência */}
        <div className="px-5 md:px-7 py-5" style={{ background: 'var(--a-soft2)', borderTop: `1px solid ${T.rule}` }}>
          <p className="text-[13px] font-semibold" style={{ color: T.ink2 }}>
            {pendentes ? `Antes de publicar: ${plural(pendentes, 'item para revisar', 'itens para revisar')}` : 'Tudo pronto para o aluno'}
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 mt-3">
            {itens.map(i => (
              <li key={i.texto} className="flex items-center gap-2.5 min-w-0 text-[14px]">
                {i.ok
                  ? <CheckCircle2 size={18} strokeWidth={2} className="shrink-0" style={{ color: 'var(--a-green)' }} />
                  : <CircleDashed size={18} strokeWidth={1.75} className="shrink-0" style={{ color: 'var(--a-amber)' }} />}
                <span className="truncate" style={{ color: i.ok ? T.ink2 : T.ink }}>{i.texto}</span>
                {!i.ok && preco !== undefined && (
                  <button onClick={() => irPara(i.ir)} className="shrink-0 text-[13px] font-semibold hover:underline underline-offset-4" style={{ color: T.accent }}>
                    Resolver
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Outras opções */}
      <section className="rounded-2xl divide-y divide-[var(--a-rule)]" style={{ background: T.card, border: `1px solid ${T.rule}` }}>
        <LinhaOpcao icone={Rocket} titulo="Lançamento" texto={lancamento}>
          <button onClick={() => setLancando(true)} className={botaoLinha} style={{ color: T.ink, border: `1px solid ${T.rule}` }}>
            {agendado ? 'Editar' : 'Configurar'}
          </button>
        </LinhaOpcao>
        <LinhaOpcao icone={Link2} titulo="Link da página de vendas" texto={link.replace(/^https?:\/\//, '')}>
          <button onClick={copiar} className={botaoLinha} style={{ color: copiado ? 'var(--a-green)' : T.ink, border: `1px solid ${T.rule}` }}>
            {copiado ? <><Check size={15} strokeWidth={2.25} /> Copiado</> : <><Copy size={15} strokeWidth={1.75} /> Copiar</>}
          </button>
        </LinhaOpcao>
        <LinhaOpcao icone={Trash2} titulo="Apagar curso" perigo
          texto={<>Remove o curso, as aulas e o progresso dos alunos. Só quer tirar do ar? Use <strong style={{ color: T.ink2 }}>Arquivar</strong>.</>}>
          <button onClick={() => setApagando(true)} disabled={mudando} className={botaoLinha}
            style={{ color: 'var(--a-red)', border: '1px solid rgba(185,28,28,0.3)' }}>
            Apagar
          </button>
        </LinhaOpcao>
      </section>

      <AnimatePresence>
        {arquivando && <ConfirmarArquivar titulo={curso.titulo} ocupado={mudando} onFechar={() => setArquivando(false)} onConfirmar={() => mudarStatus(false)} />}
        {apagando && <ConfirmarApagar curso={curso} onFechar={() => setApagando(false)} />}
        {lancando && <JanelaLancamento curso={curso} onFechar={() => setLancando(false)} onSalvo={() => { setLancando(false); recarregar(); }} />}
      </AnimatePresence>
    </div>
  );
}
const reaisAdmin = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/* ─── Página do curso no admin: cabeçalho + abas ─────────────────── */
const lerAba = (): Aba => { const a = parametro('aba'); return a === 'config' || a === 'alunos' || a === 'publicacao' ? a : 'aulas'; };

function Editor({ nome, id }: { nome: string; id: string }) {
  const [curso, setCurso] = useState<CursoA | 'erro' | null>(null);
  const [aba, setAba] = useState<Aba>(lerAba);

  const recarregar = useCallback(async () => {
    const { data, error } = await supabase.from('academy_courses').select(SELECT).eq('id', id).maybeSingle();
    setCurso(error || !data ? 'erro' : ordenar(data as unknown as CursoA));
  }, [id]);
  useEffect(() => { recarregar(); }, [recarregar]);

  useEffect(() => {
    const aoNavegar = () => setAba(lerAba());
    window.addEventListener('popstate', aoNavegar);
    return () => window.removeEventListener('popstate', aoNavegar);
  }, []);

  // Celular: as abas rolam de lado; mostra sempre a aba aberta
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[role=tablist] [aria-selected=true]');
    el?.parentElement?.scrollTo({ left: el.offsetLeft - 16, behavior: 'smooth' });
  }, [aba, curso]);

  const trocarAba = (a: Aba) => { setAba(a); navegar(`/admin/curso/${id}${a === 'aulas' ? '' : `?aba=${a}`}`, { substituir: true }); };

  if (!curso) return <AdminLayout nome={nome}><Carregando /></AdminLayout>;
  if (curso === 'erro') {
    return (
      <AdminLayout nome={nome}>
        <p className="text-[14.5px]" style={{ color: 'var(--a-red)' }}>Não foi possível abrir o curso. Confira se o <strong>010_config_curso.sql</strong> foi rodado no Supabase.</p>
        <Link para="/admin/cursos" className="inline-block mt-4 font-semibold" style={{ color: T.accent }}>Voltar para os cursos</Link>
      </AdminLayout>
    );
  }

  const ABAS = [
    { id: 'aulas' as const,      icone: ListVideo, texto: `Aulas (${totalAulas(curso)})` },
    { id: 'alunos' as const,     icone: Users,     texto: 'Alunos' },
    { id: 'config' as const,     icone: Settings,  texto: 'Configurações' },
    { id: 'publicacao' as const, icone: Send,      texto: 'Publicação' },
  ];
  const situacao = curso.publicado ? 'Publicado' : curso.arquivado ? 'Arquivado' : 'Rascunho';

  return (
    <AdminLayout nome={nome}>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
        <Link para="/admin/cursos" className="inline-flex items-center gap-1.5 text-[14px] font-medium mb-5 hover:underline underline-offset-4" style={{ color: T.mute }}>
          <ArrowLeft size={15} strokeWidth={1.75} /> Todos os cursos
        </Link>

        {/* Cabeçalho do curso */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 mb-6">
          <div className="w-full sm:w-44 aspect-[16/9] rounded-xl overflow-hidden flex items-center justify-center shrink-0" style={{ background: CAPA_PADRAO }}>
            {curso.capa ? <img src={curso.capa} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={22} strokeWidth={1.5} style={{ color: 'rgba(224,231,255,0.5)' }} />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-bold leading-tight" style={{ ...display, fontSize: 'clamp(22px,2.8vw,30px)' }}>{curso.titulo}</h1>
              <button onClick={() => trocarAba('publicacao')} title="Mudar em Publicação"
                className="text-[11.5px] font-bold px-2.5 py-1 rounded-full transition-opacity hover:opacity-80"
                style={curso.publicado ? { background: 'var(--a-green-bg)', color: 'var(--a-green)' } : { background: 'var(--a-soft)', color: T.mute }}>
                {situacao}
              </button>
              {antesDoLancamento(curso) && (
                <button onClick={() => trocarAba('publicacao')} className="text-[11.5px] font-bold px-2.5 py-1 rounded-full transition-opacity hover:opacity-80"
                  style={{ background: 'rgba(99,102,241,0.12)', color: T.accent }}>
                  Lança em {diaHora(curso.lancamento_em!)}
                </button>
              )}
            </div>
            <p className="text-[13.5px] mt-1" style={{ color: T.mute }}>
              {plural(curso.academy_modules.length, 'módulo', 'módulos')} · {plural(totalAulas(curso), 'aula', 'aulas')} · {tempoAulas(curso)} de conteúdo
            </p>
          </div>
          <Link para={`/curso/${curso.slug}`} className="shrink-0 self-start sm:self-auto inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] text-[14px] font-semibold hover:bg-white"
            style={{ color: T.ink, border: `1px solid ${T.rule}` }}>
            <Eye size={15} strokeWidth={1.75} /> Ver como aluno
          </Link>
        </div>

        {/* Abas */}
        <div className="flex gap-1 mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" style={{ boxShadow: `inset 0 -1px 0 ${T.rule}` }}>
          {ABAS.map(a => (
            <button key={a.id} role="tab" aria-selected={aba === a.id} onClick={() => trocarAba(a.id)}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-4 h-11 text-[14.5px] font-semibold transition-colors"
              style={{ color: aba === a.id ? T.accent : T.mute, borderBottom: `2px solid ${aba === a.id ? T.accent : 'transparent'}` }}>
              <a.icone size={16} strokeWidth={1.75} /> {a.texto}
            </button>
          ))}
        </div>

        {aba === 'aulas' && <AbaAulas curso={curso} recarregar={recarregar} irConfig={() => trocarAba('config')} />}
        {aba === 'alunos' && <AbaAlunos cursoId={curso.id} />}
        {aba === 'config' && <AbaConfig key={curso.id} curso={curso} recarregar={recarregar} />}
        {aba === 'publicacao' && <AbaPublicacao curso={curso} recarregar={recarregar} irPara={trocarAba} />}
      </motion.div>
    </AdminLayout>
  );
}

export default function AdminCurso({ sessao, id }: { sessao: Session; id: string }) {
  return (
    <SoAdmin sessao={sessao}>
      {nome => id === 'novo' ? (
        <AdminLayout nome={nome}>
          <Link para="/admin/cursos" className="inline-flex items-center gap-1.5 text-[14px] font-medium mb-5 hover:underline underline-offset-4" style={{ color: T.mute }}>
            <ArrowLeft size={15} strokeWidth={1.75} /> Todos os cursos
          </Link>
          <h1 className="font-bold leading-tight mb-6" style={{ ...display, fontSize: 'clamp(24px,3vw,32px)' }}>Novo curso</h1>
          <NovoCurso />
        </AdminLayout>
      ) : <Editor key={id} nome={nome} id={id} />}
    </SoAdmin>
  );
}
