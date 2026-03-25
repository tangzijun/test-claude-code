import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./agent-os-schema";

const globalForAgentOsDb = globalThis as unknown as {
  __agent_os_mysql_pool?: mysql.Pool;
  __agent_os_drizzle_db?: MySql2Database<typeof schema>;
};

function getPool() {
  if (!globalForAgentOsDb.__agent_os_mysql_pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL environment variable is not set");
    }

    globalForAgentOsDb.__agent_os_mysql_pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 10,
      idleTimeout: 60000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 30000,
    });
  }

  return globalForAgentOsDb.__agent_os_mysql_pool;
}

function getDb() {
  if (!globalForAgentOsDb.__agent_os_drizzle_db) {
    globalForAgentOsDb.__agent_os_drizzle_db = drizzle({
      client: getPool(),
      schema,
      mode: "default",
    });
  }

  return globalForAgentOsDb.__agent_os_drizzle_db;
}

export const agentOsDb = new Proxy({} as MySql2Database<typeof schema>, {
  get(_, prop) {
    return (getDb() as any)[prop];
  },
});
