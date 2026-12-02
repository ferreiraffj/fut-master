import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Layout } from "../components/Layout";
import Editor from "../components/Editor";
import { auth, request } from "../lib/client";
import { blank } from "../lib/domain.mjs";
import { localEnabled } from "../lib/local.mjs";
export function getServerSideProps() {
  return { props: { local: localEnabled() } };
}
export default function Panel({ local }) {
  const [session, setSession] = useState(null),
    [data, setData] = useState(null),
    [sheet, setSheet] = useState(null),
    [error, setError] = useState(""),
    [waiting, setWaiting] = useState(false);
  const load = useCallback(async () => {
    setWaiting(true);
    try {
      setData(await request("list"));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setWaiting(false);
    }
  }, []);
  useEffect(() => {
    if (!auth) return;
    const { data } = auth.auth.onAuthStateChange((_, s) => {
      setSession(s);
      if (!s) {
        setData(null);
        setSheet(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (local || session) load();
  }, [session, local, load]);
  async function login() {
    try {
      if (!auth)
        throw Error("Configure o Supabase para habilitar o login com Google.");
      const { error } = await auth.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + "/painel" },
      });
      if (error) throw error;
    } catch (e) {
      setError(e.message);
    }
  }
  async function role(id, value) {
    try {
      await request("role", { id, role: value });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  const admin = data?.me.role === "admin";
  return (
    <Layout title="Área da mesa" local={local} matchDesk={Boolean(sheet)}>
      {sheet ? (
        <Editor
          key={sheet.id}
          sheet={sheet}
          staff={data.staff}
          admin={admin}
          onClose={() => {
            setSheet(null);
            load();
          }}
        />
      ) : (
        <>
          <div className="section-title">
            <h1>Área da mesa</h1>
            {session && (
              <button className="btn" onClick={() => auth.auth.signOut()}>
                Sair
              </button>
            )}
          </div>
          {!session && !local ? (
            <section className="panel detail inset">
              <h2>Acessar a mesa</h2>
              <p>
                Entre com sua conta para acessar as partidas atribuídas a você.
              </p>
              <div className="actions">
                <button className="btn primary" onClick={login}>
                  Entrar com Google
                </button>
                <Link className="btn" href="/">
                  Continuar como visitante
                </Link>
              </div>
            </section>
          ) : data ? (
            <>
              <div className="panel detail">
                <div className="panel-head">
                  <h2>Minhas partidas</h2>
                  {admin && (
                    <button
                      className="btn primary"
                      onClick={() =>
                        setSheet({
                          id: crypto.randomUUID(),
                          version: 0,
                          revision: 0,
                          draft: blank(
                            new Intl.DateTimeFormat("sv-SE", {
                              timeZone: "America/Sao_Paulo",
                            }).format(new Date()),
                          ),
                        })
                      }
                    >
                      Nova partida
                    </button>
                  )}
                </div>
                {data.sheets.map((s) => (
                  <div className="admin-row" key={s.id}>
                    <div>
                      <strong>
                        {s.draft.a} × {s.draft.b}
                      </strong>
                      <small>
                        {s.draft.date} · {s.draft.mode} ·{" "}
                        {s.active
                          ? "Publicada · revisão " + s.revision
                          : s.revision > 0
                            ? "Retirada · revisão " + s.revision
                            : "Rascunho"}
                      </small>
                    </div>
                    {s.active && <Link href={"/" + s.slug}>Súmula</Link>}
                    <button className="btn" onClick={() => setSheet(s)}>
                      Editar
                    </button>
                  </div>
                ))}
                {!data.sheets.length && (
                  <p className="empty">
                    {admin
                      ? "Cadastre a primeira partida."
                      : "Nenhuma partida atribuída. O administrador pode liberar seu acesso."}
                  </p>
                )}
              </div>
              {admin && (
                <section className="panel detail">
                  <div className="panel-head">
                    <h2>Permissões</h2>
                  </div>
                  {data.staff.map((u) => (
                    <div className="admin-row" key={u.id}>
                      <b>{u.email}</b>
                      {u.id === data.me.id ? (
                        <span>Administrador</span>
                      ) : (
                        <select
                          aria-label={"Permissão de " + u.email}
                          value={u.role}
                          onChange={(e) => role(u.id, e.target.value)}
                        >
                          {["visitante", "operador", "admin"].map((r) => (
                            <option key={r}>{r}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </section>
              )}
            </>
          ) : null}
          {waiting && <p role="status">Carregando painel…</p>}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </Layout>
  );
}
