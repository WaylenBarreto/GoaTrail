import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { existsSync } from "node:fs";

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
// shows selectable accounts instead of an empty IDP picker.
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

console.log("Initialized auth roles, Google test accounts, and institutions with zero dummy cases.");
process.exit(0);
