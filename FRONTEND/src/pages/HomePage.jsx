import React from "react";
import { Link } from "@tanstack/react-router";
import { useSelector } from "react-redux";
import UrlForm from "../components/UrlForm";

const HomePage = () => {
  const { isAuthenticated } = useSelector((state) => state.auth);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <section className="text-center max-w-2xl mx-auto space-y-4">
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          Fast, secure URL shortening &amp; click analytics
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
          Short links built for reliability and clarity
        </h1>
        <p className="text-base sm:text-lg text-slate-600">
          Create collision-safe short URLs, reserve custom aliases, configure link expirations, and
          inspect real-time traffic breakdowns.
        </p>
      </section>

      <section className="bg-white border border-slate-200 shadow-xs rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto">
        <UrlForm />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Custom Aliases</h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Claim memorable paths like <code className="font-mono text-indigo-600">/portfolio</code>{" "}
            with live availability checks and conflict protection.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Expiration &amp; Controls</h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Set automatic expiration timestamps, edit destinations anytime, or pause links without
            deleting history.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Privacy-First Analytics</h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Track daily click trends, top referrers, devices, and browsers without storing IP
            addresses or tracking cookies.
          </p>
        </div>
      </section>

      {isAuthenticated ? (
        <div className="text-center">
          <Link
            to="/dashboard"
            className="inline-flex items-center px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors"
          >
            Open your link dashboard
          </Link>
        </div>
      ) : (
        <div className="text-center">
          <Link
            to="/auth"
            className="inline-flex items-center px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
          >
            Create a free account to manage your links
          </Link>
        </div>
      )}
    </div>
  );
};

export default HomePage;
