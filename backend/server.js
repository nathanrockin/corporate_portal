require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const morgan  = require("morgan");
const bcrypt  = require("bcryptjs");
const db      = require("./db");
const { sign, requireAuth } = require("./auth");

const app  = express();
const PORT = parseInt(process.env.PORT || "4000", 10);

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

// ------------- Health -------------
app.get("/api/health", async (_req, res) => {
  try {
    const r = await db.query("SELECT now() AS db_time");
    res.json({ ok: true, db_time: r.rows[0].db_time });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ------------- Auth -------------
app.post("/api/auth/login", async (req, res) => {
  const { login, password, role } = req.body || {};
  if (!login) return res.status(400).json({ error: "login required" });

  try {
    const q = await db.query(
      `SELECT u.id, u.login, u.full_name, u.email, u.password_hash, u.corporate_id,
              u.department, u.tx_limit_aed, u.mfa_enabled, u.status,
              r.code AS role_code, r.label AS role_label,
              c.legal_name AS corporate_name, c.corporate_code
         FROM users u
         JOIN roles r      ON r.id = u.role_id
         JOIN corporates c ON c.id = u.corporate_id
        WHERE u.login = $1`,
      [login]
    );
    if (!q.rowCount) return res.status(401).json({ error: "Invalid credentials" });

    const u = q.rows[0];
    if (u.status !== "Active") {
      return res.status(403).json({ error: `Account ${u.status}` });
    }

    const demoOverride =
      process.env.NODE_ENV !== "production" && password === "demo-access";
    const ok = demoOverride || bcrypt.compareSync(password || "", u.password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    // If caller passed a role in the payload (demo UX), promote the session
    const effectiveRoleCode = role || u.role_code;

    await db.query("UPDATE users SET last_login_at = now() WHERE id = $1", [u.id]);

    const token = sign({ ...u, role_code: effectiveRoleCode });
    res.json({
      token,
      user: {
        id: u.id,
        login: u.login,
        name: u.full_name,
        email: u.email,
        role: effectiveRoleCode,
        roleLabel: u.role_label,
        department: u.department,
        corporateId: u.corporate_id,
        corporateName: u.corporate_name,
        corporateCode: u.corporate_code,
        initials: (u.full_name || "")
          .split(" ").map(p => p.charAt(0)).slice(0,2).join("").toUpperCase()
      }
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Login failed" });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: req.user }));

// ------------- Corporate profile -------------
app.get("/api/corporate", requireAuth, async (req, res) => {
  const { corp } = req.user;
  const [c, accts, sigs] = await Promise.all([
    db.query("SELECT * FROM corporates WHERE id = $1", [corp]),
    db.query("SELECT * FROM corporate_accounts WHERE corporate_id = $1 ORDER BY is_default DESC", [corp]),
    db.query("SELECT * FROM corporate_signatories WHERE corporate_id = $1", [corp])
  ]);
  res.json({ corporate: c.rows[0], accounts: accts.rows, signatories: sigs.rows });
});

// ------------- KYC -------------
app.get("/api/kyc", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT d.id, d.code, d.name, d.mandate, d.is_required,
            u.id AS upload_id, u.file_name, u.status, u.uploaded_at, u.expires_at
       FROM kyc_document_types d
       LEFT JOIN corporate_kyc_uploads u
         ON u.doc_type_id = d.id AND u.corporate_id = $1
      ORDER BY d.id`,
    [req.user.corp]
  );
  res.json({ docs: q.rows });
});

app.post("/api/kyc/upload", requireAuth, async (req, res) => {
  const { docTypeId, fileName, sizeBytes } = req.body || {};
  if (!docTypeId) return res.status(400).json({ error: "docTypeId required" });
  const r = await db.query(
    `INSERT INTO corporate_kyc_uploads (corporate_id, doc_type_id, file_name, file_size_bytes, vault_uri, status, uploaded_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, 'InReview', now(), CURRENT_DATE + INTERVAL '365 days')
     ON CONFLICT (corporate_id, doc_type_id) DO UPDATE SET
       file_name = EXCLUDED.file_name, file_size_bytes = EXCLUDED.file_size_bytes,
       vault_uri = EXCLUDED.vault_uri, status='InReview', uploaded_at=now()
     RETURNING *`,
    [req.user.corp, docTypeId, fileName || "document.pdf", sizeBytes || 0,
      `kv://ix-kyc-vault/doc-${docTypeId}/${req.user.corp}`]
  );
  res.json({ upload: r.rows[0] });
});

// ------------- Users / Roles -------------
app.get("/api/users", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT u.id, u.login, u.full_name, u.email, u.department, u.tx_limit_aed,
            u.mfa_enabled, u.status, u.last_login_at,
            r.code AS role, r.label AS role_label
       FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.corporate_id = $1
      ORDER BY u.full_name`,
    [req.user.corp]
  );
  res.json({ users: q.rows });
});

app.post("/api/users", requireAuth, async (req, res) => {
  const { login, full_name, email, department, role, tx_limit_aed } = req.body || {};
  if (!login || !email || !full_name || !role)
    return res.status(400).json({ error: "login, full_name, email, role required" });

  const role_id = (await db.query("SELECT id FROM roles WHERE code = $1", [role])).rows[0]?.id;
  if (!role_id) return res.status(400).json({ error: "Unknown role" });

  const hash = bcrypt.hashSync("Welcome@1234", 10);
  const r = await db.query(
    `INSERT INTO users (corporate_id, login, full_name, email, password_hash, role_id, department, tx_limit_aed, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Pending') RETURNING id`,
    [req.user.corp, login, full_name, email, hash, role_id, department || null, tx_limit_aed || 0]
  );
  res.json({ id: r.rows[0].id, message: "User created · temporary password 'Welcome@1234' sent to email" });
});

app.get("/api/roles", requireAuth, async (_req, res) => {
  const q = await db.query(
    `SELECT r.code, r.label, r.description,
            json_agg(p.code) FILTER (WHERE p.code IS NOT NULL) AS permissions
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p       ON p.id      = rp.permission_id
      GROUP BY r.id ORDER BY r.id`
  );
  res.json({ roles: q.rows });
});

// ------------- Beneficiaries -------------
app.get("/api/beneficiaries", requireAuth, async (req, res) => {
  const q = await db.query(
    "SELECT * FROM beneficiaries WHERE corporate_id = $1 ORDER BY full_name",
    [req.user.corp]);
  res.json({ beneficiaries: q.rows });
});

app.post("/api/beneficiaries", requireAuth, async (req, res) => {
  const { full_name, country_iso2, bank_name, swift_bic, account_or_iban, currency, purpose } = req.body || {};
  const code = "BE-" + Date.now().toString().slice(-6);
  const r = await db.query(
    `INSERT INTO beneficiaries (corporate_id, code, full_name, country_iso2, bank_name, swift_bic, account_or_iban, currency, purpose, status, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Pending',$10) RETURNING *`,
    [req.user.corp, code, full_name, country_iso2, bank_name, swift_bic, account_or_iban, currency, purpose, req.user.sub]);
  res.json({ beneficiary: r.rows[0] });
});

// ------------- Transactions -------------
app.get("/api/transactions", requireAuth, async (req, res) => {
  const { status } = req.query;
  const q = await db.query(
    `SELECT t.*,
            mk.full_name AS maker_name,
            ck.full_name AS checker_name
       FROM transactions t
       LEFT JOIN users mk ON mk.id = t.maker_id
       LEFT JOIN users ck ON ck.id = t.checker_id
      WHERE t.corporate_id = $1
        ${status ? "AND t.status = $2" : ""}
      ORDER BY t.initiated_at DESC LIMIT 200`,
    status ? [req.user.corp, status] : [req.user.corp]);
  res.json({ transactions: q.rows });
});

app.post("/api/transactions", requireAuth, async (req, res) => {
  const {
    tx_type, beneficiary_id, beneficiary_label, country_iso2, currency,
    amount, aed_equivalent, fx_rate, fee_aed, purpose_code, narration, from_account_id
  } = req.body || {};
  const tx_ref = "TX-" + Date.now().toString().slice(-10);
  const r = await db.query(
    `INSERT INTO transactions (tx_ref, corporate_id, tx_type, status,
       beneficiary_id, beneficiary_label, country_iso2, currency, amount, aed_equivalent,
       fx_rate, fee_aed, purpose_code, narration, from_account_id, maker_id)
     VALUES ($1,$2,$3,'PendingCheck',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [tx_ref, req.user.corp, tx_type, beneficiary_id || null, beneficiary_label,
     country_iso2, currency, amount, aed_equivalent, fx_rate || 1, fee_aed || 0,
     purpose_code, narration, from_account_id || null, req.user.sub]);

  await db.query(`INSERT INTO transaction_audit (tx_id, actor_id, action, detail) VALUES ($1,$2,'Initiated','Raised via Corporate Portal')`,
    [r.rows[0].id, req.user.sub]);
  res.json({ transaction: r.rows[0] });
});

app.post("/api/transactions/:id/approve", requireAuth, async (req, res) => {
  if (!["Checker","Admin"].includes(req.user.role))
    return res.status(403).json({ error: "Checker/Admin role required" });
  const r = await db.query(
    `UPDATE transactions SET status='Approved', checker_id=$2, approved_at=now()
      WHERE id=$1 AND corporate_id=$3 RETURNING *`,
    [req.params.id, req.user.sub, req.user.corp]);
  if (!r.rowCount) return res.status(404).json({ error: "TX not found" });
  await db.query(`INSERT INTO transaction_audit (tx_id, actor_id, action, detail) VALUES ($1,$2,'Approved','Approved by Checker')`,
    [req.params.id, req.user.sub]);
  res.json({ transaction: r.rows[0] });
});

app.post("/api/transactions/:id/reject", requireAuth, async (req, res) => {
  if (!["Checker","Admin"].includes(req.user.role))
    return res.status(403).json({ error: "Checker/Admin role required" });
  const r = await db.query(
    `UPDATE transactions SET status='Rejected', checker_id=$2 WHERE id=$1 AND corporate_id=$3 RETURNING *`,
    [req.params.id, req.user.sub, req.user.corp]);
  res.json({ transaction: r.rows[0] });
});

app.get("/api/transactions/:id/audit", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT a.*, u.full_name AS actor_name
       FROM transaction_audit a LEFT JOIN users u ON u.id = a.actor_id
      WHERE a.tx_id = $1 ORDER BY a.created_at`,
    [req.params.id]);
  res.json({ audit: q.rows });
});

// ------------- Dashboard -------------
app.get("/api/dashboard", requireAuth, async (req, res) => {
  const corp = req.user.corp;
  const [today, trend, corridor, fx] = await Promise.all([
    db.query(`SELECT COUNT(*) AS tx_count,
                     COALESCE(SUM(aed_equivalent),0) AS tx_value,
                     COUNT(*) FILTER (WHERE status='PendingCheck') AS pending,
                     COUNT(*) FILTER (WHERE status IN ('Approved','Processed','Settled')) AS success
                FROM transactions WHERE corporate_id=$1
                  AND initiated_at::date >= CURRENT_DATE - INTERVAL '1 day'`, [corp]),
    db.query(`SELECT initiated_at::date AS day, tx_type, COUNT(*)::int AS n
                FROM transactions WHERE corporate_id=$1
                  AND initiated_at >= CURRENT_DATE - INTERVAL '7 days'
                GROUP BY day, tx_type ORDER BY day`, [corp]),
    db.query(`SELECT country_iso2 AS country, COUNT(*)::int AS n
                FROM transactions WHERE corporate_id=$1
                  AND initiated_at >= CURRENT_DATE - INTERVAL '30 days'
                GROUP BY country_iso2 ORDER BY n DESC LIMIT 7`, [corp]),
    db.query(`SELECT pair, bid, ask, mid, captured_at FROM v_fx_latest ORDER BY pair`)
  ]);
  res.json({
    kpis: today.rows[0],
    trend: trend.rows,
    corridor: corridor.rows,
    fx: fx.rows
  });
});

// ------------- Bills -------------
app.get("/api/billers", requireAuth, async (_req, res) => {
  const q = await db.query("SELECT * FROM billers WHERE is_enabled ORDER BY category, name");
  res.json({ billers: q.rows });
});

app.get("/api/bills/pending", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT b.id, b.due_date, b.amount_aed, b.status,
            s.consumer_ref, s.label, s.autopay,
            bl.code AS biller_code, bl.name AS biller_name, bl.icon
       FROM bills b
       JOIN bill_subscriptions s ON s.id = b.subscription_id
       JOIN billers bl           ON bl.id = s.biller_id
      WHERE s.corporate_id = $1 AND b.status IN ('Due','Overdue')
      ORDER BY b.due_date`,
    [req.user.corp]);
  res.json({ bills: q.rows });
});

app.post("/api/bills/pay", requireAuth, async (req, res) => {
  const { bill_ids = [] } = req.body || {};
  if (!bill_ids.length) return res.status(400).json({ error: "bill_ids required" });
  const r = await db.query(
    `UPDATE bills SET status='Paid', paid_at=now()
      WHERE id = ANY($1::uuid[]) RETURNING id, amount_aed`,
    [bill_ids]);
  res.json({ paid: r.rows, count: r.rowCount });
});

// ------------- Bulk batches -------------
app.get("/api/bulk/batches", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT b.*, u.full_name AS maker_name
       FROM bulk_batches b LEFT JOIN users u ON u.id = b.maker_id
      WHERE b.corporate_id = $1 ORDER BY b.uploaded_at DESC LIMIT 50`,
    [req.user.corp]);
  res.json({ batches: q.rows });
});

app.post("/api/bulk/batches", requireAuth, async (req, res) => {
  const { file_name, file_format, row_count, total_aed } = req.body || {};
  const batch_ref = "BFU-" + new Date().getFullYear() + "-" + Date.now().toString().slice(-4);
  const r = await db.query(
    `INSERT INTO bulk_batches (batch_ref, corporate_id, file_name, file_format, row_count, valid_rows, total_aed, status, maker_id)
     VALUES ($1,$2,$3,$4,$5,$5,$6,'Valid',$7) RETURNING *`,
    [batch_ref, req.user.corp, file_name, file_format || "CSV", row_count || 0, total_aed || 0, req.user.sub]);
  res.json({ batch: r.rows[0] });
});

// ------------- FX -------------
app.get("/api/fx/rates", requireAuth, async (_req, res) => {
  const q = await db.query(
    `SELECT pair, bid, ask, mid, provider, captured_at FROM v_fx_latest ORDER BY pair`);
  res.json({ rates: q.rows });
});

app.get("/api/fx/deals", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT d.*, mk.full_name AS maker_name, ck.full_name AS checker_name
       FROM fx_deals d
       LEFT JOIN users mk ON mk.id = d.maker_id
       LEFT JOIN users ck ON ck.id = d.checker_id
      WHERE d.corporate_id = $1 ORDER BY d.traded_at DESC LIMIT 50`,
    [req.user.corp]);
  res.json({ deals: q.rows });
});

app.post("/api/fx/deals", requireAuth, async (req, res) => {
  const { tenor, side, pair, notional, rate, aed_equivalent, brokerage_aed, debit_account, credit_account, settlement_date } = req.body || {};
  const deal_ref = "FX-" + Date.now().toString().slice(-10);
  const r = await db.query(
    `INSERT INTO fx_deals (deal_ref, corporate_id, tenor, side, pair, notional, rate, aed_equivalent, brokerage_aed, debit_account, credit_account, status, settlement_date, maker_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'PendingCheck',$12,$13) RETURNING *`,
    [deal_ref, req.user.corp, tenor||"Spot", side||"Buy", pair, notional, rate, aed_equivalent, brokerage_aed || 0,
     debit_account || null, credit_account || null, settlement_date || null, req.user.sub]);
  res.json({ deal: r.rows[0] });
});

// ------------- WPS -------------
app.get("/api/wps/employer", requireAuth, async (req, res) => {
  const q = await db.query(`SELECT * FROM wps_employers WHERE corporate_id = $1`, [req.user.corp]);
  const c = await db.query(
    `SELECT COUNT(*)::int AS employees,
            COALESCE(SUM(basic_aed+allowance_aed),0) AS last_gross
       FROM wps_employees WHERE corporate_id = $1 AND is_active`, [req.user.corp]);
  res.json({ employer: q.rows[0], stats: c.rows[0] });
});

app.get("/api/wps/employees", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT * FROM wps_employees WHERE corporate_id = $1 AND is_active ORDER BY full_name`,
    [req.user.corp]);
  res.json({ employees: q.rows });
});

app.get("/api/wps/runs", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT r.*, mk.full_name AS maker_name, ck.full_name AS checker_name
       FROM wps_runs r
       LEFT JOIN users mk ON mk.id = r.maker_id
       LEFT JOIN users ck ON ck.id = r.checker_id
      WHERE r.corporate_id = $1 ORDER BY r.run_month DESC`, [req.user.corp]);
  res.json({ runs: q.rows });
});

app.post("/api/wps/runs/:id/release", requireAuth, async (req, res) => {
  if (!["Checker","Admin"].includes(req.user.role))
    return res.status(403).json({ error: "Checker/Admin role required" });
  const eds = "EDS-" + Math.floor(3500 + Math.random()*500);
  const r = await db.query(
    `UPDATE wps_runs SET status='Released', eds_ref=$2, submitted_at=now(), checker_id=$3
      WHERE id = $1 AND corporate_id = $4 RETURNING *`,
    [req.params.id, eds, req.user.sub, req.user.corp]);
  res.json({ run: r.rows[0] });
});

// ------------- Notifications -------------
app.get("/api/notifications", requireAuth, async (req, res) => {
  const q = await db.query(
    `SELECT * FROM notifications
      WHERE corporate_id = $1 AND (user_id IS NULL OR user_id = $2)
      ORDER BY created_at DESC LIMIT 20`,
    [req.user.corp, req.user.sub]);
  res.json({ notifications: q.rows });
});

// ------------- Corridors -------------
app.get("/api/corridors", requireAuth, async (_req, res) => {
  const q = await db.query("SELECT * FROM corridors ORDER BY country");
  res.json({ corridors: q.rows });
});

// ------------- Start -------------
app.listen(PORT, () => {
  console.log(`IX Corporate Portal API listening on http://localhost:${PORT}`);
});
