import assert from "node:assert/strict";
import test from "node:test";
import { blank, periods, project, validate } from "../lib/domain.mjs";
import {
  elapsedAt,
  formatMatchClock,
  markMatchClock,
  matchTimer,
  stopMatchClock,
} from "../lib/match-clock.mjs";

test("Cronômetro mede o tempo real e preserva frações ao pausar e retomar", () => {
  const timer = { period: periods[0], elapsed: 0, started: 1000 };
  const marked = { ...timer, capturedMs: elapsedAt(timer, 2250) };
  assert.equal(formatMatchClock(marked.capturedMs), "00:01");
  assert.equal(formatMatchClock(elapsedAt(marked, 3520)), "00:02");

  const paused = stopMatchClock(marked, 3520);
  assert.equal(paused.started, null);
  assert.equal(elapsedAt(paused, 8000), 2520);
  const resumed = { ...paused, started: 8000 };
  assert.equal(formatMatchClock(elapsedAt(resumed, 8480)), "00:03");

  const interval = stopMatchClock(resumed, 8480, true);
  assert.equal(interval.ended, true);
  assert.equal(interval.capturedMs, null);
  assert.equal(elapsedAt(interval, 9000), 3000);
});

test("Marca da pausa não aparece na súmula pública e rascunhos antigos continuam legíveis", () => {
  const game = {
    ...blank("2026-12-02"),
    a: "União",
    b: "Estrela",
    status: "Em andamento",
    events: [{ clock: "03:10", period: periods[0], side: "a", type: "Gol" }],
  };
  assert.equal(matchTimer(game, project(game)).elapsed, 190);
  game.timer = {
    period: periods[0],
    elapsed: 191,
    remainderMs: 500,
    started: 2000,
    capturedMs: 190000,
  };
  validate(game);
  const published = project(game);
  assert.equal(published.timer.remainderMs, 500);
  assert.equal(Object.hasOwn(published.timer, "capturedMs"), false);
});

test("Conserva só as três últimas pausas corridas no rascunho", () => {
  let timer = { period: periods[0], elapsed: 0, started: 1000 };
  for (const now of [2000, 3000, 4000, 5000]) timer = markMatchClock(timer, now);
  assert.deepEqual(timer.marks.map(({ ms }) => ms), [4000, 3000, 2000]);
  const interval = stopMatchClock(timer, 6000, true);
  assert.equal(interval.capturedMs, null);
  assert.deepEqual(interval.marks, timer.marks);

  const game = { ...blank("2026-12-02"), a: "União", b: "Estrela", timer: interval };
  validate(game);
  assert.equal(Object.hasOwn(project(game).timer, "marks"), false);
});
