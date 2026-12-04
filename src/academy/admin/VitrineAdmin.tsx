import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ImageIcon, Plus, Trash2, Upload, Video } from 'lucide-react';
import { T, display } from '../ui';
import { supabase } from '../supabase';
import { lerVitrine, lerDepoimentos, type ItemVitrine, type Depoimento } from '../vitrine';
import { inputCls, useParteSalvavel } from './comum';

/* Arquivos públicos da vitrine (SQL 037): vídeos curtos e posters próprios, nunca o vídeo de uma aula */
const BUCKET = 'academy-vitrine';
const MAX_MB = 10;
const caminhoDe = (url: string) => (url.includes(`/${BUCKET}/`) ? url.split(`/${BUCKET}/`)[1] : null);

/* Envia um arquivo e devolve a URL pública (ou o erro) */
async function enviar(cursoId: string, prefixo: string, arquivo: File): Promise<{ url?: string; erro?: string }> {
  if (arquivo.size > MAX_MB * 1024 * 1024) return { erro: `O arquivo pode ter no máximo ${MAX_MB} MB.` };
  const ext = arquivo.name.split('.').pop()?.toLowerCase() || 'bin';
  const caminho = `${cursoId}/${prefixo}-${Date.now()}.${ext}`;
  const up = await supabase.storage.from(BUCKET).upload(caminho, arquivo, { upsert: false, contentType: arquivo.type });
  if (up.error) return { erro: 'Não foi possível enviar o arquivo. Confira o formato e se o 037_vitrine_ementa.sql foi rodado.' };
  return { url: supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl };
}

/* Ao salvar: apaga do Storage os arquivos que saíram da lista */
async function limparRemovidos(antes: string[], depois: string[]) {
  const fora = antes.filter(u => u && !depois.includes(u)).map(caminhoDe).filter((c): c is string => !!c);
  if (fora.length) await supabase.storage.from(BUCKET).remove(fora);
}

function Moldura({ titulo, sub, children }: { titulo: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl p-6 md:p-7 grid md:grid-cols-[14rem_1fr] gap-5 md:gap-8" style={{ background: T.card, border: `1px solid ${T.rule}` }}>
      <div>
        <h3 className="font-bold text-[16.5px]" style={display}>{titulo}</h3>
        <p className="text-[13px] mt-1 leading-relaxed" style={{ color: T.mute }}>{sub}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const botaoArquivo = 'inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors hover:bg-[color:var(--a-soft)]';
const botaoIcone = 'w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-[color:var(--a-soft)] disabled:opacity-30';

function BotaoArquivo({ texto, accept, enviando, onArquivo }: { texto: string; accept: string; enviando: boolean; onArquivo: (f: File) => void }) {
  return (
    <label className={botaoArquivo} style={{ color: T.ink, border: `1px solid ${T.rule}`, opacity: enviando ? 0.6 : 1 }}>
      <Upload size={14} strokeWidth={1.75} /> {enviando ? 'Enviando…' : texto}
      <input type="file" accept={accept} className="sr-only" disabled={enviando}
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onArquivo(f); }} />
    </label>
  );
}

function useColuna<X>(cursoId: string, coluna: 'vitrine' | 'depoimentos', ler: (v: unknown) => X[]) {
  const [itens, setItens] = useState<X[]>([]);
  const [salvo, setSalvo] = useState<X[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [semColuna, setSemColuna] = useState(false);
  useEffect(() => {
    supabase.from('academy_courses').select(coluna).eq('id', cursoId).maybeSingle().then(({ data, error }) => {
      if (error) { setSemColuna(true); setCarregado(true); return; }
      const lista = ler((data as Record<string, unknown> | null)?.[coluna]);
      setItens(lista); setSalvo(lista); setCarregado(true);
    });
  }, [cursoId]); // eslint-disable-line react-hooks/exhaustive-deps
  return { itens, setItens, salvo, setSalvo, carregado, semColuna };
}

const mover = <X,>(lista: X[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= lista.length) return lista;
  const nova = [...lista];
  [nova[i], nova[j]] = [nova[j], nova[i]];
  return nova;
};

/* ─── Vitrine "Feito 100% com IA" (página de venda e card da home) ── */
export function CartaoVitrine({ cursoId }: { cursoId: string }) {
  const { itens, setItens, salvo, setSalvo, carregado, semColuna } = useColuna(cursoId, 'vitrine', lerVitrine);
  // Itens em edição podem estar sem vídeo ainda; só os com vídeo são gravados
  const [rascunho, setRascunho] = useState<ItemVitrine[] | null>(null);
  const lista = rascunho ?? itens;
  const [enviando, setEnviando] = useState('');
  const [erro, setErro] = useState('');

  const muda = (nova: ItemVitrine[]) => setRascunho(nova);
  const dados = lista.filter(x => x.video_url).map(x => ({ titulo: x.titulo.trim(), video_url: x.video_url, poster_url: x.poster_url }));
  const salvar = async (): Promise<string | null> => {
    const { error } = await supabase.from('academy_courses').update({ vitrine: dados }).eq('id', cursoId);
    if (error) { setErro('Não foi possível salvar a vitrine.'); return 'Não foi possível salvar a vitrine.'; }
    await limparRemovidos(salvo.flatMap(x => [x.video_url, x.poster_url]), dados.flatMap(x => [x.video_url, x.poster_url]));
    setErro(''); setSalvo(dados); setItens(dados); setRascunho(null);
    return null;
  };
  useParteSalvavel('vitrine', 'vitrine', carregado && !semColuna && JSON.stringify(dados) !== JSON.stringify(salvo), salvar);

  const subir = async (i: number, campo: 'video_url' | 'poster_url', f: File) => {
    setEnviando(`${i}-${campo}`); setErro('');
    const r = await enviar(cursoId, campo === 'video_url' ? 'video' : 'poster', f);
    setEnviando('');
    if (r.erro) return setErro(r.erro);
    muda(lista.map((x, k) => (k === i ? { ...x, [campo]: r.url! } : x)));
  };

  return (
    <Moldura titulo="Feito 100% com IA"
      sub="Vídeos verticais curtos do que o aluno aprende a criar. Aparecem logo depois do topo da página de venda e, no card da home, o 1º vídeo toca no lugar da capa. MP4 de até 15 s, 720p, sem áudio (2 a 4 MB) e um poster JPG.">
      {!carregado ? <p className="text-[14px]" style={{ color: T.mute }}>Carregando…</p> : semColuna ? (
        <p className="text-[14px]" style={{ color: 'var(--a-red)' }}>Rode o <strong>037_vitrine_ementa.sql</strong> no Supabase para usar esta parte.</p>
      ) : (
        <div className="space-y-3">
          {lista.map((x, i) => (
            <div key={i} className="flex gap-4 rounded-xl p-3" style={{ border: `1px solid ${T.rule}` }}>
              <div className="w-20 shrink-0 aspect-[9/16] rounded-lg overflow-hidden flex items-center justify-center" style={{ background: T.dark }}>
                {x.video_url
                  ? <video src={x.video_url} poster={x.poster_url || undefined} muted loop playsInline preload="metadata" className="w-full h-full object-cover"
                      onMouseEnter={e => e.currentTarget.play().catch(() => undefined)} onMouseLeave={e => e.currentTarget.pause()} />
                  : <Video size={22} strokeWidth={1.5} style={{ color: 'rgba(224,231,255,0.5)' }} />}
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <input className={inputCls} placeholder="Legenda curta (ex.: Série animada · 100% IA)" value={x.titulo} maxLength={60}
                  onChange={e => muda(lista.map((y, k) => (k === i ? { ...y, titulo: e.target.value } : y)))} />
                <div className="flex flex-wrap gap-2">
                  <BotaoArquivo texto={x.video_url ? 'Trocar vídeo' : 'Enviar vídeo (MP4)'} accept="video/mp4,video/webm"
                    enviando={enviando === `${i}-video_url`} onArquivo={f => subir(i, 'video_url', f)} />
                  <BotaoArquivo texto={x.poster_url ? 'Trocar poster' : 'Enviar poster (JPG)'} accept="image/jpeg,image/png,image/webp"
                    enviando={enviando === `${i}-poster_url`} onArquivo={f => subir(i, 'poster_url', f)} />
                </div>
                {!x.video_url && <p className="text-[12.5px]" style={{ color: 'var(--a-amber)' }}>Sem vídeo, este item não aparece.</p>}
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                <button className={botaoIcone} disabled={i === 0} onClick={() => muda(mover(lista, i, -1))} aria-label="Subir"><ArrowUp size={15} /></button>
                <button className={botaoIcone} disabled={i === lista.length - 1} onClick={() => muda(mover(lista, i, 1))} aria-label="Descer"><ArrowDown size={15} /></button>
                <button className={botaoIcone} onClick={() => muda(lista.filter((_, k) => k !== i))} aria-label="Remover" style={{ color: 'var(--a-red)' }}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
          {lista.length < 6 && (
            <button onClick={() => muda([...lista, { titulo: '', video_url: '', poster_url: '' }])}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-[14px] font-semibold" style={{ color: T.accent, border: '1px dashed rgba(79,70,229,0.4)' }}>
              <Plus size={16} strokeWidth={2} /> Adicionar vídeo
            </button>
          )}
          <p className="text-[12.5px]" style={{ color: T.mute }}>De 3 a 6 vídeos. Os arquivos sobem na hora; a lista é gravada no botão Salvar.</p>
          {erro && <p className="text-[13.5px]" style={{ color: 'var(--a-red)' }}>{erro}</p>}
        </div>
      )}
    </Moldura>
  );
}

/* ─── Depoimentos: prova de aluno (texto e/ou print). Vazio = a seção não aparece ── */
export function CartaoDepoimentos({ cursoId }: { cursoId: string }) {
  const { itens, setItens, salvo, setSalvo, carregado, semColuna } = useColuna(cursoId, 'depoimentos', lerDepoimentos);
  const [rascunho, setRascunho] = useState<Depoimento[] | null>(null);
  const lista = rascunho ?? itens;
  const [enviando, setEnviando] = useState(-1);
  const [erro, setErro] = useState('');

  const muda = (nova: Depoimento[]) => setRascunho(nova);
  const dados = lista.map(x => ({ nome: x.nome.trim(), texto: x.texto.trim(), imagem_url: x.imagem_url })).filter(x => x.texto || x.imagem_url);
  const salvar = async (): Promise<string | null> => {
    const { error } = await supabase.from('academy_courses').update({ depoimentos: dados }).eq('id', cursoId);
    if (error) { setErro('Não foi possível salvar os depoimentos.'); return 'Não foi possível salvar os depoimentos.'; }
    await limparRemovidos(salvo.map(x => x.imagem_url), dados.map(x => x.imagem_url));
    setErro(''); setSalvo(dados); setItens(dados); setRascunho(null);
    return null;
  };
  useParteSalvavel('depoimentos', 'depoimentos', carregado && !semColuna && JSON.stringify(dados) !== JSON.stringify(salvo), salvar);

  const subir = async (i: number, f: File) => {
    setEnviando(i); setErro('');
    const r = await enviar(cursoId, 'depoimento', f);
    setEnviando(-1);
    if (r.erro) return setErro(r.erro);
    muda(lista.map((x, k) => (k === i ? { ...x, imagem_url: r.url! } : x)));
  };

  return (
    <Moldura titulo="Depoimentos" sub="O que alunos disseram (texto, print ou os dois). Aparece na página de venda antes das perguntas; sem nenhum, a seção fica oculta.">
      {!carregado ? <p className="text-[14px]" style={{ color: T.mute }}>Carregando…</p> : semColuna ? (
        <p className="text-[14px]" style={{ color: 'var(--a-red)' }}>Rode o <strong>037_vitrine_ementa.sql</strong> no Supabase para usar esta parte.</p>
      ) : (
        <div className="space-y-3">
          {lista.map((x, i) => (
            <div key={i} className="flex gap-4 rounded-xl p-3" style={{ border: `1px solid ${T.rule}` }}>
              <div className="w-20 h-20 shrink-0 rounded-lg overflow-hidden flex items-center justify-center" style={{ background: 'var(--a-soft)' }}>
                {x.imagem_url ? <img src={x.imagem_url} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={20} strokeWidth={1.5} style={{ color: T.mute }} />}
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <input className={inputCls} placeholder="Nome do aluno (ex.: Maria, de Vilhena)" value={x.nome} maxLength={80}
                  onChange={e => muda(lista.map((y, k) => (k === i ? { ...y, nome: e.target.value } : y)))} />
                <textarea className="acad-field w-full rounded-[10px] px-3.5 py-2.5 text-[14px] leading-relaxed" rows={3} placeholder="O que a pessoa disse" value={x.texto}
                  onChange={e => muda(lista.map((y, k) => (k === i ? { ...y, texto: e.target.value } : y)))} />
                <div className="flex flex-wrap items-center gap-2">
                  <BotaoArquivo texto={x.imagem_url ? 'Trocar print' : 'Enviar print'} accept="image/jpeg,image/png,image/webp"
                    enviando={enviando === i} onArquivo={f => subir(i, f)} />
                  {x.imagem_url && (
                    <button onClick={() => muda(lista.map((y, k) => (k === i ? { ...y, imagem_url: '' } : y)))}
                      className="text-[13px] font-medium hover:underline underline-offset-4" style={{ color: 'var(--a-red)' }}>Tirar print</button>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                <button className={botaoIcone} disabled={i === 0} onClick={() => muda(mover(lista, i, -1))} aria-label="Subir"><ArrowUp size={15} /></button>
                <button className={botaoIcone} disabled={i === lista.length - 1} onClick={() => muda(mover(lista, i, 1))} aria-label="Descer"><ArrowDown size={15} /></button>
                <button className={botaoIcone} onClick={() => muda(lista.filter((_, k) => k !== i))} aria-label="Remover" style={{ color: 'var(--a-red)' }}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
          <button onClick={() => muda([...lista, { nome: '', texto: '', imagem_url: '' }])}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-[14px] font-semibold" style={{ color: T.accent, border: '1px dashed rgba(79,70,229,0.4)' }}>
            <Plus size={16} strokeWidth={2} /> Adicionar depoimento
          </button>
          {erro && <p className="text-[13.5px]" style={{ color: 'var(--a-red)' }}>{erro}</p>}
        </div>
      )}
    </Moldura>
  );
}
