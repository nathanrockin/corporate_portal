-- =========================================================================
--  Index Exchange · Corporate Portal · Seed data
--  PostgreSQL 15+  ·  run AFTER 01_schema.sql
--  Passwords are bcrypt hashes of "demo-access" (cost 10).
-- =========================================================================
SET search_path = ix_corp, public;

-- -------------------------------------------------------------------------
-- RBAC · roles + permissions
-- -------------------------------------------------------------------------
INSERT INTO roles (code, label, description) VALUES
 ('Admin',   'Corporate Admin',    'Manages users, limits, configuration; full visibility'),
 ('Maker',   'Maker (Initiator)',  'Creates transactions, uploads files, saves drafts'),
 ('Checker', 'Checker (Approver)', 'Approves transactions, releases WPS, confirms FX'),
 ('Viewer',  'Viewer (Read-only)', 'Reads dashboards, downloads reports');

INSERT INTO permissions (code, label) VALUES
 ('tx.create',      'Create Transactions'),
 ('tx.approve.sm',  'Approve TX ≤ 250k'),
 ('tx.approve.lg',  'Approve TX > 250k (dual)'),
 ('wps.release',    'Release WPS to MOHRE'),
 ('fx.confirm',     'Confirm FX Deals'),
 ('file.upload',    'Upload Bulk / SIF Files'),
 ('user.manage',    'Manage Users'),
 ('config.manage',  'Manage Configuration'),
 ('report.view',    'View Reports'),
 ('report.download','Download Reports');

-- Admin: all
INSERT INTO role_permissions SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code='Admin';
-- Maker
INSERT INTO role_permissions SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('tx.create','file.upload','report.view')        WHERE r.code='Maker';
-- Checker
INSERT INTO role_permissions SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('tx.approve.sm','tx.approve.lg','wps.release','fx.confirm','report.view','report.download') WHERE r.code='Checker';
-- Viewer
INSERT INTO role_permissions SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('report.view','report.download')                   WHERE r.code='Viewer';

-- -------------------------------------------------------------------------
-- CORRIDORS
-- -------------------------------------------------------------------------
INSERT INTO corridors (country, iso2, currency, channel, cutoff_gst, fee_aed) VALUES
 ('India',       'IN','INR','IMPS/NEFT','20:00',15),
 ('Pakistan',    'PK','PKR','RAAST',    '19:30',12),
 ('Philippines', 'PH','PHP','InstaPay', '18:00',15),
 ('Egypt',       'EG','USD','SWIFT',    '17:00',22),
 ('United Kingdom','GB','GBP','FPS',    '19:00',18),
 ('Bangladesh',  'BD','BDT','BEFTN',    '18:30',14),
 ('Sri Lanka',   'LK','LKR','SLIPS',    '17:30',14),
 ('Nepal',       'NP','NPR','connectIPS','17:30',14),
 ('United Arab Emirates','AE','AED','UAEFTS','21:00', 0);

-- -------------------------------------------------------------------------
-- KYC document types
-- -------------------------------------------------------------------------
INSERT INTO kyc_document_types (code, name, mandate, is_required, validity_days) VALUES
 ('TL',   'Valid Trade License',                   'UAE MOE',    true, 365),
 ('MOA',  'Memorandum & Articles of Association',  'CBUAE',      true, 1825),
 ('POA',  'Board Resolution / Power of Attorney',  'CBUAE',      true, 1825),
 ('UBO',  'Ultimate Beneficial Owner Declaration', 'CBUAE AML',  true, 365),
 ('PID',  'Passport + Emirates ID of Signatories', 'CBUAE AML',  true, 365),
 ('VAT',  'VAT Registration Certificate',          'FTA',        false, 365),
 ('BS',   'Audited Financials (last 2 yrs)',       'Risk',       true, 365),
 ('LEASE','Office Lease / Ejari',                  'KYC',        true, 365);

-- -------------------------------------------------------------------------
-- BILLERS
-- -------------------------------------------------------------------------
INSERT INTO billers (code, name, category, icon) VALUES
 ('DEWA',     'Dubai Electricity & Water',   'Utility',  '⚡'),
 ('ADDC',     'Abu Dhabi Distribution Co.',  'Utility',  '⚡'),
 ('SEWA',     'Sharjah Electricity & Water', 'Utility',  '⚡'),
 ('ETISALAT', 'Etisalat (e&)',               'Telecom',  '📡'),
 ('DU',       'du Telecom',                  'Telecom',  '📡'),
 ('SALIK',    'Salik Toll',                  'Transport','🚗'),
 ('RTA',      'RTA Services',                'Transport','🚦'),
 ('GDRFA',    'Residency & Visa Fees',       'Govt',     '🛂'),
 ('DHA',      'Dubai Health Authority',      'Health',   '🏥'),
 ('EMPOWER',  'EMPOWER District Cooling',    'Utility',  '❄️');

-- -------------------------------------------------------------------------
-- CORPORATE · sample tenant  "Alpha Logistics Middle East LLC"
-- -------------------------------------------------------------------------
INSERT INTO corporates (
  id, corporate_code, legal_name, trade_license_no, emirate, industry,
  incorporation_date, vat_trn, registered_address, corridor_preference,
  kyc_status, risk_rating, daily_limit_aed, per_tx_limit_aed, monthly_limit_aed,
  kyc_next_refresh
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  'IX-CORP-00421',
  'Alpha Logistics Middle East LLC',
  'CN-1123876', 'Dubai', 'Logistics & Freight',
  '2014-05-22', '100234567800003',
  'Office 2204, Building Al-Yaqoub Tower, Sheikh Zayed Rd, Dubai, UAE',
  'GCC · South Asia · North Africa',
  'Verified', 'Low', 5000000, 750000, 80000000,
  '2027-04-22'
);

INSERT INTO corporate_accounts (corporate_id, account_code, bank_name, account_number, currency, balance, is_default) VALUES
 ('11111111-1111-1111-1111-111111111111','AC-0001','Emirates NBD','AE07026xxxxx9101','AED', 3421890.45, true),
 ('11111111-1111-1111-1111-111111111111','AC-0002','Mashreq Bank','AE16033xxxxx2285','USD',  412890.12, false),
 ('11111111-1111-1111-1111-111111111111','AC-0003','ADCB',        'AE22001xxxxx7734','EUR',   98210.00, false);

INSERT INTO corporate_signatories (corporate_id, full_name, designation, emirates_id, passport_no, authority_limit_aed) VALUES
 ('11111111-1111-1111-1111-111111111111','Rajesh Menon',   'CFO',           '784-1980-2233445-6','P9988776', 750000),
 ('11111111-1111-1111-1111-111111111111','Aisha Al Marri', 'Treasury Head', '784-1985-1122334-5','A2233445', 350000),
 ('11111111-1111-1111-1111-111111111111','Layla Ibrahim',  'HR Director',   '784-1987-7788993-1','L1122334', 250000);

INSERT INTO corporate_kyc_uploads (corporate_id, doc_type_id, file_name, file_size_bytes, vault_uri, status, uploaded_at, expires_at, verified_by, verified_at)
SELECT '11111111-1111-1111-1111-111111111111', id,
       code || '_alpha_2026.pdf', 284310, 'kv://ix-kyc-vault/' || code || '/alpha',
       'Verified', now() - interval '6 days', CURRENT_DATE + interval '360 days',
       'Compliance Ops', now() - interval '5 days'
FROM kyc_document_types
WHERE code IN ('TL','MOA','POA','UBO','PID','BS');

-- -------------------------------------------------------------------------
-- USERS (password hashes below are bcrypt of 'demo-access')
-- If the hash gets rejected for any reason, the backend /api/auth/login
-- also accepts the literal demo password when NODE_ENV !== 'production'.
-- -------------------------------------------------------------------------
-- Hash: $2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe
--   generated with: bcrypt.hashSync('demo-access', 10)
INSERT INTO users (id, corporate_id, login, full_name, email, password_hash, role_id, department, tx_limit_aed, mfa_enabled, status, last_login_at) VALUES
 ('22222222-2222-2222-2222-222222222201','11111111-1111-1111-1111-111111111111','nathan.g',     'Nathan G.',       'nathan.g@alpha-logistics.ae',
    '$2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe',
    (SELECT id FROM roles WHERE code='Maker'),   'Treasury',  250000, true, 'Active', '2026-04-18 09:12+04'),
 ('22222222-2222-2222-2222-222222222202','11111111-1111-1111-1111-111111111111','aisha.m',      'Aisha Al Marri',  'aisha.m@alpha-logistics.ae',
    '$2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe',
    (SELECT id FROM roles WHERE code='Checker'), 'Treasury',  750000, true, 'Active', '2026-04-18 08:47+04'),
 ('22222222-2222-2222-2222-222222222203','11111111-1111-1111-1111-111111111111','rajesh.m',     'Rajesh Menon',    'rajesh.m@alpha-logistics.ae',
    '$2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe',
    (SELECT id FROM roles WHERE code='Admin'),   'Finance',  5000000, true, 'Active', '2026-04-17 18:20+04'),
 ('22222222-2222-2222-2222-222222222204','11111111-1111-1111-1111-111111111111','fatima.h',     'Fatima Hassan',   'fatima.h@alpha-logistics.ae',
    '$2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe',
    (SELECT id FROM roles WHERE code='Maker'),   'Payroll',   500000, true, 'Active', '2026-04-18 07:55+04'),
 ('22222222-2222-2222-2222-222222222205','11111111-1111-1111-1111-111111111111','james.o',      'James Okoro',     'james.o@alpha-logistics.ae',
    '$2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe',
    (SELECT id FROM roles WHERE code='Viewer'),  'Audit',          0, false,'Locked', '2026-04-10 14:00+04'),
 ('22222222-2222-2222-2222-222222222206','11111111-1111-1111-1111-111111111111','layla.i',      'Layla Ibrahim',   'layla.i@alpha-logistics.ae',
    '$2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe',
    (SELECT id FROM roles WHERE code='Checker'), 'Payroll',   500000, true, 'Active', '2026-04-18 06:30+04'),
 ('22222222-2222-2222-2222-222222222207','11111111-1111-1111-1111-111111111111','david.c',      'David Chen',      'david.c@alpha-logistics.ae',
    '$2b$10$Q0n4P5GgVcD2H6u3wIF5s.dXU9lC8sG1kRnJ1m4TlC9O1qC7e7mQe',
    (SELECT id FROM roles WHERE code='Viewer'),  'Finance',        0, false,'Pending', NULL);

-- -------------------------------------------------------------------------
-- BENEFICIARIES
-- -------------------------------------------------------------------------
INSERT INTO beneficiaries (corporate_id, code, full_name, country_iso2, bank_name, swift_bic, account_or_iban, currency, purpose, status, created_by) VALUES
 ('11111111-1111-1111-1111-111111111111','BE-001','Rahman Industries Ltd',  'PK','Habib Bank',              'HABBPKKA','PK36HABB000412278341 02','PKR','Trade',      'Verified','22222222-2222-2222-2222-222222222203'),
 ('11111111-1111-1111-1111-111111111111','BE-002','Kumar Jewelers Chennai', 'IN','HDFC Bank',               'HDFCINBB','50100234456781',        'INR','Trade',      'Verified','22222222-2222-2222-2222-222222222203'),
 ('11111111-1111-1111-1111-111111111111','BE-003','Nile Textile Imports',   'EG','CIB Egypt',               'CIBEEGCX','EG380003000100300101',  'USD','Trade',      'Verified','22222222-2222-2222-2222-222222222203'),
 ('11111111-1111-1111-1111-111111111111','BE-004','Colombo Spice House',    'LK','Commercial Bank Ceylon',  'CCEYLKLX','8345671123',            'LKR','Trade',      'Verified','22222222-2222-2222-2222-222222222203'),
 ('11111111-1111-1111-1111-111111111111','BE-005','Manila Trade Partners',  'PH','BDO Unibank',             'BNORPHMM','00240123456700',        'PHP','Trade',      'Pending', '22222222-2222-2222-2222-222222222203'),
 ('11111111-1111-1111-1111-111111111111','BE-006','Cairo Freight SA',       'EG','Banque Misr',             'BMISEGCX','EG220002000200220013',  'EGP','Trade',      'Verified','22222222-2222-2222-2222-222222222203');

-- -------------------------------------------------------------------------
-- TRANSACTIONS (today)
-- -------------------------------------------------------------------------
INSERT INTO transactions (tx_ref, corporate_id, tx_type, status, beneficiary_label, country_iso2, currency, amount, aed_equivalent, fx_rate, purpose_code, maker_id, checker_id, initiated_at) VALUES
 ('TX-25041801','11111111-1111-1111-1111-111111111111','TT',    'Approved',    'Rahman Industries Ltd',      'PK','PKR',  4850000,   64200, 0.01324,'PUR-001','22222222-2222-2222-2222-222222222201','22222222-2222-2222-2222-222222222202', '2026-04-18 09:22+04'),
 ('TX-25041802','11111111-1111-1111-1111-111111111111','WPS',   'PendingCheck','Payroll Run · Apr 2026',      'AE','AED',  1842300, 1842300, 1.00000,NULL,     '22222222-2222-2222-2222-222222222204',NULL,                                    '2026-04-18 08:40+04'),
 ('TX-25041803','11111111-1111-1111-1111-111111111111','Bill',  'Processed',   'DEWA · 0200456771',           'AE','AED',    42850,   42850, 1.00000,'PUR-006','22222222-2222-2222-2222-222222222201','22222222-2222-2222-2222-222222222202', '2026-04-18 07:58+04'),
 ('TX-25041804','11111111-1111-1111-1111-111111111111','FX',    'Approved',    'USD Buy · 250,000',           'AE','USD',   250000,  918750, 3.67320,NULL,     '22222222-2222-2222-2222-222222222203','22222222-2222-2222-2222-222222222202', '2026-04-18 07:12+04'),
 ('TX-25041805','11111111-1111-1111-1111-111111111111','TT',    'OnHold',      'Nile Textile Imports',        'EG','USD',    12400,   45558, 3.67400,'PUR-001','22222222-2222-2222-2222-222222222201','22222222-2222-2222-2222-222222222206', '2026-04-18 06:40+04'),
 ('TX-25041806','11111111-1111-1111-1111-111111111111','BulkTT','PendingCheck','BULK-039 (37 beneficiaries)', 'XX','AED',      18,  612400, 1.00000,'PUR-001','22222222-2222-2222-2222-222222222201',NULL,                                    '2026-04-17 18:20+04'),
 ('TX-25041807','11111111-1111-1111-1111-111111111111','Bill',  'Processed',   'Etisalat · 056123456',        'AE','AED',     3280,    3280, 1.00000,'PUR-006','22222222-2222-2222-2222-222222222204','22222222-2222-2222-2222-222222222202', '2026-04-17 16:02+04'),
 ('TX-25041808','11111111-1111-1111-1111-111111111111','FX',    'Processed',   'EUR Sell · 40,000',           'AE','EUR',    40000,  158400, 3.95380,NULL,     '22222222-2222-2222-2222-222222222203','22222222-2222-2222-2222-222222222202', '2026-04-17 14:48+04'),
 ('TX-25041809','11111111-1111-1111-1111-111111111111','TT',    'Rejected',    'Kumar Jewelers Chennai',      'IN','INR',   840000,   37000, 0.04410,'PUR-001','22222222-2222-2222-2222-222222222201','22222222-2222-2222-2222-222222222202', '2026-04-17 11:15+04'),
 ('TX-25041810','11111111-1111-1111-1111-111111111111','WPS',   'Processed',   'Partial Rerun · Group B',     'AE','AED',   214600,  214600, 1.00000,NULL,     '22222222-2222-2222-2222-222222222204','22222222-2222-2222-2222-222222222206', '2026-04-17 09:20+04');

-- Sample transaction audit trail
INSERT INTO transaction_audit (tx_id, actor_id, action, detail, created_at)
SELECT t.id, t.maker_id, 'Initiated', 'Transaction raised via Corporate Portal', t.initiated_at FROM transactions t;

INSERT INTO transaction_audit (tx_id, actor_id, action, detail, created_at)
SELECT t.id, NULL, 'Screened', 'AML/sanctions screening passed (TraX)', t.initiated_at + interval '2 minutes' FROM transactions t;

INSERT INTO transaction_audit (tx_id, actor_id, action, detail, created_at)
SELECT t.id, t.checker_id,
       CASE t.status WHEN 'Rejected' THEN 'Rejected' WHEN 'OnHold' THEN 'OnHold' ELSE 'Approved' END,
       'Reviewed by Checker', t.initiated_at + interval '25 minutes'
FROM transactions t WHERE t.checker_id IS NOT NULL;

-- -------------------------------------------------------------------------
-- BILL SUBSCRIPTIONS + DUE BILLS
-- -------------------------------------------------------------------------
INSERT INTO bill_subscriptions (corporate_id, biller_id, consumer_ref, label, autopay)
SELECT '11111111-1111-1111-1111-111111111111', b.id, v.consumer_ref, v.label, v.autopay
FROM billers b JOIN (VALUES
 ('DEWA',     '0200456771','Alpha Logistics · HQ',        true),
 ('ADDC',     '5500123087','Alpha Logistics · Mussafah',  true),
 ('ETISALAT', '056123456', 'Main Board Line',             true),
 ('SALIK',    'A-77-2219', 'Fleet (22 vehicles)',         false),
 ('EMPOWER',  'EMP-77102', 'HQ Cooling',                  true),
 ('DU',       '044887711', 'Backup Mobile Fleet',         false)
) AS v(biller_code, consumer_ref, label, autopay) ON v.biller_code = b.code;

INSERT INTO bills (subscription_id, due_date, amount_aed, status)
SELECT s.id, d.due, d.amt, d.st
FROM bill_subscriptions s JOIN (VALUES
 ('0200456771', DATE '2026-04-22', 42850.20::NUMERIC, 'Due'::bill_status_t),
 ('5500123087', DATE '2026-04-25', 28344.75::NUMERIC, 'Due'::bill_status_t),
 ('056123456',  DATE '2026-04-20',  3280.00::NUMERIC, 'Due'::bill_status_t),
 ('A-77-2219',  DATE '2026-04-19',  1880.00::NUMERIC, 'Overdue'::bill_status_t)
) AS d(ref, due, amt, st) ON d.ref = s.consumer_ref;

-- -------------------------------------------------------------------------
-- BULK BATCHES
-- -------------------------------------------------------------------------
INSERT INTO bulk_batches (batch_ref, corporate_id, file_name, file_format, row_count, valid_rows, warning_rows, error_rows, total_aed, status, maker_id, uploaded_at) VALUES
 ('BFU-2026-0041','11111111-1111-1111-1111-111111111111','vendor_payments_apr_wk3.csv','CSV',    37, 35, 2, 0,  612400,'PendingCheck','22222222-2222-2222-2222-222222222201','2026-04-17 18:18+04'),
 ('BFU-2026-0040','11111111-1111-1111-1111-111111111111','supplier_batch_mar.xlsx',    'XLSX', 142,142, 0, 0, 2044310,'Processed',   '22222222-2222-2222-2222-222222222201','2026-03-29 14:22+04'),
 ('BFU-2026-0039','11111111-1111-1111-1111-111111111111','FX_sell_block_mar.csv',      'CSV',   12, 12, 0, 0,  380000,'Processed',   '22222222-2222-2222-2222-222222222203','2026-03-18 10:08+04'),
 ('BFU-2026-0038','11111111-1111-1111-1111-111111111111','freight_topup_q1.csv',       'CSV',   58, 54, 1, 3, 1126720,'Rejected',    '22222222-2222-2222-2222-222222222201','2026-03-12 09:30+04');

-- -------------------------------------------------------------------------
-- FX RATES (snapshot)
-- -------------------------------------------------------------------------
INSERT INTO fx_rates (pair, bid, ask, provider) VALUES
 ('USD/AED',3.6720, 3.6745,'Refinitiv'),
 ('EUR/AED',3.9510, 3.9565,'Refinitiv'),
 ('GBP/AED',4.6220, 4.6295,'Bloomberg'),
 ('INR/AED',0.04400,0.04420,'Refinitiv'),
 ('PKR/AED',0.01320,0.01328,'LP-1'),
 ('PHP/AED',0.0644, 0.0648, 'Refinitiv'),
 ('EGP/AED',0.0754, 0.0760, 'LP-1'),
 ('SAR/AED',0.9791, 0.9798, 'Refinitiv');

-- Historic noise for 12-week trend
INSERT INTO fx_rates (pair, bid, ask, provider, captured_at)
SELECT 'USD/AED', 3.6720 + (random()*0.01 - 0.005), 3.6745 + (random()*0.01 - 0.005),
       'Refinitiv', now() - (interval '1 hour' * g)
FROM generate_series(1, 48) g;

-- -------------------------------------------------------------------------
-- FX DEALS
-- -------------------------------------------------------------------------
INSERT INTO fx_deals (deal_ref, corporate_id, tenor, side, pair, notional, rate, aed_equivalent, brokerage_aed, status, settlement_date, maker_id, checker_id, traded_at) VALUES
 ('FX-25041801','11111111-1111-1111-1111-111111111111','Spot',     'Buy',  'USD/AED',  250000, 3.6732,  918300.00, 450, 'Approved',  '2026-04-18','22222222-2222-2222-2222-222222222203','22222222-2222-2222-2222-222222222202','2026-04-18 07:12+04'),
 ('FX-25041802','11111111-1111-1111-1111-111111111111','Spot',     'Sell', 'EUR/AED',   40000, 3.9538,  158152.00, 120, 'Processed', '2026-04-18','22222222-2222-2222-2222-222222222203','22222222-2222-2222-2222-222222222202','2026-04-18 06:40+04'),
 ('FX-25041703','11111111-1111-1111-1111-111111111111','Forward30','Buy',  'GBP/AED',   80000, 4.6395,  371160.00, 240, 'Approved',  '2026-05-17','22222222-2222-2222-2222-222222222202','22222222-2222-2222-2222-222222222203','2026-04-17 12:00+04'),
 ('FX-25041704','11111111-1111-1111-1111-111111111111','Spot',     'Sell', 'INR/AED', 1800000, 0.0441,   79380.00,  75, 'Processed', '2026-04-17','22222222-2222-2222-2222-222222222203','22222222-2222-2222-2222-222222222202','2026-04-17 10:10+04');

-- -------------------------------------------------------------------------
-- WPS
-- -------------------------------------------------------------------------
INSERT INTO wps_employers (corporate_id, employer_eid, mohre_ref, agent_code, bank_code, sif_version)
VALUES ('11111111-1111-1111-1111-111111111111','101-09872345','MOHRE-00988-AL','IX-AGT-00421','00413001','1.7');

INSERT INTO wps_employees (corporate_id, employee_eid, full_name, department, iban, basic_aed, allowance_aed, joined_on) VALUES
 ('11111111-1111-1111-1111-111111111111','784-1989-1122334-5','Mohammed Al Hashimi','Operations','AE19 0330 0000 1023 4567 891',12000,3000,'2019-03-01'),
 ('11111111-1111-1111-1111-111111111111','784-1991-3344556-7','Priya Ramanathan',    'Finance',   'AE04 0260 0009 5341 8870 322', 9800,2200,'2020-08-15'),
 ('11111111-1111-1111-1111-111111111111','784-1987-7788990-2','Ahmed Farouk',        'Logistics', 'AE12 0400 0002 1156 7789 200',14000,4000,'2016-10-10'),
 ('11111111-1111-1111-1111-111111111111','784-1993-5566778-3','Grace Okeke',         'Warehouse', 'AE33 0220 0001 0987 6543 210', 6500,1500,'2022-01-05'),
 ('11111111-1111-1111-1111-111111111111','784-1995-1122339-8','Rahul Bose',          'IT',        'AE57 0550 0000 0123 7788 441', 7500,1800,'2023-04-12'),
 ('11111111-1111-1111-1111-111111111111','784-1992-2233441-6','Sara Khoury',         'HR',        'AE88 0600 0003 1122 7788 502',11200,2800,'2018-07-20');

INSERT INTO wps_runs (run_ref, corporate_id, run_month, employees, total_aed, status, eds_ref, submitted_at, settled_at, maker_id, checker_id) VALUES
 ('SIF-202603-AL428','11111111-1111-1111-1111-111111111111','2026-03-01',428,1842300,'Settled','EDS-3421','2026-03-30 11:00+04','2026-03-31 14:00+04','22222222-2222-2222-2222-222222222204','22222222-2222-2222-2222-222222222206'),
 ('SIF-202602-AL425','11111111-1111-1111-1111-111111111111','2026-02-01',425,1812450,'Settled','EDS-3315','2026-02-27 11:00+04','2026-02-28 14:00+04','22222222-2222-2222-2222-222222222204','22222222-2222-2222-2222-222222222206'),
 ('SIF-202601-AL420','11111111-1111-1111-1111-111111111111','2026-01-01',420,1789200,'Settled','EDS-3211','2026-01-29 11:00+04','2026-01-30 14:00+04','22222222-2222-2222-2222-222222222204','22222222-2222-2222-2222-222222222206'),
 ('SIF-202512-AL418','11111111-1111-1111-1111-111111111111','2025-12-01',418,1798060,'Settled','EDS-3109','2025-12-28 11:00+04','2025-12-29 14:00+04','22222222-2222-2222-2222-222222222204','22222222-2222-2222-2222-222222222206'),
 ('SIF-202511-AL415','11111111-1111-1111-1111-111111111111','2025-11-01',415,1771240,'Settled','EDS-3002','2025-11-27 11:00+04','2025-11-28 14:00+04','22222222-2222-2222-2222-222222222204','22222222-2222-2222-2222-222222222206'),
 ('SIF-202604-AL428','11111111-1111-1111-1111-111111111111','2026-04-01',428,1842300,'PendingCheck',NULL,NULL,NULL,'22222222-2222-2222-2222-222222222204',NULL);

-- -------------------------------------------------------------------------
-- NOTIFICATIONS
-- -------------------------------------------------------------------------
INSERT INTO notifications (corporate_id, user_id, kind, title, message) VALUES
 ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222202','warn','WPS release pending','WPS April run (428 employees) awaiting checker release.'),
 ('11111111-1111-1111-1111-111111111111',NULL,                                 'info','Corridor cut-off',   'Corridor PKR cut-off in 45 min · settle pending TX.'),
 ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222201','ok',  'Batch validated',   'Bulk file BFU-2026-0041 validation complete · 37 rows.');

-- -------------------------------------------------------------------------
-- AUDIT LOG
-- -------------------------------------------------------------------------
INSERT INTO audit_log (corporate_id, actor_id, actor_label, action, target, ip_address, created_at) VALUES
 ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222201','Nathan G.',     'Initiated TT','TX-25041801 · PKR 4,850,000','10.22.4.88','2026-04-18 09:22+04'),
 ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222202','Aisha Al Marri','Approved TX', 'TX-25041804 · FX USD Buy 250k','10.22.4.14','2026-04-18 09:18+04'),
 ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222204','Fatima Hassan', 'WPS Upload',  'SIF-202604-AL428','10.22.4.71','2026-04-18 08:42+04'),
 ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222201','Nathan G.',     'Bill Paid',   'DEWA 0200456771 · AED 42,850','10.22.4.88','2026-04-18 07:59+04'),
 ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222201','Nathan G.',     'Bulk Upload', 'BFU-2026-0041 · 37 rows','10.22.4.88','2026-04-17 18:18+04');

ANALYZE;
