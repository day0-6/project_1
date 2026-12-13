-- 일기 쓰기 화면(모노크롬 디자인): 대화 없이 직접 쓰는 일기, 제목·기분·날씨·장소·날짜·사진·즐겨찾기.
-- 모두 사용자가 직접 고르거나 적는 값이다. AI는 관여하지 않는다.

-- 대화 없이 직접 쓴 일기는 세션이 없다
alter table hanmadi.diaries alter column session_id drop not null;

alter table hanmadi.diaries add column if not exists title    text;
alter table hanmadi.diaries add column if not exists mood     text;
alter table hanmadi.diaries add column if not exists weather  text;
alter table hanmadi.diaries add column if not exists place    text;
alter table hanmadi.diaries add column if not exists day      date;
alter table hanmadi.diaries add column if not exists favorite boolean not null default false;
-- 사진은 data URI(jpeg) 하나. 목록에는 싣지 않고 has_photo만 보낸다
alter table hanmadi.diaries add column if not exists photo    text;
alter table hanmadi.diaries add column if not exists has_photo boolean generated always as (photo is not null) stored;

alter table hanmadi.diaries drop constraint if exists diaries_details_check;
alter table hanmadi.diaries add constraint diaries_details_check check (
  (title is null or char_length(title) between 1 and 60)
  and (mood is null or mood in ('최고', '좋음', '평온', '지침', '우울'))
  and (weather is null or weather in ('맑음', '구름', '비', '눈', '바람'))
  and (place is null or char_length(place) between 1 and 40)
  and (photo is null or (photo like 'data:image/jpeg;base64,%' and octet_length(photo) <= 700000))
);

-- 직접 쓴 일기(session_id null)도 넣을 수 있게 insert 정책을 바꾼다
drop policy if exists "diaries: insert own" on hanmadi.diaries;
create policy "diaries: insert own" on hanmadi.diaries
  for insert to authenticated with check (
    user_id = auth.uid()
    and (session_id is null
         or exists (select 1 from hanmadi.sessions s
                    where s.id = diaries.session_id and s.user_id = auth.uid()))
  );
