import { useState } from "react";
import Link from "next/link";
import { published } from "../lib/server";
import { MatchScore, MatchHistory } from "../components/MatchConsole";
import { Layout } from "../components/Layout";
import usePublishedRefresh from "../components/usePublishedRefresh";
export async function getServerSideProps({ params, res }) {
  res.setHeader("Cache-Control", "no-store");
  const sheet = await published(params.slug);
  return sheet ? { props: { sheet } } : { notFound: true };
}
export default function Match({ sheet }) {
  usePublishedRefresh(sheet.publication.status === "Em andamento");
  const g = sheet.publication,
    [tab, setTab] = useState("Lances"),
    [link, setLink] = useState("");
  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      setLink("Link copiado.");
    } catch {
      setLink(location.href);
    }
  }
  return (
    <Layout title={g.a + " × " + g.b}>
      <div className="section-title">
        <div>
          <Link href="/">‹ Central de partidas</Link>
          <h1>Súmula da partida</h1>
        </div>
        <button className="btn" onClick={share}>
          Copiar link
        </button>
      </div>
      <p role="status">{link}</p>
      <MatchScore game={g} summary={g} />
      <div className="panel detail">
        <div className="panel-head">
          <h2>
            Acompanhar partida
          </h2><span className="count">Revisão {sheet.revision}</span>
        </div>
        <div className="filters">
          {["Lances", "Escalações", "Resumo"].map((t) => (
            <button
              key={t}
              className="filter"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "Lances" ? (
          <MatchHistory game={g} summary={g} />
        ) : tab === "Escalações" ? (
          ["a", "b"].map((s) => (
            <section key={s} className="inset">
              <h3>{g[s]}</h3>
              {g.players
                .filter((p) => p.side === s)
                .map((p) => (
                  <p key={p.shirt}>
                    #{p.shirt} · {p.role}
                    {p.keeper ? " · Goleiro" : ""}
                    {p.captain ? " · Capitão" : ""}
                  </p>
                ))}
            </section>
          ))
        ) : (
          <div className="inset">
            {g.winner && <h3>Vencedor · {g[g.winner]}</h3>}
            {Object.entries(g.breakdown).map(([p, v]) => (
              <p key={p}>
                <b>{p}</b> · Gols {v.goals.a} × {v.goals.b}
                {g.mode !== "Campo" &&
                  " · Faltas " + v.fouls.a + " × " + v.fouls.b}
              </p>
            ))}
            {!g.events.length && <p>Nenhum lance registrado.</p>}
            {g.kicks.length > 0 && (
              <>
                <h3>
                  Disputa de pênaltis · {g.penalties.a} × {g.penalties.b}
                </h3>
                <ol>
                  {g.kicks.map((k, i) => (
                    <li key={i}>
                      {g[k.side]} · #{k.shirt} · {k.result}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
