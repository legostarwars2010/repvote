const express = require("express");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.warn("DATABASE_URL is not set");
}

let ssl = false;
try {
  const u = new URL(connectionString);
  const host = u.hostname || "";
  const isLocal = host === "localhost" || host === "127.0.0.1";
  const isInternal = host.endsWith(".internal");        // Railway internal network
  const isProxy = host.includes("viaduct.proxy.rlwy");  // Railway public proxy

  // SSL only for public proxy hosts
  ssl = (!isLocal && !isInternal) ? { rejectUnauthorized: false } : false;
} catch (e) {
  // if parsing fails, default to SSL off (safer for internal)
  ssl = false;
}

const pool = new Pool({ connectionString, ssl });

app.get("/health", (_req, res) => res.send("ok"));

app.get("/db/health", async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT NOW() AS now");
    res.json({ ok: true, now: rows[0].now });
  } catch (err) {
    console.error("DB health error:", err.message);
    res.status(500).json({ ok: false, error: "db_unreachable" });
  }
});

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
    res.json({ ok: true });
  } catch (err) {
    console.error("Init error:", err.message);
    res.status(500).json({ ok: false });
  }
});

app.listen(PORT, () => console.log(`Server listening on ${PORT}`));
