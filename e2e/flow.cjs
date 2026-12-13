// 데모 서버(server: npm run demo)와 Expo 웹(app: npm run web)을 띄운 뒤 실행: node e2e/flow.cjs
// 데모 서버는 메모리 저장소라 실행할 때마다 다시 띄워야 같은 결과가 나온다.
const { chromium } = require('playwright');
const OUT = require('path').join(__dirname, 'screenshots');
require('fs').mkdirSync(OUT, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:8081';
const API = process.env.API_URL ?? 'http://localhost:4000';
const shot = (p, name) => p.screenshot({ path: require('path').join(OUT, `${name}.png`) });
const log = (...a) => console.log('✓', ...a);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const text = () => p.innerText('body');
  const btn = (name, exact = true) => p.getByRole('button', { name, exact }).last();
  const tab = (name) => p.getByRole('tab', { name }).last();
  try {
    await p.goto(APP, { waitUntil: 'networkidle', timeout: 120000 });

    // 1. 로그인 → 홈 (질문 카드로 시작, 아래 탭)
    await p.getByLabel('이메일').fill('demo@hanmadi.app');
    await p.getByLabel('비밀번호 (6자 이상)').fill('hanmadi');
    await p.getByRole('button', { name: '들어가기' }).click();
    await p.getByText('오늘은 어떤 하루였나요?').waitFor();
    await p.getByText('떡볶이').first().waitFor();
    if (/연속|일째/.test(await text())) throw new Error('홈에는 연속 기록을 쓰지 않음');
    await shot(p, '01-home'); log('로그인 → 홈: 오늘의 기록 카드, 한마디, 달력, 최근 기록(시드)');

    // 2. 한마디 탭 → 오늘의 질문에 한 문장 → 대화
    await tab('한마디').click();
    await p.getByText('지난 한마디').waitFor();
    await shot(p, '02-oneline');
    const question = (await p.locator('[role=heading]').filter({ hasText: '?' }).last().innerText()).trim();
    await p.getByLabel('오늘의 한마디').fill('알바');
    await btn('남기고 이어서 이야기하기').click();
    await p.getByText('“알바”').waitFor();
    await p.getByText(question, { exact: true }).last().waitFor();
    log('한마디 → 대화: 고른 질문과 내 한마디가 카드로');

    const idle = () => p.waitForFunction(() => !document.querySelector('[aria-label="입력 중"]'));
    await idle();
    const answer = async (t) => {
      await p.getByLabel('한 마디만 적어도 돼').last().fill(t);
      await btn('보내기').click();
      await p.getByText(t, { exact: true }).last().waitFor();
      await idle();
    };
    await answer('손님이 엄청 많았어');
    await answer('사장님이 커피를 사 줬어');
    await answer('뿌듯했어');
    await p.getByText('오늘 이야기는 여기까지 할까요?').waitFor();
    await shot(p, '03-chat'); log('3턴 → "여기까지 할래" 카드');

    // 3. 서버가 죽으면 → 안내 + 쓴 글 보존
    await p.route(API + '/**', r => r.abort('connectionrefused'));
    await p.getByLabel('한 마디만 적어도 돼').last().fill('이건 전송 실패할 답');
    await btn('보내기').click();
    await p.getByText('아직 전송이 안 됐어').waitFor();
    if ((await p.getByLabel('한 마디만 적어도 돼').last().inputValue()) !== '이건 전송 실패할 답') throw new Error('입력 보존 실패');
    log('네트워크 오류 → 안내, 입력 글 보존');
    await p.unroute(API + '/**');
    await p.getByLabel('한 마디만 적어도 돼').last().fill('');

    // 4. 여기까지 할래 → 초안(내 답 그대로) → 기분 골라 저장
    await btn('여기까지 할래').click();
    await p.getByText('네가 한 말을 모아봤어').waitFor();
    const draft = await p.getByLabel('일기 내용').last().inputValue();
    if (draft !== '손님이 엄청 많았어\n사장님이 커피를 사 줬어\n뿌듯했어') throw new Error('초안 불일치: ' + JSON.stringify(draft));
    log('초안 = 내 답변 그대로');
    const title = await p.locator('input[aria-label="제목"]').last().inputValue();
    if (title !== '알바') throw new Error('추천 제목 불일치: ' + JSON.stringify(title));
    log('추천 제목 채워짐');
    await p.getByLabel('일기 내용').last().fill('오늘 알바는 손님이 엄청 많았다.\n\n사장님이 커피를 사 줬다. 뿌듯했다.');
    await p.getByRole('radio', { name: '좋음' }).last().click();
    await shot(p, '04-edit');
    await btn('일기로 남기기').click();
    await p.getByText('사장님이 커피를 사 줬다. 뿌듯했다.').waitFor();
    await p.getByText('좋음', { exact: true }).last().waitFor();
    await shot(p, '05-entry'); log('저장 → 일기 보기 (제목=시작 단어, 기분 칩, 문단)');

    // 5. 즐겨찾기
    await btn('즐겨찾기').click();
    await p.waitForTimeout(300);

    // 6. 직접 쓰기: 기분·제목·본문·날씨·위치 + 그림 → 저장
    await p.goto(APP + '/write', { waitUntil: 'networkidle' });
    await p.getByText('지금 기분은').waitFor();
    await p.getByRole('radio', { name: '평온' }).click();
    await p.locator('input[aria-label="제목"]').last().fill('첫눈 오던 아침');
    await p.locator('textarea[aria-label="본문"]').last().fill('커튼을 열었더니 창밖이 하얬다.');
    await btn('날씨').click();
    await p.getByRole('radio', { name: '눈' }).click();
    await btn('위치').click();
    await p.locator('input[aria-label="위치"]').last().fill('집 앞');
    await p.getByText('자동 저장됨').waitFor();
    await btn('그림일기').click();
    await p.getByText('이 일기를 그림으로 남겨 볼래?').waitFor();
    const bb = await p.getByLabel('그림 그리는 곳').boundingBox();
    await p.mouse.move(bb.x + 40, bb.y + 60); await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(bb.x + 40 + i * 18, bb.y + 60 + Math.sin(i / 2) * 30);
    await p.mouse.up();
    await btn('저장').click();
    await p.getByText('지금 기분은').waitFor();
    await p.getByLabel('그림일기', { exact: true }).last().waitFor();
    await shot(p, '06-write'); log('쓰기: 기분·제목·본문·날씨·위치·그림, 자동 저장');
    await btn('저장').click();
    await p.getByText('커튼을 열었더니 창밖이 하얬다.').waitFor();
    for (const t of ['평온', '눈', '집 앞']) await p.getByText(t, { exact: true }).last().waitFor();
    await shot(p, '07-entry-drawing'); log('저장 → 일기 보기 (그림이 위에, 칩 3개)');

    // 7. 그림일기 보기
    await btn('그림일기 크게 보기').click();
    await p.getByRole('button', { name: '다시 그리기' }).waitFor();
    await shot(p, '08-picture'); log('그림일기 보기');

    // 8. 홈 피드에 그림일기 카드, 캘린더에 이번 달 기록
    await p.goto(APP + '/', { waitUntil: 'networkidle' });
    await p.getByText('첫눈 오던 아침').first().waitFor();
    await p.getByText('그림일기', { exact: true }).first().waitFor();
    await shot(p, '09-home-after');
    await tab('캘린더').click();
    await p.getByText('이번 달 기록').waitFor();
    const cal = await text();
    if (!/연속 기록\s*1\s*일째/.test(cal)) throw new Error('캘린더 연속 기록 1 일째가 보여야 함');
    await p.getByText('첫눈 오던 아침').last().waitFor();
    await shot(p, '10-calendar'); log('홈 피드 그림일기 카드, 캘린더 이번 달 기록 + 연속 기록');

    // 9. 일기 지우기
    await p.getByText('첫눈 오던 아침').last().click();
    await btn('더보기').click();
    await p.getByRole('menuitem', { name: '일기 지우기' }).click();
    await btn('지우기').click();
    await p.getByText('오늘은 어떤 하루였나요?').waitFor();
    await p.waitForTimeout(500);
    if ((await text()).includes('첫눈 오던 아침')) throw new Error('지운 일기가 남아 있음');
    log('일기 지우기 → 홈');

    // 10. 중간 이탈 → 한마디 목록에서 이어 하기
    await tab('한마디').click();
    await p.getByLabel('오늘의 한마디').fill('비');
    await btn('남기고 이어서 이야기하기').click();
    await idle();
    await answer('우산 없이 뛰었어');
    await p.goto(APP + '/oneline', { waitUntil: 'networkidle' });
    await p.getByText('비', { exact: true }).first().click();
    await p.getByText('우산 없이 뛰었어', { exact: true }).last().waitFor();
    log('한마디 목록 → 미완성 대화 이어 하기');

    // 11. 로그아웃
    await p.goto(APP + '/', { waitUntil: 'networkidle' });
    await p.getByRole('link', { name: '로그아웃' }).click();
    await p.getByText('이메일로 들어올래?').waitFor();
    log('로그아웃 → 로그인 화면');
  } catch (e) {
    process.exitCode = 1;
    await shot(p, 'FAIL');
    console.log('FAIL:', e.message.split('\n')[0]);
    console.log((await text()).slice(0, 600));
  }
  console.log('브라우저 에러:', errs.filter(e => !e.includes('ERR_CONNECTION_REFUSED') && !e.includes('Failed to load resource')));
  await b.close();
})();
