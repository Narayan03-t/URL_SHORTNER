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
  getUrlStatus,
  validateAliasInput,
  validateUrlInput,
} from "../src/utils/urlHelpers.js";
import LoginForm from "../src/components/LoginForm.jsx";
import RegisterForm from "../src/components/RegisterForm.jsx";
import UrlForm from "../src/components/UrlForm.jsx";
import Navbar from "../src/components/NavBar.jsx";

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

test("getUrlStatus and computeExpirationIso handle active, expired, and disabled states", () => {
  assert.equal(getUrlStatus({ isActive: false }).label, "Disabled");
  assert.equal(
    getUrlStatus({ isActive: true, expiresAt: new Date(Date.now() - 1000).toISOString() }).label,
    "Expired"
  );
  assert.equal(getUrlStatus({ isActive: true, expiresAt: null }).label, "Active");
  assert.equal(computeExpirationIso("never"), null);
  assert.ok(computeExpirationIso("24h"));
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
