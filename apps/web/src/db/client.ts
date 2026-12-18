import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import * as schema from "./schema";

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  if (url.startsWith("pglite://")) {
    const dir = url.slice("pglite://".length);
    mkdirSync(dir, { recursive: true });
    // Same query API as the node-postgres driver, so the rest of the app sees one type.
    return drizzleLite(new PGlite(dir), { schema, casing: "snake_case" }) as unknown as ReturnType<typeof connectPg>;
  }
  return connectPg(url);
}

function connectPg(url: string) {
  return drizzlePg(new Pool({ connectionString: url }), { schema, casing: "snake_case" });
}

// Kept on globalThis so hot reload in development does not open a second connection.
const store = globalThis as unknown as { ewtDb?: ReturnType<typeof connect> };

export function getDb() {
  return (store.ewtDb ??= connect());
}
