const BASE = "/api";

function token() { return localStorage.getItem("ix_token"); }

async function req(method, path, body) {
  const h = { "Content-Type": "application/json" };
  const t = token();
  if (t) h.Authorization = "Bearer " + t;
  const res = await fetch(BASE + path, {
    method,
    headers: h,
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    let err;
    try { err = await res.json(); } catch { err = { error: res.statusText }; }
    const e = new Error(err.error || "Request failed");
    e.status = res.status;
    throw e;
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  // auth
  login:  (body)  => req("POST", "/auth/login", body),
  me:     ()      => req("GET",  "/auth/me"),

  // corp / kyc
  corporate: ()   => req("GET",  "/corporate"),
  kyc:       ()   => req("GET",  "/kyc"),
  kycUpload: (b)  => req("POST", "/kyc/upload", b),

  // users / roles
  users:     ()   => req("GET",  "/users"),
  createUser:(b)  => req("POST", "/users", b),
  roles:     ()   => req("GET",  "/roles"),

  // beneficiaries
  beneficiaries:()=> req("GET",  "/beneficiaries"),
  createBene:(b)  => req("POST", "/beneficiaries", b),

  // tx
  transactions:(s)=> req("GET",  "/transactions" + (s ? "?status="+s : "")),
  createTx:  (b)  => req("POST", "/transactions", b),
  approveTx: (id) => req("POST", `/transactions/${id}/approve`),
  rejectTx:  (id) => req("POST", `/transactions/${id}/reject`),
  txAudit:   (id) => req("GET",  `/transactions/${id}/audit`),

  // dashboard
  dashboard: ()   => req("GET",  "/dashboard"),

  // bills
  billers:   ()   => req("GET",  "/billers"),
  pendingBills:()=> req("GET",  "/bills/pending"),
  payBills:  (b)  => req("POST", "/bills/pay", b),

  // bulk
  bulkBatches:()=> req("GET",  "/bulk/batches"),
  createBatch:(b)=> req("POST","/bulk/batches", b),

  // fx
  fxRates:   ()   => req("GET",  "/fx/rates"),
  fxDeals:   ()   => req("GET",  "/fx/deals"),
  createDeal:(b)  => req("POST", "/fx/deals", b),

  // wps
  wpsEmployer:()=> req("GET",  "/wps/employer"),
  wpsEmployees:()=>req("GET",  "/wps/employees"),
  wpsRuns:    ()=> req("GET",  "/wps/runs"),
  releaseWps:(id)=> req("POST", `/wps/runs/${id}/release`),

  // other
  corridors: ()   => req("GET",  "/corridors"),
  notifications:()=>req("GET",  "/notifications")
};

// Shared formatters
export const fmt = (n, d=2) => Number(n||0).toLocaleString("en-AE", { maximumFractionDigits: d });
export const aed = (n) => "AED " + fmt(n);

export function logout() {
  localStorage.removeItem("ix_token");
  localStorage.removeItem("ix_user");
}
