// 가입·로그인 안내 문구. 데모 서버(server: npm run demo)와 Expo 웹(app: npm run web)을 띄운 뒤 실행: node e2e/signup.cjs
const { chromium } = require('playwright');
const APP = process.env.APP_URL ?? 'http://localhost:8081';
const log = (...a) => console.log('✓', ...a);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(10000);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const reply = (status, json) =>
    p.route('**/auth/v1/signup*', (r) => (r.request().method() === 'OPTIONS' ? r.continue() : r.fulfill({ status, json, headers: cors })));
  const submit = () => p.getByRole('button', { name: '가입하기' }).click();
  try {
    await p.goto(APP, { waitUntil: 'networkidle', timeout: 120000 });
    await p.getByText('처음이야').click();
    await p.getByLabel('이메일').fill('demo@hanmadi.app');
    await p.getByLabel('비밀번호 (6자 이상)').fill('hanmadi');
    await submit();
    await p.getByText('이미 가입한 이메일이야').waitFor();
    log('이미 있는 이메일 → 로그인 안내');

    await reply(429, { code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' });
    await submit();
    await p.getByText('지금은 확인 메일을 더 보낼 수 없어').waitFor();
    log('메일 발송 한도 → 나중에 다시');
    await p.unroute('**/auth/v1/signup*');

    await reply(200, { id: 'u1', aud: 'authenticated', email: 'new@hanmadi.app', identities: [], created_at: new Date().toISOString() });
    await submit();
    await p.getByText('가입 신청이 됐어!').waitFor();
    log('이메일 확인이 켜져 있으면 → 메일함 안내');
    await p.unroute('**/auth/v1/signup*');

    await p.getByLabel('이메일').fill(`new${Date.now()}@hanmadi.app`);
    await submit();
    await p.getByText('가입됐어!').waitFor();
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    log('바로 가입 → 홈에서 가입 안내');

    await p.getByRole('tab', { name: '캘린더' }).last().click();
    await p.getByText('이번 달 기록').waitFor();
    await p.getByRole('tab', { name: '홈' }).last().click();
    await p.getByText('오늘은 어떤 하루였나요?').last().waitFor();
    if (await p.getByText('가입됐어!').filter({ visible: true }).count()) throw new Error('가입 안내는 한 번만 보여야 함');
    log('다른 탭에 다녀오면 안내는 사라짐');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error('✗', e.message);
  process.exit(1);
});
