import React, { useState } from "react";
import UrlForm from "../components/UrlForm";
import UserUrl from "../components/UserUrl";
import AnalyticsPanel from "../components/AnalyticsPanel";

const DashboardPage = () => {
  const [activeTab, setActiveTab] = useState("links");

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Link Management Dashboard</h1>
            <p className="text-sm text-slate-500">
              Create short links, configure custom aliases, and track performance.
            </p>
          </div>
        </div>
        <UrlForm />
      </div>

      <div className="border-b border-slate-200 flex gap-2" role="tablist" aria-label="Dashboard sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "links"}
          onClick={() => setActiveTab("links")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "links"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Manage Links
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "analytics"}
          onClick={() => setActiveTab("analytics")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "analytics"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Analytics Overview
        </button>
      </div>

      {activeTab === "links" ? <UserUrl /> : <AnalyticsPanel />}
    </div>
  );
};

export default DashboardPage;
