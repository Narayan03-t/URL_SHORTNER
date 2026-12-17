import React, { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { deleteUserUrl, getUserUrls, updateUserUrl } from "../api/shortUrl.api";
import { queryClient } from "../main";
import {
  copyTextToClipboard,
  formatShortDate,
  getUrlStatus,
  validateAliasInput,
  validateUrlInput,
} from "../utils/urlHelpers";
import { UrlAnalyticsModal } from "./AnalyticsPanel";

const STATUS_BADGE_STYLES = {
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  slate: "bg-slate-100 text-slate-600 border-slate-200",
};

const EditUrlModal = ({ item, onClose, onSaved }) => {
  const [fullUrl, setFullUrl] = useState(item.full_url || "");
  const [customAlias, setCustomAlias] = useState(item.short_url || "");
  const [title, setTitle] = useState(item.title || "");
  const [expiresAt, setExpiresAt] = useState(
    item.expiresAt ? new Date(item.expiresAt).toISOString().slice(0, 16) : ""
  );
  const [isActive, setIsActive] = useState(item.isActive !== false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");

    const urlCheck = validateUrlInput(fullUrl);
    if (!urlCheck.valid) {
      setError(urlCheck.message);
      return;
    }

    const payload = {
      url: urlCheck.normalized,
      title: title.trim(),
      isActive,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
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
    >
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 id="edit-url-title" className="text-lg font-bold text-slate-900">
            Edit Short Link
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-slate-500 hover:text-slate-700 cursor-pointer"
          >
            Cancel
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
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <div>
          <label htmlFor="edit-expires" className="block text-sm font-medium text-slate-700 mb-1">
            Expiration (leave empty for never)
          </label>
          <input
            id="edit-expires"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Link is active (uncheck to disable redirects)</span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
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

const UserUrl = () => {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [copiedId, setCopiedId] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [analyticsItem, setAnalyticsItem] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["userUrls", { search: debouncedSearch, status, sort, page }],
    queryFn: () => getUserUrls({ search: debouncedSearch, status, sort, page, limit: 8 }),
    refetchInterval: 30000,
    staleTime: 0,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["userUrls"] });
    queryClient.invalidateQueries({ queryKey: ["analyticsOverview"] });
  };

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateUserUrl(id, { isActive }),
    onSuccess: () => {
      setActionError("");
      invalidateAll();
    },
    onError: (err) => setActionError(err.message || "Could not update status"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteUserUrl(id),
    onSuccess: () => {
      setConfirmDeleteId(null);
      setActionError("");
      invalidateAll();
    },
    onError: (err) => setActionError(err.message || "Could not delete URL"),
  });

  const handleCopy = async (shortUrl, id) => {
    await copyTextToClipboard(shortUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const urls = data?.urls || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <section aria-label="Your shortened URLs" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">Your Links</h2>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search links"
            placeholder="Search alias, URL, or label..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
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
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="clicks_desc">Most clicked</option>
            <option value="clicks_asc">Least clicked</option>
          </select>
        </div>
      </div>

      {actionError && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {actionError}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12 bg-white rounded-xl border border-slate-200">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-indigo-600 border-t-transparent" />
        </div>
      ) : isError ? (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
          Error loading your URLs: {error?.message}
        </div>
      ) : urls.length === 0 ? (
        <div className="text-center text-slate-500 py-12 px-4 bg-white rounded-xl border border-slate-200">
          <p className="text-base font-semibold text-slate-700">No links match your filter</p>
          <p className="text-sm mt-1">
            {debouncedSearch || status !== "all"
              ? "Try clearing your search or status filter."
              : "Shorten your first URL above to start tracking clicks."}
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Short Link
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Destination
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Clicks
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Expires
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {urls.map((item) => {
                    const badge = getUrlStatus(item);
                    return (
                      <tr key={item._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 align-top">
                          <a
                            href={item.shortUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-mono font-semibold text-indigo-600 hover:underline block"
                          >
                            /{item.short_url}
                          </a>
                          {item.title && (
                            <span className="text-xs text-slate-500 block mt-0.5">{item.title}</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top max-w-xs">
                          <p className="text-sm text-slate-700 truncate" title={item.full_url}>
                            {item.full_url}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Created {formatShortDate(item.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              STATUS_BADGE_STYLES[badge.tone]
                            }`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span className="text-sm font-semibold text-slate-900">
                            {item.clicks}
                          </span>
                          {item.lastAccessedAt && (
                            <span className="block text-[11px] text-slate-400">
                              Last: {formatShortDate(item.lastAccessedAt)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top text-xs text-slate-600 whitespace-nowrap">
                          {item.expiresAt ? formatShortDate(item.expiresAt) : "Never"}
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(item.shortUrl, item._id)}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                                copiedId === item._id
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                              }`}
                            >
                              {copiedId === item._id ? "Copied!" : "Copy"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setAnalyticsItem(item)}
                              className="px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                            >
                              Analytics
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingItem(item)}
                              className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toggleMutation.mutate({
                                  id: item._id,
                                  isActive: !item.isActive,
                                })
                              }
                              className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                              {item.isActive ? "Disable" : "Enable"}
                            </button>
                            {confirmDeleteId === item._id ? (
                              <button
                                type="button"
                                onClick={() => deleteMutation.mutate(item._id)}
                                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item._id)}
                                className="px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {editingItem && (
        <EditUrlModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={invalidateAll}
        />
      )}

      {analyticsItem && (
        <UrlAnalyticsModal urlItem={analyticsItem} onClose={() => setAnalyticsItem(null)} />
      )}
    </section>
  );
};

export default UserUrl;
