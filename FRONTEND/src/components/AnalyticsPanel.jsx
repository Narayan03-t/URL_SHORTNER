import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAnalyticsOverview, getUrlAnalytics } from "../api/shortUrl.api";

const BreakdownList = ({ title, items }) => {
  const total = (items || []).reduce((sum, x) => sum + x.count, 0) || 1;
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
      <h3 className="text-sm font-semibold text-slate-900 mb-3">{title}</h3>
      {!items || items.length === 0 ? (
        <p className="text-xs text-slate-400 py-2">No click events recorded in this period.</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const pct = Math.round((item.count / total) * 100);
            return (
              <li key={item.name} className="space-y-1">
                <div className="flex justify-between text-xs gap-2">
                  <span className="font-medium text-slate-700 truncate">{item.name}</span>
                  <span className="text-slate-500 tabular-nums shrink-0">
                    {item.count.toLocaleString()} ({pct}%)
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
};

const ClicksTrendChart = ({ series }) => {
  const [activeIndex, setActiveIndex] = useState(null);

  if (!series || series.length === 0) {
    return <p className="text-sm text-slate-400 py-10 text-center">No click activity yet.</p>;
  }

  const totalPeriodClicks = series.reduce((sum, d) => sum + d.clicks, 0);
  if (totalPeriodClicks === 0) {
    return (
      <div className="py-10 text-center space-y-1 border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
        <p className="text-sm font-medium text-slate-600">No clicks recorded in this period</p>
        <p className="text-xs text-slate-400">
          Share a short link to start seeing daily traffic trends ({series[0]?.date} –{" "}
          {series[series.length - 1]?.date} UTC).
        </p>
      </div>
    );
  }

  const maxClicks = Math.max(1, ...series.map((d) => d.clicks));
  const midTick = Math.ceil(maxClicks / 2);
  const midIdx = Math.floor((series.length - 1) / 2);
  const activePoint = activeIndex !== null ? series[activeIndex] : null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-5 text-xs">
        <span className="text-slate-500">Dates shown in UTC</span>
        {activePoint ? (
          <span className="font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded tabular-nums">
            {activePoint.date}: {activePoint.clicks.toLocaleString()}{" "}
            {activePoint.clicks === 1 ? "click" : "clicks"}
          </span>
        ) : (
          <span className="text-slate-500">Hover or focus a bar for exact count</span>
        )}
      </div>

      <div className="flex gap-2.5">
        <div
          aria-hidden="true"
          className="flex flex-col justify-between text-[11px] text-slate-500 tabular-nums py-1 select-none w-7 text-right shrink-0"
        >
          <span>{maxClicks}</span>
          <span>{midTick}</span>
          <span>0</span>
        </div>

        <div className="flex-1 min-w-0">
          <div
            className="relative flex items-end gap-0.5 sm:gap-1 h-40 border-b border-slate-200 pt-2"
            role="img"
            aria-label={`Daily clicks chart totaling ${totalPeriodClicks} clicks`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-2 border-t border-dashed border-slate-200/80"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200/80"
            />
            {series.map((point, idx) => {
              const heightPct = Math.round((point.clicks / maxClicks) * 100);
              const isSelected = activeIndex === idx;
              return (
                <button
                  key={point.date}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onFocus={() => setActiveIndex(idx)}
                  onBlur={() => setActiveIndex(null)}
                  aria-label={`${point.date}: ${point.clicks} clicks`}
                  className="relative z-10 flex-1 flex flex-col items-center justify-end h-full focus:outline-none cursor-pointer"
                >
                  <div
                    className={`w-full max-w-[26px] rounded-t transition-colors ${
                      point.clicks === 0
                        ? "bg-slate-200"
                        : isSelected
                        ? "bg-indigo-700"
                        : "bg-indigo-500 hover:bg-indigo-600"
                    }`}
                    style={{ height: `${point.clicks === 0 ? 3 : Math.max(8, heightPct)}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] text-slate-500 mt-1.5 tabular-nums">
            <span>{series[0]?.date}</span>
            {series.length > 4 && <span className="hidden sm:inline">{series[midIdx]?.date}</span>}
            <span>{series[series.length - 1]?.date}</span>
          </div>
        </div>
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

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="url-analytics-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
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
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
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
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error?.message || "Failed to load analytics"}
          </div>
        )}

        {data && (
          <>
            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Clicks over last {data.periodDays} days
                </h3>
                <span className="text-xs font-medium text-slate-600 tabular-nums">
                  All-time clicks: <strong>{data.url.clicks.toLocaleString()}</strong>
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
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["analyticsOverview", days],
    queryFn: () => getAnalyticsOverview(days),
  });

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-60 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex flex-wrap items-center justify-between gap-2"
      >
        <span>Unable to load analytics overview: {error?.message}</span>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1 rounded-lg border border-red-300 bg-white text-xs font-semibold hover:bg-red-50 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { summary, topUrls, clicksByDay, referrers, devices, browsers, privacyNote } = data;
  const periodClicks = (clicksByDay || []).reduce((sum, point) => sum + point.clicks, 0);
  const peakPoint = (clicksByDay || []).reduce(
    (best, point) => (point.clicks > (best?.clicks || 0) ? point : best),
    null
  );
  const topReferrer = referrers && referrers.length > 0 ? referrers[0] : null;
  const totalUrlsClicks = summary.totalClicks || 0;

  return (
    <section aria-label="Analytics overview" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Analytics Overview</h2>
          <p className="text-xs text-slate-500">
            Traffic trends, top-performing links, and audience breakdowns
          </p>
        </div>
        <select
          aria-label="Overview timeframe"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-700"
        >
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Clicks ({days}d window)</p>
          <p className="text-2xl font-bold text-indigo-600 tabular-nums mt-1">
            {periodClicks.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {totalUrlsClicks.toLocaleString()} all-time clicks
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Peak Day</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {peakPoint && peakPoint.clicks > 0 ? peakPoint.clicks.toLocaleString() : "0"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {peakPoint && peakPoint.clicks > 0 ? `Recorded on ${peakPoint.date}` : "No peak activity yet"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Top Referrer</p>
          <p className="text-2xl font-bold text-slate-900 truncate mt-1">
            {topReferrer ? topReferrer.name : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {topReferrer ? `${topReferrer.count.toLocaleString()} clicks in window` : "Awaiting click events"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Daily Click Trend ({days} days)
            </h3>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {periodClicks.toLocaleString()} total
            </span>
          </div>
          <ClicksTrendChart series={clicksByDay} />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Top Performing Links</h3>
          {!topUrls || topUrls.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">Create links to see top performers.</p>
          ) : (
            <ul className="space-y-3">
              {topUrls.map((item, idx) => {
                const share =
                  totalUrlsClicks > 0 ? Math.round((item.clicks / totalUrlsClicks) * 100) : 0;
                return (
                  <li key={item._id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-semibold text-slate-600">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-mono font-semibold text-indigo-600 truncate">
                            /{item.short_url}
                          </p>
                          <p className="text-slate-500 truncate">
                            {item.title || item.full_url}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold tabular-nums">
                        {item.clicks.toLocaleString()}
                      </span>
                    </div>
                    {totalUrlsClicks > 0 && (
                      <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${Math.max(3, share)}%` }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <BreakdownList title="Top Referrers" items={referrers} />
        <BreakdownList title="Device Breakdown" items={devices} />
        <BreakdownList title="Browser Breakdown" items={browsers} />
      </div>

      <p className="text-xs text-slate-500 bg-slate-100 border border-slate-200 rounded-lg px-3.5 py-2.5">
        {privacyNote}
      </p>
    </section>
  );
};

export default AnalyticsPanel;
