import "dotenv/config";
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";

let conn: Pool | null = null;
if (process.env.DATABASE_URL) {
  conn = new Pool({ connectionString: process.env.DATABASE_URL });
}
export const pool = conn;
export const db: ReturnType<typeof drizzle> = conn
  ? drizzle(conn, { schema })
  : (undefined as unknown as ReturnType<typeof drizzle>);
