import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
const [email, role, org] = process.argv.slice(2);
if (!email || !["investigator", "bank", "supervisor"].includes(role) || !org)
  throw Error("Usage: node invite.mjs EMAIL ROLE ORG");
initializeApp({ projectId: process.env.GCLOUD_PROJECT });
const auth = getAuth();
let user;
try {
  user = await auth.getUserByEmail(email);
} catch (e) {
  if (e.code !== "auth/user-not-found") throw e;
  user = await auth.createUser({ email });
}
await auth.setCustomUserClaims(user.uid, { role, org });
console.log("Staff access provisioned. Sign in with the invited email.");
