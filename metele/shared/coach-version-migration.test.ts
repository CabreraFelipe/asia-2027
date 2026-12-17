import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect,it } from "vitest";

it("preserves existing settings and proposals and invalidates only the edited account",()=>{
  const db=new DatabaseSync(":memory:");
  const migration=(name:string)=>readFileSync(new URL("../drizzle/"+name,import.meta.url),"utf8");
  try {
    db.exec("PRAGMA foreign_keys=ON");
    for(const name of ["0000_init.sql","0001_coach.sql","0008_intake_source.sql","0009_health_observation.sql","0012_coach_consent.sql","0013_coach_attempts.sql"]) db.exec(migration(name));
    db.exec("INSERT INTO users(id,email) VALUES ('a','a@test.example'),('b','b@test.example'); INSERT INTO user_settings(user_id,kcal_target,protein_target,prefs) VALUES ('a',2000,140,'{\"targetSource\":\"coach\"}'),('b',2200,150,NULL); INSERT INTO coach_proposals(id,user_id,day,kcal,protein,reason,adjusted,status) VALUES ('old','a',date('now'),2100,150,'Anterior',0,'applied')");
    const beforeSettings=db.prepare("SELECT * FROM user_settings ORDER BY user_id").all();
    const beforeProposals=db.prepare("SELECT * FROM coach_proposals").all();
    db.exec(migration("0014_coach_proposal_versions.sql"));
    expect(db.prepare("SELECT * FROM user_settings ORDER BY user_id").all()).toEqual(beforeSettings);
    expect(db.prepare("SELECT * FROM coach_proposals").all()).toEqual(beforeProposals);
    expect(db.prepare("SELECT * FROM coach_proposal_versions").all()).toEqual([]);
    db.exec("INSERT INTO coach_context_revisions(user_id,revision) VALUES ('a','a0'),('b','b0'); UPDATE user_settings SET kcal_target=2050 WHERE user_id='a'");
    const rev=()=>db.prepare("SELECT revision FROM coach_context_revisions WHERE user_id='a'").get();
    expect(rev()).not.toEqual({revision:"a0"});
    expect(db.prepare("SELECT revision FROM coach_context_revisions WHERE user_id='b'").get()).toEqual({revision:"b0"});
    const changed=rev();
    db.exec("UPDATE user_settings SET kcal_target=2050 WHERE user_id='a'");
    expect(rev()).toEqual(changed);
    db.exec("UPDATE user_settings SET kcal_target=2000 WHERE user_id='a'");
    expect(rev()).not.toEqual(changed);
    db.exec("DELETE FROM users WHERE id='a'");
    expect(db.prepare("SELECT * FROM coach_context_revisions WHERE user_id='a'").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});
