import { periods } from "./domain.mjs";

const maxMilliseconds = 59_999_999;

export function elapsedAt(timer, now) {
  return Math.min(
    maxMilliseconds,
    timer.elapsed * 1000 +
      (timer.remainderMs ?? 0) +
      (timer.started === null ? 0 : Math.max(0, now - timer.started)),
  );
}

export function formatMatchClock(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  return minutes + ":" + String(seconds % 60).padStart(2, "0");
}

export function matchTimer(game, summary) {
  if (game.timer) return game.timer;
  const last = summary.events.at(-1);
  const [minutes, seconds] = (last?.clock || "00:00").split(":").map(Number);
  return {
    period: last?.period || periods[0],
    elapsed: minutes * 60 + seconds,
    started: null,
  };
}

export function stopMatchClock(timer, now, ended = false) {
  const elapsed = elapsedAt(timer, now);
  return {
    ...timer,
    elapsed: Math.floor(elapsed / 1000),
    remainderMs: elapsed % 1000,
    started: null,
    ended,
    marks: clockMarks(timer),
    capturedMs: ended ? null : timer.capturedMs ?? null,
  };
}

export function clockMarks(timer) {
  return timer.marks ?? (timer.capturedMs == null
    ? []
    : [{ period: timer.period, ms: timer.capturedMs }]);
}

export function markMatchClock(timer, now) {
  const ms = elapsedAt(timer, now);
  return {
    ...timer,
    capturedMs: ms,
    marks: [{ period: timer.period, ms }, ...clockMarks(timer)].slice(0, 3),
  };
}
