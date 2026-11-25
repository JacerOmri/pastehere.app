import { getDb } from "./index";
import { MIGRATIONS } from "./migrations";

// Arbitrary constant: the advisory lock that serialises concurrent migrators.
const LOCK_ID = 7283_4410;

/**
 * Bring the database up to the schema this build expects. Safe to run on every
 * start and from several processes at once.
 */
export async function migrate(): Promise<void> {
  const sql = getDb();

  // One pinned connection: session advisory locks belong to a connection, and
  // the pool would otherwise hand each statement a different one.
  const conn = await sql.reserve();
  try {
    await conn`select pg_advisory_lock(${LOCK_ID})`;
    try {
      await conn`
        create table if not exists schema_migrations (
          id          text primary key,
          applied_at  timestamptz not null default now()
        )`;

      const applied = new Set(
        (await conn<{ id: string }[]>`select id from schema_migrations`).map((r) => r.id),
      );

      for (const m of MIGRATIONS) {
        if (applied.has(m.id)) continue;
        // Schema change and its bookkeeping row commit together.
        try {
          await conn.unsafe(
            `begin; ${m.sql}; insert into schema_migrations (id) values ('${m.id}'); commit;`,
          );
        } catch (e) {
          await conn.unsafe("rollback").catch(() => {});
          throw e;
        }
        console.log(`db: applied migration ${m.id}`);
      }
    } finally {
      await conn`select pg_advisory_unlock(${LOCK_ID})`;
    }
  } finally {
    conn.release();
  }
}
