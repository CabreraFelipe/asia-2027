import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";

const migration = (name: string) => readFileSync(new URL("../drizzle/" + name, import.meta.url), "utf8");
it("upgrades a populated old database without changing existing records and remains compatible with old writers", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    for (const name of ["0000_init.sql", "0001_coach.sql"]) db.exec(migration(name));
    db.exec(`INSERT INTO users(id,email) VALUES ('a','a@test.example'),('b','b@test.example');
      INSERT INTO workout_sessions(id,user_id,date,name,source,duration_sec) VALUES ('s1','a','2026-12-10','Rutina anterior','app',91),('s2','b','2026-12-11','Importada','classic',120);
      INSERT INTO workout_sets(id,user_id,session_id,exercise_name,exercise_order,set_order,kg,reps,rir,done,kind) VALUES ('set1','a','s1','Sentadilla',0,0,42.5,8,2,1,'effective'),('set2','b','s2','Press',0,0,60,10,1,1,'effective');`);
    const snapshot = () => ({
      users: db.prepare("SELECT * FROM users ORDER BY id").all(),
      sessions: db.prepare("SELECT id,user_id,date,name,source,legacy_key,duration_sec,extra,import_id,created_at FROM workout_sessions ORDER BY id").all(),
      sets: db.prepare("SELECT * FROM workout_sets ORDER BY id").all(),
    });
    const before = snapshot();
    for (const name of ["0002_workout_receipts.sql","0003_workout_revision.sql"]) {
      db.exec(migration(name));
      expect(snapshot()).toEqual(before);
      expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    }
    expect(db.prepare("SELECT revision FROM workout_sessions ORDER BY id").all()).toEqual([{revision:"initial"},{revision:"initial"}]);
    // Previous Worker can still insert, edit and delete using its original columns.
    db.exec("INSERT INTO workout_sessions(id,user_id,date,name,source,duration_sec) VALUES ('old-writer','a','2026-12-12','Anterior','app',60)");
    db.exec("UPDATE workout_sessions SET name='Editada' WHERE id='old-writer'");
    expect(db.prepare("SELECT revision,name FROM workout_sessions WHERE id='old-writer'").get()).toEqual({revision:"initial",name:"Editada"});
    db.exec("DELETE FROM workout_sessions WHERE id='old-writer'");
    expect(snapshot()).toEqual(before);
    db.exec("INSERT INTO workout_receipts(id,user_id,operation_id,session_id,payload_hash) VALUES ('r1','a','op','s1','hash')");
    expect(() => db.exec("INSERT INTO workout_receipts(id,user_id,operation_id,session_id,payload_hash) VALUES ('r2','a','op','s1','hash')")).toThrow();
    db.exec("INSERT INTO workout_receipts(id,user_id,operation_id,session_id,payload_hash) VALUES ('r3','b','op','s2','hash')");
    expect(db.prepare("SELECT count(*) AS n FROM workout_receipts").get()).toEqual({n:2});
  } finally { db.close(); }
});


it("adds a nullable preferred name without altering existing users, settings or sessions", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    for (const name of ["0000_init.sql", "0001_coach.sql", "0002_workout_receipts.sql", "0003_workout_revision.sql"]) db.exec(migration(name));
    db.exec("INSERT INTO users(id,email,name) VALUES ('a','a@test.example','Google A'),('b','b@test.example','Google B'); INSERT INTO user_settings(user_id,display_name,steps_goal) VALUES ('a','Importado A',9000);");
    const snapshot = () => ({
      users: db.prepare("SELECT id,email,google_sub,name,created_at FROM users ORDER BY id").all(),
      settings: db.prepare("SELECT * FROM user_settings").all(),
    });
    const before = snapshot();
    db.exec(migration("0004_preferred_name.sql"));
    expect(snapshot()).toEqual(before);
    expect(db.prepare("SELECT preferred_name FROM users ORDER BY id").all()).toEqual([{preferred_name:null},{preferred_name:null}]);
    db.exec("UPDATE users SET preferred_name='Personal A' WHERE id='a'; INSERT INTO users(id,email,name) VALUES ('c','c@test.example','Anterior');");
    expect(db.prepare("SELECT preferred_name FROM users ORDER BY id").all()).toEqual([{preferred_name:"Personal A"},{preferred_name:null},{preferred_name:null}]);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(db.prepare("SELECT * FROM user_settings").all()).toEqual(before.settings);
  } finally { db.close(); }
});


it("adds a nullable step preference without changing imported goals or names", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    for (const name of ["0000_init.sql","0001_coach.sql","0002_workout_receipts.sql","0003_workout_revision.sql","0004_preferred_name.sql"]) db.exec(migration(name));
    db.exec("INSERT INTO users(id,email,preferred_name) VALUES ('a','a@test.example','A'),('b','b@test.example','B'); INSERT INTO user_settings(user_id,steps_goal) VALUES ('a',9000);");
    const usersBefore = db.prepare("SELECT id,email,name,preferred_name,created_at FROM users ORDER BY id").all();
    const settingsBefore = db.prepare("SELECT * FROM user_settings").all();
    db.exec(migration("0005_preferred_steps_goal.sql"));
    expect(db.prepare("SELECT id,email,name,preferred_name,created_at FROM users ORDER BY id").all()).toEqual(usersBefore);
    expect(db.prepare("SELECT preferred_steps_goal FROM users ORDER BY id").all()).toEqual([{preferred_steps_goal:null},{preferred_steps_goal:null}]);
    db.exec("UPDATE users SET preferred_steps_goal=12345 WHERE id='a';");
    expect(db.prepare("SELECT preferred_steps_goal FROM users ORDER BY id").all()).toEqual([{preferred_steps_goal:12345},{preferred_steps_goal:null}]);
    expect(db.prepare("SELECT * FROM user_settings").all()).toEqual(settingsBefore);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});


it("adds avatar selection without rewriting previous user preferences", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    for (const name of ["0000_init.sql","0001_coach.sql","0002_workout_receipts.sql","0003_workout_revision.sql","0004_preferred_name.sql","0005_preferred_steps_goal.sql"]) db.exec(migration(name));
    db.exec("INSERT INTO users(id,email,preferred_name,preferred_steps_goal) VALUES ('a','a@test.example','A',9000),('b','b@test.example','B',12345);");
    const before = db.prepare("SELECT id,email,name,preferred_name,preferred_steps_goal,created_at FROM users ORDER BY id").all();
    db.exec(migration("0006_avatar_id.sql"));
    expect(db.prepare("SELECT id,email,name,preferred_name,preferred_steps_goal,created_at FROM users ORDER BY id").all()).toEqual(before);
    expect(db.prepare("SELECT avatar_id FROM users ORDER BY id").all()).toEqual([{avatar_id:null},{avatar_id:null}]);
    db.exec("UPDATE users SET avatar_id='uy-03' WHERE id='a'");
    expect(db.prepare("SELECT avatar_id FROM users ORDER BY id").all()).toEqual([{avatar_id:"uy-03"},{avatar_id:null}]);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});


it("adds optional personal photo without changing existing avatar IDs or preferences", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    for (const name of ["0000_init.sql","0001_coach.sql","0002_workout_receipts.sql","0003_workout_revision.sql","0004_preferred_name.sql","0005_preferred_steps_goal.sql","0006_avatar_id.sql"]) db.exec(migration(name));
    db.exec("INSERT INTO users(id,email,avatar_id,preferred_name) VALUES ('a','a@test.example','uy-03','A'),('b','b@test.example',NULL,'B');");
    const before = db.prepare("SELECT id,email,avatar_id,preferred_name,preferred_steps_goal FROM users ORDER BY id").all();
    db.exec(migration("0007_avatar_photo.sql"));
    expect(db.prepare("SELECT id,email,avatar_id,preferred_name,preferred_steps_goal FROM users ORDER BY id").all()).toEqual(before);
    expect(db.prepare("SELECT avatar_photo FROM users ORDER BY id").all()).toEqual([{avatar_photo:null},{avatar_photo:null}]);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});


it("adds a reversible intake source without rewriting historical daily logs or old writer behavior", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    for (const name of ["0000_init.sql","0001_coach.sql","0002_workout_receipts.sql","0003_workout_revision.sql","0004_preferred_name.sql","0005_preferred_steps_goal.sql","0006_avatar_id.sql","0007_avatar_photo.sql"]) db.exec(migration(name));
    db.exec(`INSERT INTO users(id,email) VALUES ('a','a@test.example'),('b','b@test.example');
      INSERT INTO daily_logs(id,user_id,date,intake_kcal,protein_g,adherence,extra) VALUES ('d','a','2026-12-01',2100,150,'yes','{"intakeComplete":true}'),('e','b','2026-12-01',1800,100,NULL,NULL);`);
    const snapshot = () => db.prepare("SELECT id,user_id,date,intake_kcal,protein_g,adherence,extra FROM daily_logs ORDER BY id").all();
    const before = snapshot();
    db.exec(migration("0008_intake_source.sql"));
    expect(snapshot()).toEqual(before);
    expect(db.prepare("SELECT intake_source FROM daily_logs ORDER BY id").all()).toEqual([{intake_source:null},{intake_source:null}]);
    db.exec("UPDATE daily_logs SET intake_source='foods' WHERE id='d';");
    expect(snapshot()).toEqual(before);
    db.exec("UPDATE daily_logs SET notes='Anterior' WHERE id='d'; INSERT INTO daily_logs(id,user_id,date,intake_kcal) VALUES ('f','a','2026-12-02',1500);");
    expect(db.prepare("SELECT intake_source FROM daily_logs WHERE id='d'").get()).toEqual({intake_source:"foods"});
    expect(db.prepare("SELECT intake_source FROM daily_logs WHERE id='f'").get()).toEqual({intake_source:null});
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});


it("adds nullable Health provenance without rewriting prior rows or requiring new fields from old writers", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    for (const name of ["0000_init.sql","0001_coach.sql","0002_workout_receipts.sql","0003_workout_revision.sql","0004_preferred_name.sql","0005_preferred_steps_goal.sql","0006_avatar_id.sql","0007_avatar_photo.sql","0008_intake_source.sql"]) db.exec(migration(name));
    db.exec(`INSERT INTO users(id,email) VALUES ('a','a@test.example'),('b','b@test.example');
      INSERT INTO body_measurements(id,user_id,date,weight,fat) VALUES ('a1','a','2026-12-01',80,17),('b1','b','2026-12-01',81,NULL);
      INSERT INTO health_daily(id,user_id,date,metric,value,unit,source,updated_at) VALUES ('h1','a','2026-12-01','weight_body_mass',83,'kg','health-auto-export',1000),('h2','b','2026-12-01','step_count',0,'pasos','health-auto-export',1000);`);
    const before = { body: db.prepare("SELECT * FROM body_measurements ORDER BY id").all(), health: db.prepare("SELECT * FROM health_daily ORDER BY id").all() };
    db.exec(migration("0009_health_observation.sql"));
    expect(db.prepare("SELECT * FROM body_measurements ORDER BY id").all()).toEqual(before.body.map((r) => ({ ...r, health_observed_at: null })));
    expect(db.prepare("SELECT * FROM health_daily ORDER BY id").all()).toEqual(before.health.map((r) => ({ ...r, observed_at: null })));
    db.exec("INSERT INTO body_measurements(id,user_id,date,weight) VALUES ('a2','a','2026-12-02',79); INSERT INTO health_daily(id,user_id,date,metric,value,source,updated_at) VALUES ('h3','a','2026-12-02','step_count',1000,'health-auto-export',2000);");
    expect(db.prepare("SELECT health_observed_at FROM body_measurements WHERE id='a2'").get()).toEqual({ health_observed_at: null });
    expect(db.prepare("SELECT observed_at FROM health_daily WHERE id='h3'").get()).toEqual({ observed_at: null });
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});
