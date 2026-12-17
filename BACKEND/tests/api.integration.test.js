import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createApp } from "../src/createApp.js";
import { startTestDatabase } from "./helpers/testDb.js";
import { resetAllRateLimiters } from "../src/middleware/rateLimiter.js";
import User from "../src/models/user.model.js";
import ShortUrl from "../src/models/short_url.model.js";
import ClickEvent from "../src/models/click_event.model.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "integration-test-jwt-secret-key-1234";
process.env.CORS_ORIGINS = "http://localhost:5173";
process.env.RATE_LIMIT_AUTH_MAX = "15";
process.env.RATE_LIMIT_CREATE_MAX = "30";

let dbHandle;
let server;
let baseUrl;

const request = async (path, { method = "GET", body, cookie, headers = {} } = {}) => {
  const reqHeaders = { ...headers };
  if (body !== undefined) {
    reqHeaders["content-type"] = "application/json";
  }
  if (cookie) {
    reqHeaders.cookie = cookie;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  const setCookie = res.headers.get("set-cookie");
  const cookiePair = setCookie ? setCookie.split(";")[0] : null;
  return { status: res.status, headers: res.headers, text, json, cookie: cookiePair };
};

test.before(async () => {
  dbHandle = await startTestDatabase();
  const app = createApp();
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  process.env.APP_URL = baseUrl;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (dbHandle) {
    await dbHandle.stop();
  }
});

test.beforeEach(async () => {
  resetAllRateLimiters();
  await Promise.all([
    User.deleteMany({}),
    ShortUrl.deleteMany({}),
    ClickEvent.deleteMany({}),
  ]);
});

test("Health, readiness, metrics, security headers, and request correlation ID", async () => {
  const health = await request("/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.status, "ok");
  assert.ok(health.headers.get("x-request-id"));
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  assert.equal(health.headers.get("x-frame-options"), "DENY");
  assert.equal(health.headers.get("x-powered-by"), null);

  const ready = await request("/ready");
  assert.equal(ready.status, 200);
  assert.equal(ready.json.status, "ready");

  const metrics = await request("/metrics");
  assert.equal(metrics.status, 200);
  assert.ok(metrics.json.requests.total >= 2);
});

test("Anonymous URL creation, validation errors, and redirect tracking", async () => {
  // Invalid URLs rejected
  const badScheme = await request("/api/urls", {
    method: "POST",
    body: { url: "javascript:alert(1)" },
  });
  assert.equal(badScheme.status, 400);

  const ssrfAttempt = await request("/api/urls", {
    method: "POST",
    body: { url: "http://169.254.169.254/latest/meta-data/" },
  });
  assert.equal(ssrfAttempt.status, 400);

  // Anonymous custom alias requires login
  const anonAlias = await request("/api/urls", {
    method: "POST",
    body: { url: "https://example.com", customAlias: "portfolio" },
  });
  assert.equal(anonAlias.status, 401);

  // Valid anonymous URL creation (and legacy /api/create compatibility)
  const created = await request("/api/create", {
    method: "POST",
    body: { url: "https://example.com/docs" },
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.shortUrl, `${baseUrl}/${created.json.data.short_url}`);

  // HEAD request redirects without inflating clicks
  const headRes = await request(`/${created.json.data.short_url}`, { method: "HEAD" });
  assert.equal(headRes.status, 302);
  assert.equal(headRes.headers.get("location"), "https://example.com/docs");

  // GET request redirects and increments click count + analytics event
  const redirectRes = await request(`/${created.json.data.short_url}`, {
    headers: {
      referer: "https://github.com/Narayan03-t/URL_SHORTNER",
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36",
    },
  });
  assert.equal(redirectRes.status, 302);
  assert.equal(redirectRes.headers.get("location"), "https://example.com/docs");
  assert.match(redirectRes.headers.get("cache-control") || "", /no-store/);

  const saved = await ShortUrl.findOne({ short_url: created.json.data.short_url });
  assert.equal(saved.clicks, 1);
  assert.ok(saved.lastAccessedAt);

  const events = await ClickEvent.find({ shortUrlId: saved._id });
  assert.equal(events.length, 1);
  assert.equal(events[0].referrerDomain, "github.com");
  assert.equal(events[0].deviceType, "desktop");
  assert.equal(events[0].browser, "Chrome");
});

test("Short-code collision retry recovers transparently on duplicate generated code", async () => {
  await ShortUrl.create({
    full_url: "https://existing.example.com",
    short_url: "dupcode",
  });

  const { createShortUrlRecord } = await import("../src/services/short_url.service.js");
  let calls = 0;
  const created = await createShortUrlRecord({
    url: "https://new.example.com",
    codeGenerator: () => {
      calls += 1;
      return calls === 1 ? "dupcode" : "fresh99";
    },
  });

  assert.equal(calls, 2);
  assert.equal(created.short_url, "fresh99");
});

test("Auth lifecycle, custom aliases, concurrent alias conflicts, and ownership CRUD", async () => {
  const regA = await request("/api/auth/register", {
    method: "POST",
    body: { name: "Alice", email: "alice@example.com", password: "password123" },
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.json.user.email, "alice@example.com");
  assert.equal(regA.json.user.password, undefined);
  assert.ok(regA.cookie);

  // Duplicate registration -> 409
  const dupReg = await request("/api/auth/register", {
    method: "POST",
    body: { name: "Alice", email: "ALICE@example.com", password: "password123" },
  });
  assert.equal(dupReg.status, 409);

  // Wrong password -> 401
  const badLogin = await request("/api/auth/login", {
    method: "POST",
    body: { email: "alice@example.com", password: "wrongpassword" },
  });
  assert.equal(badLogin.status, 401);

  // Check alias availability
  const avail1 = await request("/api/urls/check-alias/portfolio");
  assert.equal(avail1.status, 200);
  assert.equal(avail1.json.available, true);

  const reserved = await request("/api/urls/check-alias/health");
  assert.equal(reserved.status, 200);
  assert.equal(reserved.json.available, false);

  // Concurrent custom alias creation: one succeeds (201), one conflicts (409)
  const [c1, c2] = await Promise.all([
    request("/api/urls", {
      method: "POST",
      cookie: regA.cookie,
      body: { url: "https://alice.dev", customAlias: "portfolio", title: "My Portfolio" },
    }),
    request("/api/urls", {
      method: "POST",
      cookie: regA.cookie,
      body: { url: "https://alice.dev/other", customAlias: "portfolio" },
    }),
  ]);
  const statuses = [c1.status, c2.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  const createdUrl = c1.status === 201 ? c1.json.data : c2.json.data;

  // Register User B and verify ownership protection
  const regB = await request("/api/auth/register", {
    method: "POST",
    body: { name: "Bob", email: "bob@example.com", password: "password123" },
  });
  assert.equal(regB.status, 201);

  const forbiddenPatch = await request(`/api/urls/${createdUrl._id}`, {
    method: "PATCH",
    cookie: regB.cookie,
    body: { title: "Hijacked" },
  });
  assert.equal(forbiddenPatch.status, 403);

  const forbiddenDelete = await request(`/api/urls/${createdUrl._id}`, {
    method: "DELETE",
    cookie: regB.cookie,
  });
  assert.equal(forbiddenDelete.status, 403);

  // Owner updates title, disables link -> redirect returns 410, re-enables -> 302
  const updated = await request(`/api/urls/${createdUrl._id}`, {
    method: "PATCH",
    cookie: regA.cookie,
    body: { title: "Updated Portfolio", isActive: false },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.data.isActive, false);

  const disabledRedirect = await request("/portfolio");
  assert.equal(disabledRedirect.status, 410);

  await request(`/api/urls/${createdUrl._id}`, {
    method: "PATCH",
    cookie: regA.cookie,
    body: { isActive: true },
  });
  const activeRedirect = await request("/portfolio");
  assert.equal(activeRedirect.status, 302);

  // Pagination, search, and analytics
  const list = await request("/api/urls?search=portfolio&status=active&page=1&limit=5", {
    cookie: regA.cookie,
  });
  assert.equal(list.status, 200);
  assert.equal(list.json.urls.length, 1);
  assert.equal(list.json.summary.totalUrls, 1);

  const analytics = await request(`/api/urls/${createdUrl._id}/analytics?days=7`, {
    cookie: regA.cookie,
  });
  assert.equal(analytics.status, 200);
  assert.equal(analytics.json.clicksByDay.length, 7);

  const overview = await request("/api/analytics/overview?days=7", {
    cookie: regA.cookie,
  });
  assert.equal(overview.status, 200);
  assert.equal(overview.json.summary.totalClicks, 1);

  // Delete and verify 404
  const del = await request(`/api/urls/${createdUrl._id}`, {
    method: "DELETE",
    cookie: regA.cookie,
  });
  assert.equal(del.status, 200);

  const missingAfterDelete = await request("/portfolio");
  assert.equal(missingAfterDelete.status, 404);

  // Logout clears cookie
  const logout = await request("/api/auth/logout", { method: "POST", cookie: regA.cookie });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie") || "", /accessToken=;/);
});

test("Expired URLs return 410 Gone and HTML clients receive friendly error page", async () => {
  const pastDoc = await ShortUrl.create({
    full_url: "https://example.com/expired",
    short_url: "oldlink1",
    expiresAt: new Date(Date.now() - 60_000),
  });
  assert.ok(pastDoc._id);

  const apiRes = await request("/oldlink1");
  assert.equal(apiRes.status, 410);
  assert.equal(apiRes.json.code, "SHORT_URL_EXPIRED");

  const htmlRes = await request("/oldlink1", { headers: { accept: "text/html" } });
  assert.equal(htmlRes.status, 410);
  assert.match(htmlRes.text, /Link Unavailable/);
});

test("Rate limiting enforces 429 on repeated auth attempts and malformed JSON returns 400", async () => {
  const malformed = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{invalid-json",
  });
  assert.equal(malformed.status, 400);

  let lastStatus = 0;
  for (let i = 0; i < 16; i += 1) {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: { email: "nobody@example.com", password: "wrong" },
    });
    lastStatus = res.status;
  }
  assert.equal(lastStatus, 429);
});

test("Readiness endpoint reports 503 when MongoDB connection is unavailable", async () => {
  await mongoose.disconnect();
  const ready = await request("/ready");
  assert.equal(ready.status, 503);
  assert.equal(ready.json.status, "not_ready");

  // Reconnect for clean teardown
  await mongoose.connect(dbHandle.uri);
});
