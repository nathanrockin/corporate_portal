const { Pool } = require("pg");

const pool = new Pool({
  host:     process.env.PGHOST,
  port:     parseInt(process.env.PGPORT || "5432", 10),
  user:     process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
  max: 10
});

const schema = process.env.PG_SCHEMA || "ix_corp";

pool.on("connect", async (client) => {
  await client.query(`SET search_path TO ${schema}, public`);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool
};
