import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, apply, localAdmin } from "../lib/local.mjs";
import { project, slugFor } from "../lib/domain.mjs";
import { samples } from "../lib/sample.mjs";

test("Arquiva somente súmulas elegíveis e restaura conteúdo privado, revisão e endereço", async () => {
  const db = await openDatabase();
  try {
    await db.query("insert into auth.users values ($1)", [localAdmin]);
    await db.query("insert into staff values ($1,'admin@teste.local','admin')", [localAdmin]);
    const game = {
      ...samples("2026-01-01")[0],
      status: "Encerrado",
      report: "Relato reservado da arbitragem",
      timer: { period: "2º tempo", elapsed: 42, started: null },
    };
    const id = randomUUID();
    const slug = slugFor(game, id);
    const write = (sheet, payload, expected, requestKey = randomUUID()) =>
      apply(db, [
        localAdmin, sheet, expected, "publish", payload, null, project(payload),
        slugFor(payload, sheet), expected ? "Retificação" : "", requestKey,
      ]);
    const key = randomUUID();
    assert.equal(await write(id, game, 0, key), 1);
    assert.equal(await write(id, { ...game, a: "Equipe corrigida" }, 1), 2);
    const snapshots = async () => (await db.query(
      "select publication from sheet_history where sheet_id = $1 order by revision", [id],
    )).rows;
    const originalSnapshots = await snapshots();
    const runningId = randomUUID();
    const scheduledId = randomUUID();
    const recentId = randomUUID();
    await write(runningId, { ...game, timer: { ...game.timer, started: Date.now() } }, 0);
    await write(scheduledId, { ...game, status: "Agendado" }, 0);
    await write(recentId, game, 0);
    await db.query(
      "update sheets set updated_at = now() - interval '200 days' where id <> $1", [recentId],
    );

    await db.exec("set role service_role");
    const archived = async () => (await db.query("select archive_expired_sheets() as count")).rows[0].count;
    assert.equal(await archived(), 1);
    assert.equal(await archived(), 0);
    const findSheet = async () => (await db.query("select * from sheets where id=$1", [id])).rows[0];
    const row = await findSheet();
    assert.ok(row.archived_at);
    assert.equal(row.draft, null);
    assert.equal(row.publication, null);
    assert.equal(row.slug, slug);
    assert.equal(row.version, 3);
    assert.deepEqual(await snapshots(), [{ publication: null }, { publication: null }]);
    assert.equal(await write(id, game, 0, key), 1);
    await assert.rejects(write(id, game, 2), /Conflito/);
    await assert.rejects(write(id, game, 3), /sheets_archive_state/);

    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select draft from sheet_archive"), /permission denied/);
    await assert.rejects(db.query("select restore_sheet($1)", [id]), /permission denied/);
    await db.exec("reset role; set role service_role");
    await db.query("select restore_sheet($1)", [id]);
    const restored = await findSheet();
    assert.equal(restored.archived_at, null);
    assert.deepEqual(restored.draft, { ...game, a: "Equipe corrigida" });
    assert.equal(restored.publication, null);
    assert.equal(restored.slug, slug);
    assert.equal(restored.revision, 2);
    assert.equal(restored.version, 4);
    assert.deepEqual(await snapshots(), originalSnapshots);
    assert.equal(await archived(), 0);
    await write(id, restored.draft, 4);
    assert.equal((await findSheet()).slug, slug);
  } finally {
    await db.close();
  }
});
