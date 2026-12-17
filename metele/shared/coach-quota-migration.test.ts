import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect,it } from "vitest";

it("adds the quota table without modifying an old populated database or breaking old writes",()=>{
  const db=new DatabaseSync(":memory:");
  const migration=(name:string)=>readFileSync(new URL("../drizzle/"+name,import.meta.url),"utf8");
  try {
    db.exec("PRAGMA foreign_keys=ON");
    for(const name of ["0000_init.sql","0001_coach.sql","0012_coach_consent.sql"]) db.exec(migration(name));
    db.exec("INSERT INTO users(id,email) VALUES ('a','a@test.example'); INSERT INTO coach_proposals(id,user_id,day,kcal,protein,reason,adjusted,status) VALUES ('old','a',date('now'),2100,150,'Anterior',0,'dismissed')");
    const old=db.prepare("SELECT * FROM coach_proposals").all();
    db.exec(migration("0013_coach_attempts.sql"));
    expect(db.prepare("SELECT * FROM coach_proposals").all()).toEqual(old);
    expect(db.prepare("SELECT id,user_id,state FROM coach_attempts").all()).toEqual([{id:"old",user_id:"a",state:"finished"}]);
    expect(db.prepare("SELECT attempts FROM coach_daily_usage WHERE day=date('now')").get()).toEqual({attempts:1});
    db.exec("INSERT INTO coach_proposals(id,user_id,day,kcal,protein,reason,adjusted,status) VALUES ('old-writer','a','2026-12-17',2000,140,'Anterior',0,'pending')");
    // Older binaries remain schema-compatible but cannot enforce the new quota.
    expect(db.prepare("SELECT attempts FROM coach_daily_usage WHERE day=date('now')").get()).toEqual({attempts:1});
    db.exec("DELETE FROM users WHERE id='a'");
    expect(db.prepare("SELECT * FROM coach_attempts").all()).toEqual([]);
    expect(db.prepare("SELECT attempts FROM coach_daily_usage WHERE day=date('now')").get()).toEqual({attempts:1});
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});
