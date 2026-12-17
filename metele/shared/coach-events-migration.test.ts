import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect,it } from "vitest";

it("adds operational Coach events without inventing history or modifying old proposals",()=>{
  const db=new DatabaseSync(":memory:");
  const migrate=(name:string)=>db.exec(readFileSync(new URL("../drizzle/"+name,import.meta.url),"utf8"));
  try{
    db.exec("PRAGMA foreign_keys=ON");
    for(const name of ["0000_init.sql","0001_coach.sql","0008_intake_source.sql","0009_health_observation.sql","0012_coach_consent.sql","0013_coach_attempts.sql","0014_coach_proposal_versions.sql","0015_weight_goal.sql"])migrate(name);
    db.exec("INSERT INTO users(id,email) VALUES ('a','a@test.example'); INSERT INTO coach_proposals(id,user_id,day,kcal,protein,reason,adjusted,status) VALUES ('old','a',date('now'),2100,150,'Anterior',0,'pending'); INSERT INTO coach_proposal_versions(id,user_id,version,domain,origin,context_revision,context_day,consent_revision) VALUES ('old','a',1,'nutrition','workers-ai','context',date('now'),'consent')");
    const old=db.prepare("SELECT * FROM coach_proposals").all();
    migrate("0016_coach_events.sql");
    expect(db.prepare("SELECT * FROM coach_proposals").all()).toEqual(old);
    expect(db.prepare("SELECT * FROM coach_events").all()).toEqual([]);
    db.exec("UPDATE coach_proposals SET status='dismissed' WHERE id='old'");
    expect(db.prepare("SELECT proposal_id,actor,event FROM coach_events").all()).toEqual([{proposal_id:"old",actor:"system",event:"dismissed"}]);
    db.exec("DELETE FROM users WHERE id='a'");
    expect(db.prepare("SELECT * FROM coach_events").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  }finally{db.close();}
});
