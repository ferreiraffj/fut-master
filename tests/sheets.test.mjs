import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, apply } from "../lib/local.mjs";
import { project, validate, slugFor } from "../lib/domain.mjs";
import { samples } from "../lib/sample.mjs";
test("Modalidades, substituição, desempate e W.O.", () => {
  for (const game of samples("2026-11-28")) {
    validate(game, true);
  }
  const game = samples("2026-11-28")[3];
  game.players.push({...game.players[0], shirt:"7"});
  game.events.push({side:"a",shirt:"10",enter:"7",period:"1º tempo",clock:"12:20",type:"Substituição"});
  game.kicks.push({side:"a",shirt:"7",result:"Convertido"},{side:"b",shirt:"10",result:"Perdido"});
  game.status="Encerrado";
  validate(game,true);
  assert.deepEqual(project(game).score,{a:0,b:0});
  assert.equal(project(game).winner,"a");
  game.events[0].type="Falta acumulada";
  assert.throws(()=>validate(game),/tipo/);
  game.mode="Fut7";game.collective=true;
  validate(game);
  game.status="W.O.";game.woWinner="b";game.report="Decisão da arbitragem";
  validate(game,true);assert.equal(project(game).winner,"b");
});
test("Eventos, sete faltas, gol contra, pênaltis e dados privados", () => {
  const [g] = samples("2026-11-28");
  g.events[0].type = "Gol contra";
  const foul = { ...g.events[1], type: "Falta acumulada" };
  g.events.push(...Array.from({ length: 7 }, () => ({ ...foul })));
  g.kicks = [{ side: "a", shirt: "10", result: "Convertido" }];
  validate(g);
  const p = project(g);
  assert.deepEqual(p.score, { a: 2, b: 3 });
  assert.equal(p.breakdown["1º tempo"].fouls.b, 7);
  assert.deepEqual(p.penalties, { a: 1, b: 0 });
  assert(!JSON.stringify(p).includes("Atleta de exemplo"));
  assert(!("report" in p));
  g.events[0].type = "Gol";
  assert.deepEqual(project(g).score, { a: 3, b: 2 });
});
test("Migração e ciclo transacional com permissões, repetição e retificação", async () => {
  const db = await openDatabase();
  try {
    const [g] = samples("2026-11-28"),
      id = randomUUID(),
      admin = randomUUID(),
      op = randomUUID(),
      other = randomUUID(),
      key = randomUUID();
    for (const [uid, role] of [
      [admin, "admin"],
      [op, "operador"],
      [other, "visitante"],
    ]) {
      await db.query("insert into auth.users values ($1)", [uid]);
      await db.query("insert into staff values ($1,$2,$3)", [
        uid,
        uid + "@teste.local",
        role,
      ]);
    }
    const write = (
      actor,
      version,
      operation,
      reason = "",
      req = randomUUID(),
    ) =>
      apply(db, [
        actor,
        id,
        version,
        operation,
        g,
        op,
        operation === "publish" ? project(g) : null,
        slugFor(g, id),
        reason,
        req,
      ]);
    assert.equal(await write(admin, 0, "publish", "", key), 1);
    assert.equal(await write(admin, 0, "publish", "", key), 1);
    const oldSlug = slugFor(g, id);
    g.a = "Equipe corrigida";
    assert.equal(await write(op, 1, "save"), 2);
    await assert.rejects(write(op, 2, "publish"), /negado/);
    await assert.rejects(write(other, 2, "save"), /negado/);
    await assert.rejects(write(admin, 1, "save"), /Conflito/);
    let row = (await db.query("select * from sheets")).rows[0];
    assert.notEqual(row.publication.a, g.a);
    await assert.rejects(write(admin, 2, "publish"), /motivo/);
    assert.equal(await write(admin, 2, "publish", "Correção da equipe"), 3);
    row = (await db.query("select * from sheets")).rows[0];
    assert.equal(row.slug, oldSlug);
    assert.equal(row.publication.a, g.a);
    assert.equal(row.revision, 2);
    await write(admin, 3, "withdraw", "Revisão da arbitragem");
    assert.equal(
      (await db.query("select publication from sheets")).rows[0].publication,
      null,
    );
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select draft from sheets"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
