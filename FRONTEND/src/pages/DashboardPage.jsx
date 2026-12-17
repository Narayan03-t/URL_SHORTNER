import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getUserUrls } from "../api/shortUrl.api";
import UrlForm from "../components/UrlForm";
import UserUrl from "../components/UserUrl";
import AnalyticsPanel from "../components/AnalyticsPanel";
import DashboardKpis from "../components/DashboardKpis";

const DashboardPage = () => {
  const [activeTab, setActiveTab] = useState("links");

  const {
    data: summaryData,
    isLoading: summaryLoading,
    isError: summaryError,
    error: summaryErrObj,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ["dashboardSummary"],
    queryFn: () => getUserUrls({ page: 1, limit: 1 }),
    refetchInterval: 30000,
    staleTime: 0,
  });

  const summary = summaryData?.summary;

  const handleTabKeyDown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveTab((prev) => (prev === "links" ? "analytics" : "links"));
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Link Management Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Create short links, configure custom aliases, and monitor click performance.
          </p>
        </div>
      </div>

      <DashboardKpis
        summary={summary}
        isLoading={summaryLoading}
        isError={summaryError}
        error={summaryErrObj}
        onRetry={() => refetchSummary()}
      />

      <section
        aria-label="Create a new short link"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xs p-5 sm:p-6"
      >
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900">Shorten a Link</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Paste a long URL below and optionally assign a custom alias or expiration.
          </p>
        </div>
        <UrlForm />
      </section>

      <div
        className="border-b border-slate-200 flex gap-1"
        role="tablist"
        aria-label="Dashboard sections"
        onKeyDown={handleTabKeyDown}
      >
        <button
          id="tab-links"
          type="button"
          role="tab"
          tabIndex={activeTab === "links" ? 0 : -1}
          aria-selected={activeTab === "links"}
          aria-controls="panel-links"
          onClick={() => setActiveTab("links")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "links"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <span>Manage Links</span>
          {typeof summary?.totalUrls === "number" && (
            <span
              className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                activeTab === "links"
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {summary.totalUrls}
            </span>
          )}
        </button>

        <button
          id="tab-analytics"
          type="button"
          role="tab"
          tabIndex={activeTab === "analytics" ? 0 : -1}
          aria-selected={activeTab === "analytics"}
          aria-controls="panel-analytics"
          onClick={() => setActiveTab("analytics")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "analytics"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          Analytics Overview
        </button>
      </div>

      {activeTab === "links" ? (
        <div id="panel-links" role="tabpanel" aria-labelledby="tab-links">
          <UserUrl />
        </div>
      ) : (
        <div id="panel-analytics" role="tabpanel" aria-labelledby="tab-analytics">
          <AnalyticsPanel />
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
