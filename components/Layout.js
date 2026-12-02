import Head from "next/head";
import Link from "next/link";
const paths = {
  card: "m8 3 10 2-3 16-10-2z",
  flag: "M5 21V3m0 1c5-4 9 4 15 0l-2 9c-5 4-9-4-13 0",
  more: "M4 8h16M4 16h16M8 5v6m8 2v6",
  doc: "M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6",
  user: "M4 21v-2a8 6 0 0 1 16 0v2zM15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0zM14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  cup: "M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5M12 14v5m-5 2h10",
  arrow: "m9 5 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  check: "M5 12l4 4L19 6",
  save: "M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-8h10v8",
  ball: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7l5 4-2 5H9l-2-5zM12 7V3m5 8 4-1m-6 6 2 4m-8-4-2 4m0-9-4-1",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
};
export function Icon({ name }) {
  return (
    <svg className="i" aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}
export function Crest({ name, small = false }) {
  let initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  let code = Array.from(name).reduce((v, c) => v + c.charCodeAt(0), 0);
  return (
    <svg
      aria-hidden="true"
      className={small ? "mini" : "crest"}
      viewBox="0 0 60 64"
    >
      <path
        fill={["#294d68", "#7a1d38", "#225249", "#695076"][code % 4]}
        stroke="#d8bb8b"
        strokeWidth="2.4"
        d="M5 6 30 2l25 4v22q0 22-25 33Q5 50 5 28z"
      />
      <path
        fill="none"
        stroke="#eccf9a"
        d="m9 9 21-3 21 3v19q0 18-21 29Q9 46 9 28z"
      />
      <text
        x="30"
        y="25"
        textAnchor="middle"
        fill="white"
        fontFamily="Georgia"
        fontWeight="bold"
        fontSize="15"
      >
        {initials}
      </text>
      <path
        fill="#ead0a2"
        d={
          code % 2
            ? "m30 29 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"
            : "M17 30h5v12l-5-4zm10 0h5v21l-5-4zm10 0h5v10l-5 6z"
        }
      />
    </svg>
  );
}
export function Layout({ title, children, local = false, matchDesk = false }) {
  return (
    <>
      <Head>
        <title>{title + " · Fut Master"}</title>
        <meta name="viewport" content={matchDesk
          ? "width=device-width, initial-scale=1, viewport-fit=cover"
          : "width=device-width, initial-scale=1"} />
      </Head>
      <header className={matchDesk ? "desk-header" : undefined}>
        <div className="bar wrap">
          <Link className="brand" href="/">
            <svg className="mark" viewBox="0 0 36 40" aria-hidden="true">
              <path fill="#681b32" d="M1 2h34v21q-2 9-17 16Q3 31 1 23z" />
              <path
                fill="#edc98c"
                d="M8 10h21l-3 5H15l-2 4h10l-3 5h-9l-3 5H4z"
              />
            </svg>
            <div>
              Fut<span>Master</span>
            </div>
          </Link>
          <nav className="nav">
            <Link href="/">Partidas</Link>
            <Link href="/painel">Área da mesa</Link>
          </nav>
          <Link href="/painel" className="btn visitor">
            <Icon name="user" /> Acessar painel
          </Link>
        </div>
      </header>
      <main className={matchDesk ? "wrap desk-page" : "wrap"}>
        {children}
        {local && (
          <p className="footnote">
            Ambiente de demonstração local · Os dados são reiniciados com o
            servidor.
          </p>
        )}
      </main>
    </>
  );
}
export function Board({ sheet, details = false }) {
  const g = sheet.publication,
    last = g.events.at(-1);
  return (
    <section className="hero">
      <svg
        className="field"
        viewBox="0 0 1100 320"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <g transform="rotate(-13 550 160)">
          <rect x="75" y="-38" width="950" height="400" />
          <path d="M550-38v400M75 42h140v240H75m950-240H885v240h140M75 100h50v122H75m950-122h-50v122h50" />
          <circle cx="550" cy="162" r="73" />
        </g>
      </svg>
      <div className="hero-top">
        <span className={g.status === "Em andamento" ? "live" : "state"}>
          {g.status === "Em andamento" ? "AO VIVO" : g.status}
        </span>
        <strong>{g.cup || "Amistoso"}</strong>
        <span className="competition">
          {g.mode} · {g.phase || "Partida"}
        </span>
      </div>
      <div className="scoreboard">
        <div className="club">
          <Crest name={g.a} />
          {g.a}
        </div>
        <div>
          <div className="score">
            {g.status === "Agendado" ? (
              "×"
            ) : (
              <>
                {g.score.a} <em>:</em> {g.score.b}
              </>
            )}
          </div>
          <div className="clock">
            {g.kicks.length
              ? "Pênaltis · " + g.penalties.a + " × " + g.penalties.b
              : g.status === "Em andamento" && last
                ? last.period + " · " + last.clock
                : g.time}
          </div>
        </div>
        <div className="club">
          <Crest name={g.b} />
          {g.b}
        </div>
      </div>
      <div className="hero-foot">
        <span className="meta">
          <Icon name="pin" />
          {g.venue || "Local a definir"} {g.number && " · Jogo " + g.number}
        </span>
        {details ? (
          <span>Revisão {sheet.revision}</span>
        ) : (
          <Link className="btn" href={"/" + sheet.slug}>
            <Icon name="doc" />
            Ver súmula
          </Link>
        )}
      </div>
    </section>
  );
}
export function Timeline({ g, limit }) {
  const events = [...g.events].reverse().slice(0, limit ?? g.events.length);
  return events.length ? (
    events.map((e, i) => (
      <div className="event" key={i}>
        <span className="minute">{e.clock}</span>
        <Icon name={e.type.startsWith("Gol") ? "ball" : "doc"} />
        <div>
          <strong>
            {e.type} · {g[e.side]}
          </strong>
          <p>
            {e.period}
            {e.shirt && " · Camisa " + e.shirt}
            {e.enter && " → " + e.enter} · {e.partial.a} × {e.partial.b}
          </p>
        </div>
      </div>
    ))
  ) : (
    <p className="empty">Nenhum lance registrado.</p>
  );
}
