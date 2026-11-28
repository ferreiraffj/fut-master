import { useState } from "react";
import Link from "next/link";
import { Layout, Board, Icon, Crest, Timeline } from "../components/Layout";
import { published } from "../lib/server";
import { localEnabled } from "../lib/local.mjs";
import { modes } from "../lib/domain.mjs";
import usePublishedRefresh from "../components/usePublishedRefresh";
export async function getServerSideProps({ res }) {
  res.setHeader("Cache-Control", "no-store");
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  try {
    return {
      props: { sheets: await published(), today, local: localEnabled() },
    };
  } catch {
    return { props: { sheets: [], today, error: true } };
  }
}
export default function Home({ sheets, today, error, local }) {
  usePublishedRefresh(true);
  const [day, setDay] = useState(
      sheets.some((s) => s.publication.date === today)
        ? today
        : sheets[0]?.publication.date || today,
    ),
    [mode, setMode] = useState("Todos");
  const list = sheets.filter(
    (s) =>
      s.publication.date === day &&
      (mode === "Todos" || s.publication.mode === mode),
  );
  const top =
    list.find((s) => s.publication.status === "Em andamento") || list[0];
  const groups = Map.groupBy
    ? Map.groupBy(
        list,
        (s) => (s.publication.cup || "Amistoso") + " · " + s.publication.mode,
      )
    : list.reduce((m, s) => {
        const k =
          (s.publication.cup || "Amistoso") + " · " + s.publication.mode;
        m.set(k, [...(m.get(k) || []), s]);
        return m;
      }, new Map());
  return (
    <Layout title="Central de partidas" local={local}>
      <div className="section-title">
        <h1>Central de partidas</h1>
        <input
          aria-label="Data dos jogos"
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </div>
      {top && <Board sheet={top} />}
      <div className="grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Jogos do dia</h2>
            <span className="count">{list.length} {list.length === 1 ? "partida" : "partidas"}</span>
          </div>
          <div className="filters">
            {["Todos", ...modes].map((m) => (
              <button
                className="filter"
                key={m}
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
              >
                {m}
              </button>
            ))}
          </div>
          {Array.from(groups, ([name, rows]) => (
            <div key={name}>
              <div className="group">
                <Icon name="cup" />
                {name}
              </div>
              {rows.map(({ slug, publication: g }) => (
                <Link className="match" key={slug} href={"/" + slug}>
                  <span className="status">
                    {g.status === "Agendado" ? g.time : g.status}
                  </span>
                  <div className="teams">
                    {["a", "b"].map((k) => (
                      <div key={k} className="teamline">
                        <Crest small name={g[k]} />
                        {g[k]}
                        <b>{g.status === "Agendado" ? "–" : g.score[k]}</b>
                      </div>
                    ))}
                  </div>
                  <Icon name="arrow" />
                </Link>
              ))}
            </div>
          ))}
          {!list.length && (
            <p className="empty">
              {error
                ? "Não foi possível consultar as partidas. Confira a conexão com o Supabase."
                : "Nenhuma partida publicada para a seleção."}
            </p>
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Últimos lances</h2>
          </div>
          {top ? (
            <>
              <Timeline g={top.publication} limit={3} />
              <div className="panel-foot">
                <Link href={"/" + top.slug}>
                  {top.publication.a} × {top.publication.b}
                </Link>
              </div>
            </>
          ) : (
            <p className="empty">Nenhuma súmula disponível.</p>
          )}
        </section>
      </div>
    </Layout>
  );
}
