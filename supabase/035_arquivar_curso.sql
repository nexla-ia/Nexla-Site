-- ═══════════════════════════════════════════════════════════════════
-- Nexla Academy — arquivar curso (rodar depois do 034)
-- Pode rodar de novo sem erro.
--
-- Curso arquivado: sai de Explorar cursos e para de vender (fica com publicado = false),
-- mas quem já comprou continua vendo o curso em Meus cursos e assistindo as aulas.
-- ═══════════════════════════════════════════════════════════════════
alter table public.academy_courses add column if not exists arquivado boolean not null default false;

-- Quem tem matrícula ativa enxerga o próprio curso mesmo fora do catálogo
-- (as aulas já seguiam a matrícula; faltava a linha do curso)
drop policy if exists "cursos: matriculados" on public.academy_courses;
create policy "cursos: matriculados" on public.academy_courses for select using (
  exists (select 1 from public.academy_enrollments e
          where e.course_id = academy_courses.id and e.user_id = auth.uid() and e.ativo));
