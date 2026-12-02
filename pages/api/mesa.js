import { database, result } from "../../lib/server";
import { project, validate, slugFor } from "../../lib/domain.mjs";
import { localDb, localEnabled, localAdmin, apply } from "../../lib/local.mjs";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") return res.status(405).end();
  try {
    if (localEnabled()) {
      if (
        !["127.0.0.1", "localhost"].includes(
          (req.headers.host || "").split(":")[0],
        ) ||
        (req.headers.origin &&
          new URL(req.headers.origin).host !== req.headers.host)
      )
        return res.status(403).end();
      const db = await localDb(),
        {
          action,
          id,
          game,
          operation,
          version,
          requestId,
          reason = "",
        } = req.body;
      const { rows: staff } = await db.query("select * from staff");
      if (action === "list")
        return res.json({
          me: staff[0],
          staff,
          sheets: (
            await db.query(
              "select id,draft,operator_id,version,revision,slug,publication->>'status' as active from sheets where draft is not null order by updated_at desc",
            )
          ).rows,
        });
      if (action !== "write")
        return res
          .status(400)
          .json({ error: "Operação indisponível na demonstração." });
      validate(game, operation === "publish");
      return res.json({
        version: await apply(db, [
          localAdmin,
          id,
          version,
          operation,
          game,
          game.operator || null,
          operation === "publish" ? project(game) : null,
          slugFor(game, id),
          reason,
          requestId,
        ]),
      });
    }
    const db = database(),
      token = req.headers.authorization?.split(" ")[1];
    if (!token)
      return res
        .status(401)
        .json({ error: "Entre com Google para continuar." });
    const {
      data: { user },
      error,
    } = await db.auth.getUser(token);
    if (error || !user)
      return res.status(401).json({ error: "Sessão expirada." });
    await result(
      db
        .from("staff")
        .upsert(
          { id: user.id, email: user.email },
          { onConflict: "id", ignoreDuplicates: true },
        ),
    );
    const me = await result(
      db.from("staff").select("*").eq("id", user.id).single(),
    );
    const {
      action,
      id,
      game,
      version,
      operation,
      reason = "",
      requestId,
    } = req.body;
    if (action === "list") {
      let query = db
        .from("sheets")
        .select(
          "id,version,revision,slug,operator_id, draft,active:publication->>status",
        )
        .not("draft", "is", null)
        .order("updated_at", { ascending: false });
      const sheets =
        me.role === "visitante"
          ? []
          : await result(
              me.role === "admin" ? query : query.eq("operator_id", me.id),
            );
      const staff =
        me.role === "admin"
          ? await result(db.from("staff").select("*").order("email"))
          : [me];
      return res.json({ me, sheets, staff });
    }
    if (me.role === "visitante")
      return res.status(403).json({ error: "Acesso de consulta." });
    if (
      action === "role" &&
      me.role === "admin" &&
      id !== me.id &&
      ["visitante", "operador", "admin"].includes(req.body.role)
    ) {
      await result(
        db
          .from("staff")
          .update({ role: req.body.role })
          .eq("id", id)
          .select("id")
          .single(),
      );
      return res.json({ ok: true });
    }
    if (action !== "write")
      return res.status(403).json({ error: "Acesso negado." });
    validate(game, operation === "publish");
    if (!Number.isInteger(version) || version < 0 || !requestId || !id)
      throw Error("Identificação de revisão inválida.");
    const saved = await result(
      db.rpc("apply_sheet", {
        actor_id: me.id,
        sheet: id,
        expected: version,
        operation,
        payload: game,
        assignee: game.operator || null,
        public_data: operation === "publish" ? project(game) : null,
        address: slugFor(game, id),
        reason_text: reason,
        request_key: requestId,
      }),
    );
    return res.json({ version: saved });
  } catch (e) {
    return res
      .status(e.message.includes("Conflito") ? 409 : 400)
      .json({ error: e.message });
  }
}
