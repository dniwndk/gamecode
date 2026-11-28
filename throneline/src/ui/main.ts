// 화면과 조작. 규칙은 전부 src/core에 있고 여기서는 부르기만 한다.
import { adjacencyCount, buildArmy, squadAt, synergyStates, type Piece } from '../core/army';
import type { Battle } from '../core/battle';
import {
  ADJACENCY_BONUS, BOARD_COLS, ENEMY_BY_ID, RELIC_BY_ID, STAR_MULT, STEP, SYNERGIES, TRAIT_NAME, UNIT_BY_ID, WAVES,
  type UnitDef,
} from '../core/data';
import {
  boardCap, boardCount, buy, chooseRelic, finishBattle, move, newRun, pieceAt, reroll, rerollCost, sell, sellValue,
  startBattle, type Loc, type Run,
} from '../core/run';
import { FieldView } from './render';
import { sprite } from './sprites';

const BEST_KEY = 'throneline-best';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const view = new FieldView($<HTMLCanvasElement>('field'));
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));

let run: Run = createRun();
let battle: Battle | null = null;
// ?speed=N 은 자동 검사가 전투를 빨리 넘기려고 쓴다.
let speed = Math.min(32, Math.max(1, Number(params.get('speed')) || 1));
let selected: Loc | null = null;
let hover: { shop: number } | { loc: Loc } | null = null;
let intro = true;
let battleEndedAt: number | null = null;
let acc = 0;
let clock = 0;

function createRun(): Run {
  const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : (Date.now() & 0x7fffffff) || 1;
  return newRun(seed);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const stars = (n: number) => '★'.repeat(n);
const traitsOf = (d: UnitDef) => `${TRAIT_NAME[d.race]} · ${TRAIT_NAME[d.role]}`;
const sameLoc = (a: Loc | null, b: Loc) => !!a && a.zone === b.zone && a.index === b.index;
const icon = (kind: string, flip = false) => `<canvas class="icon" width="16" height="16" data-icon="${kind}" data-flip="${flip ? 1 : 0}"></canvas>`;

function paintIcons(root: HTMLElement): void {
  for (const c of root.querySelectorAll<HTMLCanvasElement>('canvas.icon')) {
    const s = sprite(c.dataset.icon!, c.dataset.flip === '1');
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 16, 16);
    g.drawImage(s.frames[0]!, 0, 0, 16, 16);
  }
}

function renderHud(): void {
  const hp = battle ? Math.max(0, battle.castleHp) : run.castleHp;
  const relics = run.relics.map((id) => `<span class="relic-tag" title="${esc(RELIC_BY_ID[id]!.desc)}">${esc(RELIC_BY_ID[id]!.name)}</span>`).join('');
  $('hud').innerHTML = `
    <h1>왕좌의 전열</h1>
    <span class="stat"><i class="pip wave"></i><small>웨이브</small><span id="hud-wave">${Math.min(run.wave, WAVES.length)}/${WAVES.length}</span></span>
    <span class="stat"><i class="pip heart"></i><small>성채</small><span id="hud-hp">${hp}/${run.castleMax}</span></span>
    <span class="stat"><i class="pip gold"></i><small>금화</small><span id="hud-gold">${run.gold}</span></span>
    <span class="relics">${relics}</span>
    <span class="spacer"></span>
    <button class="ghost" data-action="speed" title="전투 속도">속도 ×${speed}</button>`;
}

function renderBanner(): void {
  const el = $('banner');
  if (run.phase === 'prep') {
    const wave = WAVES[run.wave - 1]!;
    const foes = wave.groups.map((g) => {
      const def = ENEMY_BY_ID[g.enemy]!;
      return `<span class="foe${def.boss ? ' boss' : ''}">${icon(def.id, true)}${esc(def.name)} ×${g.count}</span>`;
    }).join('');
    el.innerHTML = `<b>다음 웨이브 ${run.wave}</b>${foes}`;
    paintIcons(el);
  } else if (run.phase === 'battle' && battle) {
    el.innerHTML = `<b>웨이브 ${run.wave}</b><span>남은 적 <span id="foes-left">${battle.enemiesLeft}</span></span>`;
  } else {
    el.innerHTML = '';
  }
}

function renderSynergies(): void {
  const states = synergyStates(run.board).filter((s) => s.count > 0).sort((a, b) => b.level - a.level || b.count - a.count);
  if (states.length === 0) {
    $('synergies').innerHTML = '<span class="syn-hint">같은 종족이나 병과의 서로 다른 유닛을 진영판에 모으면 시너지가 켜집니다.</span>';
    return;
  }
  $('synergies').innerHTML = states.map((s) => {
    const def = SYNERGIES.find((d) => d.trait === s.trait)!;
    const shown = s.level > 0 ? s.value : def.values[0]!;
    const effect = def.effect.replace('{v}', String(Math.round(shown * 100)));
    const steps = def.thresholds.join('/');
    return `<span class="syn${s.level > 0 ? ' on' : ''}" title="${esc(effect)}"><b>${TRAIT_NAME[s.trait]}</b><span class="lv">${s.count} (${steps})</span>${s.level > 0 ? `<span>${esc(effect)}</span>` : ''}</span>`;
  }).join('');
}

function cellHtml(loc: Loc, piece: Piece | null): string {
  const classes = ['cell'];
  if (sameLoc(selected, loc)) classes.push('sel');
  else if (selected) classes.push('target');
  let inner = '';
  if (piece) {
    const def = UNIT_BY_ID[piece.unit]!;
    classes.push(`cost-${def.cost}`);
    const adj = loc.zone === 'board' ? adjacencyCount(run.board, loc.index) : 0;
    inner = `<span class="stars">${stars(piece.star)}</span>${adj > 0 ? `<span class="adj">+${adj}</span>` : ''}${icon(def.id)}<span class="name">${esc(def.name)}</span>`;
  }
  return `<button class="${classes.join(' ')}" data-action="cell" data-zone="${loc.zone}" data-index="${loc.index}" aria-label="${loc.zone === 'board' ? '진영판' : '대기석'} ${loc.index + 1}">${inner}</button>`;
}

function statLine(def: UnitDef, piece: Piece, loc: Loc | null): string {
  const squad = loc && loc.zone === 'board' ? squadAt(run.board, loc.index, run.relics) : null;
  const mult = STAR_MULT[piece.star - 1]!;
  const baseHp = Math.round(def.hp * mult);
  const baseAtk = Math.round(def.atk * mult * 10) / 10;
  const hp = squad?.hp ?? baseHp;
  const atk = squad?.atk ?? baseAtk;
  const up = (now: number, base: number, text: string) => (now > base ? `<span class="up">${text}</span>` : text);
  const parts = [
    `<span><i>체력</i>${up(hp, baseHp, String(hp))}</span>`,
    `<span><i>${def.role === 'priest' ? '치유' : '공격'}</i>${up(atk, baseAtk, String(atk))}</span>`,
    `<span><i>사거리</i>${def.range <= 20 ? '근접' : squad?.range ?? def.range}</span>`,
    `<span><i>간격</i>${(squad?.interval ?? def.interval).toFixed(2)}초</span>`,
    `<span><i>인원</i>${squad?.count ?? def.squad}</span>`,
  ];
  if (def.splash) parts.push(`<span><i>광역</i>${Math.round(squad?.splash ?? def.splash)}</span>`);
  if (squad && squad.dr > 0) parts.push(`<span class="up">피해 -${Math.round(squad.dr * 100)}%</span>`);
  if (squad && squad.revive > 0) parts.push(`<span class="up">부활 ${Math.round(squad.revive * 100)}%</span>`);
  if (squad && squad.adjacency > 0) parts.push(`<span class="up">인접 +${Math.round(squad.adjacency * ADJACENCY_BONUS * 100)}%</span>`);
  return parts.join('');
}

function infoHtml(): string {
  let piece: Piece | null = null;
  let loc: Loc | null = null;
  if (hover && 'shop' in hover) {
    const id = run.shop[hover.shop];
    if (id) piece = { unit: id, star: 1 };
  } else if (hover && 'loc' in hover) {
    loc = hover.loc;
    piece = pieceAt(run, loc);
  }
  if (!piece && selected) {
    loc = selected;
    piece = pieceAt(run, selected);
  }
  if (!piece) {
    return `<div class="hint">상점 카드를 눌러 사고, 말을 누른 뒤 칸을 눌러 옮깁니다. 같은 유닛 3장은 ★이 오릅니다.<br>맨 오른쪽 열이 전열입니다. 이웃한 칸에 종족이나 병과가 같은 유닛이 있으면 하나당 체력·공격력 +${Math.round(ADJACENCY_BONUS * 100)}%.</div>`;
  }
  const def = UNIT_BY_ID[piece.unit]!;
  const sellBtn = selected && loc && sameLoc(selected, loc) ? `<button class="sell" data-action="sell">판매 +${sellValue(piece)}</button>` : '';
  return `
    <div class="title">${icon(def.id)}<span>${esc(def.name)} <span class="stars">${stars(piece.star)}</span></span><span class="traits">${traitsOf(def)}</span>${sellBtn}</div>
    <div class="stats">${statLine(def, piece, loc)}</div>
    <div class="desc">${esc(def.desc)}</div>`;
}

function renderInfo(): void {
  const el = document.getElementById('info');
  if (!el) return;
  el.innerHTML = infoHtml();
  paintIcons(el);
}

function renderPanel(): void {
  const panel = $('panel');
  panel.classList.toggle('locked', run.phase !== 'prep');
  const count = boardCount(run);
  const cap = boardCap(run);
  const board = run.board.map((p, i) => cellHtml({ zone: 'board', index: i }, p)).join('');
  const bench = run.bench.map((p, i) => cellHtml({ zone: 'bench', index: i }, p)).join('');
  const owned = (id: string) => [...run.board, ...run.bench].filter((p) => p && p.unit === id && p.star === 1).length;
  const shop = run.shop.map((id, i) => {
    if (!id) return '<button class="card sold" disabled></button>';
    const def = UNIT_BY_ID[id]!;
    const have = owned(id);
    return `<button class="card cost-${def.cost}" data-action="buy" data-index="${i}" ${run.gold < def.cost ? 'disabled' : ''}>
      ${icon(id)}<span class="name">${esc(def.name)}</span><span class="traits">${traitsOf(def)}</span>
      <span class="owned">${have > 0 ? `보유 ${have}/3` : ''}</span><span class="cost">${def.cost} 금화</span></button>`;
  }).join('');
  const rr = rerollCost(run);
  panel.innerHTML = `
    <section class="box">
      <h2>진영판 <span class="${count >= cap ? 'full' : ''}">배치 ${count}/${cap}</span></h2>
      <div class="board-wrap"><span class="edge">후열</span><div class="board" style="grid-template-columns: repeat(${BOARD_COLS}, minmax(0, 1fr))">${board}</div><span class="edge front">전열 ▶</span></div>
      <h2 style="margin-top:10px">대기석</h2>
      <div class="bench">${bench}</div>
    </section>
    <section class="box">
      <h2>상점 <span>${run.lastReward ? `지난 보상 +${run.lastReward.base + run.lastReward.interest + run.lastReward.relic} (이자 ${run.lastReward.interest})` : ''}</span></h2>
      <div class="shop">${shop}</div>
      <div class="actions">
        <button data-action="reroll" ${run.gold < rr ? 'disabled' : ''}>새로고침 ${rr === 0 ? '무료' : `${rr} 금화`}</button>
        <button class="go" data-action="fight" ${count === 0 ? 'disabled' : ''}>전투 시작 ▶</button>
      </div>
      <div class="info" id="info">${infoHtml()}</div>
    </section>`;
  paintIcons(panel);
}

function renderModal(): void {
  const el = $('modal');
  let body = '';
  if (intro) {
    body = `<h2>왕좌의 전열</h2>
      <p class="sub">판타지 라인 오토배틀러 로그라이트 · 프로토타입</p>
      <ol>
        <li>상점에서 유닛을 사서 <b>진영판</b>에 올립니다. 칸마다 웨이브가 올 때 그 부대가 출전합니다.</li>
        <li>같은 종족·병과를 모으면 <b>시너지</b>, 이웃해 두면 <b>인접 보너스</b>, 같은 유닛 3장이면 <b>★ 합성</b>.</li>
        <li>전투는 자동입니다. 적이 성채에 닿으면 체력이 깎이고, 12웨이브를 버티면 승리합니다.</li>
      </ol>
      <button class="primary" data-action="begin">출정</button>`;
  } else if (run.phase === 'relic') {
    const picks = run.relicChoices.map((id) => {
      const r = RELIC_BY_ID[id]!;
      return `<button data-action="relic" data-id="${id}"><b>${esc(r.name)}</b><span>${esc(r.desc)}</span></button>`;
    }).join('');
    body = `<h2>유물을 고르세요</h2><p class="sub">웨이브 ${run.wave - 1}을 막아 냈습니다. 이번 런 내내 유지됩니다.</p><div class="relic-pick">${picks}</div>`;
  } else if (run.phase === 'won' || run.phase === 'lost') {
    const best = Number(localStorage.getItem(BEST_KEY) ?? 0);
    body = `<h2>${run.phase === 'won' ? '왕좌를 지켜 냈습니다' : '성채가 함락됐습니다'}</h2>
      <p>${run.phase === 'won' ? `웨이브 ${WAVES.length}개를 모두 막았습니다.` : `웨이브 ${run.wave}에서 무너졌습니다.`} 처치한 적 ${run.kills}.</p>
      <p class="sub">최고 기록: 웨이브 ${best}</p>
      <button class="primary" data-action="restart">새 런 시작</button>`;
  }
  el.innerHTML = body ? `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">${body}</div></div>` : '';
}

function render(): void {
  renderHud();
  renderBanner();
  renderSynergies();
  renderPanel();
  renderModal();
}

function recordBest(): void {
  const reached = run.phase === 'won' ? WAVES.length : run.wave - 1;
  try {
    if (reached > Number(localStorage.getItem(BEST_KEY) ?? 0)) localStorage.setItem(BEST_KEY, String(reached));
  } catch {
    // 저장소를 못 쓰는 환경에서는 기록만 건너뛴다.
  }
}

function onCell(loc: Loc): void {
  if (run.phase !== 'prep') return;
  if (!selected) {
    if (pieceAt(run, loc)) selected = loc;
  } else if (sameLoc(selected, loc)) {
    selected = null;
  } else {
    move(run, selected, loc);
    selected = null;
  }
  render();
}

document.getElementById('app')!.addEventListener('click', (ev) => {
  const target = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!target) return;
  const index = Number(target.dataset.index);
  switch (target.dataset.action) {
    case 'cell':
      onCell({ zone: target.dataset.zone as Loc['zone'], index });
      return;
    case 'buy':
      if (buy(run, index)) hover = null;
      break;
    case 'sell':
      if (selected && sell(run, selected)) selected = null;
      break;
    case 'reroll':
      reroll(run);
      break;
    case 'fight':
      selected = null;
      hover = null;
      battle = startBattle(run);
      view.clearEffects();
      acc = 0;
      battleEndedAt = null;
      break;
    case 'speed':
      speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
      break;
    case 'relic':
      chooseRelic(run, target.dataset.id!);
      break;
    case 'begin':
      intro = false;
      break;
    case 'restart':
      run = createRun();
      battle = null;
      selected = null;
      break;
  }
  render();
});

// 마우스를 올리면 정보 칸만 바꾼다(전체를 다시 그리면 클릭이 끊긴다).
$('panel').addEventListener('pointerover', (ev) => {
  const target = (ev.target as HTMLElement).closest<HTMLElement>('[data-action="cell"], [data-action="buy"]');
  let next: typeof hover = null;
  if (target?.dataset.action === 'buy') next = { shop: Number(target.dataset.index) };
  else if (target) {
    const loc: Loc = { zone: target.dataset.zone as Loc['zone'], index: Number(target.dataset.index) };
    if (pieceAt(run, loc)) next = { loc };
  }
  if (JSON.stringify(next) === JSON.stringify(hover)) return;
  hover = next;
  renderInfo();
});

function frame(ms: number): void {
  const now = ms / 1000;
  const dt = Math.min(0.1, now - clock);
  clock = now;
  const ratio = (battle ? Math.max(0, battle.castleHp) : run.castleHp) / run.castleMax;

  if (battle) {
    if (battle.result === 'ongoing') {
      acc += dt * speed;
      while (acc >= STEP && battle.result === 'ongoing') {
        battle.step();
        view.consume(battle.events, battle.time);
        battle.events.length = 0;
        acc -= STEP;
      }
      const hp = document.getElementById('hud-hp');
      if (hp) hp.textContent = `${Math.max(0, battle.castleHp)}/${run.castleMax}`;
      const left = document.getElementById('foes-left');
      if (left) left.textContent = String(battle.enemiesLeft);
      if (battle.result !== 'ongoing') battleEndedAt = now;
    }
    view.drawBattle(battle, ratio);
    if (battleEndedAt !== null && now - battleEndedAt > 0.7) {
      finishBattle(run, battle);
      battle = null;
      battleEndedAt = null;
      if (run.phase === 'won' || run.phase === 'lost') recordBest();
      render();
    }
  } else {
    view.drawPrep(buildArmy(run.board, run.relics), ratio, now);
  }
  requestAnimationFrame(frame);
}

// 자동 검사(tests/e2e)가 상태를 읽을 수 있게 내놓는다.
(window as unknown as { __throneline: unknown }).__throneline = {
  get run() { return run; },
  get battle() { return battle; },
};

render();
requestAnimationFrame(frame);
