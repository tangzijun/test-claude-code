import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";
import type { MySql2Database } from "drizzle-orm/mysql2";

// Store pool and db on globalThis to survive Next.js HMR reloads in dev mode.
// Without this, each HMR cycle creates a new pool, leaking connections until
// MySQL hits max_connections.
const globalForDb = globalThis as unknown as {
  __mysql_pool?: mysql.Pool;
  __drizzle_db?: MySql2Database<typeof schema>;
};

function getPool() {
  if (!globalForDb.__mysql_pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL environment variable is not set");
    }
    globalForDb.__mysql_pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 10,
      idleTimeout: 60000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 30000,
    });
  }
  return globalForDb.__mysql_pool;
}

function getDb() {
  if (!globalForDb.__drizzle_db) {
    globalForDb.__drizzle_db = drizzle({
      client: getPool(),
      schema,
      mode: "default"
    });
  }
  return globalForDb.__drizzle_db;
}

export const db = new Proxy({} as MySql2Database<typeof schema>, {
  get(_, prop) {
    return (getDb() as any)[prop];
  }
});
