import { DatabaseSync } from "node:sqlite";
try {
  const db = new DatabaseSync("database.sqlite");
  const stmt = db.prepare(`INSERT OR REPLACE INTO students (id, name, gender, birthDate, className, grade, age, height, weight) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  stmt.run('test-id2', 'test2', '男', '2020-01', 'class1', 'grade1', undefined, undefined, undefined);
  console.log("Student insert ok");
} catch (e) {
  console.error("Error with undefined:", e);
}
