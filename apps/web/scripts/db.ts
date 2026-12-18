// Database connection for command-line scripts. Run them with Node directly (it strips the types).
// The dev server must be stopped first when using the local embedded database.
import { mkdirSync } from "node:fs";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "../src/db/schema.ts";

type Db = NodePgDatabase<typeof schema>;

export async function openDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  if (url.startsWith("pglite://")) {
    const dir = url.slice("pglite://".length);
    mkdirSync(dir, { recursive: true });
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const client = new PGlite(dir);
    // Same query API as node-postgres, so the scripts see one type (as in src/db/client.ts).
    return { db: drizzle(client, { schema, casing: "snake_case" }) as unknown as Db, close: () => client.close() };
  }
  const { default: pg } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const pool = new pg.Pool({ connectionString: url });
  return { db: drizzle(pool, { schema, casing: "snake_case" }), close: () => pool.end() };
}

export { schema };
