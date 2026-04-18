-- =========================================================================
--  Index Exchange · Corporate Portal
--  PostgreSQL 15+ · Schema DDL
--  Author: Index Exchange LLC · Modernisation Programme
-- =========================================================================

-- Clean slate (safe for dev / UAT only)
DROP SCHEMA IF EXISTS ix_corp CASCADE;
CREATE SCHEMA ix_corp;
SET search_path = ix_corp, public;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -------------------------------------------------------------------------
-- ENUM TYPES
-- -------------------------------------------------------------------------
CREATE TYPE kyc_status_t      AS ENUM ('Pending','InReview','Verified','Rejected','Expired');
CREATE TYPE risk_rating_t     AS ENUM ('Low','Medium','High');
CREATE TYPE user_status_t     AS ENUM ('Pending','Active','Locked','Suspended');
CREATE TYPE tx_type_t         AS ENUM ('TT','FX','Bill','WPS','BulkTT','Internal');
CREATE TYPE tx_status_t       AS ENUM ('Draft','PendingCheck','Approved','Rejected','OnHold','Processed','Settled','Failed');
CREATE TYPE deal_side_t       AS ENUM ('Buy','Sell');
CREATE TYPE deal_tenor_t      AS ENUM ('Spot','Forward30','Forward60','Forward90');
CREATE TYPE bill_status_t     AS ENUM ('Due','Overdue','Paid','Cancelled');
CREATE TYPE batch_status_t    AS ENUM ('Uploaded','Validating','Valid','Invalid','PendingCheck','Processed','Rejected');
CREATE TYPE wps_run_status_t  AS ENUM ('Draft','Validated','PendingCheck','Released','Settled','Failed');
CREATE TYPE biller_category_t AS ENUM ('Utility','Telecom','Transport','Govt','Health','Education');

-- -------------------------------------------------------------------------
-- 01. CORPORATES (onboarding)
-- -------------------------------------------------------------------------
CREATE TABLE corporates (
    id                   UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_code       VARCHAR(32) UNIQUE NOT NULL,                   -- IX-CORP-00421
    legal_name           VARCHAR(200) NOT NULL,
    trade_license_no     VARCHAR(64),
    emirate              VARCHAR(40),
    industry             VARCHAR(80),
    incorporation_date   DATE,
    vat_trn              VARCHAR(20),
    registered_address   TEXT,
    corridor_preference  TEXT,
    kyc_status           kyc_status_t DEFAULT 'Pending',
    risk_rating          risk_rating_t DEFAULT 'Medium',
    daily_limit_aed      NUMERIC(18,2) DEFAULT 1000000,
    per_tx_limit_aed     NUMERIC(18,2) DEFAULT 250000,
    monthly_limit_aed    NUMERIC(18,2) DEFAULT 20000000,
    kyc_next_refresh     DATE,
    created_at           TIMESTAMPTZ DEFAULT now(),
    updated_at           TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE corporate_accounts (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id    UUID        NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    account_code    VARCHAR(32) UNIQUE NOT NULL,
    bank_name       VARCHAR(80) NOT NULL,
    account_number  VARCHAR(64) NOT NULL,
    currency        CHAR(3)     NOT NULL,
    balance         NUMERIC(18,2) DEFAULT 0,
    is_default      BOOLEAN     DEFAULT false,
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE corporate_signatories (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id   UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    full_name      VARCHAR(160) NOT NULL,
    designation    VARCHAR(80),
    emirates_id    VARCHAR(20),
    passport_no    VARCHAR(20),
    authority_limit_aed NUMERIC(18,2),
    status         VARCHAR(20) DEFAULT 'Verified',
    created_at     TIMESTAMPTZ DEFAULT now()
);

-- -------------------------------------------------------------------------
-- 02. KYC document master + uploads (vault references)
-- -------------------------------------------------------------------------
CREATE TABLE kyc_document_types (
    id            SERIAL PRIMARY KEY,
    code          VARCHAR(16) UNIQUE NOT NULL,
    name          VARCHAR(120) NOT NULL,
    mandate       VARCHAR(40),            -- CBUAE / CBUAE AML / FTA / Risk
    is_required   BOOLEAN DEFAULT true,
    validity_days INT DEFAULT 365
);

CREATE TABLE corporate_kyc_uploads (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id     UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    doc_type_id      INT  NOT NULL REFERENCES kyc_document_types(id),
    file_name        VARCHAR(200),
    file_size_bytes  INT,
    vault_uri        TEXT,                -- pointer to Azure Key Vault / Blob
    status           kyc_status_t DEFAULT 'Pending',
    uploaded_at      TIMESTAMPTZ DEFAULT now(),
    expires_at       DATE,
    verified_by      VARCHAR(120),
    verified_at      TIMESTAMPTZ,
    CONSTRAINT uq_corp_doc UNIQUE(corporate_id, doc_type_id)
);

-- -------------------------------------------------------------------------
-- 03. RBAC · roles, permissions, users
-- -------------------------------------------------------------------------
CREATE TABLE roles (
    id          SERIAL PRIMARY KEY,
    code        VARCHAR(20) UNIQUE NOT NULL,
    label       VARCHAR(80) NOT NULL,
    description TEXT
);

CREATE TABLE permissions (
    id    SERIAL PRIMARY KEY,
    code  VARCHAR(40) UNIQUE NOT NULL,
    label VARCHAR(120) NOT NULL
);

CREATE TABLE role_permissions (
    role_id       INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id    UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    login           VARCHAR(80) UNIQUE NOT NULL,
    full_name       VARCHAR(160) NOT NULL,
    email           VARCHAR(160) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,                   -- bcrypt
    role_id         INT  NOT NULL REFERENCES roles(id),
    department      VARCHAR(60),
    tx_limit_aed    NUMERIC(18,2) DEFAULT 100000,
    mfa_enabled     BOOLEAN DEFAULT false,
    mfa_secret      VARCHAR(255),
    status          user_status_t DEFAULT 'Active',
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_users_corporate ON users(corporate_id);
CREATE INDEX idx_users_role      ON users(role_id);

CREATE TABLE user_sessions (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jwt_id       VARCHAR(64),
    ip_address   INET,
    user_agent   TEXT,
    issued_at    TIMESTAMPTZ DEFAULT now(),
    expires_at   TIMESTAMPTZ,
    revoked_at   TIMESTAMPTZ
);

-- -------------------------------------------------------------------------
-- 04. CORRIDORS & BENEFICIARIES
-- -------------------------------------------------------------------------
CREATE TABLE corridors (
    id         SERIAL PRIMARY KEY,
    country    VARCHAR(60) NOT NULL,
    iso2       CHAR(2) UNIQUE NOT NULL,
    currency   CHAR(3) NOT NULL,
    channel    VARCHAR(40),       -- IMPS/NEFT, RAAST, SWIFT, InstaPay
    cutoff_gst VARCHAR(8),        -- HH:MM
    fee_aed    NUMERIC(10,2) DEFAULT 0
);

CREATE TABLE beneficiaries (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id     UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    code             VARCHAR(32) UNIQUE NOT NULL,
    full_name        VARCHAR(200) NOT NULL,
    country_iso2     CHAR(2) NOT NULL,
    bank_name        VARCHAR(120),
    swift_bic        VARCHAR(15),
    account_or_iban  VARCHAR(64) NOT NULL,
    currency         CHAR(3) NOT NULL,
    purpose          VARCHAR(80),
    status           kyc_status_t DEFAULT 'Pending',
    created_by       UUID REFERENCES users(id),
    created_at       TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_bene_corp ON beneficiaries(corporate_id);

-- -------------------------------------------------------------------------
-- 05. TRANSACTIONS  (unifies TT, FX, Bill, WPS, Bulk child)
-- -------------------------------------------------------------------------
CREATE TABLE transactions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tx_ref              VARCHAR(32) UNIQUE NOT NULL,   -- TX-25041801
    corporate_id        UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    tx_type             tx_type_t NOT NULL,
    status              tx_status_t DEFAULT 'Draft',
    beneficiary_id      UUID REFERENCES beneficiaries(id),
    beneficiary_label   VARCHAR(200),
    country_iso2        CHAR(2),
    currency            CHAR(3),
    amount              NUMERIC(18,2),
    aed_equivalent      NUMERIC(18,2),
    fx_rate             NUMERIC(18,8),
    fee_aed             NUMERIC(12,2) DEFAULT 0,
    purpose_code        VARCHAR(16),
    narration           TEXT,
    from_account_id     UUID REFERENCES corporate_accounts(id),
    maker_id            UUID REFERENCES users(id),
    checker_id          UUID REFERENCES users(id),
    parent_batch_id     UUID,                           -- FK filled after bulk table defined
    initiated_at        TIMESTAMPTZ DEFAULT now(),
    approved_at         TIMESTAMPTZ,
    settled_at          TIMESTAMPTZ
);
CREATE INDEX idx_tx_corp      ON transactions(corporate_id);
CREATE INDEX idx_tx_status    ON transactions(status);
CREATE INDEX idx_tx_initiated ON transactions(initiated_at DESC);
CREATE INDEX idx_tx_type      ON transactions(tx_type);

CREATE TABLE transaction_audit (
    id          BIGSERIAL PRIMARY KEY,
    tx_id       UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    actor_id    UUID REFERENCES users(id),
    action      VARCHAR(60) NOT NULL,           -- Initiated/Screened/Approved/...
    detail      TEXT,
    created_at  TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_txaudit_tx ON transaction_audit(tx_id);

-- -------------------------------------------------------------------------
-- 06. BILL PAYMENTS
-- -------------------------------------------------------------------------
CREATE TABLE billers (
    id         SERIAL PRIMARY KEY,
    code       VARCHAR(20) UNIQUE NOT NULL,
    name       VARCHAR(120) NOT NULL,
    category   biller_category_t NOT NULL,
    icon       VARCHAR(8),
    is_enabled BOOLEAN DEFAULT true
);

CREATE TABLE bill_subscriptions (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id   UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    biller_id      INT  NOT NULL REFERENCES billers(id),
    consumer_ref   VARCHAR(80) NOT NULL,
    label          VARCHAR(200),
    autopay        BOOLEAN DEFAULT false,
    created_at     TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT uq_bill_sub UNIQUE(corporate_id, biller_id, consumer_ref)
);

CREATE TABLE bills (
    id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id    UUID NOT NULL REFERENCES bill_subscriptions(id) ON DELETE CASCADE,
    due_date           DATE NOT NULL,
    amount_aed         NUMERIC(14,2) NOT NULL,
    status             bill_status_t DEFAULT 'Due',
    paid_at            TIMESTAMPTZ,
    paid_tx_id         UUID REFERENCES transactions(id),
    created_at         TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_bills_sub ON bills(subscription_id);
CREATE INDEX idx_bills_due ON bills(due_date);

-- -------------------------------------------------------------------------
-- 07. BULK TRANSACTION UPLOADS
-- -------------------------------------------------------------------------
CREATE TABLE bulk_batches (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_ref        VARCHAR(32) UNIQUE NOT NULL,   -- BFU-2026-0041
    corporate_id     UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    file_name        VARCHAR(200),
    file_format      VARCHAR(16),                   -- CSV, XLSX, PAIN001, SIF
    row_count        INT DEFAULT 0,
    valid_rows       INT DEFAULT 0,
    warning_rows     INT DEFAULT 0,
    error_rows       INT DEFAULT 0,
    total_aed        NUMERIC(18,2) DEFAULT 0,
    status           batch_status_t DEFAULT 'Uploaded',
    maker_id         UUID REFERENCES users(id),
    checker_id       UUID REFERENCES users(id),
    uploaded_at      TIMESTAMPTZ DEFAULT now(),
    processed_at     TIMESTAMPTZ
);
CREATE INDEX idx_batch_corp ON bulk_batches(corporate_id);

CREATE TABLE bulk_batch_rows (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id          UUID NOT NULL REFERENCES bulk_batches(id) ON DELETE CASCADE,
    row_no            INT  NOT NULL,
    beneficiary_label VARCHAR(200),
    country_iso2      CHAR(2),
    bank_or_iban      VARCHAR(64),
    currency          CHAR(3),
    amount            NUMERIC(18,2),
    purpose_code      VARCHAR(16),
    status            tx_status_t DEFAULT 'Draft',
    validation_msg    TEXT,
    tx_id             UUID REFERENCES transactions(id)
);
CREATE INDEX idx_batch_row ON bulk_batch_rows(batch_id);

-- Back-reference from transactions to bulk batch (added here to avoid fwd-ref)
ALTER TABLE transactions
  ADD CONSTRAINT fk_tx_parent_batch
  FOREIGN KEY (parent_batch_id) REFERENCES bulk_batches(id) ON DELETE SET NULL;

-- -------------------------------------------------------------------------
-- 08. FX · rates & deals
-- -------------------------------------------------------------------------
CREATE TABLE fx_rates (
    id          BIGSERIAL PRIMARY KEY,
    pair        VARCHAR(7) NOT NULL,            -- USD/AED
    bid         NUMERIC(18,6) NOT NULL,
    ask         NUMERIC(18,6) NOT NULL,
    mid         NUMERIC(18,6) GENERATED ALWAYS AS ((bid+ask)/2) STORED,
    provider    VARCHAR(40),                    -- Refinitiv / Bloomberg / LP-1
    captured_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_fxrates_pair_t ON fx_rates(pair, captured_at DESC);

CREATE TABLE fx_deals (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    deal_ref        VARCHAR(32) UNIQUE NOT NULL,
    corporate_id    UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    tenor           deal_tenor_t NOT NULL,
    side            deal_side_t NOT NULL,
    pair            VARCHAR(7) NOT NULL,
    notional        NUMERIC(18,2) NOT NULL,
    rate            NUMERIC(18,6) NOT NULL,
    aed_equivalent  NUMERIC(18,2) NOT NULL,
    brokerage_aed   NUMERIC(12,2) DEFAULT 0,
    debit_account   UUID REFERENCES corporate_accounts(id),
    credit_account  UUID REFERENCES corporate_accounts(id),
    status          tx_status_t DEFAULT 'Draft',
    settlement_date DATE,
    maker_id        UUID REFERENCES users(id),
    checker_id      UUID REFERENCES users(id),
    traded_at       TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_fx_deals_corp ON fx_deals(corporate_id);

-- -------------------------------------------------------------------------
-- 09. WPS (Wage Protection System)
-- -------------------------------------------------------------------------
CREATE TABLE wps_employers (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id   UUID UNIQUE NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    employer_eid   VARCHAR(20) NOT NULL,
    mohre_ref      VARCHAR(40),
    agent_code     VARCHAR(20),
    bank_code      VARCHAR(20),
    sif_version    VARCHAR(10) DEFAULT '1.7'
);

CREATE TABLE wps_employees (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id  UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    employee_eid  VARCHAR(25) UNIQUE NOT NULL,
    full_name     VARCHAR(160) NOT NULL,
    department    VARCHAR(60),
    iban          VARCHAR(34) NOT NULL,
    basic_aed     NUMERIC(12,2) DEFAULT 0,
    allowance_aed NUMERIC(12,2) DEFAULT 0,
    is_active     BOOLEAN DEFAULT true,
    joined_on     DATE
);
CREATE INDEX idx_wps_emp_corp ON wps_employees(corporate_id);

CREATE TABLE wps_runs (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_ref        VARCHAR(32) UNIQUE NOT NULL,    -- SIF-202604-AL428
    corporate_id   UUID NOT NULL REFERENCES corporates(id) ON DELETE CASCADE,
    run_month      DATE NOT NULL,                  -- first of month
    employees      INT NOT NULL,
    total_aed      NUMERIC(18,2) NOT NULL,
    status         wps_run_status_t DEFAULT 'Draft',
    eds_ref        VARCHAR(40),
    submitted_at   TIMESTAMPTZ,
    settled_at     TIMESTAMPTZ,
    maker_id       UUID REFERENCES users(id),
    checker_id     UUID REFERENCES users(id),
    created_at     TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE wps_run_rows (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id       UUID NOT NULL REFERENCES wps_runs(id) ON DELETE CASCADE,
    employee_id  UUID NOT NULL REFERENCES wps_employees(id),
    basic_aed    NUMERIC(12,2) NOT NULL,
    allow_aed    NUMERIC(12,2) NOT NULL,
    overtime_aed NUMERIC(12,2) DEFAULT 0,
    bonus_aed    NUMERIC(12,2) DEFAULT 0,
    net_aed      NUMERIC(12,2) NOT NULL
);

-- -------------------------------------------------------------------------
-- 10. NOTIFICATIONS + AUDIT
-- -------------------------------------------------------------------------
CREATE TABLE notifications (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corporate_id UUID REFERENCES corporates(id) ON DELETE CASCADE,
    user_id      UUID REFERENCES users(id) ON DELETE CASCADE,
    kind         VARCHAR(20) NOT NULL,    -- info / warn / ok / error
    title        VARCHAR(200),
    message      TEXT,
    is_read      BOOLEAN DEFAULT false,
    created_at   TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_notif_user ON notifications(user_id, is_read);

CREATE TABLE audit_log (
    id          BIGSERIAL PRIMARY KEY,
    corporate_id UUID REFERENCES corporates(id) ON DELETE SET NULL,
    actor_id    UUID REFERENCES users(id)      ON DELETE SET NULL,
    actor_label VARCHAR(120),
    action      VARCHAR(80) NOT NULL,
    target      VARCHAR(200),
    ip_address  INET,
    created_at  TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_audit_corp ON audit_log(corporate_id, created_at DESC);

-- -------------------------------------------------------------------------
-- 11. VIEWS for dashboard KPIs
-- -------------------------------------------------------------------------
CREATE VIEW v_transactions_today AS
SELECT corporate_id,
       COUNT(*)                                                AS tx_count,
       COALESCE(SUM(aed_equivalent),0)                         AS tx_value_aed,
       COUNT(*) FILTER (WHERE status='PendingCheck')           AS pending_approval,
       COUNT(*) FILTER (WHERE status IN ('Approved','Processed','Settled')) AS successful
FROM transactions
WHERE initiated_at::date = CURRENT_DATE
GROUP BY corporate_id;

CREATE VIEW v_corridor_mix_30d AS
SELECT corporate_id, country_iso2,
       COUNT(*)                     AS tx_count,
       SUM(aed_equivalent)          AS tx_value_aed
FROM transactions
WHERE initiated_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY corporate_id, country_iso2;

CREATE VIEW v_tx_trend_7d AS
SELECT corporate_id,
       initiated_at::date          AS day,
       tx_type,
       COUNT(*)                    AS tx_count,
       SUM(aed_equivalent)         AS tx_value_aed
FROM transactions
WHERE initiated_at >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY corporate_id, day, tx_type
ORDER BY day;

CREATE VIEW v_fx_latest AS
SELECT DISTINCT ON (pair) pair, bid, ask, mid, provider, captured_at
FROM fx_rates
ORDER BY pair, captured_at DESC;

-- -------------------------------------------------------------------------
-- 12. Trigger: updated_at auto-touch
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_corp_upd  BEFORE UPDATE ON corporates FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER trg_users_upd BEFORE UPDATE ON users      FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

COMMENT ON SCHEMA ix_corp IS 'Index Exchange Corporate Portal · UAE · CBUAE-licensed · v1.0';
