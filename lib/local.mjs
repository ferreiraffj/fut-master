// Banco efêmero exclusivo da demonstração local, com a mesma migração do Supabase.
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { samples } from "./sample.mjs";
import { project, slugFor } from "./domain.mjs";
export const localEnabled = () =>
  process.env.NODE_ENV === "development" &&
  process.env.FUT_LOCAL === "1" &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL;
export const localAdmin = "11111111-1111-4111-8111-111111111111";
export async function openDatabase() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(
    "create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role bypassrls;",
  );
  for (const migration of ["001_mvp.sql", "002_sheet_retention.sql"]) {
    await db.exec(await readFile(process.cwd() + "/supabase/" + migration, "utf8"));
  }
  return db;
}
export async function apply(db, params) {
  const { rows } = await db.query(
    "select public.apply_sheet($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as version",
    params,
  );
  return rows[0].version;
}
async function seed() {
  const db = await openDatabase();
  await db.query("insert into auth.users values ($1)", [localAdmin]);
  await db.query("insert into staff values($1,'mesa@exemplo.local','admin')", [
    localAdmin,
  ]);
  for (const game of samples(
    new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(
      new Date(),
    ),
  )) {
    const id = randomUUID();
    await apply(db, [
      localAdmin,
      id,
      0,
      "publish",
      game,
      null,
      project(game),
      slugFor(game, id),
      "",
      randomUUID(),
    ]);
  }
  return db;
}
export function localDb() {
  if (!localEnabled()) throw Error("Demonstração indisponível.");
  return (globalThis.__futLocal ??= seed());
}
