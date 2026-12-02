import { useEffect, useRef, useState } from "react";
import { modes, statuses, project, validate } from "../lib/domain.mjs";
import { MatchScore, EventDesk } from "./MatchConsole";
import { request } from "../lib/client";
function Field({ label, options, value, onChange, type = "text", ...rest }) {
  const props = {
    value: value ?? "",
    onChange: (e) => onChange(e.target.value),
    ...rest,
  };
  return (
    <label>
      {label}
      {options ? (
        <select {...props}>
          {options.map((o) => {
            const [v, t] = Array.isArray(o) ? o : [o, o];
            return (
              <option key={v} value={v}>
                {t}
              </option>
            );
          })}
        </select>
      ) : type === "textarea" ? (
        <textarea {...props} />
      ) : (
        <input type={type} {...props} />
      )}
    </label>
  );
}
function Check({ label, value, onChange }) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={!!value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
const initialPlayer = {
  side: "a",
  shirt: "",
  name: "",
  year: "",
  role: "Titular",
  keeper: false,
  captain: false,
};
const initialKick = { side: "a", shirt: "", result: "Convertido" };
function Items({ game, setGame, onCommit, kind }) {
  const proto = {
      players: initialPlayer,
      kicks: initialKick,
    }[kind],
    items = game[kind];
  const [open, setOpen] = useState(false),
    [item, setItem] = useState({ ...proto }),
    [idx, setIdx] = useState(-1),
    [error, setError] = useState("");
  const prop = (key, label, options, type) => (
    <Field
      {...{ label, options, type }}
      value={item[key]}
      onChange={(v) =>
        setItem({
          ...item,
          [key]: v,
          ...(key === "side" ? { shirt: "", enter: "" } : {}),
        })
      }
    />
  );
  const shirts = [
    ["", "Selecione"],
    ...game.players
      .filter((p) => p.side === item.side)
      .map((p) => [p.shirt, "#" + p.shirt + " · " + p.name]),
  ];
  function reset() {
    setOpen(false);
    setIdx(-1);
    setItem({
      ...proto,
      side: item.side,
    });
    setError("");
  }
  async function commit() {
    const updated = {
      ...game,
      [kind]:
        idx < 0
          ? [...items, item]
          : items.map((r, i) => (i === idx ? item : r)),
    };
    try {
      validate(updated);
      if (await onCommit(updated)) reset();
    } catch (e) {
      setError(e.message);
    }
  }
  const title = kind === "players" ? "Atleta" : "Cobrança";
  return (
    <>
      <div className="history-title">
        <h2>
          {kind === "players" ? "Elenco da partida" : "Disputa de pênaltis"}
        </h2>
        {!open && (
          <button className="btn" onClick={() => setOpen(true)}>
            {kind === "players" ? "Adicionar atleta" : "Registrar cobrança"}
          </button>
        )}
      </div>
      {open && (
        <>
          <div className="formgrid">
            {prop("side", "Equipe", [
              ["a", game.a || "Equipe A"],
              ["b", game.b || "Equipe B"],
            ])}
            {kind === "players" ? (
              <>
                {prop("name", "Nome completo")}
                {prop("shirt", "Camisa")}
                {prop("year", "Ano de nascimento", null, "number")}
                {prop("role", "Condição", [
                  "Titular",
                  "Reserva",
                  "Fora da partida",
                ])}
                {["keeper", "captain"].map((k, i) => (
                  <Check
                    key={k}
                    label={["Goleiro", "Capitão"][i]}
                    value={item[k]}
                    onChange={(v) => setItem({ ...item, [k]: v })}
                  />
                ))}
              </>
            ) : (
              <>
                {prop("shirt", "Cobrador", shirts)}
                {prop("result", "Resultado", ["Convertido", "Perdido"])}
              </>
            )}
          </div>
          <div className="actions">
            <button className="btn" onClick={commit}>
              {idx < 0 ? "Adicionar" : "Aplicar alteração"} · {title}
            </button>
            {open && (
              <button className="btn" onClick={reset}>
                Cancelar alteração
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
        </>
      )}
      {!items.length && (
        <p className="empty">
          {kind === "players"
            ? "Nenhum atleta relacionado."
            : "Nenhuma cobrança registrada."}
        </p>
      )}
      <ol className="entries">
        {items.map((r, i) => (
          <li key={i}>
            <span>
              <strong>
                {game[r.side]} · {r.name || r.type || r.result}
              </strong>
              <small>
                {[
                  r.shirt && "#" + r.shirt,
                  r.period,
                  r.clock,
                  r.role,
                  r.year && game.referenceYear === r.year
                    ? "Ano de referência"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            <button
              className="btn"
              onClick={() => {
                setOpen(true);
                setIdx(i);
                setItem({ ...r });
                setError("");
              }}
            >
              Editar
            </button>
            <button
              className="btn"
              onClick={() => {
                setGame({ ...game, [kind]: items.filter((_, j) => j !== i) });
                reset();
              }}
            >
              Remover
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
export default function Editor({ sheet, staff, admin, onClose }) {
  const [game, setGame] = useState(sheet.draft),
    [tab, setTab] = useState(sheet.version ? "Mesa" : "Partida"),
    [side, setSide] = useState("a"),
    [version, setVersion] = useState(sheet.version),
    [revision, setRevision] = useState(sheet.revision),
    [active, setActive] = useState(sheet.active),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [dirty, setDirty] = useState(false);
  const retry = useRef(null);
  function change(g) {
    if (g.timer?.started && g.status !== "Em andamento") {
      g = {
        ...g,
        timer: {
          ...g.timer,
          elapsed: Math.min(
            59999,
            g.timer.elapsed +
              Math.max(0, Math.floor((Date.now() - g.timer.started) / 1000)),
          ),
          started: null,
        },
      };
    }
    setGame(g);
    setDirty(true);
    setMsg("");
  }
  useEffect(() => {
    const fn = (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", fn);
    return () => window.removeEventListener("beforeunload", fn);
  }, [dirty]);
  const field = (key, label, options, type) => (
    <Field
      key={key}
      {...{ label, options, type }}
      value={game[key]}
      onChange={(v) => change({ ...game, [key]: v })}
    />
  );
  async function write(operation, current = game) {
    setBusy(true);
    setMsg("");
    try {
      validate(current, operation === "publish");
      if (operation !== "save" && revision > 0 && !reason.trim())
        throw Error("Informe o motivo da revisão.");
      const payload = {
          id: sheet.id,
          version,
          game: current,
          operation,
          reason,
        },
        signature = JSON.stringify(payload);
      if (retry.current?.signature !== signature)
        retry.current = { signature, id: crypto.randomUUID() };
      const saved = await request("write", {
        ...payload,
        requestId: retry.current.id,
      });
      setVersion(saved.version);
      setGame(current);
      retry.current = null;
      setDirty(false);
      if (operation === "publish") {
        setRevision(revision + 1);
        setActive(true);
      }
      if (operation === "withdraw") setActive(false);
      setReason("");
      setMsg(
        operation === "save"
          ? "Rascunho salvo."
          : operation === "publish"
            ? "Súmula publicada."
            : "Publicação retirada.",
      );
      return true;
    } catch (e) {
      setMsg(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const p = project(game);
  return (
    <>
      <button
        className="btn"
        onClick={() => {
          if (!dirty || confirm("Descartar as alterações ainda não salvas?"))
            onClose();
        }}
      >
        ‹ Voltar ao painel
      </button>
      <div className="match-heading">
        <h1>Mesa da partida</h1>
        <span>
          {active ? "Publicada · revisão " + revision : "Rascunho privado"}
        </span>
      </div>
      <fieldset disabled={busy} className="match-editor editor">
        <MatchScore
          game={game}
          summary={p}
          side={side}
          onSelect={(value) => {
            setSide(value);
            setTab("Mesa");
          }}
        />
        <div className="filters">
          {["Mesa", "Partida", "Escalações", "Pênaltis", "Conferência"].map(
            (t) => (
              <button
                className="filter"
                key={t}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ),
          )}
        </div>
        {tab === "Mesa" && (
          <EventDesk
            key={side}
            game={game}
            summary={p}
            side={side}
            save={(updated) => write("save", updated)}
          />
        )}
        {tab === "Partida" && (
          <>
            <div className="formgrid">
              {field("a", "Equipe A")}
              {field("b", "Equipe B")}
              {field("mode", "Modalidade", modes)}
              {field("date", "Data", null, "date")}
              {field("time", "Horário", null, "time")}
              {field("venue", "Quadra ou campo")}
              {field("cup", "Competição")}
              {field("phase", "Fase ou grupo")}
              {field("number", "Nº do jogo")}
              {field(
                "officials",
                game.mode === "Futsal"
                  ? "Árbitros 1 e 2 e mesa"
                  : game.mode === "Campo"
                    ? "Árbitro e assistentes"
                    : "Comissão de arbitragem",
              )}
              {field("managerA", "Responsável da equipe A")}
              {field("managerB", "Responsável da equipe B")}
              {field(
                "referenceYear",
                "Ano de referência da categoria",
                null,
                "number",
              )}
              {field(
                "limit",
                "Limite de relacionados por equipe",
                null,
                "number",
              )}
              {admin &&
                field("operator", "Operador designado", [
                  ["", "Selecione"],
                  ...staff
                    .filter((s) => s.role !== "visitante")
                    .map((s) => [s.id, s.email]),
                ])}
            </div>
            {game.mode === "Fut7" && (
              <div className="actions">
                {["collective", "temporary", "timeout"].map((k, i) => (
                  <Check
                    key={k}
                    label={
                      [
                        "Faltas coletivas",
                        "Sanções temporárias",
                        "Tempos técnicos",
                      ][i]
                    }
                    value={game[k]}
                    onChange={(v) => change({ ...game, [k]: v })}
                  />
                ))}
              </div>
            )}
          </>
        )}
        {["Escalações", "Pênaltis"].includes(tab) && (
          <Items
            key={tab}
            game={game}
            setGame={change}
            onCommit={(updated) => write("save", updated)}
            kind={{ Escalações: "players", Pênaltis: "kicks" }[tab]}
          />
        )}
        {tab === "Conferência" && (
          <>
            <div className="formgrid">
              {field("status", "Situação", statuses)}
              {game.status === "W.O." &&
                field("woWinner", "Vencedor por W.O.", [
                  ["", "Selecione"],
                  ["a", game.a],
                  ["b", game.b],
                ])}
              {field(
                "report",
                "Relato interno da arbitragem",
                null,
                "textarea",
              )}
              {field(
                "attestation",
                "Registro de conferência dos responsáveis, capitães e oficiais",
                null,
                "textarea",
              )}
            </div>
            <h3>
              Resultado · {p.score.a} × {p.score.b}
            </h3>
            {Object.entries(p.breakdown).map(([per, v]) => (
              <p key={per}>
                {per} · Gols {v.goals.a} × {v.goals.b} · Faltas {v.fouls.a} ×{" "}
                {v.fouls.b}
              </p>
            ))}
            {p.kicks.length > 0 && (
              <p>
                Pênaltis {p.penalties.a} × {p.penalties.b}
              </p>
            )}
            {p.winner && <p>Vencedor · {game[p.winner]}</p>}
            {admin && revision > 0 && (
              <Field
                label="Motivo da revisão ou retirada"
                value={reason}
                onChange={setReason}
              />
            )}
          </>
        )}
        <div className="savebar">
          <div className="actions">
            <button className="btn primary" onClick={() => write("save")}>
              Salvar rascunho
            </button>
            {admin && tab === "Conferência" && (
              <>
                <button className="btn" onClick={() => write("publish")}>
                  {revision ? "Republicar" : "Publicar súmula"}
                </button>
                {active && (
                  <button className="btn" onClick={() => write("withdraw")}>
                    Retirar publicação
                  </button>
                )}
              </>
            )}
          </div>
          <p role="status">
            {busy
              ? "Gravando…"
              : msg || (dirty ? "Alterações pendentes de gravação." : "")}
          </p>
        </div>
      </fieldset>
    </>
  );
}
