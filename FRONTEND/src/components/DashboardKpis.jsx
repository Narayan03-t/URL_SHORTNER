import React from "react";

const KpiSkeleton = () => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5" aria-busy="true" aria-label="Loading summary metrics">
    {[0, 1, 2, 3].map((i) => (
      <div
        key={i}
        className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse space-y-2.5"
      >
        <div className="h-3.5 w-24 bg-slate-200 rounded" />
        <div className="h-7 w-14 bg-slate-200 rounded" />
        <div className="h-3 w-28 bg-slate-100 rounded" />
      </div>
    ))}
  </div>
);

const DashboardKpis = ({ summary, isLoading, isError, error, onRetry }) => {
  if (isLoading) {
    return <KpiSkeleton />;
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-red-700"
      >
        <span>Unable to load dashboard metrics: {error?.message || "Unknown error"}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1 rounded-lg border border-red-300 bg-white text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  const totalUrls = summary?.totalUrls ?? 0;
  const totalClicks = summary?.totalClicks ?? 0;
  const activeUrls = summary?.activeUrls ?? 0;
  const expiringSoonUrls = summary?.expiringSoonUrls ?? 0;

  const activePct = totalUrls > 0 ? Math.round((activeUrls / totalUrls) * 100) : 0;
  const avgClicks = totalUrls > 0 ? (totalClicks / totalUrls).toFixed(1) : "0.0";

  const cards = [
    {
      label: "Total Links",
      value: totalUrls.toLocaleString(),
      hint: totalUrls === 0 ? "Create your first link below" : "All shortened URLs",
      accent: "text-slate-900",
      dot: "bg-indigo-500",
    },
    {
      label: "Total Clicks",
      value: totalClicks.toLocaleString(),
      hint: `${avgClicks} avg clicks per link`,
      accent: "text-indigo-600",
      dot: "bg-indigo-600",
    },
    {
      label: "Active Links",
      value: activeUrls.toLocaleString(),
      hint: totalUrls > 0 ? `${activePct}% currently redirecting` : "Ready to redirect",
      accent: "text-emerald-700",
      dot: "bg-emerald-500",
    },
    {
      label: "Expiring Soon",
      value: expiringSoonUrls.toLocaleString(),
      hint: expiringSoonUrls > 0 ? "Within next 7 days" : "No expirations in 7 days",
      accent: expiringSoonUrls > 0 ? "text-amber-700" : "text-slate-900",
      dot: expiringSoonUrls > 0 ? "bg-amber-500" : "bg-slate-400",
    },
  ];

  return (
    <section aria-label="Dashboard key metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 shadow-2xs hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">{card.label}</span>
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${card.dot}`} />
          </div>
          <p className={`text-2xl font-bold tracking-tight tabular-nums mt-1.5 ${card.accent}`}>
            {card.value}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">{card.hint}</p>
        </div>
      ))}
    </section>
  );
};

export default DashboardKpis;
