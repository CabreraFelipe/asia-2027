import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";

it("adds nullable catalog references to a populated pre-081 database without backfilling or crossing accounts",()=>{
  const db=new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys=ON");
    const dir=new URL("../drizzle/",import.meta.url);
    for(const file of readdirSync(dir).filter(name=>/^00\d\d_.*\.sql$/.test(name)&&name<"0017_").sort())db.exec(readFileSync(new URL(file,dir),"utf8"));
    db.exec(`
      INSERT INTO users(id,email) VALUES ('a','a@test.example'),('b','b@test.example');
      INSERT INTO exercises(id,user_id,name) VALUES ('ea','a','Remo'),('ea2','a','Remo'),('eb','b','Remo');
      INSERT INTO routines(id,user_id,name,source,position) VALUES ('r','a','Rutina','app',0);
      INSERT INTO routine_items(id,user_id,routine_id,position,exercise_name,sets) VALUES ('i','a','r',0,'Remo',3);
      INSERT INTO workout_sessions(id,user_id,date,name,source) VALUES ('s','a','2026-12-21','Anterior','app');
      INSERT INTO workout_sets(id,user_id,session_id,exercise_name,exercise_order,set_order,kg,reps,done,kind) VALUES ('w','a','s','Remo',0,0,42.25,8,1,'effective');
    `);
    const before={sets:db.prepare("SELECT * FROM workout_sets").all(),items:db.prepare("SELECT * FROM routine_items").all()};
    db.exec(readFileSync(new URL("0017_exercise_identity.sql",dir),"utf8"));
    expect(db.prepare("SELECT * FROM workout_sets").all()).toEqual(before.sets.map(r=>({...r,exercise_id:null})));
    expect(db.prepare("SELECT * FROM routine_items").all()).toEqual(before.items.map(r=>({...r,exercise_id:null})));
    // Old inserts remain compatible; no automatic name-based linking.
    db.exec("INSERT INTO workout_sets(id,user_id,session_id,exercise_name,exercise_order,set_order,kg,reps,done,kind) VALUES ('w2','a','s','Remo',0,1,45,8,1,'effective')");
    expect(db.prepare("SELECT exercise_id FROM workout_sets WHERE id='w2'").get()).toEqual({exercise_id:null});
    for(const table of ["routine_items","workout_sets"]) {
      expect(()=>db.exec(`UPDATE ${table} SET exercise_id='eb'`)).toThrow("exercise reference outside account");
      expect(()=>db.exec(`UPDATE ${table} SET exercise_id='missing'`)).toThrow("exercise reference outside account");
    }
    expect(()=>db.exec("INSERT INTO routine_items(id,user_id,routine_id,position,exercise_name,sets,exercise_id) VALUES ('bad','a','r',1,'Remo',3,'eb')")).toThrow("exercise reference outside account");
    expect(()=>db.exec("INSERT INTO workout_sets(id,user_id,session_id,exercise_name,exercise_order,set_order,kg,reps,done,kind,exercise_id) VALUES ('bad','a','s','Remo',0,2,45,8,1,'effective','eb')")).toThrow("exercise reference outside account");
    db.exec("UPDATE workout_sets SET exercise_id='ea' WHERE id='w'; UPDATE routine_items SET exercise_id='ea2' WHERE id='i'");
    expect(()=>db.exec("UPDATE exercises SET user_id='b' WHERE id='ea'")).toThrow("exercise has linked records");
    expect(db.prepare("SELECT exercise_id FROM workout_sets WHERE id='w'").get()).toEqual({exercise_id:"ea"});
    expect(db.prepare("SELECT exercise_id FROM routine_items WHERE id='i'").get()).toEqual({exercise_id:"ea2"});
    db.exec("DELETE FROM exercises WHERE id='ea'");
    expect(db.prepare("SELECT exercise_id,exercise_name,kg FROM workout_sets WHERE id='w'").get()).toEqual({exercise_id:null,exercise_name:"Remo",kg:42.25});
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    db.exec("DELETE FROM users WHERE id='a'");
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM workout_sets").get()).toEqual({n:0});
    expect(db.prepare("SELECT COUNT(*) AS n FROM routine_items").get()).toEqual({n:0});
    expect(db.prepare("SELECT id FROM exercises").all()).toEqual([{id:"eb"}]);
  } finally {db.close();}
});
