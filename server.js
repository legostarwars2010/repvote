const express = require("express");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;

// --- Postgres pool ---
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Railway's managed Postgres supports SSL; this keeps local dev easy
  ssl: process.env.DATABASE_URL?.includes("railway.app")
    ? { rejectUnauthorized: false }
    : false,
});

// quick helper to check db
async function dbPing() {
  const { rows } = await pool.query("SELECT NOW() as now");
  return rows[0].now;
}

app.get("/health", (_req, res) => {
  res.send("ok");
});

// DB health endpoint
app.get("/db/health", async (_req, res) => {
  try {
    const now = await dbPing();
    res.json({ ok: true, now });
  } catch (err) {
    console.error("DB health error:", err);
    res.status(500).json({ ok: false, error: "db_unreachable" });
  }
});

// one-time init route to create a tiny table (safe to re-run)
app.post("/init", async (_req, res) => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        phone_e164 TEXT UNIQUE NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    res.json({ ok: true, created: ["users"] });
  } catch (err) {
    console.error("Init error:", err);
    res.status(500).json({ ok: false });
  }
});

// graceful shutdown
function shutdown(signal) {
  console.log(`\n${signal} received. Closing server...`);
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

const server = app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
