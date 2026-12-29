// 그림일기 흐름. 데모 서버(server: npm run demo)와 Expo 웹(app: npm run web)을 띄운 뒤 실행: node e2e/drawing.cjs
const { chromium } = require('playwright');
const APP = process.env.APP_URL ?? 'http://localhost:8081';
const log = (...a) => console.log('✓', ...a);
const fail = (m) => { throw new Error(m); };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto(APP, { waitUntil: 'networkidle', timeout: 120000 });
    await p.getByLabel('이메일').fill('demo@hanmadi.app');
    await p.getByLabel('비밀번호 (6자 이상)').fill('hanmadi');
    await p.getByRole('button', { name: '들어가기' }).click();
    await p.getByText('오늘은 어떤 하루였나요?').waitFor();
    await p.goto(`${APP}/diaries`, { waitUntil: 'networkidle' });
    await p.getByRole('button').filter({ hasText: '떡볶이' }).first().click();
    await p.getByRole('button', { name: /그림으로 남기기|그림 고치기/ }).last().click();
    await p.getByText('이 일기를 그림으로 남겨 볼래?').waitFor();
    log('상세 → 그림 화면 (질문으로 시작)');

    await p.getByRole('button', { name: '모두 지우기' }).click().catch(() => {});
    const bb = await p.getByLabel('그림 그리는 곳').boundingBox();
    const stroke = async (pts) => {
      await p.mouse.move(bb.x + pts[0][0] * bb.width, bb.y + pts[0][1] * bb.height);
      await p.mouse.down();
      for (const [x, y] of pts.slice(1)) await p.mouse.move(bb.x + x * bb.width, bb.y + y * bb.height, { steps: 4 });
      await p.mouse.up();
    };
    await p.getByRole('radio', { name: '주황 크레파스' }).click();
    await stroke([[0.2, 0.65], [0.8, 0.65], [0.72, 0.85], [0.28, 0.85], [0.2, 0.65]]);
    await p.getByRole('radio', { name: '노랑 크레파스' }).click();
    await stroke([[0.75, 0.2], [0.85, 0.2], [0.85, 0.3]]);
    const count = () => p.locator('[aria-label="그림 그리는 곳"] polyline').count();
    if ((await count()) !== 6) fail(`획 2개(3겹씩)가 그려져야 함: ${await count()}`);
    log('크레파스로 두 획');

    await p.reload({ waitUntil: 'networkidle' });
    await p.getByLabel('그림 그리는 곳').waitFor();
    if ((await count()) !== 6) fail('새로고침 뒤 그리던 그림이 남아야 함');
    log('나갔다 와도 그대로');

    await p.getByRole('button', { name: '되돌리기' }).click();
    if ((await count()) !== 3) fail('되돌리기로 한 획이 지워져야 함');
    await p.getByRole('button', { name: '저장', exact: true }).click();
    await p.getByRole('button', { name: '그림 고치기' }).last().waitFor({ timeout: 15000 });
    if ((await p.locator('svg[aria-label] polyline').count()) !== 3) fail('상세에 저장한 그림이 보여야 함');
    log('저장 → 상세에 그림');

    // 새로고침 없이 다녀와도 상세 화면의 그림이 바뀌어야 함
    await p.getByRole('button', { name: '그림 고치기' }).last().click();
    await p.getByLabel('그림 그리는 곳').waitFor();
    await stroke([[0.3, 0.3], [0.6, 0.4]]);
    await p.getByRole('button', { name: '저장', exact: true }).last().click();
    await p.getByLabel('그림 그리는 곳').waitFor({ state: 'detached' });
    await p.waitForFunction(() => document.querySelectorAll('svg[aria-label] polyline').length === 6, null, { timeout: 5000 })
      .catch(() => fail('새로고침 없이 돌아왔을 때 고친 그림이 보여야 함'));
    log('그림 고치기 → 상세에 바로 반영');

    await p.goto(`${APP}/`, { waitUntil: 'networkidle' });
    await p.getByText('그림일기', { exact: true }).first().waitFor();
    await p.locator('svg polyline').first().waitFor();
    log('홈 피드에 그림일기 카드');
    if (errs.length) fail(`브라우저 에러: ${errs.join(' | ')}`);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error('✗', e.message);
  process.exit(1);
});
