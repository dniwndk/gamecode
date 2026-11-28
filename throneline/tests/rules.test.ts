import { describe, expect, it } from 'vitest';
import { adjacencyCount, buildArmy, squadAt, synergyStates, type Board, type Piece } from '../src/core/army';
import { Battle } from '../src/core/battle';
import {
  ADJACENCY_BONUS, BOARD_SIZE, ECONOMY, MERGE_COUNT, STAR_MULT, SYNERGIES, UNITS, UNIT_BY_ID, WAVES, ENEMY_BY_ID,
  RELIC_WAVES, RELIC_BY_ID,
} from '../src/core/data';
import {
  boardCap, buy, chooseRelic, finishBattle, move, newRun, reroll, resolveMerges, sell, sellValue, startBattle,
} from '../src/core/run';

const SEED = 7;
const emptyBoard = (): Board => Array<Piece | null>(BOARD_SIZE).fill(null);
const board = (pieces: Record<number, string>): Board => {
  const b = emptyBoard();
  for (const [slot, unit] of Object.entries(pieces)) b[Number(slot)] = { unit, star: 1 };
  return b;
};
const syn = (b: Board, trait: string) => synergyStates(b).find((s) => s.trait === trait)!;

describe('데이터', () => {
  it('웨이브와 시너지가 존재하는 적·특성만 가리킨다', () => {
    for (const w of WAVES) for (const g of w.groups) expect(ENEMY_BY_ID[g.enemy]).toBeDefined();
    for (const s of SYNERGIES) {
      const max = UNITS.filter((u) => u.race === s.trait || u.role === s.trait).length;
      expect(s.values.length).toBe(s.thresholds.length);
      // 닿을 수 없는 단계가 없어야 한다.
      expect(Math.max(...s.thresholds)).toBeLessThanOrEqual(max);
    }
  });
});

describe('합성', () => {
  it('같은 유닛 3장이 ★2 한 장이 되고, 진영판 자리에 남는다', () => {
    const run = newRun(SEED);
    run.board[5] = { unit: 'militia', star: 1 };
    run.bench[0] = { unit: 'militia', star: 1 };
    run.bench[1] = { unit: 'militia', star: 1 };
    expect(resolveMerges(run)).toBe(1);
    expect(run.board[5]).toEqual({ unit: 'militia', star: 2 });
    expect(run.bench.filter(Boolean)).toHaveLength(0);
  });

  it('★2 3장은 이어서 ★3이 되고, ★3은 더 합쳐지지 않는다', () => {
    const run = newRun(SEED);
    run.bench[0] = { unit: 'skeleton', star: 2 };
    run.bench[1] = { unit: 'skeleton', star: 2 };
    run.bench[2] = { unit: 'skeleton', star: 1 };
    run.bench[3] = { unit: 'skeleton', star: 1 };
    run.bench[4] = { unit: 'skeleton', star: 1 };
    expect(resolveMerges(run)).toBe(2);
    expect(run.bench.filter(Boolean)).toEqual([{ unit: 'skeleton', star: 3 }]);
    run.bench[1] = { unit: 'skeleton', star: 3 };
    run.bench[2] = { unit: 'skeleton', star: 3 };
    expect(resolveMerges(run)).toBe(0);
  });

  it('대기석이 꽉 차도 사는 즉시 합성되면 살 수 있다', () => {
    const run = newRun(SEED);
    run.gold = 99;
    run.bench = run.bench.map(() => ({ unit: 'woodarcher', star: 1 }));
    run.bench[0] = { unit: 'militia', star: 1 };
    run.bench[1] = { unit: 'militia', star: 1 };
    run.bench[2] = { unit: 'crossbow', star: 1 };
    run.bench[3] = { unit: 'crossbow', star: 2 };
    run.bench[4] = { unit: 'woodarcher', star: 2 };
    run.bench[5] = { unit: 'shieldbearer', star: 1 };
    run.shop = ['shieldbearer', 'militia', null, null];
    expect(buy(run, 0)).toBe(false);
    expect(buy(run, 1)).toBe(true);
    expect(run.bench[0]).toEqual({ unit: 'militia', star: 2 });
    expect(run.bench[1]).toBeNull();
  });
});

describe('시너지와 인접', () => {
  it('서로 다른 유닛 종류 수로 단계가 켜진다', () => {
    expect(syn(board({ 0: 'militia', 1: 'militia' }), 'human').level).toBe(0);
    expect(syn(board({ 0: 'militia', 1: 'crossbow' }), 'human').level).toBe(1);
    expect(syn(board({ 0: 'militia', 1: 'crossbow', 2: 'emberwitch' }), 'human').level).toBe(2);
  });

  it('드워프 시너지는 드워프 체력만 올린다', () => {
    const b = board({ 0: 'shieldbearer', 2: 'runepriest', 11: 'militia' });
    const v = SYNERGIES.find((s) => s.trait === 'dwarf')!.values[0]!;
    expect(squadAt(b, 0, [])!.hp).toBe(Math.round(UNIT_BY_ID.shieldbearer!.hp * (1 + v)));
    expect(squadAt(b, 11, [])!.hp).toBe(UNIT_BY_ID.militia!.hp);
  });

  it('이웃 칸에 특성이 같은 유닛이 있으면 하나당 보너스를 받는다', () => {
    // 칸 1의 이웃은 0, 2, 5. 민병(인간·전사) 기준: 석궁수(인간) O, 해골병(전사) O, 숲궁수 X.
    const b = board({ 1: 'militia', 0: 'crossbow', 2: 'skeleton', 5: 'woodarcher' });
    expect(adjacencyCount(b, 1)).toBe(2);
    expect(squadAt(b, 1, [])!.hp).toBe(Math.round(UNIT_BY_ID.militia!.hp * (1 + 2 * ADJACENCY_BONUS)));
    // 칸 3과 4는 줄이 달라 이웃이 아니다.
    expect(adjacencyCount(board({ 3: 'militia', 4: 'militia' }), 3)).toBe(0);
  });

  it('★ 배율과 유물이 수치에 반영된다', () => {
    const b = emptyBoard();
    b[3] = { unit: 'militia', star: 2 };
    const plain = squadAt(b, 3, [])!;
    expect(plain.hp).toBe(Math.round(UNIT_BY_ID.militia!.hp * STAR_MULT[1]));
    const withRelics = squadAt(b, 3, ['wardrum', 'reserves'])!;
    expect(withRelics.atk).toBeCloseTo(plain.atk * (1 + RELIC_BY_ID.wardrum!.value), 1);
    expect(withRelics.count).toBe(plain.count + 1);
  });
});

describe('정비 단계', () => {
  it('배치 한도를 넘겨 올릴 수 없고, 자리 바꾸기는 된다', () => {
    const run = newRun(SEED);
    const cap = boardCap(run);
    expect(cap).toBe(ECONOMY.boardCapBase);
    for (let i = 0; i < cap; i++) run.board[i] = { unit: UNITS[i]!.id, star: 1 };
    run.bench[0] = { unit: 'moonmage', star: 1 };
    expect(move(run, { zone: 'bench', index: 0 }, { zone: 'board', index: 8 })).toBe(false);
    expect(move(run, { zone: 'bench', index: 0 }, { zone: 'board', index: 0 })).toBe(true);
    expect(run.board[0]!.unit).toBe('moonmage');
    expect(run.bench[0]!.unit).toBe(UNITS[0]!.id);
  });

  it('구매·판매·새로고침이 금화를 정확히 움직인다', () => {
    const run = newRun(SEED);
    const gold = run.gold;
    const id = run.shop[0]!;
    expect(buy(run, 0)).toBe(true);
    expect(run.gold).toBe(gold - UNIT_BY_ID[id]!.cost);
    expect(buy(run, 0)).toBe(false);
    expect(sell(run, { zone: 'bench', index: 0 })).toBe(true);
    expect(run.gold).toBe(gold);
    expect(reroll(run)).toBe(true);
    expect(run.gold).toBe(gold - ECONOMY.rerollCost);
    expect(sellValue({ unit: 'moonmage', star: 2 })).toBe(UNIT_BY_ID.moonmage!.cost * MERGE_COUNT);
  });

  it('웨이브를 막으면 보상·이자를 받고, 정해진 웨이브 뒤에는 유물을 고른다', () => {
    const run = newRun(SEED);
    run.board[3] = { unit: 'shieldbearer', star: 3 };
    run.board[1] = { unit: 'musketeer', star: 3 };
    for (let w = 1; w <= RELIC_WAVES[0]!; w++) {
      run.gold = 10;
      const battle = startBattle(run)!;
      expect(battle.runToEnd()).toBe('won');
      finishBattle(run, battle);
      expect(run.gold).toBe(10 + run.lastReward!.base + 2);
    }
    expect(run.phase).toBe('relic');
    expect(run.relicChoices).toHaveLength(3);
    expect(chooseRelic(run, 'not-offered')).toBe(false);
    expect(chooseRelic(run, run.relicChoices[0]!)).toBe(true);
    expect(run.phase).toBe('prep');
    expect(run.wave).toBe(RELIC_WAVES[0]! + 1);
  });
});

describe('전투', () => {
  const army = () => buildArmy(board({ 3: 'militia', 7: 'skeleton', 1: 'woodarcher' }), []);

  it('같은 시드면 결과가 같다', () => {
    const a = new Battle(army(), 3, 30, [], 123);
    const b = new Battle(army(), 3, 30, [], 123);
    a.runToEnd();
    b.runToEnd();
    expect([a.result, a.castleHp, a.time, a.kills]).toEqual([b.result, b.castleHp, b.time, b.kills]);
  });

  it('아군이 없으면 적이 성채에 닿아 체력을 깎고 패배한다', () => {
    const b = new Battle([], 4, 5, [], 1);
    expect(b.runToEnd()).toBe('lost');
    expect(b.castleHp).toBeLessThanOrEqual(0);
  });

  it('모든 웨이브가 제한 시간 안에 끝난다', () => {
    for (let w = 1; w <= WAVES.length; w++) {
      const b = new Battle(army(), w, 9999, [], w);
      expect(b.runToEnd()).toBe('won');
    }
  });

  it('사제는 다친 아군을 치유한다', () => {
    const b = new Battle(buildArmy(board({ 3: 'shieldbearer', 2: 'runepriest' }), []), 4, 30, [], 5);
    let healed = 0;
    while (b.result === 'ongoing') {
      b.step();
      for (const e of b.events) if (e.type === 'heal') healed += e.amount;
      b.events.length = 0;
    }
    expect(healed).toBeGreaterThan(0);
  });
});
