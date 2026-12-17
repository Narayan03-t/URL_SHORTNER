import test from "node:test";
import assert from "node:assert/strict";
import {
  extractReferrerDomain,
  parseUserAgent,
  validateCustomAlias,
  validateExpiresAt,
  validateLoginInput,
  validateRegisterInput,
  validateTargetUrl,
} from "../src/utils/validators.js";

test("validateTargetUrl accepts valid http and https URLs", () => {
  assert.equal(validateTargetUrl("https://example.com/path?q=1"), "https://example.com/path?q=1");
  assert.equal(validateTargetUrl("  http://docs.nodejs.org/api  "), "http://docs.nodejs.org/api");
});

test("validateTargetUrl rejects unsafe schemes, credentials, and private/SSRF targets", () => {
  const invalidUrls = [
    "",
    "not-a-url",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "ftp://example.com/file",
    "https://user:pass@example.com",
    "http://127.0.0.1:3000/admin",
    "http://localhost:5000/health",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1/internal",
    "http://192.168.1.1/",
    `https://example.com/${"a".repeat(2050)}`,
  ];

  for (const url of invalidUrls) {
    assert.throws(() => validateTargetUrl(url), { statusCode: 400 }, `Expected 400 for ${url}`);
  }
});

test("validateTargetUrl rejects self-redirect loop to APP_URL", () => {
  const prev = process.env.APP_URL;
  process.env.APP_URL = "https://sho.rt";
  try {
    assert.throws(() => validateTargetUrl("https://sho.rt/abc"), { code: "SELF_REDIRECT" });
  } finally {
    if (prev === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prev;
  }
});

test("validateCustomAlias validates length, charset, and reserved words", () => {
  assert.deepEqual(validateCustomAlias("My-Portfolio_1"), {
    valid: true,
    alias: "my-portfolio_1",
  });

  assert.equal(validateCustomAlias("ab").valid, false);
  assert.equal(validateCustomAlias("a".repeat(41)).valid, false);
  assert.equal(validateCustomAlias("-invalid").valid, false);
  assert.equal(validateCustomAlias("bad--slug").valid, false);
  assert.equal(validateCustomAlias("bad space").valid, false);
  assert.equal(validateCustomAlias("api").valid, false);
  assert.equal(validateCustomAlias("Dashboard").valid, false);
  assert.equal(validateCustomAlias("health").valid, false);
});

test("validateExpiresAt accepts future dates and rejects past or invalid dates", () => {
  assert.equal(validateExpiresAt(null), null);
  assert.equal(validateExpiresAt(""), null);

  const future = new Date(Date.now() + 60_000).toISOString();
  const parsed = validateExpiresAt(future);
  assert.ok(parsed instanceof Date);

  assert.throws(() => validateExpiresAt("not-a-date"), { code: "INVALID_EXPIRATION" });
  assert.throws(
    () => validateExpiresAt(new Date(Date.now() - 60_000).toISOString()),
    { code: "INVALID_EXPIRATION" }
  );
});

test("validateRegisterInput and validateLoginInput normalize and validate inputs", () => {
  const reg = validateRegisterInput({
    name: "  Jane Doe  ",
    email: "  JANE@Example.COM ",
    password: "password123",
  });
  assert.deepEqual(reg, {
    name: "Jane Doe",
    email: "jane@example.com",
    password: "password123",
  });

  assert.throws(() => validateRegisterInput({ name: "A", email: "bad", password: "123" }), {
    statusCode: 400,
  });

  const login = validateLoginInput({ email: "JANE@Example.COM", password: "secret" });
  assert.deepEqual(login, { email: "jane@example.com", password: "secret" });
});

test("extractReferrerDomain and parseUserAgent summarize client metadata safely", () => {
  assert.equal(extractReferrerDomain(""), "Direct");
  assert.equal(extractReferrerDomain("https://github.com/user/repo?token=secret"), "github.com");
  assert.equal(extractReferrerDomain("not-valid"), "Direct");

  assert.deepEqual(
    parseUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36"
    ),
    { deviceType: "desktop", browser: "Chrome", os: "Windows" }
  );

  assert.deepEqual(
    parseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1"),
    { deviceType: "mobile", browser: "Safari", os: "iOS" }
  );

  assert.deepEqual(parseUserAgent("curl/8.4.0"), {
    deviceType: "bot",
    browser: "Bot/CLI",
    os: "Other",
  });
});
