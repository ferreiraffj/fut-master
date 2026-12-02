import { useEffect, useState } from "react";
import { Crest, Icon } from "./Layout";
import { periods, types } from "../lib/domain.mjs";

function secondsAt(timer, now) {
  return Math.min(
    59999,
    timer.elapsed +
      (timer.started
        ? Math.max(0, Math.floor((now - timer.started) / 1000))
        : 0),
  );
}
function formatClock(seconds) {
  return (
    String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0")
  );
}
function matchTimer(game, summary) {
  if (game.timer) return game.timer;
  const last = summary.events.at(-1);
  const [m, s] = (last?.clock || "00:00").split(":").map(Number);
  return {
    period: last?.period || periods[0],
    elapsed: m * 60 + s,
    started: null,
  };
}
function useNow(running) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(interval);
  }, [running]);
  return now;
}
export function MatchScore({ game, summary, side, onSelect }) {
  const timer = matchTimer(game, summary);
  const now = useNow(timer.started);
  const period = timer.period;
  const clock = formatClock(secondsAt(timer, now || timer.started || 0));
  const fouls = summary.breakdown[period]?.fouls || { a: 0, b: 0 };
  const showFouls =
    game.mode === "Futsal" ||
    game.collective ||
    Object.values(summary.breakdown).some((p) => p.fouls.a + p.fouls.b);
  function team(key) {
    const name = game[key] || (key === "a" ? "Equipe A" : "Equipe B");
    const badge = (
      <>
        <span className="badge-ring">
          <Crest name={name} />
        </span>
        <strong>{name}</strong>
      </>
    );
    return (
      <div className="score-team">
        {onSelect ? (
          <button
            className="choose-team"
            aria-pressed={side === key}
            onClick={() => onSelect(key)}
          >
            {badge}
          </button>
        ) : (
          <div className="choose-team">{badge}</div>
        )}
        {showFouls && (
          <div
            className="foul-display"
            aria-label={fouls[key] + " faltas no período"}
          >
            <span>Faltas · {fouls[key]}</span>
            <div aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <i className={i < fouls[key] ? "marked" : ""} key={i} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <section className="score-surface" aria-label="Placar da partida">
      <div className="score-heading">
        <strong>
          {game.cup || "Amistoso"} · {game.mode}
        </strong>
        <span>{game.status}</span>
      </div>
      <div className="score-main">
        {team("a")}
        <div className="match-digits">
          <small>{period}</small>
          <b>
            {summary.score.a}
            <em>:</em>
            {summary.score.b}
          </b>
          <span>
            <Icon name="clock" />
            {clock}
          </span>
        </div>
        {team("b")}
      </div>
      <div className="score-caption">
        {[
          game.date?.split("-").reverse().join("/"),
          game.time,
          game.phase,
          game.venue,
          game.number && "Jogo " + game.number,
        ]
          .filter(Boolean)
          .join(" · ")}
      </div>
    </section>
  );
}
export function MatchHistory({ summary, game, onEdit }) {
  const rows = summary.events;
  const order = onEdit
    ? game.events
        .map((e, i) => ({ e, i }))
        .sort(
          (x, y) =>
            periods.indexOf(x.e.period) - periods.indexOf(y.e.period) ||
            timeValue(x.e.clock) - timeValue(y.e.clock),
        )
    : null;
  return (
    <section className="match-history">
      <div className="history-title">
        <h2>Histórico da partida</h2>
        <span>
          {rows.length} {rows.length === 1 ? "lance" : "lances"}
        </span>
      </div>
      {!rows.length && (
        <p className="empty">Os lances aparecem aqui após o registro.</p>
      )}
      {[...periods].reverse().map((period) => {
        const events = rows
          .map((e, i) => ({ e, i }))
          .filter(({ e }) => e.period === period)
          .reverse();
        if (!events.length) return null;
        const goals = summary.breakdown[period].goals;
        return (
          <section key={period}>
            <h3 className="period-head">
              {period}{" "}
              <span>
                {goals.a} – {goals.b}
              </span>
            </h3>
            <ol>
              {events.map(({ e, i }) => {
                const athlete =
                  onEdit &&
                  game.players.find(
                    (p) => p.side === e.side && p.shirt === e.shirt,
                  );
                const detail = [
                  game[e.side],
                  e.shirt &&
                    "#" + e.shirt + (athlete ? " " + athlete.name : ""),
                  e.enter && "entra #" + e.enter,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li key={i} className={"lane lane-" + e.side}>
                    <div>
                      <b>{e.type}</b>
                      <small>{detail}</small>
                      {onEdit && (
                        <button onClick={() => onEdit(order[i].i)}>
                          Editar lance
                        </button>
                      )}
                    </div>
                    <time>{e.clock}</time>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </section>
  );
}
function timeValue(clock) {
  const [m, s] = clock.split(":").map(Number);
  return m * 60 + s;
}

export function EventDesk({ game, summary, side, save }) {
  const [action, setAction] = useState(""),
    [item, setItem] = useState(null),
    [editing, setEditing] = useState(null),
    [error, setError] = useState("");
  const timer = matchTimer(game, summary),
    available = types(game);
  const actions = {
    Gol: ["Gol", "Gol contra"],
    Cartão: ["Amarelo", "Segundo amarelo", "Vermelho"],
    Falta: ["Falta acumulada"],
    Outros: available.filter(
      (t) =>
        ![
          "Gol",
          "Gol contra",
          "Amarelo",
          "Segundo amarelo",
          "Vermelho",
          "Falta acumulada",
        ].includes(t),
    ),
  };
  function close() {
    setItem(null);
    setAction("");
    setEditing(null);
    setError("");
  }
  function choose(label) {
    close();
    if (label === action) return;
    setAction(label);
    if (label !== "Tempo")
      setItem({
        type: actions[label][0],
        side,
        shirt: "",
        enter: "",
        period: timer.period,
        clock: formatClock(secondsAt(timer, Date.now())),
        note: "",
        returnTime: "",
      });
  }
  function edit(i) {
    const event = game.events[i];
    setAction(
      Object.keys(actions).find((key) => actions[key].includes(event.type)) ||
        "Outros",
    );
    setEditing(i);
    setItem({ ...event });
    setError("");
  }
  async function commit(remove = false) {
    const events = game.events.slice();
    if (remove) events.splice(editing, 1);
    else if (editing === null) events.push(item);
    else events[editing] = item;
    if (await save({ ...game, events })) close();
    else setError("Confira a mensagem de gravação antes de continuar.");
  }
  function control(key, label, options) {
    return (
      <label>
        {label}
        {options ? (
          <select
            value={item[key] || ""}
            onChange={(e) =>
              setItem({
                ...item,
                [key]: e.target.value,
                ...(key === "side" ? { shirt: "", enter: "" } : {}),
              })
            }
          >
            {options.map((o) => {
              const [v, t] = Array.isArray(o) ? o : [o, o];
              return (
                <option value={v} key={v}>
                  {t}
                </option>
              );
            })}
          </select>
        ) : (
          <input
            value={item[key] || ""}
            onChange={(e) =>
              setItem({
                ...item,
                [key]: e.target.value,
                ...(key === "side" ? { shirt: "", enter: "" } : {}),
              })
            }
          />
        )}
      </label>
    );
  }
  function choices(key, label, options) {
    return (
      <div className="event-choice" role="group" aria-label={label}>
        <strong>{label}</strong>
        <div>
          {options.map((o) => {
            const [value, text] = Array.isArray(o) ? o : [o, o];
            return (
              <button
                key={value}
                aria-pressed={(item[key] || "") === value}
                onClick={() => setItem({ ...item, [key]: value })}
              >
                {text}
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  const athletes = item
    ? [
        ["", "Sem atleta"],
        ...game.players
          .filter((p) => p.side === item.side)
          .map((p) => [p.shirt, "#" + p.shirt + " · " + p.name]),
      ]
    : [];
  async function updateClock(next, status = game.status) {
    await save({ ...game, status, timer: next });
  }
  const running = !!timer.started;
  return (
    <div className="desk-grid">
      <section className="event-console">
        <div className="history-title">
          <div>
            <small>Mesa de jogo</small>
            <h2>{game[side] || "Selecione uma equipe"}</h2>
          </div>
        </div>
        <div className="quick-actions">
          {[
            "Gol",
            "Cartão",
            ...(available.includes("Falta acumulada") ? ["Falta"] : []),
            "Tempo",
            "Outros",
          ].map((name) => (
            <button
              key={name}
              aria-pressed={action === name}
              onClick={() => choose(name)}
            >
              <Icon
                name={
                  {
                    Gol: "ball",
                    Cartão: "card",
                    Falta: "flag",
                    Tempo: "clock",
                    Outros: "more",
                  }[name]
                }
              />
              {name}
            </button>
          ))}
        </div>
        {action === "Tempo" && (
          <div className="event-fields">
            <label>
              Período
              <select
                value={timer.period}
                disabled={running}
                onChange={(e) =>
                  updateClock({
                    period: e.target.value,
                    elapsed: 0,
                    started: null,
                  })
                }
              >
                {periods.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <div className="actions">
              <button
                className="btn primary"
                disabled={
                  timer.ended ||
                  (!running && ["Encerrado", "W.O."].includes(game.status))
                }
                onClick={() =>
                  updateClock(
                    {
                      ...timer,
                      elapsed: secondsAt(timer, Date.now()),
                      started: running ? null : Date.now(),
                    },
                    "Em andamento",
                  )
                }
              >
                {running ? "Pausar" : "Iniciar"} cronômetro
              </button>
              <button
                className="btn"
                disabled={timer.ended}
                onClick={() =>
                  updateClock({
                    ...timer,
                    elapsed: secondsAt(timer, Date.now()),
                    started: null,
                    ended: true,
                  })
                }
              >
                Encerrar período
              </button>
            </div>
            {timer.ended && (
              <button
                className="btn"
                onClick={() => updateClock({ ...timer, ended: false })}
              >
                Reabrir período
              </button>
            )}
          </div>
        )}
        {item && (
          <div className="event-fields">
            <h3>
              {editing === null ? "Registrar" : "Corrigir"} · {game[item.side]}
            </h3>
            <div className="formgrid">
              {editing !== null &&
                control("side", "Equipe", [
                  ["a", game.a],
                  ["b", game.b],
                ])}
              {actions[action].length > 1 &&
                choices("type", "Tipo de lance", actions[action])}
              {choices("shirt", "Atleta", athletes)}
              {item.type === "Substituição" &&
                control("enter", "Quem entra", athletes)}
              {control("period", "Período", periods)}
              {control("clock", "Tempo (min:seg)")}
            </div>
            <details>
              <summary>Detalhes da ocorrência</summary>
              {control("note", "Observação interna")}
              {control("returnTime", "Retorno autorizado")}
            </details>
            <div className="actions">
              <button className="btn primary" onClick={() => commit()}>
                {editing === null ? "Registrar lance" : "Salvar correção"}
              </button>
              <button className="btn" onClick={close}>
                Cancelar
              </button>
              {editing !== null && (
                <button
                  className="btn"
                  onClick={() => {
                    if (confirm("Remover este lance da súmula?")) commit(true);
                  }}
                >
                  Remover
                </button>
              )}
            </div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <MatchHistory game={game} summary={summary} onEdit={edit} />
    </div>
  );
}
