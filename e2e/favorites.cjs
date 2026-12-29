// 즐겨찾기 모아보기. 데모 서버(server: npm run demo)와 Expo 웹(app: npm run web)을 띄운 뒤 실행: node e2e/favorites.cjs
const { chromium } = require('playwright');
const APP = process.env.APP_URL ?? 'http://localhost:8081';
const log = (...a) => console.log('✓', ...a);
const fail = (m) => { throw new Error(m); };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(10000);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const visible = (text) => p.getByText(text).filter({ visible: true });
  const only = p.getByRole('button', { name: '즐겨찾기 모아보기' }).filter({ visible: true });
  const heart = p.getByRole('button', { name: '즐겨찾기', exact: true }).filter({ visible: true });
  const toggleHeart = async () => {
    const saved = p.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok());
    await heart.click();
    await saved;
    await p.getByRole('button', { name: '뒤로' }).filter({ visible: true }).click();
  };
  const card = () => p.getByRole('button').filter({ hasText: '떡볶이', visible: true }).last();
  try {
    await p.goto(APP, { waitUntil: 'networkidle', timeout: 120000 });
    await p.getByLabel('이메일').fill('demo@hanmadi.app');
    await p.getByLabel('비밀번호 (6자 이상)').fill('hanmadi');
    await p.getByRole('button', { name: '들어가기' }).click();
    await visible('떡볶이').first().waitFor();

    await only.click();
    await visible('일기를 열고 하트를 누르면 여기에 모여요').waitFor();
    if (await visible('떡볶이').count()) fail('하트를 안 누른 일기는 보이지 않아야 함');
    log('즐겨찾기가 없으면 → 방법 안내');

    await only.click();
    await visible('최근 기록').waitFor();
    await card().click();
    await toggleHeart();
    await only.click();
    await visible('즐겨찾기한 기록').waitFor();
    await visible('떡볶이').first().waitFor();
    if (await visible('오늘은 어떤 하루였나요?').count()) fail('모아볼 때는 즐겨찾기만 보여야 함');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    log('하트를 누른 일기가 모아보기에 나옴');

    await p.getByRole('button', { name: '검색', exact: true }).filter({ visible: true }).click();
    await p.getByRole('textbox', { name: '검색' }).fill('없는말');
    await visible('찾는 기록이 없어요').waitFor();
    await p.getByRole('button', { name: '검색', exact: true }).filter({ visible: true }).click();
    log('모아보기 안에서 검색');

    await card().click();
    await toggleHeart();
    await visible('일기를 열고 하트를 누르면 여기에 모여요').waitFor();
    log('하트를 풀면 목록에서 바로 빠짐');

    await only.click();
    await visible('오늘은 어떤 하루였나요?').waitFor();
    await visible('떡볶이').first().waitFor();
    log('다시 누르면 전체 보기');
    if (errs.length) fail(`브라우저 에러: ${errs.join(' | ')}`);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error('✗', e.message);
  process.exit(1);
});
