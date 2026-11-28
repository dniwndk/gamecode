// 런 한 판의 상태와 정비 단계 규칙(상점·배치·합성·보상·유물).
import {
  BENCH_SIZE, BOARD_SIZE, CASTLE_HP, ECONOMY, MAX_STAR, MERGE_COUNT, PRIEST_CASTLE_HEAL, RELICS, RELIC_BY_ID,
  RELIC_CHOICES, RELIC_WAVES, SHOP_ODDS, SHOP_SIZE, UNITS, UNIT_BY_ID, WAVES,
} from './data';
import { buildArmy, synergyStates, type Board, type Piece } from './army';
import { Battle } from './battle';
import { Rng } from './rng';

export type Phase = 'prep' | 'battle' | 'relic' | 'won' | 'lost';

/** 말 하나의 자리. */
export interface Loc {
  zone: 'board' | 'bench';
  index: number;
}

export interface Run {
  seed: number;
  rng: Rng;
  /** 다음에 싸울(또는 싸우는 중인) 웨이브. 1부터. */
  wave: number;
  gold: number;
  castleHp: number;
  castleMax: number;
  board: Board;
  bench: (Piece | null)[];
  shop: (string | null)[];
  relics: string[];
  relicChoices: string[];
  freeReroll: boolean;
  phase: Phase;
  /** 직전 웨이브 정산(화면 표시용). */
  lastReward: { base: number; interest: number; relic: number } | null;
  kills: number;
}

export function newRun(seed: number): Run {
  const run: Run = {
    seed, rng: new Rng(seed), wave: 1, gold: ECONOMY.startGold,
    castleHp: CASTLE_HP, castleMax: CASTLE_HP,
    board: Array<Piece | null>(BOARD_SIZE).fill(null),
    bench: Array<Piece | null>(BENCH_SIZE).fill(null),
    shop: [], relics: [], relicChoices: [], freeReroll: false, phase: 'prep', lastReward: null, kills: 0,
  };
  rollShop(run);
  return run;
}

export const boardCap = (run: Run): number => Math.min(BOARD_SIZE, ECONOMY.boardCapBase + run.wave - 1);
export const boardCount = (run: Run): number => run.board.filter(Boolean).length;
export const sellValue = (p: Piece): number => UNIT_BY_ID[p.unit]!.cost * MERGE_COUNT ** (p.star - 1);
export const rerollCost = (run: Run): number => (run.freeReroll ? 0 : ECONOMY.rerollCost);

const zoneOf = (run: Run, loc: Loc) => (loc.zone === 'board' ? run.board : run.bench);
export const pieceAt = (run: Run, loc: Loc): Piece | null => zoneOf(run, loc)[loc.index] ?? null;

function rollShop(run: Run): void {
  const odds = SHOP_ODDS.find((o) => run.wave <= o.untilWave)!;
  run.shop = [];
  for (let i = 0; i < SHOP_SIZE; i++) {
    const cost = run.rng.weighted(odds.weights) + 1;
    run.shop.push(run.rng.pick(UNITS.filter((u) => u.cost === cost)).id);
  }
}

function countCopies(run: Run, unit: string, star: number): number {
  return [...run.board, ...run.bench].filter((p) => p && p.unit === unit && p.star === star).length;
}

/** 같은 유닛·같은 ★ 3장을 다음 ★ 한 장으로 합친다. 진영판에 있는 말 자리에 남긴다. 합쳐진 횟수를 돌려준다. */
export function resolveMerges(run: Run): number {
  let merges = 0;
  for (let again = true; again;) {
    again = false;
    const all: { zone: (Piece | null)[]; i: number; p: Piece }[] = [];
    run.board.forEach((p, i) => p && all.push({ zone: run.board, i, p }));
    run.bench.forEach((p, i) => p && all.push({ zone: run.bench, i, p }));
    for (const first of all) {
      if (first.p.star >= MAX_STAR) continue;
      const same = all.filter((e) => e.p.unit === first.p.unit && e.p.star === first.p.star);
      if (same.length < MERGE_COUNT) continue;
      for (const e of same.slice(1, MERGE_COUNT)) e.zone[e.i] = null;
      first.zone[first.i] = { unit: first.p.unit, star: first.p.star + 1 };
      merges++;
      again = true;
      break;
    }
  }
  return merges;
}

/** 상점 i번 카드를 산다. 대기석이 꽉 차도 사는 즉시 합성되면 살 수 있다. */
export function buy(run: Run, i: number): boolean {
  if (run.phase !== 'prep') return false;
  const id = run.shop[i];
  if (!id) return false;
  const def = UNIT_BY_ID[id]!;
  if (run.gold < def.cost) return false;
  const free = run.bench.indexOf(null);
  if (free < 0) {
    if (countCopies(run, id, 1) < MERGE_COUNT - 1) return false;
    // 합성 재료 가운데 하나를 올려 ★을 올린다.
    const host = [run.board, run.bench].flatMap((z) => z.map((p, k) => ({ z, k, p }))).filter((e) => e.p && e.p.unit === id && e.p.star === 1);
    host[1]!.z[host[1]!.k] = null;
    host[0]!.z[host[0]!.k] = { unit: id, star: 2 };
  } else {
    run.bench[free] = { unit: id, star: 1 };
  }
  run.gold -= def.cost;
  run.shop[i] = null;
  resolveMerges(run);
  return true;
}

export function sell(run: Run, loc: Loc): boolean {
  if (run.phase !== 'prep') return false;
  const p = pieceAt(run, loc);
  if (!p) return false;
  run.gold += sellValue(p);
  zoneOf(run, loc)[loc.index] = null;
  return true;
}

/** 말을 옮기거나 서로 바꾼다. 배치 한도를 넘기는 이동은 거절한다. */
export function move(run: Run, from: Loc, to: Loc): boolean {
  if (run.phase !== 'prep') return false;
  const a = pieceAt(run, from);
  if (!a) return false;
  if (from.zone === to.zone && from.index === to.index) return false;
  const b = pieceAt(run, to);
  if (from.zone === 'bench' && to.zone === 'board' && !b && boardCount(run) >= boardCap(run)) return false;
  zoneOf(run, to)[to.index] = a;
  zoneOf(run, from)[from.index] = b;
  return true;
}

export function reroll(run: Run): boolean {
  if (run.phase !== 'prep') return false;
  const cost = rerollCost(run);
  if (run.gold < cost) return false;
  run.gold -= cost;
  run.freeReroll = false;
  rollShop(run);
  return true;
}

export function startBattle(run: Run): Battle | null {
  if (run.phase !== 'prep' || boardCount(run) === 0) return null;
  run.phase = 'battle';
  return new Battle(buildArmy(run.board, run.relics), run.wave, run.castleHp, run.relics, run.rng.int(2 ** 31));
}

/** 끝난 전투를 정산하고 다음 단계로 넘긴다. */
export function finishBattle(run: Run, battle: Battle): void {
  if (run.phase !== 'battle' || battle.result === 'ongoing') return;
  run.kills += battle.kills;
  run.castleHp = Math.max(0, battle.castleHp);
  if (battle.result === 'lost') { run.phase = 'lost'; return; }
  if (run.wave >= WAVES.length) { run.phase = 'won'; return; }

  const priest = synergyStates(run.board).find((s) => s.trait === 'priest')!;
  if (priest.level > 0) run.castleHp = Math.min(run.castleMax, run.castleHp + PRIEST_CASTLE_HEAL);
  const base = ECONOMY.waveBase + Math.floor(run.wave / ECONOMY.waveGrowthEvery);
  const interest = Math.min(ECONOMY.interestMax, Math.floor(run.gold / ECONOMY.interestPer));
  const relic = run.relics.includes('coinpurse') ? RELIC_BY_ID.coinpurse!.value : 0;
  run.lastReward = { base, interest, relic };
  run.gold += base + interest + relic;

  const cleared = run.wave;
  run.wave++;
  run.freeReroll = run.relics.includes('seal');
  rollShop(run);
  if (RELIC_WAVES.includes(cleared)) {
    const pool = RELICS.filter((r) => !run.relics.includes(r.id)).map((r) => r.id);
    run.relicChoices = [];
    while (run.relicChoices.length < RELIC_CHOICES && pool.length > 0) {
      run.relicChoices.push(pool.splice(run.rng.int(pool.length), 1)[0]!);
    }
    run.phase = 'relic';
  } else {
    run.phase = 'prep';
  }
}

export function chooseRelic(run: Run, id: string): boolean {
  if (run.phase !== 'relic' || !run.relicChoices.includes(id)) return false;
  run.relics.push(id);
  if (id === 'irongate') {
    const v = RELIC_BY_ID.irongate!.value;
    run.castleMax += v;
    run.castleHp = Math.min(run.castleMax, run.castleHp + v);
  }
  if (id === 'seal') run.freeReroll = true;
  run.relicChoices = [];
  run.phase = 'prep';
  return true;
}
