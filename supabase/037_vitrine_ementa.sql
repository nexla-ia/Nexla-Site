-- ═══════════════════════════════════════════════════════════════════
-- Nexla Academy — vitrine "Feito 100% com IA", depoimentos e ementa pública (rodar depois do 036)
-- Pode rodar de novo sem erro.
--
-- • vitrine:      vídeos curtos do que se cria no curso, na página de venda e no card da home.
--                 [{ "titulo": "Série animada · 100% IA", "video_url": "https://…mp4", "poster_url": "https://…jpg" }]
-- • depoimentos:  prova de aluno (texto e/ou print). [{ "nome": "…", "texto": "…", "imagem_url": "https://…" }]
--                 Vazio = a seção não aparece.
-- • academy_ementa_publica(slug): só os TÍTULOS dos módulos e aulas, a duração e quais são grátis,
--   para a seção "O que tem lá dentro". Não devolve vídeo, descrição nem materiais
--   (a grade completa continua só para quem comprou, como no 020).
-- • Bucket academy-vitrine: público (os vídeos da vitrine são arquivos próprios, curtos, nunca a aula paga).
--   Só admin envia/troca/apaga.
-- ═══════════════════════════════════════════════════════════════════
alter table public.academy_courses
  add column if not exists vitrine     jsonb not null default '[]'::jsonb,
  add column if not exists depoimentos jsonb not null default '[]'::jsonb;

alter table public.academy_courses drop constraint if exists academy_courses_vitrine_lista;
alter table public.academy_courses add constraint academy_courses_vitrine_lista
  check (jsonb_typeof(vitrine) = 'array' and jsonb_array_length(vitrine) <= 8);
alter table public.academy_courses drop constraint if exists academy_courses_depoimentos_lista;
alter table public.academy_courses add constraint academy_courses_depoimentos_lista
  check (jsonb_typeof(depoimentos) = 'array' and jsonb_array_length(depoimentos) <= 20);

-- Ementa pública: curso publicado (ou admin). "gratuita" = aula marcada como grátis ou a 1ª aula (a amostra).
drop function if exists public.academy_ementa_publica(text);
create function public.academy_ementa_publica(p_slug text)
returns table (modulo_titulo text, modulo_ordem int, aula_titulo text, duracao_seg int, gratuita boolean, ordem int)
language sql stable security definer set search_path = public as $$
  select m.titulo::text,
         (dense_rank() over (order by m.ordem, m.id))::int,
         l.titulo::text,
         coalesce(l.duracao_seg, 0)::int,
         (l.gratuita or row_number() over (order by m.ordem, m.id, l.ordem, l.id) = 1),
         (row_number() over (order by m.ordem, m.id, l.ordem, l.id))::int
  from academy_courses c
  join academy_modules m on m.course_id = c.id
  join academy_lessons l on l.module_id = m.id
  where c.slug = p_slug and (c.publicado or public.academy_eh_admin())
  order by m.ordem, m.id, l.ordem, l.id;
$$;
revoke all on function public.academy_ementa_publica(text) from public;
grant execute on function public.academy_ementa_publica(text) to anon, authenticated;

-- Arquivos da vitrine: MP4 curto (até 15 s, 720p, sem áudio) e poster JPG. Até 10 MB por arquivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('academy-vitrine', 'academy-vitrine', true, 10485760,
        array['video/mp4', 'video/webm', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "academy vitrine: admin" on storage.objects;
create policy "academy vitrine: admin" on storage.objects for all
  using (bucket_id = 'academy-vitrine' and public.academy_eh_admin())
  with check (bucket_id = 'academy-vitrine' and public.academy_eh_admin());
