import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'demo-goatrail',
  firestore: {rules: await readFile('firestore.rules', 'utf8')}
});
try {
  const ref = (uid, verified = true) => doc(env.authenticatedContext(uid, {email_verified: verified}).firestore(), 'victims/a/reports/test');
  const report = {amountPaise: 2500, description: 'Synthetic claim', status: 'Reported', createdAt: serverTimestamp()};
  await assertFails(setDoc(ref('a', false), report));
  await assertFails(setDoc(ref('b'), report));
  await assertFails(setDoc(ref('a'), {...report, status: 'Restored'}));
  await assertSucceeds(setDoc(ref('a'), report));
  await assertSucceeds(getDoc(ref('a')));
  await assertFails(getDoc(ref('b')));
  await assertFails(updateDoc(ref('a'), {status: 'Restored'}));

  const unauthComplaint = doc(env.unauthenticatedContext().firestore(), 'portalComplaints/c1');
  const unverifiedComplaint = doc(env.authenticatedContext('a', {email_verified: false}).firestore(), 'portalComplaints/c1');
  const verifiedComplaint = doc(env.authenticatedContext('a', {email_verified: true}).firestore(), 'portalComplaints/c1');
  await assertFails(getDoc(unauthComplaint));
  await assertFails(getDoc(unverifiedComplaint));
  await assertFails(setDoc(verifiedComplaint, {id: 'c1'}));
  await assertSucceeds(getDoc(verifiedComplaint));

  const unauthUser = doc(env.unauthenticatedContext().firestore(), 'users/u1');
  const verifiedUser = doc(env.authenticatedContext('u1', {email_verified: true}).firestore(), 'users/u1');
  await assertFails(getDoc(unauthUser));
  await assertFails(setDoc(verifiedUser, {email: 'u1@example.com'}));
  await assertSucceeds(getDoc(verifiedUser));

  const unauthCamp = doc(env.unauthenticatedContext().firestore(), 'portalCampaigns/c1');
  const verifiedCamp = doc(env.authenticatedContext('u1', {email_verified: true}).firestore(), 'portalCampaigns/c1');
  await assertFails(getDoc(unauthCamp));
  await assertFails(setDoc(verifiedCamp, {id: 'c1'}));
  await assertSucceeds(getDoc(verifiedCamp));
} finally {
  await env.cleanup();
}
