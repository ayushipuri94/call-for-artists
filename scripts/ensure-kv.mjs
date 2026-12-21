// Find (or create) the KV namespace for signups and write its id into apps/proxy/wrangler.toml.
// Runs in CI with CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID set.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const TITLE = "art-calls-subscribers";
const wrangler = (...args) => execFileSync("pnpm", ["exec", "wrangler", ...args], { encoding: "utf8" });
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;

const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces?per_page=100`, {
  headers: { authorization: `Bearer ${token}` },
});
const body = await res.json();
if (!body.success) throw new Error(`Listing KV namespaces failed: ${JSON.stringify(body.errors)}`);
let id = body.result.find((n) => n.title === TITLE)?.id;
if (!id) {
  const out = wrangler("kv", "namespace", "create", TITLE);
  id = out.match(/[0-9a-f]{32}/)?.[0];
  if (!id) throw new Error(`Couldn't read the new namespace id from:\n${out}`);
  console.log(`Created KV namespace ${TITLE}`);
}
const toml = "apps/proxy/wrangler.toml";
writeFileSync(toml, readFileSync(toml, "utf8").replace("__SUBSCRIBERS_KV_ID__", id));
console.log(`Signups KV: ${TITLE} (${id})`);
