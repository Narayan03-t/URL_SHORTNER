import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "@tanstack/react-router";
import { checkAliasAvailability, createShortUrl } from "../api/shortUrl.api";
import { queryClient } from "../main";
import { useToast } from "../utils/toastContext";
import {
  computeExpirationIso,
  copyTextToClipboard,
  formatDateTimeLocal,
  toLocalDateTimeInputValue,
  validateAliasInput,
  validateUrlInput,
} from "../utils/urlHelpers";

const UrlForm = () => {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [customAlias, setCustomAlias] = useState("");
  const [expirationPreset, setExpirationPreset] = useState("never");
  const [customExpiration, setCustomExpiration] = useState("");

  const [createdResult, setCreatedResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [aliasStatus, setAliasStatus] = useState({ state: "idle", message: "" });
  const { isAuthenticated } = useSelector((state) => state.auth);
  const { showToast } = useToast();

  useEffect(() => {
    const trimmed = customAlias.trim();
    if (!trimmed || !isAuthenticated) {
      setAliasStatus({ state: "idle", message: "" });
      return;
    }

    const clientCheck = validateAliasInput(trimmed);
    if (!clientCheck.valid) {
      setAliasStatus({ state: "invalid", message: clientCheck.message });
      return;
    }

    let cancelled = false;
    setAliasStatus({ state: "checking", message: "Checking availability..." });

    const timer = setTimeout(async () => {
      try {
        const res = await checkAliasAvailability(trimmed);
        if (cancelled) return;
        if (res.available) {
          setAliasStatus({ state: "available", message: `/${res.alias} is available` });
        } else {
          setAliasStatus({ state: "taken", message: res.reason || "Alias unavailable" });
        }
      } catch {
        if (!cancelled) {
          setAliasStatus({ state: "idle", message: "" });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [customAlias, isAuthenticated]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setCopied(false);

    const urlValidation = validateUrlInput(url);
    if (!urlValidation.valid) {
      setError(urlValidation.message);
      return;
    }

    if (customAlias.trim()) {
      const aliasValidation = validateAliasInput(customAlias);
      if (!aliasValidation.valid) {
        setError(aliasValidation.message);
        return;
      }
    }

    const expiresAt = computeExpirationIso(expirationPreset, customExpiration);
    if (expirationPreset === "custom" && !expiresAt) {
      setError("Please select a valid future expiration date.");
      return;
    }
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      setError("Expiration date must be in the future.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await createShortUrl({
        url: urlValidation.normalized,
        customAlias: isAuthenticated ? customAlias : "",
        expiresAt,
        title: isAuthenticated ? title : "",
      });
      setCreatedResult(response);
      setUrl("");
      setTitle("");
      setCustomAlias("");
      setExpirationPreset("never");
      setCustomExpiration("");
      queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
      queryClient.invalidateQueries({ queryKey: ["userUrls"] });
      queryClient.invalidateQueries({ queryKey: ["analyticsOverview"] });
      showToast({ type: "success", message: "Short link created and ready to copy." });
    } catch (err) {
      const msg = err.message || "Could not shorten URL. Please try again.";
      setError(msg);
      showToast({ type: "error", message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!createdResult?.shortUrl) return;
    try {
      const ok = await copyTextToClipboard(createdResult.shortUrl);
      if (!ok) {
        showToast({ type: "error", message: "Clipboard access was blocked by the browser." });
        return;
      }
      setCopied(true);
      showToast({ type: "success", message: "Short link copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ type: "error", message: "Could not copy link to clipboard." });
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="target-url" className="block text-sm font-medium text-slate-700 mb-1.5">
            Destination URL
          </label>
          <input
            type="url"
            id="target-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/articles/system-design"
            required
            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isAuthenticated ? (
            <div>
              <label htmlFor="custom-alias" className="block text-sm font-medium text-slate-700 mb-1.5">
                Custom alias <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <div className="flex rounded-lg border border-slate-300 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 overflow-hidden bg-white">
                <span className="inline-flex items-center px-3 bg-slate-50 border-r border-slate-200 text-xs font-mono text-slate-500 select-none">
                  /
                </span>
                <input
                  type="text"
                  id="custom-alias"
                  value={customAlias}
                  onChange={(e) => setCustomAlias(e.target.value)}
                  placeholder="portfolio"
                  className="flex-1 min-w-0 px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                />
              </div>
              {aliasStatus.state !== "idle" && (
                <p
                  className={`mt-1.5 text-xs font-medium ${
                    aliasStatus.state === "available"
                      ? "text-emerald-600"
                      : aliasStatus.state === "checking"
                      ? "text-slate-500"
                      : "text-red-600"
                  }`}
                >
                  {aliasStatus.message}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600">Want custom aliases like /portfolio?</span>
              <Link to="/auth" className="text-xs font-semibold text-indigo-600 hover:underline whitespace-nowrap">
                Sign in
              </Link>
            </div>
          )}

          <div>
            <label htmlFor="expiration-preset" className="block text-sm font-medium text-slate-700 mb-1.5">
              Link expiration
            </label>
            <select
              id="expiration-preset"
              value={expirationPreset}
              onChange={(e) => setExpirationPreset(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="never">Never expires</option>
              <option value="24h">24 hours</option>
              <option value="7d">7 days</option>
              <option value="30d">30 days</option>
              <option value="custom">Custom date &amp; time</option>
            </select>
          </div>
        </div>

        {expirationPreset === "custom" && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="custom-expiration" className="block text-sm font-medium text-slate-700">
                Expires at
              </label>
              <span className="text-[11px] text-slate-500">Uses your local timezone</span>
            </div>
            <input
              type="datetime-local"
              id="custom-expiration"
              min={toLocalDateTimeInputValue(new Date())}
              value={customExpiration}
              onChange={(e) => setCustomExpiration(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
        )}

        {isAuthenticated && (
          <div>
            <label htmlFor="url-title" className="block text-sm font-medium text-slate-700 mb-1.5">
              Label / note <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              id="url-title"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Resume portfolio link"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || aliasStatus.state === "invalid" || aliasStatus.state === "taken"}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer text-sm"
        >
          {submitting ? "Shortening URL..." : "Shorten URL"}
        </button>
      </form>

      {createdResult && (
        <div
          aria-live="polite"
          className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Short URL ready
            </span>
            {createdResult.data?.expiresAt && (
              <span className="text-xs text-slate-600">
                Expires {formatDateTimeLocal(createdResult.data.expiresAt)}
              </span>
            )}
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              readOnly
              aria-label="Shortened URL"
              value={createdResult.shortUrl}
              className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-emerald-200 rounded-lg text-slate-900"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  copied
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                }`}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
              <a
                href={createdResult.shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Visit
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UrlForm;
