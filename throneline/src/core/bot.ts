// 단순한 자동 플레이. 테스트와 밸런스 점검에서 "평범하게 하면 어디까지 가나"를 재는 기준이다.
import { BOARD_COLS, BOARD_SIZE, UNIT_BY_ID } from './data';
import {
  boardCap, boardCount, buy, chooseRelic, finishBattle, move, newRun, reroll, startBattle, type Run,
} from './run';

/** 병과별로 선호하는 열(3이 맨 앞). */
const PREFERRED_COL: Record<string, number[]> = {
  warrior: [3, 2, 1, 0], ranger: [1, 0, 2, 3], mage: [1, 0, 2, 3], priest: [2, 1, 0, 3],
};

export function prep(run: Run): void {
  for (let guard = 0; guard < 40; guard++) {
    const owned = new Set([...run.board, ...run.bench].filter(Boolean).map((p) => p!.unit));
    // 이미 가진 유닛(합성)을 먼저, 그다음 비싼 것.
    const order = run.shop.map((id, i) => ({ id, i })).filter((s) => s.id)
      .sort((a, b) => (Number(owned.has(b.id!)) - Number(owned.has(a.id!))) || UNIT_BY_ID[b.id!]!.cost - UNIT_BY_ID[a.id!]!.cost);
    let bought = false;
    for (const s of order) if (buy(run, s.i)) { bought = true; break; }
    if (bought) continue;
    // 이자 선(5금)을 남기고 새로고침.
    if (run.gold >= 7 && reroll(run)) continue;
    break;
  }
  // 대기석 → 진영판. 한도까지.
  for (let b = 0; b < run.bench.length; b++) {
    const p = run.bench[b];
    if (!p || boardCount(run) >= boardCap(run)) continue;
    const cols = PREFERRED_COL[UNIT_BY_ID[p.unit]!.role]!;
    outer: for (const col of cols) {
      for (let row = 0; row < BOARD_SIZE / BOARD_COLS; row++) {
        const slot = row * BOARD_COLS + col;
        if (!run.board[slot] && move(run, { zone: 'bench', index: b }, { zone: 'board', index: slot })) break outer;
      }
    }
  }
}

/** 한 판을 끝까지 돌려 결과를 돌려준다. */
export function playRun(seed: number): Run {
  const run = newRun(seed);
  for (let guard = 0; guard < 100 && run.phase !== 'won' && run.phase !== 'lost'; guard++) {
    if (run.phase === 'relic') { chooseRelic(run, run.relicChoices[0]!); continue; }
    prep(run);
    const battle = startBattle(run);
    if (!battle) { run.phase = 'lost'; break; }
    battle.runToEnd();
    finishBattle(run, battle);
  }
  return run;
}
