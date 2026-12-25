// Questions a learner got wrong, and when to ask them again. A question is named 'lesson.number', like 'inflation.0'.
const DAY = 86_400_000;
const WAIT = [2, 7]; // days until a question comes back after the first and second right answer in a row; the third retires it

/** `known(question)` says whether the lessons still have that question. */
export async function createReview(db, known) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS missed (
      learner TEXT NOT NULL REFERENCES learners(id), question TEXT NOT NULL,
      streak INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL, PRIMARY KEY (learner, question));
  `);
  const q = {
    all: db.prepare('SELECT * FROM missed WHERE learner = ? ORDER BY due'),
    get: db.prepare('SELECT * FROM missed WHERE learner = ? AND question = ?'),
    save: db.prepare('INSERT INTO missed VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET streak = excluded.streak, due = excluded.due'),
    drop: db.prepare('DELETE FROM missed WHERE learner = ? AND question = ?'),
    dropAll: db.prepare('DELETE FROM missed WHERE learner = ?'),
    move: db.prepare('INSERT OR IGNORE INTO missed SELECT ?, question, streak, due FROM missed WHERE learner = ?'),
  };
  return {
    /** The first try at a question. A new miss can be reviewed at once; missing it again brings it back tomorrow. */
    async answer(learner, question, right, now = Date.now()) {
      const old = await q.get.get(learner, question);
      if (!right) await q.save.run(learner, question, 0, old ? now + DAY : now);
      else if (old && old.due <= now) {
        if (old.streak < WAIT.length) await q.save.run(learner, question, old.streak + 1, now + WAIT[old.streak] * DAY);
        else await q.drop.run(learner, question);
      }
    },
    /** { review: the questions to ask now, later: how many come back another day } */
    async list(learner, now = Date.now()) {
      const all = (await q.all.all(learner)).filter((m) => known(m.question)), review = all.filter((m) => m.due <= now).map((m) => m.question);
      return { review, later: all.length - review.length };
    },
    move: (to, from) => q.move.run(to, from),
    discard: (learner) => q.dropAll.run(learner),
  };
}
