import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import authReducer, { login, logout } from "../src/store/slice/authSlice.js";
import {
  computeExpirationIso,
  formatDateTimeLocal,
  formatRelativeExpiry,
  getUrlStatus,
  isExpiringSoon,
  toLocalDateTimeInputValue,
  validateAliasInput,
  validateUrlInput,
} from "../src/utils/urlHelpers.js";
import LoginForm from "../src/components/LoginForm.jsx";
import RegisterForm from "../src/components/RegisterForm.jsx";
import UrlForm from "../src/components/UrlForm.jsx";
import Navbar from "../src/components/NavBar.jsx";
import DashboardKpis from "../src/components/DashboardKpis.jsx";
import UserUrl from "../src/components/UserUrl.jsx";
import AnalyticsPanel from "../src/components/AnalyticsPanel.jsx";

const renderWithProviders = (node, preloadedAuth) => {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: preloadedAuth ? { auth: preloadedAuth } : undefined,
  });
  const qc = new QueryClient();
  return renderToStaticMarkup(
    <Provider store={store}>
      <QueryClientProvider client={qc}>{node}</QueryClientProvider>
    </Provider>
  );
};

test("validateUrlInput accepts valid URLs and rejects unsafe or malformed ones", () => {
  assert.equal(validateUrlInput("https://github.com/Narayan03-t").valid, true);
  assert.equal(validateUrlInput("").valid, false);
  assert.equal(validateUrlInput("javascript:alert(1)").valid, false);
  assert.equal(validateUrlInput("ftp://example.com").valid, false);
  assert.equal(validateUrlInput("not a url").valid, false);
});

test("validateAliasInput enforces length, charset, and reserved words", () => {
  assert.deepEqual(validateAliasInput("  My-Alias "), { valid: true, alias: "my-alias" });
  assert.equal(validateAliasInput("").valid, true);
  assert.equal(validateAliasInput("ab").valid, false);
  assert.equal(validateAliasInput("bad--alias").valid, false);
  assert.equal(validateAliasInput("dashboard").valid, false);
  assert.equal(validateAliasInput("api").valid, false);
});

test("getUrlStatus, isExpiringSoon, and timezone helpers work accurately", () => {
  assert.deepEqual(getUrlStatus({ isActive: false }), { label: "Disabled", tone: "slate" });
  assert.deepEqual(
    getUrlStatus({ isActive: true, expiresAt: new Date(Date.now() - 1000).toISOString() }),
    { label: "Expired", tone: "rose" }
  );
  assert.deepEqual(getUrlStatus({ isActive: true, expiresAt: null }), {
    label: "Active",
    tone: "emerald",
  });

  const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const inTwentyDays = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
  assert.deepEqual(getUrlStatus({ isActive: true, expiresAt: inThreeDays }), {
    label: "Expiring soon",
    tone: "amber",
  });
  assert.deepEqual(getUrlStatus({ isActive: true, expiresAt: inTwentyDays }), {
    label: "Active",
    tone: "emerald",
  });
  assert.equal(computeExpirationIso("never"), null);
  assert.ok(computeExpirationIso("24h"));
  assert.equal(isExpiringSoon(inThreeDays, 7), true);
  assert.equal(isExpiringSoon(inTwentyDays, 7), false);
  assert.match(formatRelativeExpiry(inThreeDays), /^in \d+[hd]$/);

  // Verify local datetime formatting round-trips without UTC offset shift
  const localSample = new Date(2026, 11, 25, 14, 30, 0);
  const inputVal = toLocalDateTimeInputValue(localSample.toISOString());
  assert.equal(inputVal, "2026-12-25T14:30");
  assert.notEqual(formatDateTimeLocal(localSample.toISOString()), "—");
});

test("authSlice handles login and logout state transitions", () => {
  let state = authReducer(undefined, { type: "@@init" });
  assert.equal(state.isAuthenticated, false);
  assert.equal(state.user, null);

  state = authReducer(state, login({ _id: "1", name: "Alice", email: "alice@example.com" }));
  assert.equal(state.isAuthenticated, true);
  assert.equal(state.user.name, "Alice");

  state = authReducer(state, logout());
  assert.equal(state.isAuthenticated, false);
  assert.equal(state.user, null);
});

test("LoginForm renders clean accessible form without hardcoded credentials", () => {
  const html = renderWithProviders(<LoginForm onSwitchToRegister={() => {}} />);
  assert.match(html, /<form/);
  assert.match(html, /id="login-email"/);
  assert.match(html, /id="login-password"/);
  assert.doesNotMatch(html, /sarkaranurag104@gmail\.com/);
  assert.doesNotMatch(html, /password123/);
});

test("RegisterForm renders accessible registration inputs", () => {
  const html = renderWithProviders(<RegisterForm onSwitchToLogin={() => {}} />);
  assert.match(html, /<form/);
  assert.match(html, /id="register-name"/);
  assert.match(html, /id="register-email"/);
  assert.match(html, /id="register-password"/);
});

test("UrlForm shows sign-in prompt when logged out and custom alias input when authenticated", () => {
  const anonHtml = renderWithProviders(<UrlForm />, { user: null, isAuthenticated: false });
  assert.match(anonHtml, /Want custom aliases/);
  assert.doesNotMatch(anonHtml, /id="custom-alias"/);

  const authHtml = renderWithProviders(<UrlForm />, {
    user: { name: "Alice" },
    isAuthenticated: true,
  });
  assert.match(authHtml, /id="custom-alias"/);
  assert.match(authHtml, /id="url-title"/);
});

test("NavBar renders Sign in when logged out and Dashboard + Sign out when authenticated", () => {
  const loggedOutHtml = renderWithProviders(<Navbar />, { user: null, isAuthenticated: false });
  assert.match(loggedOutHtml, /Sign in/);
  assert.doesNotMatch(loggedOutHtml, /Sign out/);

  const loggedInHtml = renderWithProviders(<Navbar />, {
    user: { name: "Alice" },
    isAuthenticated: true,
  });
  assert.match(loggedInHtml, /Dashboard/);
  assert.match(loggedInHtml, /Alice/);
  assert.match(loggedInHtml, /Sign out/);
});

test("DashboardKpis renders loading, error, and populated states accurately", () => {
  const loadingHtml = renderToStaticMarkup(<DashboardKpis isLoading />);
  assert.match(loadingHtml, /aria-busy="true"/);

  const errorHtml = renderToStaticMarkup(
    <DashboardKpis isError error={{ message: "Network failure" }} onRetry={() => {}} />
  );
  assert.match(errorHtml, /Network failure/);
  assert.match(errorHtml, /Retry/);

  const dataHtml = renderToStaticMarkup(
    <DashboardKpis
      summary={{ totalUrls: 12, totalClicks: 340, activeUrls: 10, expiringSoonUrls: 2 }}
    />
  );
  assert.match(dataHtml, /Total Links/);
  assert.match(dataHtml, /12/);
  assert.match(dataHtml, /340/);
  assert.match(dataHtml, /Expiring Soon/);
  assert.match(dataHtml, /Within next 7 days/);
});

test("UserUrl and AnalyticsPanel render initial states cleanly", () => {
  const userUrlHtml = renderWithProviders(<UserUrl />, {
    user: { name: "Alice" },
    isAuthenticated: true,
  });
  assert.match(userUrlHtml, /Your Links/);

  const analyticsHtml = renderWithProviders(<AnalyticsPanel />, {
    user: { name: "Alice" },
    isAuthenticated: true,
  });
  assert.match(analyticsHtml, /aria-busy="true"/);
});
