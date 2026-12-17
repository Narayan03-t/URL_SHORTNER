import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { deleteUserUrl, getUserUrls, updateUserUrl } from "../api/shortUrl.api";
import { queryClient } from "../main";
import { useToast } from "../utils/toastContext";
import {
  copyTextToClipboard,
  formatDateTimeLocal,
  formatFullDateTimeWithTz,
  formatRelativeExpiry,
  formatShortDate,
  getUrlStatus,
  toLocalDateTimeInputValue,
  validateAliasInput,
  validateUrlInput,
} from "../utils/urlHelpers";
import { UrlAnalyticsModal } from "./AnalyticsPanel";

const STATUS_BADGE_STYLES = {
  emerald: {
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  amber: {
    pill: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  rose: {
    pill: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
  },
  slate: {
    pill: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  },
};

const StatusBadge = ({ item }) => {
  const badge = getUrlStatus(item);
  const style = STATUS_BADGE_STYLES[badge.tone] || STATUS_BADGE_STYLES.slate;
  const relExpiry = badge.label === "Expiring soon" ? formatRelativeExpiry(item.expiresAt) : "";

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style.pill}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      <span>{badge.label}</span>
      {relExpiry && <span className="font-normal opacity-85">({relExpiry})</span>}
    </span>
  );
};

const EditUrlModal = ({ item, onClose, onSaved }) => {
  const [fullUrl, setFullUrl] = useState(item.full_url || "");
  const [customAlias, setCustomAlias] = useState(item.short_url || "");
  const [title, setTitle] = useState(item.title || "");
  const [expiresAt, setExpiresAt] = useState(toLocalDateTimeInputValue(item.expiresAt));
  const [isActive, setIsActive] = useState(item.isActive !== false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");

    const urlCheck = validateUrlInput(fullUrl);
    if (!urlCheck.valid) {
      setError(urlCheck.message);
      return;
    }

    let normalizedExpiresAt = null;
    if (expiresAt) {
      const parsed = new Date(expiresAt);
      if (Number.isNaN(parsed.getTime())) {
        setError("Please enter a valid expiration date and time.");
        return;
      }
      if (parsed.getTime() <= Date.now()) {
        setError("Expiration date must be in the future.");
        return;
      }
      normalizedExpiresAt = parsed.toISOString();
    }

    const payload = {
      url: urlCheck.normalized,
      title: title.trim(),
      isActive,
      expiresAt: normalizedExpiresAt,
    };

    if (customAlias.trim() !== item.short_url) {
      const aliasCheck = validateAliasInput(customAlias);
      if (!aliasCheck.valid) {
        setError(aliasCheck.message);
        return;
      }
      payload.customAlias = aliasCheck.alias;
    }

    setSaving(true);
    try {
      await updateUserUrl(item._id, payload);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message || "Failed to update URL");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-url-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 id="edit-url-title" className="text-lg font-bold text-slate-900">
              Edit Short Link
            </h2>
            <p className="text-xs font-mono text-indigo-600 mt-0.5">/{item.short_url}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg text-sm text-slate-500 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Close
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="edit-full-url" className="block text-sm font-medium text-slate-700 mb-1">
            Destination URL
          </label>
          <input
            id="edit-full-url"
            type="url"
            value={fullUrl}
            onChange={(e) => setFullUrl(e.target.value)}
            required
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <div>
          <label htmlFor="edit-alias" className="block text-sm font-medium text-slate-700 mb-1">
            Short code / Custom alias
          </label>
          <input
            id="edit-alias"
            type="text"
            value={customAlias}
            onChange={(e) => setCustomAlias(e.target.value)}
            required
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
          />
        </div>

        <div>
          <label htmlFor="edit-title" className="block text-sm font-medium text-slate-700 mb-1">
            Label / Note
          </label>
          <input
            id="edit-title"
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional description"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="edit-expires" className="block text-sm font-medium text-slate-700">
              Expiration <span className="text-slate-400 font-normal">(local timezone)</span>
            </label>
            {expiresAt && (
              <button
                type="button"
                onClick={() => setExpiresAt("")}
                className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
              >
                Clear expiration
              </button>
            )}
          </div>
          <input
            id="edit-expires"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Link is active (uncheck to pause redirects)</span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
};

const DeleteConfirmModal = ({ item, isDeleting, onCancel, onConfirm }) => {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isDeleting) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDeleting, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
      aria-describedby="delete-confirm-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onCancel();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="space-y-1.5">
          <h2 id="delete-confirm-title" className="text-lg font-bold text-slate-900">
            Delete short link?
          </h2>
          <p id="delete-confirm-desc" className="text-sm text-slate-600">
            This will permanently delete <span className="font-mono font-semibold text-slate-900">/{item.short_url}</span> and all of its recorded click analytics. Any visitors using this link will receive a 404 error.
          </p>
        </div>

        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600 truncate">
          Destination: {item.full_url}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
          >
            {isDeleting ? "Deleting..." : "Delete link"}
          </button>
        </div>
      </div>
    </div>
  );
};

const RowActionsMenu = ({
  item,
  isOpen,
  openUpward = false,
  onToggleOpen,
  onClose,
  onEdit,
  onToggleActive,
  onRequestDelete,
}) => {
  const containerRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose();
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") {
        onClose();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, onClose]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`More actions for /${item.short_url}`}
        onClick={onToggleOpen}
        className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M10 6a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm0 5.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm0 5.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
        </svg>
      </button>

      {isOpen && (
        <div
          role="menu"
          className={`absolute right-0 w-44 rounded-xl bg-white border border-slate-200 shadow-lg py-1 z-30 text-left ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          <a
            role="menuitem"
            href={item.shortUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="block w-full px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Open short link
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onEdit();
            }}
            className="block w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Edit link
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onToggleActive();
            }}
            className="block w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {item.isActive ? "Disable redirects" : "Enable redirects"}
          </button>
          <div className="my-1 border-t border-slate-100" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onRequestDelete();
            }}
            className="block w-full text-left px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
          >
            Delete link
          </button>
        </div>
      )}
    </div>
  );
};

const UserUrl = () => {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [copiedId, setCopiedId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [analyticsItem, setAnalyticsItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { showToast } = useToast();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["userUrls", { search: debouncedSearch, status, sort, page }],
    queryFn: () => getUserUrls({ search: debouncedSearch, status, sort, page, limit: 8 }),
    refetchInterval: 30000,
    staleTime: 0,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
    queryClient.invalidateQueries({ queryKey: ["userUrls"] });
    queryClient.invalidateQueries({ queryKey: ["analyticsOverview"] });
  };

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateUserUrl(id, { isActive }),
    onSuccess: (_data, variables) => {
      invalidateAll();
      showToast({
        type: "success",
        message: variables.isActive ? "Link enabled." : "Link disabled.",
      });
    },
    onError: (err) => {
      showToast({ type: "error", message: err.message || "Could not update link status." });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteUserUrl(id),
    onSuccess: () => {
      setDeleteTarget(null);
      invalidateAll();
      showToast({ type: "success", message: "Short link deleted." });
    },
    onError: (err) => {
      showToast({ type: "error", message: err.message || "Could not delete link." });
    },
  });

  const handleCopy = async (shortUrl, id) => {
    try {
      const ok = await copyTextToClipboard(shortUrl);
      if (!ok) {
        showToast({ type: "error", message: "Clipboard access was blocked by the browser." });
        return;
      }
      setCopiedId(id);
      showToast({ type: "success", message: "Short link copied to clipboard." });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast({ type: "error", message: "Could not copy link to clipboard." });
    }
  };

  const urls = data?.urls || [];
  const pagination = data?.pagination || { page: 1, limit: 8, totalPages: 1, total: 0 };
  const startIndex = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endIndex = Math.min(pagination.total, pagination.page * pagination.limit);

  const clearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatus("all");
    setSort("newest");
    setPage(1);
  };

  return (
    <section aria-label="Your shortened URLs" className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Your Links</h2>
          <p className="text-xs text-slate-500">
            Search, filter, inspect analytics, or update destinations anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-60">
            <input
              type="search"
              aria-label="Search links"
              placeholder="Search alias, URL, or label..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-3 pr-8 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs px-1 cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-700"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="disabled">Disabled</option>
          </select>

          <select
            aria-label="Sort links"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-700"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="clicks_desc">Most clicked</option>
            <option value="clicks_asc">Least clicked</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-2"
        >
          <span>Error loading your URLs: {error?.message}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1 rounded-lg border border-red-300 bg-white text-xs font-semibold hover:bg-red-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : urls.length === 0 ? (
        <div className="text-center text-slate-500 py-14 px-4 bg-white rounded-xl border border-slate-200 space-y-2">
          <p className="text-base font-semibold text-slate-800">
            {debouncedSearch || status !== "all" ? "No links match your filter" : "No shortened links yet"}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {debouncedSearch || status !== "all"
              ? "Try adjusting your search keywords or resetting the status filter."
              : "Paste a destination URL in the form above to create your first trackable short link."}
          </p>
          {(debouncedSearch || status !== "all") && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-2 inline-flex items-center px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile / Tablet card list */}
          <div className="space-y-3 md:hidden">
            {urls.map((item, idx) => (
              <article
                key={item._id}
                className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={item.shortUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-mono font-semibold text-indigo-600 hover:underline truncate"
                      >
                        /{item.short_url}
                      </a>
                      {item.isCustomAlias && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                          Custom
                        </span>
                      )}
                    </div>
                    {item.title && (
                      <p className="text-xs font-medium text-slate-700 mt-0.5 truncate">{item.title}</p>
                    )}
                  </div>
                  <StatusBadge item={item} />
                </div>

                <p className="text-xs text-slate-600 truncate" title={item.full_url}>
                  {item.full_url}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-3">
                    <span>
                      <strong className="text-slate-900 tabular-nums">{item.clicks}</strong> clicks
                    </span>
                    <span title={formatFullDateTimeWithTz(item.expiresAt)}>
                      {item.expiresAt
                        ? `Exp: ${formatDateTimeLocal(item.expiresAt)}`
                        : "No expiry"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Copy short link for /${item.short_url}`}
                      onClick={() => handleCopy(item.shortUrl, item._id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        copiedId === item._id
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {copiedId === item._id ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      aria-label={`View analytics for /${item.short_url}`}
                      onClick={() => setAnalyticsItem(item)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                    >
                      Stats
                    </button>
                    <RowActionsMenu
                      item={item}
                      isOpen={openMenuId === item._id}
                      openUpward={urls.length > 1 && idx >= urls.length - 1}
                      onToggleOpen={() =>
                        setOpenMenuId((prev) => (prev === item._id ? null : item._id))
                      }
                      onClose={() => setOpenMenuId(null)}
                      onEdit={() => setEditingItem(item)}
                      onToggleActive={() =>
                        toggleMutation.mutate({ id: item._id, isActive: !item.isActive })
                      }
                      onRequestDelete={() => setDeleteTarget(item)}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-2xs overflow-visible">
            <div className="overflow-x-auto lg:overflow-visible">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50/80">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Short Link
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Destination
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Clicks
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Expires
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {urls.map((item, idx) => (
                    <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={item.shortUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-mono font-semibold text-indigo-600 hover:underline"
                          >
                            /{item.short_url}
                          </a>
                          {item.isCustomAlias && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                              Custom
                            </span>
                          )}
                        </div>
                        {item.title && (
                          <span className="text-xs text-slate-600 block mt-0.5 max-w-[14rem] truncate">
                            {item.title}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top max-w-[16rem] lg:max-w-[22rem]">
                        <p className="text-sm text-slate-700 truncate" title={item.full_url}>
                          {item.full_url}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Created {formatShortDate(item.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge item={item} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <span className="text-sm font-semibold text-slate-900 tabular-nums">
                          {item.clicks.toLocaleString()}
                        </span>
                        {item.lastAccessedAt && (
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            Last: {formatShortDate(item.lastAccessedAt)}
                          </span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3.5 align-top text-xs text-slate-600 whitespace-nowrap"
                        title={formatFullDateTimeWithTz(item.expiresAt)}
                      >
                        {item.expiresAt ? formatDateTimeLocal(item.expiresAt) : "Never"}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            aria-label={`Copy short link for /${item.short_url}`}
                            onClick={() => handleCopy(item.shortUrl, item._id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              copiedId === item._id
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            {copiedId === item._id ? "Copied" : "Copy"}
                          </button>
                          <button
                            type="button"
                            aria-label={`View analytics for /${item.short_url}`}
                            onClick={() => setAnalyticsItem(item)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                          >
                            Analytics
                          </button>
                          <RowActionsMenu
                            item={item}
                            isOpen={openMenuId === item._id}
                            openUpward={urls.length > 1 && idx >= urls.length - 1}
                            onToggleOpen={() =>
                              setOpenMenuId((prev) => (prev === item._id ? null : item._id))
                            }
                            onClose={() => setOpenMenuId(null)}
                            onEdit={() => setEditingItem(item)}
                            onToggleActive={() =>
                              toggleMutation.mutate({ id: item._id, isActive: !item.isActive })
                            }
                            onRequestDelete={() => setDeleteTarget(item)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-600 pt-1">
            <span>
              Showing <strong className="text-slate-900">{startIndex}</strong>–
              <strong className="text-slate-900">{endIndex}</strong> of{" "}
              <strong className="text-slate-900">{pagination.total}</strong> links
            </span>
            {pagination.totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs text-slate-500 px-1">
                  Page {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {editingItem && (
        <EditUrlModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={() => {
            invalidateAll();
            showToast({ type: "success", message: "Short link updated." });
          }}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          item={deleteTarget}
          isDeleting={deleteMutation.isPending}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => deleteMutation.mutate(deleteTarget._id)}
        />
      )}

      {analyticsItem && (
        <UrlAnalyticsModal urlItem={analyticsItem} onClose={() => setAnalyticsItem(null)} />
      )}
    </section>
  );
};

export default UserUrl;
