import assert from "node:assert/strict";
import { existsSync } from "node:fs";
if (existsSync(new URL("./.env", import.meta.url))) {
  process.loadEnvFile(new URL("./.env", import.meta.url));
}
if (!process.env.FIRESTORE_EMULATOR_HOST)
  throw Error("Use the Firestore emulator.");

const {
  workspace,
  publicLookup,
  portalAction,
  analyzeFraudWithGroq,
  queryEvidenceRag,
  getNeo4jFraudGraph,
  linkFraudCampaigns,
  registerUserProfile,
} = await import("./index.js");
const run = (role, data, uid = role, org = "goa-demo") =>
  workspace.run({
    auth: { uid, token: { email_verified: true, role, org } },
    data,
  });

// 1. Create victim complaint + evidence integrity + certificate + scoped referral + hold + restoration
const id = (
  await run("victim", {
    action: "create",
    description: "Synthetic villa deposit",
    identifier: "payee@example",
    amount: 2500000,
    bankName: "bank-a",
    transactionRef: "UTR-001",
    paymentRail: "UPI",
    token: "receipt-1",
  })
).id;
assert.equal((await run("victim", { action: "list" })).rows.length, 1);

// Cross-victim, cross-jurisdiction & existence-oracle checks
await assert.rejects(
  run("victim", { action: "history", id }, "other-victim"),
  /Unavailable/,
);
await assert.rejects(
  run("investigator", { action: "history", id }, "other-io", "other-station"),
  /Unavailable/,
);
await assert.rejects(
  run("investigator", { action: "history", id: "nonexistent-case-id" }, "other-io", "other-station"),
  /Unavailable/,
);
const pubUnknown = await publicLookup.run({ data: { ack: "DEMO-00000000000000" } });
const pubPrivate = await publicLookup.run({ data: { ack: (await run("victim", { action: "list" })).rows[0].ack } });
assert.deepEqual(pubUnknown, pubPrivate);

// Evidence upload & SHA-256 certificate draft
await run("victim", {
  action: "evidence",
  id,
  name: "receipt.txt",
  content: Buffer.from("abc").toString("base64"),
});
const cert = await run("victim", {
  action: "certificate",
  id,
  evidence: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
});
assert.equal(cert.bytes, 3);

// Refer to bank-a
await run("investigator", {
  action: "refer",
  id,
  bank: "bank-a",
  amount: 1500000,
  note: "demo-ref",
});
const request = (await run("bank", { action: "list" }, "banker", "bank-a"))
  .rows[0].id;
// Cross-bank access check: bank-b sees 0 requests for bank-a
assert.equal((await run("bank", { action: "list" }, "second", "bank-b")).rows.length, 0);

const payload = {
  action: "bankResponse",
  id,
  request,
  outcome: "Held",
  amount: 1500000,
  note: "Demo bank confirmation",
  token: "one",
};
// Wrong bank & missing KYC match cannot record Held
await assert.rejects(run("bank", payload, "wrong", "bank-b"));
await assert.rejects(run("bank", payload, "banker", "bank-a"));

// Mismatch KYC cannot record Held
await run(
  "bank",
  {
    action: "bankInfo",
    id,
    request,
    kyc: "Mismatch",
    transaction: "wrong-txn",
    note: "Mismatch check",
  },
  "banker",
  "bank-a",
);
await assert.rejects(run("bank", payload, "banker", "bank-a"));

// Matched KYC allows Held
await run(
  "bank",
  {
    action: "bankInfo",
    id,
    request,
    kyc: "Matched",
    transaction: "demo-txn",
    note: "Reviewed",
  },
  "banker",
  "bank-a",
);
await run("bank", payload, "banker", "bank-a");
// Replay protection
await assert.rejects(run("bank", payload, "banker", "bank-a"));

// Blocked release/restoration without authorization proof
await assert.rejects(
  run("supervisor", {
    action: "restore",
    id,
    request,
    note: "No proof",
    proof: "0000",
  }),
);

// Supervisor uploads proof and restores funds
const proof = await run("supervisor", {
  action: "evidence",
  id,
  name: "order.txt",
  content: Buffer.from("demo order").toString("base64"),
});
await run("supervisor", {
  action: "restore",
  id,
  request,
  note: "Demo authorization",
  proof: proof.note,
});
const c = (await run("victim", { action: "list" })).rows[0];
assert.equal(c.held, 0);
assert.equal(c.restored, 1500000);

// 2. ₹25,000 payment with ₹15,000 forwarded to bank-b and ₹10,000 ATM cash exit before reporting
const cashCase = (
  await run("victim", {
    action: "create",
    description: "Split demo",
    amount: 2500000,
    token: "receipt-2",
  })
).id;
await run("investigator", {
  action: "refer",
  id: cashCase,
  bank: "bank-a",
  amount: 2500000,
  note: "split",
});
const first = (
  await run("bank", { action: "list" }, "banker", "bank-a")
).rows.find((r) => r.caseId === cashCase).id;
const forward = {
  action: "bankResponse",
  id: cashCase,
  request: first,
  outcome: "Forwarded",
  nextBank: "bank-b",
  onwardReference: "synthetic-hop",
  amount: 1500000,
  note: "Confirmed onward transfer",
  token: "hop",
};
await run(
  "bank",
  {
    action: "bankInfo",
    id: cashCase,
    request: first,
    kyc: "Matched",
    transaction: "demo-split",
    note: "Reviewed",
  },
  "banker",
  "bank-a",
);
await run("bank", forward, "banker", "bank-a");
await assert.rejects(run("bank", forward, "banker", "bank-a"));

// Missing ATM timestamp rejected as ATM withdrawal, allowed as Unresolved evidence follow-up
await assert.rejects(
  run(
    "bank",
    {
      ...forward,
      outcome: "ATM withdrawal",
      amount: 1000000,
      note: "Missing timestamp",
      token: "cash-missing-ts",
      terminal: "ATM-DEMO",
      location: "Demo station",
      withdrawal: "SYN-MISSING",
      dispensedAt: "",
    },
    "banker",
    "bank-a",
  ),
);

await run(
  "bank",
  {
    ...forward,
    outcome: "ATM withdrawal",
    amount: 1000000,
    note: "Synthetic terminal and journal reference",
    token: "cash",
    terminal: "ATM-DEMO",
    location: "Demo station",
    withdrawal: "SYN-1",
    dispensedAt: "2026-12-11T09:00:00+05:30",
  },
  "banker",
  "bank-a",
);
await run(
  "bank",
  {
    action: "acknowledgeEvidenceTask",
    id: cashCase,
    request: first,
    retentionDeadline: "2026-12-25",
    note: "ATM journal & CCTV preserved",
  },
  "banker",
  "bank-a",
);

const second = (await run("bank", { action: "list" }, "second", "bank-b"))
  .rows[0].id;
await run(
  "bank",
  {
    action: "bankInfo",
    id: cashCase,
    request: second,
    kyc: "Matched",
    transaction: "demo-onward",
    note: "Reviewed",
  },
  "second",
  "bank-b",
);
await run(
  "bank",
  { ...payload, id: cashCase, request: second, token: "bank-b-hold" },
  "second",
  "bank-b",
);
await run(
  "bank",
  {
    action: "grievance",
    id: cashCase,
    request: second,
    note: "Synthetic contested hold",
  },
  "second",
  "bank-b",
);

const ownerView = (await run("victim", { action: "list" })).rows.find(
  (r) => r.id === cashCase,
);
assert.equal(ownerView.held, 1500000);
assert.equal(ownerView.cashExit, 1000000);
assert.equal(ownerView.restored, 0);

const tasks = (await run("supervisor", { action: "list" })).deadlines.filter(
  (t) => t.caseId === cashCase,
);
assert.ok(
  tasks.some(
    (t) => t.kind.startsWith("ATM withdrawal") && t.state === "escalated",
  ),
);
assert.ok(tasks.some((t) => t.kind.startsWith("Contested hold review")));

// 3. Full cash exit + missing ATM timestamp via Unresolved + partial downstream availability + subsequent official receipts
const fullCashCase = (
  await run("victim", {
    action: "create",
    description: "Full cash exit & subsequent official receipt",
    amount: 1000000,
    token: "receipt-full-cash",
  })
).id;
await run("victim", {
  action: "addReference",
  id: fullCashCase,
  kind: "NCRP acknowledgement",
  note: "31900000001234",
});
await run("investigator", {
  action: "refer",
  id: fullCashCase,
  bank: "bank-a",
  amount: 1000000,
  note: "cash-ref",
});
const cashReq = (await run("bank", { action: "list" }, "banker", "bank-a")).rows.find(
  (r) => r.caseId === fullCashCase,
).id;
await run(
  "bank",
  {
    action: "bankInfo",
    id: fullCashCase,
    request: cashReq,
    kyc: "Matched",
    transaction: "cash-txn",
    note: "Reviewed",
  },
  "banker",
  "bank-a",
);
await run(
  "bank",
  {
    action: "bankResponse",
    id: fullCashCase,
    request: cashReq,
    outcome: "Unresolved",
    amount: 400000,
    missingTimestamp: true,
    note: "ATM timestamp pending custodian journal",
    token: "unresolved-ts",
  },
  "banker",
  "bank-a",
);
await run(
  "bank",
  {
    action: "bankResponse",
    id: fullCashCase,
    request: cashReq,
    outcome: "ATM withdrawal",
    amount: 600000,
    terminal: "ATM-2",
    location: "Panjim",
    withdrawal: "WD-2",
    dispensedAt: "2026-12-11T10:15:00+05:30",
    note: "Remaining cash dispensed",
    token: "full-cash-rest",
  },
  "banker",
  "bank-a",
);
const fullCashView = (await run("victim", { action: "list" })).rows.find(
  (r) => r.id === fullCashCase,
);
assert.equal(fullCashView.held, 0);
assert.equal(fullCashView.cashExit, 600000);
assert.equal(fullCashView.references[0].provenance, "user-entered");

// Partial downstream availability: 10,000 forwarded -> bank-b holds 6,000 and marks 4,000 Unavailable
const partialCase = (
  await run("victim", {
    action: "create",
    description: "Partial downstream availability",
    amount: 1000000,
    token: "receipt-partial",
  })
).id;
await run("investigator", {
  action: "refer",
  id: partialCase,
  bank: "bank-a",
  amount: 1000000,
  note: "partial-ref",
});
const pReq1 = (await run("bank", { action: "list" }, "banker", "bank-a")).rows.find(
  (r) => r.caseId === partialCase,
).id;
await run(
  "bank",
  {
    action: "bankInfo",
    id: partialCase,
    request: pReq1,
    kyc: "Matched",
    transaction: "p-txn-1",
    note: "Matched",
  },
  "banker",
  "bank-a",
);
await run(
  "bank",
  {
    action: "bankResponse",
    id: partialCase,
    request: pReq1,
    outcome: "Forwarded",
    nextBank: "bank-b",
    onwardReference: "hop-partial",
    amount: 1000000,
    note: "Forwarded full amount",
    token: "p-fwd",
  },
  "banker",
  "bank-a",
);
const pReq2 = (await run("bank", { action: "list" }, "second", "bank-b")).rows.find(
  (r) => r.caseId === partialCase,
).id;
await run(
  "bank",
  {
    action: "bankInfo",
    id: partialCase,
    request: pReq2,
    kyc: "Matched",
    transaction: "p-txn-2",
    note: "Matched downstream",
  },
  "second",
  "bank-b",
);
await run(
  "bank",
  {
    action: "bankResponse",
    id: partialCase,
    request: pReq2,
    outcome: "Held",
    amount: 600000,
    note: "Partial hold",
    token: "p-hold",
  },
  "second",
  "bank-b",
);
await run(
  "bank",
  {
    action: "bankResponse",
    id: partialCase,
    request: pReq2,
    outcome: "Unavailable",
    amount: 400000,
    note: "Balance unavailable",
    token: "p-unavail",
  },
  "second",
  "bank-b",
);
const pView = (await run("victim", { action: "list" })).rows.find(
  (r) => r.id === partialCase,
);
assert.equal(pView.held, 600000);

// 4. Campaign grouping, weak signal rejection, 3-case campaign room, exclude & undo, and local-station routing
const imported = {
  action: "import",
  ack: "20000000000001",
  description: "Synthetic imported case",
  identifier: "payee@example",
  amount: 500000,
};
const importedId = (await run("investigator", imported)).id;
assert.equal((await run("investigator", imported)).id, importedId);

const thirdVilla = (
  await run("victim", {
    action: "create",
    description: "Third corroborated villa case",
    identifier: "payee@example",
    amount: 450000,
    token: "receipt-3",
  }, "victim-3")
).id;

// Weak listing-name signal cannot be linked
const weakCase = (
  await run("victim", {
    action: "create",
    description: "Booked Calangute Beach Villa",
    identifier: "Calangute Beach Villa",
    weakSignal: true,
    amount: 300000,
    token: "receipt-weak",
  }, "victim-weak")
).id;
await assert.rejects(
  run("investigator", {
    action: "linkGroup",
    id: importedId,
    members: [weakCase],
    note: "Should reject weak listing name",
  }),
);

// Corroborated 3-case campaign opens room, then exclude/undo
await run("investigator", {
  action: "linkGroup",
  id: importedId,
  members: [id, thirdVilla],
  note: "Reviewed corroborated payee",
});
const room = await run("investigator", { action: "room", id: importedId });
assert.equal(room.cases.length, 3);
await run("investigator", {
  action: "excludeCampaign",
  id: thirdVilla,
  note: "Separate beneficiary review",
});
await run("investigator", {
  action: "undoCampaign",
  id: importedId,
  note: "Undo campaign for re-triage",
});

// 5. ₹50,000 boundary, competing claims (multi-victim), §106 seizure, dual-control exception, and RBI effective dates
const boundaryCase = (
  await run("victim", {
    action: "create",
    description: "Boundary ₹50,000 test",
    amount: 5000000,
    bankName: "bank-a",
    transactionRef: "UTR-50K",
    token: "receipt-50k",
  })
).id;
await run("investigator", {
  action: "seizure106",
  id: boundaryCase,
  note: "SEIZE-106-1",
});
await run("investigator", {
  action: "refer",
  id: boundaryCase,
  bank: "bank-a",
  amount: 5000000,
  note: "ref-50k",
});
const bReq = (await run("bank", { action: "list" }, "banker", "bank-a")).rows.find(
  (r) => r.caseId === boundaryCase,
).id;
await run("bank", { action: "bankInfo", id: boundaryCase, request: bReq, kyc: "Matched", transaction: "t-50k", note: "ok" }, "banker", "bank-a");
await run("bank", { action: "bankResponse", id: boundaryCase, request: bReq, outcome: "Held", amount: 5000000, note: "Held 50k", token: "h-50k" }, "banker", "bank-a");
const rec50k = await run("investigator", { action: "recovery", id: boundaryCase });
assert.equal(rec50k.eligibleInterim, false);
assert.match(rec50k.route, /Manual route selection/);

// Below ₹50,000 single victim -> eligibleInterim: true
const recPartial = await run("investigator", { action: "recovery", id: partialCase });
assert.equal(recPartial.eligibleInterim, true);
assert.ok(recPartial.interimCustodyPacket);

// Competing claim from second victim on UTR-50K flips to multiple claimants
await run(
  "victim",
  {
    action: "create",
    description: "Competing claim on same transfer",
    amount: 5000000,
    bankName: "bank-a",
    transactionRef: "UTR-50K",
    token: "receipt-competing",
  },
  "victim-competing",
);
const rec50kMulti = await run("investigator", { action: "recovery", id: boundaryCase });
assert.equal(rec50kMulti.singleVictim, false);

// Dual-control exception: requester cannot approve own exception
const ex = await run(
  "supervisor",
  {
    action: "requestException",
    id: partialCase,
    kind: "payout_destination_change",
    bankReverified: true,
    note: "Verified alternate account",
    token: "ex-1",
  },
  "sup-1",
);
await assert.rejects(
  run(
    "supervisor",
    {
      action: "approveException",
      id: partialCase,
      exceptionId: ex.exceptionId,
      note: "Self-approval blocked",
    },
    "sup-1",
  ),
);
await run(
  "supervisor",
  {
    action: "approveException",
    id: partialCase,
    exceptionId: ex.exceptionId,
    note: "Second supervisor approved",
  },
  "sup-2",
);
const pProof = await run("supervisor", {
  action: "evidence",
  id: partialCase,
  name: "auth.txt",
  content: Buffer.from("auth").toString("base64"),
});
const pHeldReq = (
  await run("bank", { action: "list" }, "second", "bank-b")
).rows.find((r) => r.caseId === partialCase && r.status === "Held").id;
await run("supervisor", {
  action: "restore",
  id: partialCase,
  request: pHeldReq,
  restorationType: "interim_custody",
  destinationChanged: true,
  exceptionId: ex.exceptionId,
  note: "Interim custody with dual approval",
  proof: pProof.note,
});

// RBI Nov 2026 bank-risk amendment date gating
await assert.rejects(
  run(
    "bank",
    {
      action: "bankRiskReview",
      accountRef: "ACCT-99",
      approvalRef: "APP-1",
      accountHolderNotice: "Notice",
      explanation: "Explanation",
      eddSummary: "EDD",
      reviewDate: "2027-01-15",
    },
    "banker",
    "bank-a",
  ),
);
await run(
  "bank",
  {
    action: "configureBankPolicy",
    effectiveDate: "2026-12-01",
    coverageConfirmed: true,
  },
  "banker",
  "bank-a",
);
const riskRev = await run(
  "bank",
  {
    action: "bankRiskReview",
    accountRef: "ACCT-99",
    approvalRef: "APP-1",
    accountHolderNotice: "Notice sent to holder",
    explanation: "Triggered under bank policy",
    eddSummary: "EDD completed",
    reviewDate: "2026-12-20",
  },
  "banker",
  "bank-a",
);
await run(
  "bank",
  {
    action: "bankRiskGrievance",
    reviewId: riskRev.reviewId,
    note: "Account holder submitted clarification",
  },
  "banker",
  "bank-a",
);

// RBI June 2026 small-value compensation date-gating (>= 2027-01-01) & provisional credit separation
await assert.rejects(
  run(
    "bank",
    {
      action: "payerBankComplaint",
      id: fullCashCase,
      request: cashReq,
      coercionType: "credentials_used",
      transactionDate: "2026-12-11",
      smallValueCompensationPaise: 50000,
    },
    "banker",
    "bank-a",
  ),
);
await run(
  "bank",
  {
    action: "payerBankComplaint",
    id: fullCashCase,
    request: cashReq,
    coercionType: "credentials_used",
    transactionDate: "2027-01-15",
    liabilityStatus: "Zero liability provisional credit",
    provisionalCreditPaise: 400000,
    smallValueCompensationPaise: 50000,
  },
  "banker",
  "bank-a",
);
const creditedView = (await run("victim", { action: "list" })).rows.find(
  (r) => r.id === fullCashCase,
);
assert.equal(creditedView.status, "Provisional bank credit");
assert.equal(creditedView.provisionalCredit, 400000);
assert.equal(creditedView.restored, 0);

// Victim suspicious message flag & operational metrics
await run("victim", {
  action: "flagSuspicious",
  id: fullCashCase,
  note: "Received fake QR refund link asking for PIN",
});
const opMetrics = await run("supervisor", { action: "operationalMetrics" });
assert.ok(opMetrics.syntheticCases >= 5);

// 6. User profile / email DB registration + real-time portalAction workflow & Groq/RAG/Neo4j
const registered = await registerUserProfile.run({
  auth: {
    uid: "google-uid-1",
    token: {
      email: "User@Example.com",
      name: "Test User",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    },
  },
  data: {},
});
assert.equal(registered.email, "user@example.com");
assert.equal(registered.provider, "google.com");

const runPortal = (data, uid = "victim", role = "victim") =>
  portalAction.run({
    auth: { uid, token: { email_verified: true, role, org: "goa-demo" } },
    data,
  });

await runPortal({ action: "ensureInstitutions" });
const createdPortal = await runPortal({
  action: "submitReport",
  victimName: "Aarav Naik",
  location: "Panaji, Goa",
  fraudType: "UPI Fraud",
  title: "Unauthorized UPI transfer",
  bankName: "HDFC Bank",
  utrReference: "UTR-REAL-01",
  suspectIdentifier: "fraud@okicici",
  reportedAmount: 25000,
});
assert.ok(createdPortal.id.startsWith("GT-"));
const evRes = await runPortal({
  action: "addEvidence",
  caseId: createdPortal.id,
  evidence: {
    id: "ev-real-1",
    fileName: "receipt.txt",
    fileSize: "1 KB",
    sha256: "pending",
    category: "UPI Receipt",
    note: "Uploaded receipt",
  },
  fileBase64: Buffer.from(
    "Payment Receipt\nUTR: UTR-REAL-01\nPayee UPI: fraud@okicici\nAmount: INR 25000\nBank: HDFC Bank\n",
    "utf8",
  ).toString("base64"),
});
assert.equal(evRes.evidence.ocrMethod, "utf8-text");
assert.ok(evRes.evidence.chunkCount >= 1);
assert.ok(evRes.evidence.extractedIdentifiers.includes("fraud@okicici"));

await runPortal({ action: "acknowledgeRequest", caseId: createdPortal.id });
await runPortal({
  action: "submitBankResponse",
  caseId: createdPortal.id,
  freezeOption: "Partial Fund Freeze Recorded",
  frozenAmount: 15000,
  lienReference: "LIEN-REAL-1",
});
const toggled = await runPortal({ action: "toggleInstitution", id: "inst-panaji" });
assert.equal(toggled.status, "Maintenance");

if (!process.env.GROQ_API_KEY) {
  await assert.rejects(
    analyzeFraudWithGroq.run({
      auth: { uid: "officer", token: { email_verified: true, role: "investigator", org: "goa-demo" } },
      data: { narrative: "Paid Rs 25000 to fraud@okicici", caseId: createdPortal.id },
    }),
    /GROQ_API_KEY/,
  );
} else {
  const groqRes = await analyzeFraudWithGroq.run({
    auth: { uid: "officer", token: { email_verified: true, role: "investigator", org: "goa-demo" } },
    data: {
      narrative: "Paid INR 25000 from HDFC Bank via UTR-REAL-01 to fraud@okicici, forwarded to SBI.",
      caseId: createdPortal.id,
    },
  });
  assert.ok(groqRes.summary.length > 0);
  const ragRes = await queryEvidenceRag.run({
    auth: { uid: "officer", token: { email_verified: true, role: "investigator", org: "goa-demo" } },
    data: { caseId: createdPortal.id, question: "Which UPI ID and UTR appear in the uploaded receipt?" },
  });
  assert.ok(ragRes.retrievedChunks >= 1);
  assert.ok(ragRes.answer.includes("fraud@okicici") || ragRes.citations.length >= 1);
}

if (process.env.NEO4J_URI) {
  const graph = await getNeo4jFraudGraph.run({
    auth: { uid: "officer", token: { email_verified: true, role: "investigator", org: "goa-demo" } },
    data: { caseId: createdPortal.id },
  });
  assert.equal(graph.connected, true);
  assert.ok(graph.stats.nodeCount >= 4);
  assert.ok(graph.stats.edgeCount >= 3);
  assert.ok(Array.isArray(graph.campaigns));

  const linked = await linkFraudCampaigns.run({
    auth: { uid: "officer", token: { email_verified: true, role: "investigator", org: "goa-demo" } },
    data: { syncFirst: false, withAiBrief: Boolean(process.env.GROQ_API_KEY) },
  });
  assert.equal(linked.connected, true);
  assert.ok(Array.isArray(linked.campaigns) && linked.campaigns.length >= 1);
  assert.ok(linked.campaigns[0].patternType.length > 0);
}

console.log(
  "All acceptance, security, boundary, RBI effective-date, and workflow tests passed.",
);
process.exit(0);
