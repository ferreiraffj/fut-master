export const modes = ["Futsal", "Fut7", "Campo"];
export const periods = [
  "1º tempo",
  "2º tempo",
  "1ª prorrogação",
  "2ª prorrogação",
];
export const statuses = [
  "Agendado",
  "Em andamento",
  "Encerrado",
  "Suspenso",
  "W.O.",
];
export const sides = ["a", "b"];
export const opposite = (side) => (side === "a" ? "b" : "a");
export function types(game) {
  const common = [
    "Gol",
    "Gol contra",
    "Amarelo",
    "Segundo amarelo",
    "Vermelho",
    "Falta",
    "Outra ocorrência",
  ];
  if (game.mode !== "Futsal") common.push("Substituição");
  if (game.mode === "Futsal" || (game.mode === "Fut7" && game.collective))
    common.push("Falta acumulada");
  if (game.mode === "Futsal" || (game.mode === "Fut7" && game.timeout))
    common.push("Tempo técnico");
  if (game.mode === "Futsal") common.push("Troca de goleiro");
  if (game.mode === "Fut7" && game.temporary) common.push("Sanção temporária");
  if (game.mode === "Campo") common.push("Acréscimos");
  return common;
}
export function blank(date) {
  return {
    mode: "Futsal",
    date,
    time: "",
    a: "",
    b: "",
    venue: "",
    cup: "",
    phase: "",
    number: "",
    officials: "",
    managerA: "",
    managerB: "",
    referenceYear: "",
    limit: "",
    attestation: "",
    report: "",
    status: "Agendado",
    woWinner: "",
    operator: "",
    players: [],
    events: [],
    kicks: [],
    collective: false,
    timeout: false,
    temporary: false,
  };
}
export function validate(g, publishing = false) {
  if (!g || !modes.includes(g.mode) || !statuses.includes(g.status))
    throw Error("Modalidade ou situação inválida.");
  if (
    !g.a?.trim() ||
    !g.b?.trim() ||
    !/^\d{4}-\d{2}-\d{2}$/.test(g.date) ||
    !Number.isFinite(Date.parse(g.date)) ||
    new Date(g.date).toISOString().slice(0, 10) !== g.date
  )
    throw Error("Informe as duas equipes e uma data válida.");
  if (
    !Array.isArray(g.players) ||
    !Array.isArray(g.events) ||
    !Array.isArray(g.kicks)
  )
    throw Error("Súmula incompleta.");
  if (
    g.timer &&
    (!periods.includes(g.timer.period) ||
      !Number.isInteger(g.timer.elapsed) ||
      g.timer.elapsed < 0 ||
      g.timer.elapsed > 59999 ||
      (g.timer.remainderMs != null &&
        (!Number.isInteger(g.timer.remainderMs) ||
          g.timer.remainderMs < 0 ||
          g.timer.remainderMs > 999)) ||
      (g.timer.capturedMs != null &&
        (!Number.isInteger(g.timer.capturedMs) ||
          g.timer.capturedMs < 0 ||
          g.timer.capturedMs > 59_999_999)) ||
      (g.timer.marks !== undefined &&
        (!Array.isArray(g.timer.marks) ||
          g.timer.marks.length > 3 ||
          g.timer.marks.some(
            (mark) => !periods.includes(mark?.period) ||
              !Number.isInteger(mark.ms) || mark.ms < 0 || mark.ms > 59_999_999,
          ))) ||
      (g.timer.started !== null && !Number.isSafeInteger(g.timer.started)))
  )
    throw Error("Cronômetro inválido.");
  const shirts = new Set();
  for (const key of ["time", "a", "b", "venue", "cup", "phase", "number"]) {
    if (typeof g[key] !== "string")
      throw Error("Identificação de partida inválida.");
  }
  if (g.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(g.time))
    throw Error("Informe um horário válido.");
  if (g.limit && !/^[1-9]\d*$/.test(g.limit))
    throw Error("Informe um limite positivo de atletas.");
  for (const p of g.players) {
    if (
      !sides.includes(p.side) ||
      !/^\d{1,3}$/.test(p.shirt) ||
      !p.name?.trim() ||
      !["Titular", "Reserva", "Fora da partida"].includes(p.role) ||
      shirts.has(p.side + p.shirt)
    )
      throw Error(
        "Cada atleta precisa de equipe, nome e camisa única na equipe.",
      );
    shirts.add(p.side + p.shirt);
  }
  if (
    g.limit &&
    sides.some(
      (s) => g.players.filter((p) => p.side === s).length > Number(g.limit),
    )
  )
    throw Error("Limite de relacionados excedido.");
  for (const e of [...g.events, ...g.kicks]) {
    if (!sides.includes(e.side) || (e.shirt && !shirts.has(e.side + e.shirt)))
      throw Error("Confira a equipe e a camisa de cada lançamento.");
  }
  for (const e of g.events) {
    if (
      !types(g).includes(e.type) ||
      !periods.includes(e.period) ||
      !/^\d{1,3}:[0-5]\d$/.test(e.clock)
    )
      throw Error(
        "Confira o tipo, o período e o tempo (min:seg) de cada lance.",
      );
    if (
      e.type === "Substituição" &&
      (!e.shirt || !shirts.has(e.side + e.enter) || e.enter === e.shirt)
    )
      throw Error("Informe camisas distintas de saída e entrada.");
  }
  if (
    g.kicks.some(
      (k) => !k.shirt || !["Convertido", "Perdido"].includes(k.result),
    )
  )
    throw Error("Informe cobrador e resultado dos pênaltis.");
  if (
    publishing &&
    g.status === "W.O." &&
    (!sides.includes(g.woWinner) || !g.report?.trim())
  )
    throw Error("Informe o vencedor e a decisão da arbitragem para o W.O.");
  if (publishing && g.kicks.length && g.status === "Encerrado") {
    const { score, penalties } = project(g);
    if (score.a !== score.b || penalties.a === penalties.b)
      throw Error(
        "Confira o empate no jogo e o vencedor da disputa de pênaltis.",
      );
  }
}
const tally = () => ({ a: 0, b: 0 });
export function project(g) {
  const score = tally(),
    penalties = tally(),
    breakdown = {};
  const events = [...g.events]
    .sort(
      (x, y) =>
        periods.indexOf(x.period) - periods.indexOf(y.period) ||
        seconds(x.clock) - seconds(y.clock),
    )
    .map((e) => {
      const row = (breakdown[e.period] ??= { goals: tally(), fouls: tally() });
      const credited = e.type === "Gol contra" ? opposite(e.side) : e.side;
      if (["Gol", "Gol contra"].includes(e.type)) {
        score[credited]++;
        row.goals[credited]++;
      }
      if (e.type === "Falta acumulada") row.fouls[e.side]++;
      return {
        side: e.side,
        shirt: e.shirt || "",
        enter: e.type === "Substituição" ? e.enter : "",
        period: e.period,
        clock: e.clock,
        type: e.type,
        partial: { ...score },
      };
    });
  const kicks = g.kicks.map(({ side, shirt, result }) => {
    if (result === "Convertido") penalties[side]++;
    return { side, shirt, result };
  });
  const winner =
    g.status === "W.O."
      ? g.woWinner
      : g.status === "Encerrado"
        ? score.a !== score.b
          ? score.a > score.b
            ? "a"
            : "b"
          : penalties.a !== penalties.b
            ? penalties.a > penalties.b
              ? "a"
              : "b"
            : ""
        : "";
  return {
    ...(g.timer
      ? {
          timer: {
            period: g.timer.period,
            elapsed: g.timer.elapsed,
            remainderMs: g.timer.remainderMs ?? 0,
            started: g.status === "Em andamento" ? g.timer.started : null,
            ended: !!g.timer.ended,
          },
        }
      : {}),
    collective: !!g.collective,
    mode: g.mode,
    date: g.date,
    time: g.time,
    a: g.a,
    b: g.b,
    venue: g.venue,
    cup: g.cup,
    phase: g.phase,
    number: g.number,
    status: g.status,
    events,
    score,
    penalties,
    breakdown,
    kicks,
    winner,
    players: g.players.map(({ side, shirt, role, keeper, captain }) => ({
      side,
      shirt,
      role,
      keeper,
      captain,
    })),
  };
}
function seconds(clock) {
  const [m, s] = clock.split(":").map(Number);
  return m * 60 + s;
}
export function slugFor(g, id) {
  const norm = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70) || "equipe";
  return norm(g.a) + "-x-" + norm(g.b) + "-" + g.date + "-" + id;
}
