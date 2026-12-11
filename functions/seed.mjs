import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { existsSync } from "node:fs";
import { syncComplaintToNeo4j, closeNeo4jDriver } from "./neo4jGraph.js";
import { ingestDocumentForRag } from "./ragOcr.js";

if (existsSync(new URL("./.env", import.meta.url))) {
  process.loadEnvFile(new URL("./.env", import.meta.url));
}

if (
  !process.env.FIREBASE_AUTH_EMULATOR_HOST ||
  !process.env.FIRESTORE_EMULATOR_HOST ||
  process.env.GCLOUD_PROJECT !== "demo-goatrail"
)
  throw Error("Seed requires the demo-goatrail Auth and Firestore emulators.");

initializeApp({ projectId: "demo-goatrail" });
const auth = getAuth();
const db = getFirestore();

// Provision role claims for local emulator testing only; zero dummy complaints or evidence are inserted.
for (const [name, role, org] of [
  ["victim", "victim", ""],
  ["tourist", "victim", ""],
  ["officer", "investigator", "goa-demo"],
  ["supervisor", "supervisor", "goa-demo"],
  ["bank", "bank", "goa-bank"],
  ["second-bank", "bank", "second-bank"],
]) {
  const email = name + "@example.test";
  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (e) {
    if (e.code !== "auth/user-not-found") throw e;
    user = await auth.createUser({ email });
  }
  await auth.setCustomUserClaims(user.uid, { role, org });
  console.log(role, email, org);
}

// Pre-seed Google.com federated accounts in the Auth Emulator so Google OAuth
// immediately shows selectable accounts (instead of an empty IDP picker).
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
for (const [sub, email, displayName, role, org] of [
  ["google-sub-victim-1", "rohan.naik@gmail.com", "Rohan Naik", "victim", ""],
  ["google-sub-officer-1", "insp.kulkarni@gmail.com", "Insp. R. Kulkarni", "investigator", "goa-demo"],
  ["google-sub-bank-1", "s.deshmukh.bank@gmail.com", "S. Deshmukh", "bank", "goa-bank"],
]) {
  try {
    const idpRes = await fetch(
      `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-key`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postBody: `id_token=${encodeURIComponent(
            JSON.stringify({
              sub,
              email,
              email_verified: true,
              name: displayName,
              picture: "",
            }),
          )}&providerId=google.com`,
          requestUri: "http://127.0.0.1:3000",
          returnIdpCredential: true,
          returnSecureToken: true,
        }),
      },
    );
    if (idpRes.ok) {
      const idpData = await idpRes.json();
      if (idpData.localId) {
        await auth.setCustomUserClaims(idpData.localId, { role, org });
      }
      console.log("google.com", email, role);
    }
  } catch {
    // Non-fatal if emulator endpoint unavailable
  }
}

// Ensure institutional directory structure exists without dummy case files.
const portalInstitutions = db.collection("portalInstitutions");
if ((await portalInstitutions.limit(1).get()).empty) {
  const defaults = [
    {
      id: "inst-panaji",
      name: "Panaji Cyber Crime Police Station",
      lead: "North Goa District Lead · Insp. R. Kulkarni",
      protocol: "RBAC Enforced",
      status: "Active",
    },
    {
      id: "inst-margao",
      name: "Margao Cyber Crime Police Station",
      lead: "South Goa District Lead · Insp. P. Sawant",
      protocol: "RBAC Enforced",
      status: "Active",
    },
    {
      id: "inst-cells",
      name: "Mapusa & Vasco Rapid Response Cells",
      lead: "Sub-Divisional Cyber Units · Duty Officers",
      protocol: "TLS 1.3 Verified",
      status: "Active",
    },
    {
      id: "inst-banks",
      name: "HDFC, SBI, ICICI & Axis Nodal Desks",
      lead: "Goa Regional Lien & Recovery Desk · S. Deshmukh",
      protocol: "Core Banking Sync",
      status: "Active",
    },
  ];
  const batch = db.batch();
  for (const unit of defaults) {
    batch.set(portalInstitutions.doc(unit.id), unit);
  }
  await batch.commit();
}

// Seed connected money-mule complaints and OCR/RAG evidence into Firestore & Neo4j when empty.
const portalComplaints = db.collection("portalComplaints");
const portalBankLogs = db.collection("portalBankLogs");
if ((await portalComplaints.limit(1).get()).empty) {
  const victimUser = await auth.getUserByEmail("victim@example.test");
  const touristUser = await auth.getUserByEmail("tourist@example.test");
  const now = Date.now();

  const initialComplaints = [
    {
      id: "GT-2026-401",
      ownerUid: victimUser.uid,
      createdAtMs: now - 3600_000 * 6,
      victimName: "Rohan Naik",
      location: "Calangute, North Goa",
      maskedPhone: "+91 ••••••2104",
      fraudType: "Holiday Villa Booking Scam",
      title: "Fake North Goa Luxury Villa Deposit",
      assignedStation: "Panaji Cyber Crime Police Station",
      stationShort: "Panaji PS",
      investigatorName: "Insp. R. Kulkarni",
      priority: "High",
      bankName: "HDFC Bank",
      bankShort: "HDFC",
      maskedAccount: "HDFC XXXX-4821",
      utrReference: "UTR419082341101",
      inboundChannel: "UPI Collect",
      suspectIdentifier: "villa.booking@okicici",
      outboundHop: "SBI Account XXXX-9012 (Mule Hop 1)",
      reportedAmount: 95000,
      frozenAmount: 95000,
      recoveredAmount: 0,
      statusLabel: "Lien Active · Trace Confirmed",
      statusPrimaryBadge: "Frozen",
      lastUpdated: "14 mins ago",
      bankRequestId: "BNK-9401",
      bankRequestTimestamp: "11 Dec, 11:20 IST",
      freezeStatus: "Lien Active",
      freezeFormOption: "Placed Full Hold",
      lienReference: "LIEN-HDFC-88210",
      acknowledged: true,
      timeline: [
        {
          id: "tl-401-1",
          step: "Complaint Registered & UTR Locked",
          detail: "UPI transfer ₹95,000 logged by Calangute unit.",
          timestamp: "11 Dec, 10:42 IST",
          status: "completed",
        },
        {
          id: "tl-401-2",
          step: "Bank Freeze Notice Issued",
          detail: "HDFC Nodal Desk placed temporary debit freeze on XXXX-4821.",
          timestamp: "11 Dec, 11:20 IST",
          status: "completed",
        },
      ],
      evidence: [],
      updates: [
        {
          id: "upd-401-1",
          timestamp: "11 Dec, 11:22 IST",
          message: "Nodal desk confirmed ₹95,000 hold under LIEN-HDFC-88210.",
          author: "HDFC Nodal Desk",
          authorRole: "bank",
        },
      ],
    },
    {
      id: "GT-2026-402",
      ownerUid: touristUser.uid,
      createdAtMs: now - 3600_000 * 5,
      victimName: "Meera Deshpande",
      location: "Anjuna, North Goa",
      maskedPhone: "+91 ••••••7743",
      fraudType: "Holiday Villa Booking Scam",
      title: "Duplicate Beach Resort UPI Deposit",
      assignedStation: "Panaji Cyber Crime Police Station",
      stationShort: "Panaji PS",
      investigatorName: "Insp. R. Kulkarni",
      priority: "High",
      bankName: "SBI Bank",
      bankShort: "SBI",
      maskedAccount: "SBI XXXX-9012",
      utrReference: "UTR419082341205",
      inboundChannel: "UPI Intent",
      suspectIdentifier: "villa.booking@okicici",
      outboundHop: "ICICI Account XXXX-3349 (Mule Hop 2)",
      reportedAmount: 68500,
      frozenAmount: 42000,
      recoveredAmount: 0,
      statusLabel: "Partial Lien · Escalated",
      statusPrimaryBadge: "In Trace",
      lastUpdated: "28 mins ago",
      bankRequestId: "BNK-9402",
      bankRequestTimestamp: "11 Dec, 12:05 IST",
      freezeStatus: "Partial Lien",
      freezeFormOption: "Placed Partial Hold",
      lienReference: "LIEN-SBI-77412",
      acknowledged: true,
      timeline: [
        {
          id: "tl-402-1",
          step: "Shared Beneficiary Handle Linked",
          detail: "Linked to GT-2026-401 via villa.booking@okicici.",
          timestamp: "11 Dec, 11:55 IST",
          status: "completed",
        },
      ],
      evidence: [],
      updates: [
        {
          id: "upd-402-1",
          timestamp: "11 Dec, 12:15 IST",
          message: "Remaining ₹26,500 swept onward to ICICI XXXX-3349.",
          author: "SBI Nodal Desk",
          authorRole: "bank",
        },
      ],
    },
    {
      id: "GT-2026-403",
      ownerUid: victimUser.uid,
      createdAtMs: now - 3600_000 * 4,
      victimName: "Siddharth Kamat",
      location: "Margao, South Goa",
      maskedPhone: "+91 ••••••5591",
      fraudType: "Fake KYC & Bank Support Call",
      title: "Impersonated Card Limit Refund Link",
      assignedStation: "Margao Cyber Crime Police Station",
      stationShort: "Margao PS",
      investigatorName: "Insp. P. Sawant",
      priority: "High",
      bankName: "ICICI Bank",
      bankShort: "ICICI",
      maskedAccount: "ICICI XXXX-3349",
      utrReference: "UTR419082341319",
      inboundChannel: "IMPS Transfer",
      suspectIdentifier: "fast.refund@ybl",
      outboundHop: "Axis Account XXXX-7715 (Cashout Node)",
      reportedAmount: 54000,
      frozenAmount: 0,
      recoveredAmount: 0,
      statusLabel: "Funds Moved · Trail Active",
      statusPrimaryBadge: "Escalated",
      lastUpdated: "41 mins ago",
      bankRequestId: "BNK-9403",
      bankRequestTimestamp: "11 Dec, 13:10 IST",
      freezeStatus: "Pending",
      freezeFormOption: "Funds Already Moved",
      lienReference: "",
      acknowledged: false,
      timeline: [
        {
          id: "tl-403-1",
          step: "Complaint Filed by South Goa Resident",
          detail: "IMPS debit ₹54,000 traced to ICICI mule pool.",
          timestamp: "11 Dec, 12:50 IST",
          status: "completed",
        },
      ],
      evidence: [],
      updates: [],
    },
    {
      id: "GT-2026-404",
      ownerUid: touristUser.uid,
      createdAtMs: now - 3600_000 * 3,
      victimName: "Ananya Iyer",
      location: "Panaji, North Goa",
      maskedPhone: "+91 ••••••3018",
      fraudType: "Part-Time Task & Prepaid Scam",
      title: "Telegram Hotel Review Prepaid Task",
      assignedStation: "Panaji Cyber Crime Police Station",
      stationShort: "Panaji PS",
      investigatorName: "Insp. R. Kulkarni",
      priority: "Medium",
      bankName: "AXIS Bank",
      bankShort: "AXIS",
      maskedAccount: "AXIS XXXX-7715",
      utrReference: "UTR419082341442",
      inboundChannel: "UPI QR Pay",
      suspectIdentifier: "fast.refund@ybl",
      outboundHop: "HDFC Account XXXX-4821 (Circular Hop)",
      reportedAmount: 31500,
      frozenAmount: 31500,
      recoveredAmount: 15000,
      statusLabel: "Partial Refund Approved",
      statusPrimaryBadge: "Frozen",
      lastUpdated: "1 hr ago",
      bankRequestId: "BNK-9404",
      bankRequestTimestamp: "11 Dec, 14:00 IST",
      freezeStatus: "Lien Active",
      freezeFormOption: "Placed Full Hold",
      lienReference: "LIEN-AXIS-31904",
      acknowledged: true,
      timeline: [
        {
          id: "tl-404-1",
          step: "Circular Mule Overlap Detected",
          detail: "Shares fast.refund@ybl with GT-2026-403.",
          timestamp: "11 Dec, 13:48 IST",
          status: "completed",
        },
      ],
      evidence: [],
      updates: [],
    },
    {
      id: "GT-2026-405",
      ownerUid: victimUser.uid,
      createdAtMs: now - 3600_000 * 2,
      victimName: "Vikram Verlekar",
      location: "Mapusa, North Goa",
      maskedPhone: "+91 ••••••8420",
      fraudType: "Vehicle Rental Deposit Fraud",
      title: "Two-Wheeler Fleet Security Deposit",
      assignedStation: "Mapusa & Vasco Rapid Response Cells",
      stationShort: "Mapusa Cell",
      investigatorName: "Duty Officer A. Naik",
      priority: "Standard",
      bankName: "HDFC Bank",
      bankShort: "HDFC",
      maskedAccount: "HDFC XXXX-4821",
      utrReference: "UTR419082341560",
      inboundChannel: "UPI P2P",
      suspectIdentifier: "villa.booking@okicici",
      outboundHop: "SBI Account XXXX-9012 (Mule Hop 1)",
      reportedAmount: 18500,
      frozenAmount: 18500,
      recoveredAmount: 0,
      statusLabel: "Lien Active · Cluster Match",
      statusPrimaryBadge: "Frozen",
      lastUpdated: "1 hr ago",
      bankRequestId: "BNK-9405",
      bankRequestTimestamp: "11 Dec, 14:35 IST",
      freezeStatus: "Lien Active",
      freezeFormOption: "Placed Full Hold",
      lienReference: "LIEN-HDFC-88249",
      acknowledged: true,
      timeline: [],
      evidence: [],
      updates: [],
    },
    {
      id: "GT-2026-406",
      ownerUid: touristUser.uid,
      createdAtMs: now - 3600_000,
      victimName: "Neha Fernandes",
      location: "Vasco da Gama, South Goa",
      maskedPhone: "+91 ••••••6112",
      fraudType: "Fake Courier Customs Fee",
      title: "Airport Parcel Clearance UPI Demand",
      assignedStation: "Mapusa & Vasco Rapid Response Cells",
      stationShort: "Vasco Cell",
      investigatorName: "Insp. P. Sawant",
      priority: "Standard",
      bankName: "SBI Bank",
      bankShort: "SBI",
      maskedAccount: "SBI XXXX-9012",
      utrReference: "UTR419082341677",
      inboundChannel: "UPI Collect",
      suspectIdentifier: "+919822044112",
      outboundHop: "ICICI Account XXXX-3349 (Mule Hop 2)",
      reportedAmount: 12500,
      frozenAmount: 0,
      recoveredAmount: 0,
      statusLabel: "Awaiting Nodal Verification",
      statusPrimaryBadge: "Submitted",
      lastUpdated: "2 hrs ago",
      bankRequestId: "BNK-9406",
      bankRequestTimestamp: "11 Dec, 15:10 IST",
      freezeStatus: "Pending",
      freezeFormOption: "Under Verification",
      lienReference: "",
      acknowledged: false,
      timeline: [],
      evidence: [],
      updates: [],
    },
  ];

  // Attach indexed OCR/RAG receipt documents to primary cluster cases.
  const receipt401 = await ingestDocumentForRag({
    db,
    caseId: "GT-2026-401",
    fileName: "hdfc-upi-receipt-401.txt",
    category: "UPI Payment Receipt",
    note: "Victim screenshot text showing UPI transfer to villa.booking@okicici",
    uploadedAt: "11 Dec, 10:45 IST",
    bytes: Buffer.from(
      "UPI TRANSACTION RECEIPT\n" +
        "Case Reference: GT-2026-401\n" +
        "Remitter: Rohan Naik (Calangute)\n" +
        "Beneficiary VPA: villa.booking@okicici\n" +
        "UTR Number: UTR419082341101\n" +
        "Bank Account: HDFC XXXX-4821 -> Onward sweep SBI XXXX-9012\n" +
        "Amount Debited: INR 95,000.00\n" +
        "Remarks: Advance villa booking deposit Baga Beach",
      "utf8",
    ),
  });
  initialComplaints[0].evidence.push(receipt401.evidenceItem);

  const receipt403 = await ingestDocumentForRag({
    db,
    caseId: "GT-2026-403",
    fileName: "imps-bank-advice-403.txt",
    category: "Bank Statement Extract",
    note: "IMPS trace extract mentioning fast.refund@ybl and onward sweep to Axis XXXX-7715",
    uploadedAt: "11 Dec, 13:02 IST",
    bytes: Buffer.from(
      "IMPS OUTWARD TRACE ADVICE\n" +
        "Case Reference: GT-2026-403\n" +
        "Origin: Margao Branch IMPS Desk\n" +
        "Beneficiary Identifier: fast.refund@ybl\n" +
        "UTR Reference: UTR419082341319\n" +
        "Intermediary Pool: ICICI XXXX-3349 -> AXIS XXXX-7715\n" +
        "Transaction Value: INR 54,000.00",
      "utf8",
    ),
  });
  initialComplaints[2].evidence.push(receipt403.evidenceItem);

  const cBatch = db.batch();
  for (const item of initialComplaints) {
    cBatch.set(portalComplaints.doc(item.id), item);
  }
  const seedLogs = [
    {
      id: "log-401",
      createdAtMs: now - 3500_000,
      caseId: "GT-2026-401",
      bank: "HDFC Bank",
      action: "Placed Full Hold (₹95,000)",
      reference: "LIEN-HDFC-88210",
      timestamp: "11 Dec, 11:20 IST",
    },
    {
      id: "log-402",
      createdAtMs: now - 3000_000,
      caseId: "GT-2026-402",
      bank: "SBI Bank",
      action: "Placed Partial Hold (₹42,000)",
      reference: "LIEN-SBI-77412",
      timestamp: "11 Dec, 12:05 IST",
    },
    {
      id: "log-404",
      createdAtMs: now - 2500_000,
      caseId: "GT-2026-404",
      bank: "AXIS Bank",
      action: "Placed Full Hold (₹31,500)",
      reference: "LIEN-AXIS-31904",
      timestamp: "11 Dec, 14:00 IST",
    },
  ];
  for (const logItem of seedLogs) {
    cBatch.set(portalBankLogs.doc(logItem.id), logItem);
  }
  await cBatch.commit();

  for (const item of initialComplaints) {
    await syncComplaintToNeo4j(item);
  }
  console.log(`Seeded ${initialComplaints.length} linked money-mule cases in Firestore & Neo4j.`);
}

await closeNeo4jDriver();
console.log("Initialized auth roles, institutions, and money-mule network.");
process.exit(0);
