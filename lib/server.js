import { createClient } from "@supabase/supabase-js";
import { localEnabled, localDb } from "./local.mjs";
export function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw Error("Configure o Supabase para acessar as partidas.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function result(query) {
  const { data, error } = await query;
  if (error) throw Error(error.message);
  return data;
}
export async function published(slug) {
  if (localEnabled()) {
    const db = await localDb();
    const { rows } = await db.query(
      "select slug,revision,publication from public.sheets where publication is not null " +
        (slug
          ? "and slug=$1"
          : "order by publication->>'date' desc, publication->>'time'"),
      slug ? [slug] : [],
    );
    return slug ? rows[0] : rows;
  }
  const db = database();
  let query = db
    .from("sheets")
    .select("slug,revision,publication")
    .not("publication", "is", null);
  if (slug) return result(query.eq("slug", slug).maybeSingle());
  let all = [];
  for (let page = 0; ; page++) {
    const rows = await result(
      query.order("id").range(page * 500, page * 500 + 499),
    );
    all.push(...rows);
    if (rows.length < 500)
      return all.sort(
        (a, b) =>
          b.publication.date.localeCompare(a.publication.date) ||
          a.publication.time.localeCompare(b.publication.time),
      );
  }
}
