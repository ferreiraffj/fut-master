import { useEffect, useId, useRef, useState } from "react";
import { Crest, Icon } from "./Layout";
import { periods, types } from "../lib/domain.mjs";
import {
  elapsedAt,
  clockMarks,
  formatMatchClock,
  markMatchClock,
  matchTimer,
  stopMatchClock,
} from "../lib/match-clock.mjs";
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
export function MatchScore({ game, summary, side, onSelect, children }) {
  const timer = matchTimer(game, summary);
  const now = useNow(timer.started);
  const period = timer.period;
  const clock = formatMatchClock(elapsedAt(timer, now || timer.started || 0));
  const live = game.status === "Em andamento" && timer.started !== null;
  let status = game.status;
  if (live) status = "Ao vivo";
  else if (game.status === "Em andamento" && game.timer)
    status = timer.ended ? "Intervalo" : "Cronômetro parado";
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
        <span className={live ? "score-live" : undefined}>{status}</span>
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
          <span role="timer" aria-label="Tempo de jogo">
            <Icon name="clock" />
            {clock}
          </span>
        </div>
        {team("b")}
      </div>
      {children}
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
function PauseAction({ label, description, primary, onClick }) {
  const dialog = useRef(null);
  const titleId = useId();
  return (
    <div className="clock-pause-action">
      <button className={primary ? "btn primary" : "btn"} onClick={onClick}>
        {label}
      </button>
      <button
        className="clock-help"
        aria-label={`O que é ${label}?`}
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
      >
        <span aria-hidden="true">i</span>
      </button>
      <dialog
        ref={dialog}
        className="clock-dialog"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="clock-dialog-content">
          <h2 id={titleId}>{label}</h2>
          <p>{description}</p>
          <button className="btn" autoFocus onClick={() => dialog.current.close()}>
            Fechar
          </button>
        </div>
      </dialog>
    </div>
  );
}

export function ClockControls({ game, summary, save, onFinish }) {
  const timer = matchTimer(game, summary);
  const running = timer.started !== null;
  const nextPeriods = periods.slice(periods.indexOf(timer.period) + 1);
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const nextPeriod = nextPeriods.includes(selectedPeriod)
    ? selectedPeriod
    : nextPeriods[0];
  const pending = useRef(null);

  async function update(action, change, status = game.status) {
    if (pending.current?.game !== game || pending.current?.action !== action)
      pending.current = {
        game,
        action,
        updated: { ...game, status, timer: change(Date.now()) },
      };
    if (!(await save(pending.current.updated))) return;
    pending.current = null;
    if (status === "Encerrado") onFinish();
  }

  const marks = clockMarks(timer);
  const canControl = ["Agendado", "Em andamento"].includes(game.status);
  if (!canControl && !marks.length) return null;
  const waiting = game.status === "Agendado";

  return (
    <section className="clock-controls" aria-label="Controle do cronômetro">
      <div className="clock-primary" hidden={!canControl}>
        {running ? (
          <>
            <PauseAction
              label="Pausa corrida"
              description="Marca o tempo atual para preencher o próximo lance. O cronômetro continua correndo."
              primary
              onClick={() => update("mark", (now) => markMatchClock(timer, now))}
            />
            <PauseAction
              label="Pausa real"
              description="Para o cronômetro. Ao retomar, a contagem continua do ponto em que parou."
              onClick={() => update("pause", (now) => stopMatchClock(timer, now))}
            />
          </>
        ) : timer.ended && !waiting ? (
          nextPeriod && (
            <>
              <select
                aria-label="Próximo período"
                value={nextPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
              >
                {nextPeriods.map((period) => (
                  <option key={period}>{period}</option>
                ))}
              </select>
              <button
                className="btn primary"
                onClick={() =>
                  update("period:" + nextPeriod, (now) => ({
                    period: nextPeriod,
                    elapsed: 0,
                    started: now,
                    marks,
                  }))
                }
              >
                Iniciar período
              </button>
            </>
          )
        ) : (
          <button
            className="btn primary"
            onClick={() =>
              update(
                "start",
                (now) =>
                  waiting
                    ? { period: periods[0], elapsed: 0, started: now }
                    : { ...timer, started: now },
                "Em andamento",
              )
            }
          >
            {waiting ? "Iniciar partida" : "Retomar cronômetro"}
          </button>
        )}
      </div>
      {canControl && !waiting && (
        <div className="clock-secondary">
          {!timer.ended && nextPeriod && (
            <button
              className="btn"
              onClick={() => update("interval", (now) => stopMatchClock(timer, now, true))}
            >
              Intervalo
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              if (confirm("Encerrar a partida e abrir a conferência?"))
                update("finish", (now) => stopMatchClock(timer, now, true), "Encerrado");
            }}
          >
            Encerrar partida
          </button>
        </div>
      )}
      {canControl && !waiting && timer.capturedMs != null && (
        <div className="clock-capture">
          <span role="status">
            {formatMatchClock(timer.capturedMs)} marcado para o próximo lance.
            {running && " O relógio segue correndo."}
          </span>
          <button
            className="btn"
            onClick={() => update("clear", () => ({ ...timer, marks, capturedMs: null }))}
          >
            Limpar marca
          </button>
        </div>
      )}
      {marks.length > 0 && (
        <div className="clock-marks">
          <strong>Últimas pausas corridas</strong>
          <ol>
            {marks.map(({ period, ms }, index) => (
              <li key={index}><b>{formatMatchClock(ms)}</b> · {period}</li>
            ))}
          </ol>
        </div>
      )}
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
  const timing = available.filter((t) => ["Tempo t?cnico", "Acr?scimos"].includes(t));
  const actions = {
    Tempo: timing,
    Gol: ["Gol", "Gol contra"],
    Cartão: ["Amarelo", "Segundo amarelo", "Vermelho"],
    Falta: ["Falta acumulada", "Falta"].filter((type) => available.includes(type)),
    Outros: available.filter(
      (t) =>
        ![
          "Gol",
          "Gol contra",
          "Amarelo",
          "Segundo amarelo",
          "Vermelho",
          "Falta acumulada",
          "Falta",
          ...timing,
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
    setItem({
      type: actions[label][0],
      side,
      shirt: "",
      enter: "",
      period: timer.period,
      clock: formatMatchClock(timer.capturedMs ?? elapsedAt(timer, Date.now())),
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
    const consumeMark = editing === null && timer.capturedMs != null;
    const updated = { ...game, events };
    if (consumeMark) updated.timer = { ...timer, marks: clockMarks(timer), capturedMs: null };
    if (await save(updated)) close();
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
            "Falta",
            ...(timing.length ? ["Tempo"] : []),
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
              {editing === null && timer.capturedMs != null && (
                <button
                  className="btn"
                  onClick={() =>
                    setItem({
                      ...item,
                      period: timer.period,
                      clock: formatMatchClock(timer.capturedMs),
                    })
                  }
                >
                  Usar marca da pausa
                </button>
              )}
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
