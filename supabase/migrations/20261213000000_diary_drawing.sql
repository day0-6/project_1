-- 그림일기: 일기에 크레파스 그림(획 좌표 JSON)을 붙인다.
-- 형식 검사는 서버(zod)에서 하고, DB는 크기만 막는다. 소유권은 기존 "diaries: update own" 정책이 보장한다.
alter table hanmadi.diaries
  add column if not exists drawing jsonb;

alter table hanmadi.diaries
  drop constraint if exists diaries_drawing_size;
alter table hanmadi.diaries
  add constraint diaries_drawing_size
  check (drawing is null or (jsonb_typeof(drawing) = 'object' and pg_column_size(drawing) <= 600000));
