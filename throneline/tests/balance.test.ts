import { describe, expect, it } from 'vitest';
import { playRun } from '../src/core/bot';

describe('자동 플레이', () => {
  it('40판이 전부 끝까지 돌고, 난이도가 한쪽으로 쏠리지 않는다', () => {
    const waves: number[] = [];
    let wins = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const run = playRun(seed);
      expect(['won', 'lost']).toContain(run.phase);
      waves.push(run.wave);
      if (run.phase === 'won') wins++;
    }
    const avg = waves.reduce((a, b) => a + b, 0) / waves.length;
    console.log(`승리 ${wins}/40 · 평균 도달 웨이브 ${avg.toFixed(1)} · 분포 ${waves.join(',')}`);
    // 단순한 봇이 초반에 무너지지도, 전부 이기지도 않아야 한다.
    expect(avg).toBeGreaterThanOrEqual(6);
    expect(wins).toBeGreaterThanOrEqual(1);
    expect(wins).toBeLessThanOrEqual(30);
  });
});
