import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAnalyticsOverview, getUrlAnalytics } from "../api/shortUrl.api";

const BreakdownList = ({ title, items }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-4">
    <h3 className="text-sm font-semibold text-slate-900 mb-3">{title}</h3>
    {!items || items.length === 0 ? (
      <p className="text-xs text-slate-400">No click events recorded in this period.</p>
    ) : (
      <ul className="space-y-2">
        {items.map((item) => {
          const total = items.reduce((sum, x) => sum + x.count, 0) || 1;
          const pct = Math.round((item.count / total) * 100);
          return (
            <li key={item.name} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700 truncate">{item.name}</span>
                <span className="text-slate-500">
                  {item.count} ({pct}%)
                </span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full"
                  style={{ width: `${Math.max(4, pct)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);

const ClicksTrendChart = ({ series }) => {
  if (!series || series.length === 0) {
    return <p className="text-sm text-slate-400 py-8 text-center">No click activity yet.</p>;
  }
  const maxClicks = Math.max(1, ...series.map((d) => d.clicks));

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-1 h-36 pt-4" role="img" aria-label="Daily clicks trend">
        {series.map((point) => {
          const heightPct = Math.round((point.clicks / maxClicks) * 100);
          return (
            <div
              key={point.date}
              className="flex-1 flex flex-col items-center justify-end h-full group relative"
              title={`${point.date}: ${point.clicks} click${point.clicks === 1 ? "" : "s"}`}
            >
              <div
                className="w-full max-w-[28px] rounded-t bg-indigo-500 group-hover:bg-indigo-600 transition-colors"
                style={{ height: `${point.clicks === 0 ? 4 : Math.max(8, heightPct)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[11px] text-slate-400">
        <span>{series[0]?.date}</span>
        <span>{series[series.length - 1]?.date}</span>
      </div>
    </div>
  );
};

export const UrlAnalyticsModal = ({ urlItem, onClose }) => {
  const [days, setDays] = useState(14);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["urlAnalytics", urlItem._id, days],
    queryFn: () => getUrlAnalytics(urlItem._id, days),
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="url-analytics-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="url-analytics-title" className="text-lg font-bold text-slate-900">
              Link Analytics
            </h2>
            <p className="text-sm font-mono text-indigo-600 truncate">{urlItem.shortUrl}</p>
            <p className="text-xs text-slate-500 truncate mt-0.5">{urlItem.full_url}</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Analytics timeframe"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-medium bg-white"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {isLoading && (
          <div className="py-10 flex justify-center">
            <div className="animate-spin rounded-full h-7 w-7 border-2 border-indigo-600 border-t-transparent" />
          </div>
        )}

        {isError && (
          <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">
            {error?.message || "Failed to load analytics"}
          </div>
        )}

        {data && (
          <>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Clicks over last {data.periodDays} days
                </h3>
                <span className="text-xs font-medium text-slate-600">
                  All-time clicks: <strong>{data.url.clicks}</strong>
                </span>
              </div>
              <ClicksTrendChart series={data.clicksByDay} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <BreakdownList title="Top Referrers" items={data.referrers} />
              <BreakdownList title="Devices" items={data.devices} />
              <BreakdownList title="Browsers" items={data.browsers} />
            </div>

            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
              {data.privacyNote}
            </p>
          </>
        )}
      </div>
    </div>
  );
};

const AnalyticsPanel = () => {
  const [days, setDays] = useState(14);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["analyticsOverview", days],
    queryFn: () => getAnalyticsOverview(days),
  });

  if (isLoading) {
    return (
      <div className="py-8 flex justify-center">
        <div className="animate-spin rounded-full h-7 w-7 border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
        Unable to load analytics overview: {error?.message}
      </div>
    );
  }

  if (!data) return null;

  const { summary, topUrls, clicksByDay, referrers, devices, browsers, privacyNote } = data;
  const avgClicks =
    summary.totalUrls > 0 ? (summary.totalClicks / summary.totalUrls).toFixed(1) : "0.0";

  return (
    <section aria-label="Analytics overview" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Analytics Overview</h2>
          <p className="text-xs text-slate-500">
            Click performance across your shortened links
          </p>
        </div>
        <select
          aria-label="Overview timeframe"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white text-slate-700"
        >
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Total Links</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.totalUrls}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Active Links</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{summary.activeUrls}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Total Clicks</p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">{summary.totalClicks}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Avg Clicks / Link</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{avgClicks}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Daily Click Trend ({days} days)
          </h3>
          <ClicksTrendChart series={clicksByDay} />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Top Performing Links</h3>
          {!topUrls || topUrls.length === 0 ? (
            <p className="text-xs text-slate-400">Create links to see top performers.</p>
          ) : (
            <ul className="space-y-2.5">
              {topUrls.map((item) => (
                <li
                  key={item._id}
                  className="flex items-center justify-between gap-2 text-xs border-b border-slate-100 pb-2 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-indigo-600 truncate">
                      /{item.short_url}
                    </p>
                    <p className="text-slate-500 truncate">{item.title || item.full_url}</p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                    {item.clicks}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <BreakdownList title="Top Referrers" items={referrers} />
        <BreakdownList title="Device Breakdown" items={devices} />
        <BreakdownList title="Browser Breakdown" items={browsers} />
      </div>

      <p className="text-xs text-slate-500 bg-slate-100 rounded-lg px-3.5 py-2.5">
        {privacyNote}
      </p>
    </section>
  );
};

export default AnalyticsPanel;
