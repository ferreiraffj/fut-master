import { useEffect, useRef, useState } from "react";
import {
  modes,
  statuses,
  types,
  periods,
  project,
  validate,
} from "../lib/domain.mjs";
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
const initialEvent = {
  side: "a",
  shirt: "",
  enter: "",
  period: periods[0],
  clock: "00:00",
  type: "Gol",
  note: "",
  returnTime: "",
};
const initialKick = { side: "a", shirt: "", result: "Convertido" };
function Items({ game, setGame, onCommit, kind }) {
  const proto = {
      players: initialPlayer,
      events: initialEvent,
      kicks: initialKick,
    }[kind],
    items = game[kind];
  const [item, setItem] = useState({ ...proto }),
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
    setIdx(-1);
    setItem({
      ...proto,
      side: item.side,
      ...(kind === "events" ? { period: item.period, clock: item.clock } : {}),
    });
    setError("");
  }
  function commit() {
    const updated = {
      ...game,
      [kind]:
        idx < 0
          ? [...items, item]
          : items.map((r, i) => (i === idx ? item : r)),
    };
    try {
      validate(updated);
      setGame(updated);
      onCommit(updated);
      reset();
    } catch (e) {
      setError(e.message);
    }
  }
  const title =
    kind === "players" ? "Atleta" : kind === "events" ? "Lance" : "Cobrança";
  return (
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
            {prop(
              "shirt",
              kind === "events" ? "Camisa (se aplicável)" : "Cobrador",
              shirts,
            )}
            {kind === "events" ? (
              <>
                {prop("type", "Evento", types(game))}
                {prop("period", "Período", periods)}
                {prop("clock", "Tempo (min:seg)")}
                {item.type === "Substituição" &&
                  prop("enter", "Camisa de quem entra", shirts)}
                {prop("note", "Motivo ou observação interna")}
                {prop("returnTime", "Retorno autorizado (se aplicável)")}
              </>
            ) : (
              prop("result", "Resultado", ["Convertido", "Perdido"])
            )}
          </>
        )}
      </div>
      <div className="actions">
        <button className="btn" onClick={commit}>
          {idx < 0 ? "Adicionar" : "Aplicar alteração"} · {title}
        </button>
        {idx >= 0 && (
          <button className="btn" onClick={reset}>
            Cancelar alteração
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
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
    [tab, setTab] = useState("Partida"),
    [version, setVersion] = useState(sheet.version),
    [revision, setRevision] = useState(sheet.revision),
    [active, setActive] = useState(sheet.active),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [dirty, setDirty] = useState(false);
  const retry = useRef(null);
  function change(g) {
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
    } catch (e) {
      setMsg(e.message);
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
      <div className="editor-title">
        <h1>
          {game.a || "Equipe A"} × {game.b || "Equipe B"}
        </h1>
        <p>
          {game.mode} · Placar {p.score.a} × {p.score.b} ·{" "}
          {active ? "Publicada · revisão " + revision : "Rascunho privado"}
        </p>
      </div>
      <fieldset disabled={busy} className="panel editor">
        <div className="filters">
          {["Partida", "Escalações", "Lances", "Pênaltis", "Conferência"].map(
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
        {["Escalações", "Lances", "Pênaltis"].includes(tab) && (
          <Items
            key={tab}
            game={game}
            setGame={change}
            onCommit={(updated) => write("save", updated)}
            kind={
              { Escalações: "players", Lances: "events", Pênaltis: "kicks" }[
                tab
              ]
            }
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
