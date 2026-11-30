#!/usr/bin/env node
// Read-only inventory. Run in an approved Node environment with Google ADC.
// Never print document content, user identifiers, password hashes or credentials.
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

const args = new Set(process.argv.slice(2));
const allowed = new Set(["--execute-read-only", "--include-auth-counts"]);
for (const arg of args) if (!allowed.has(arg)) throw new Error("Unknown option: " + arg);
const projectId = process.env.LANDBD_MIGRATION_SOURCE_PROJECT;
if (!args.has("--execute-read-only")) {
  console.log(JSON.stringify({ mode: "plan", required: ["LANDBD_MIGRATION_SOURCE_PROJECT", "Google Application Default Credentials", "--execute-read-only"], optional: "--include-auth-counts", writes: false }, null, 2));
  process.exit(0);
}
if (!projectId || projectId !== "smart-khotiyan") throw new Error("Expected explicit LandBD source project smart-khotiyan");
const app = initializeApp({ projectId, credential: applicationDefault() });
const db = getFirestore(app);
const roots = await db.listCollections();
const collections = [];
for (const root of roots.sort((a, b) => a.id.localeCompare(b.id))) {
  const snap = await root.count().get();
  collections.push({ collection: root.id, rootDocumentCount: snap.data().count });
}
const report = { sourceProject: projectId, observedAt: new Date().toISOString(), collections, scope: "Root collections only; nested collections require a separate recursive inventory. Counts are not a consistent snapshot.", writes: false };
if (args.has("--include-auth-counts")) {
  let total = 0, disabled = 0, emailVerified = 0, pageToken;
  const providerCounts = new Map();
  do {
    const page = await getAuth(app).listUsers(1000, pageToken);
    for (const user of page.users) {
      total++;
      if (user.disabled) disabled++;
      if (user.emailVerified) emailVerified++;
      for (const provider of new Set(user.providerData.map(p => p.providerId))) {
        providerCounts.set(provider, (providerCounts.get(provider) ?? 0) + 1);
      }
    }
    pageToken = page.pageToken;
  } while (pageToken);
  report.auth = { total, disabled, emailVerified, providerCounts: Object.fromEntries(providerCounts) };
}
console.log(JSON.stringify(report, null, 2));
