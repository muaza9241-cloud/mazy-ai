import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type DatabaseInstance = NeonHttpDatabase<typeof schema>;

let cachedDb: DatabaseInstance | null = null;

function createDatabase(): DatabaseInstance {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and provide a Neon PostgreSQL connection string."
    );
  }
  const sql = neon(connectionString);
  return drizzle(sql, { schema });
}

/**
 * Returns the singleton Drizzle ORM instance backed by Neon HTTP.
 * Deferred initialization prevents build-time crashes when DATABASE_URL is absent.
 */
export function getDb(): DatabaseInstance {
  if (!cachedDb) {
    cachedDb = createDatabase();
  }
  return cachedDb;
}

/**
 * Lazy proxy so Better Auth and server route handlers can import `db` directly
 * without eagerly connecting during Next.js static build analysis.
 */
export const db = new Proxy({} as DatabaseInstance, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
