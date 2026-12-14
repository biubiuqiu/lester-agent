import test from "node:test";
import assert from "node:assert/strict";
import { authenticatedFetch, ensureSession, safeLoginReturn, SessionExpired } from "./auth-client";

test("login return accepts only local workspace, admin and preview routes", () => {
  for (const path of ["https://evil.test/app", "//evil.test/app", "/app/../../login", "/\\evil.test/app", "/docs", "/preview/nope", "/app\n"]) assert.equal(safeLoginReturn(path), "/app");
  const path = "/preview/11111111-1111-1111-1111-111111111111?path=hello%20world.html";
  assert.equal(safeLoginReturn(path), path);
  assert.equal(safeLoginReturn("/app/settings/profile"), "/app/settings/profile");
});
test("parallel expired requests share one renewal and replay only rejected handlers", async context => {
  let refreshes = 0, statuses = 0, writes = 0;
  context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/auth/session")) { statuses++; return Response.json({code:"access_required"}, {status:401}); }
    if (url.endsWith("/auth/refresh?phase=prepare")) return new Response(null, {status:202});
    if (url.endsWith("/auth/refresh?phase=confirm")) { refreshes++; await new Promise(resolve => setTimeout(resolve, 10)); return Response.json({ access_expires_at:new Date(Date.now()+7200000).toISOString(), refresh_expires_at:new Date(Date.now()+2592000000).toISOString() }); }
    writes++;
    return writes<=2 ? Response.json({code:"access_required"},{status:401}) : Response.json({ saved:true });
  });
  const results = await Promise.all([authenticatedFetch("/protected",{method:"POST",body:"data"}),authenticatedFetch("/protected",{method:"POST",body:"data"})]);
  assert.ok(results.every(result => result.ok));
  assert.equal(refreshes,1);assert.equal(statuses,1);assert.equal(writes,4);
});
test("ordinary domain 401 never retries a mutation or renews credentials", async context => {
  let calls=0;
  context.mock.method(globalThis,"fetch", async () => { calls++; return Response.json({error:"current password incorrect"},{status:401}); });
  assert.equal((await authenticatedFetch("/password",{method:"POST"})).status,401);
  assert.equal(calls,1);
});

function validSession() {
  return Response.json({ access_expires_at: new Date(Date.now() + 7200000).toISOString(), refresh_expires_at: new Date(Date.now() + 2592000000).toISOString() });
}
const expiredAccess = () => Response.json({ code: "access_required" }, { status: 401 });

test("lost confirmation rechecks shared cookies before doing another rotation", async context => {
  const requests: string[] = [];
  context.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const url = String(input).split("/auth/")[1];
    requests.push(url);
    assert.equal(init.credentials, "include");
    if (url === "session") return requests.length === 1 ? expiredAccess() : validSession();
    assert.equal(init.keepalive, true);
    if (url === "refresh?phase=prepare") return new Response(null, { status: 202 });
    throw new TypeError("connection closed after commit");
  });
  await ensureSession(true);
  assert.deepEqual(requests, ["session", "refresh?phase=prepare", "refresh?phase=confirm", "session"]);
});

test("without a received confirmation a fresh prepare can finish the pending rotation", async context => {
  let attempts = 0;
  context.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/session")) return expiredAccess();
    if (url.endsWith("phase=prepare")) return new Response(null, { status: 202 });
    if (++attempts === 1) throw new TypeError("connection lost");
    return validSession();
  });
  await ensureSession(true);
  assert.equal(attempts, 2);
});

test("a concurrent tab winning renewal requires no second confirmation", async context => {
  let statuses = 0, posts = 0;
  context.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/session")) return ++statuses === 1 ? expiredAccess() : validSession();
    posts++;
    return Response.json({ code: "refresh_in_progress" }, { status: 409 });
  });
  await ensureSession(true);
  assert.equal(posts, 1);
  assert.equal(statuses, 2);
});

test("only explicit refresh expiry ends the session and legacy API responses still work", async context => {
  let status = 503;
  context.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/session")) return expiredAccess();
    return status === 200 ? validSession() : Response.json({ code: status === 401 ? "refresh_expired" : "unavailable" }, { status });
  });
  await assert.rejects(ensureSession(true), error => !(error instanceof SessionExpired));
  status = 401;
  await assert.rejects(ensureSession(true), SessionExpired);
  status = 200;
  assert.ok((await ensureSession(true))?.access_expires_at);
});
