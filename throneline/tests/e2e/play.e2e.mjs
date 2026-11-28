// 빌드된 게임을 실제 브라우저로 플레이한다: 구매 → 배치 → 전투 → 유물까지. 스크린숏을 남긴다.
// 사용: npm run build && node tests/e2e/play.e2e.mjs [출력 폴더]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '../../dist');
const out = resolve(process.argv[2] ?? 'test-results/e2e');
mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  try {
    const file = join(root, path === '/' ? 'index.html' : path);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/?seed=11&speed=12`;

const fail = (msg) => { console.error(`실패: ${msg}`); process.exitCode = 1; };
const browser = await chromium.launch();

async function play(name, viewport, scale) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.screenshot({ path: join(out, `${name}-0-intro.png`) });
  await page.click('[data-action="begin"]');
  const state = () => page.evaluate(() => {
    const r = window.__throneline.run;
    return { phase: r.phase, wave: r.wave, gold: r.gold, hp: r.castleHp, board: r.board.filter(Boolean).length, bench: r.bench.filter(Boolean).length };
  });

  let shots = 0;
  for (let guard = 0; guard < 30; guard++) {
    let s = await state();
    if (s.phase === 'won' || s.phase === 'lost') break;
    if (s.phase === 'relic') {
      if (shots++ < 9) await page.screenshot({ path: join(out, `${name}-relic.png`) });
      await page.click('[data-action="relic"]');
      continue;
    }
    // 살 수 있는 카드를 전부 산다.
    for (let i = 0; i < 12; i++) {
      const card = page.locator('[data-action="buy"]:not([disabled])').first();
      if (await card.count() === 0) break;
      await card.click();
    }
    // 대기석 말을 빈 진영판 칸(전열부터)으로 옮긴다.
    for (let b = 0; b < 6; b++) {
      const filled = await page.evaluate((i) => !!window.__throneline.run.bench[i], b);
      if (!filled) continue;
      const slot = await page.evaluate(() => {
        const r = window.__throneline.run;
        const order = [3, 7, 11, 2, 6, 10, 1, 5, 9, 0, 4, 8];
        return order.find((i) => !r.board[i]) ?? -1;
      });
      if (slot < 0) break;
      await page.click(`[data-zone="bench"][data-index="${b}"]`);
      await page.click(`[data-zone="board"][data-index="${slot}"]`);
    }
    s = await state();
    if (s.board === 0) { fail(`${name}: 웨이브 ${s.wave}에 배치한 말이 없다`); break; }
    if (s.wave === 1 || s.wave === 4) {
      await page.hover('[data-zone="board"][data-index="3"]');
      await page.screenshot({ path: join(out, `${name}-prep-w${s.wave}.png`) });
    }
    await page.click('[data-action="fight"]');
    if (s.wave === 2 || s.wave === 5 || s.wave === 6) {
      await page.waitForTimeout(s.wave === 6 ? 1500 : 900);
      await page.screenshot({ path: join(out, `${name}-battle-w${s.wave}.png`) });
    }
    await page.waitForFunction((w) => {
      const r = window.__throneline.run;
      return r.phase !== 'battle' && (r.wave !== w || r.phase !== 'prep');
    }, s.wave, { timeout: 90000 });
  }
  const end = await state();
  await page.screenshot({ path: join(out, `${name}-end.png`) });
  console.log(`${name}: ${end.phase} · 웨이브 ${end.wave} · 성채 ${end.hp}`);
  if (end.phase !== 'won' && end.phase !== 'lost') fail(`${name}: 런이 끝나지 않았다 (${end.phase})`);
  if (end.wave < 4) fail(`${name}: 웨이브 ${end.wave}에서 끝났다. 너무 이르다`);
  if (errors.length) fail(`${name}: 콘솔 오류 ${errors.join(' | ')}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (overflow) fail(`${name}: 가로 스크롤이 생긴다`);
  await page.close();
}

await play('desktop', { width: 1100, height: 900 }, 1);
await play('phone', { width: 390, height: 844 }, 2);
await browser.close();
server.close();
if (!process.exitCode) console.log('통과');
