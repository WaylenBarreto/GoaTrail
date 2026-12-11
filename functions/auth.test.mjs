import assert from "node:assert/strict";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!host?.startsWith("127.0.0.1:"))
  throw Error("Start the local Auth emulator.");
initializeApp({ projectId: "demo-goatrail" });
const email = "customer@example.test";
const link = new URL(
  await getAuth().generateSignInWithEmailLink(email, {
    url: "http://localhost:3000/intake",
    handleCodeInApp: true,
  }),
);
const signed = await fetch(
  "http://" +
    host +
    "/identitytoolkit.googleapis.com/v1/accounts:signInWithEmailLink?key=demo-key",
  {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, oobCode: link.searchParams.get("oobCode") }),
  },
).then((r) => r.json());
assert.ok(signed.idToken);
const url = "http://127.0.0.1:5001/demo-goatrail/us-central1/workspace";
const post = (data, authorized = true) =>
  fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(authorized ? { authorization: "Bearer " + signed.idToken } : {}),
    },
    body: JSON.stringify({ data }),
  });
assert.equal((await post({ action: "list" }, false)).status, 401);
const created = await post({
  action: "create",
  token: "http-demo",
  description: "Synthetic report",
  amount: 500,
});
assert.equal(created.status, 200, await created.text());
const rows = (await (await post({ action: "list" })).json()).result.rows;
assert.equal(rows.length, 1);
assert.equal(rows[0].amount, 500);
console.log("Email-link login and authenticated callable submission passed.");
