import React, { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useDispatch, useSelector } from "react-redux";
import { logoutUser } from "../api/user.api";
import { logout } from "../store/slice/authSlice";
import { queryClient } from "../main";
import { useToast } from "../utils/toastContext";

const Navbar = () => {
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const { showToast } = useToast();

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutUser();
    } catch {
      // Clear client auth state even if session already expired
    } finally {
      dispatch(logout());
      queryClient.removeQueries({ queryKey: ["currentUser"] });
      queryClient.removeQueries({ queryKey: ["dashboardSummary"] });
      queryClient.removeQueries({ queryKey: ["userUrls"] });
      queryClient.removeQueries({ queryKey: ["analyticsOverview"] });
      setLoggingOut(false);
      showToast({ type: "success", message: "Signed out." });
      navigate({ to: "/" });
    }
  };

  const displayName = user?.name || user?.email || "User";
  const initial = displayName.trim().charAt(0).toUpperCase() || "U";

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <nav
        aria-label="Primary navigation"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-4 sm:gap-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 hover:text-indigo-600 transition-colors"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white text-sm font-bold shadow-2xs">
              SL
            </span>
            <span>SnipLink</span>
          </Link>

          <div className="flex items-center gap-1">
            <Link
              to="/"
              activeProps={{ className: "bg-indigo-50 text-indigo-700" }}
              inactiveProps={{ className: "text-slate-600 hover:text-slate-900 hover:bg-slate-100" }}
              className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              Shorten
            </Link>
            {isAuthenticated && (
              <Link
                to="/dashboard"
                activeProps={{ className: "bg-indigo-50 text-indigo-700" }}
                inactiveProps={{ className: "text-slate-600 hover:text-slate-900 hover:bg-slate-100" }}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
              >
                Dashboard
              </Link>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <div className="hidden md:flex items-center gap-2 pr-1">
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold"
                >
                  {initial}
                </span>
                <span className="text-sm font-medium text-slate-700 max-w-[12rem] truncate">
                  {displayName}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 cursor-pointer transition-colors"
              >
                {loggingOut ? "Signing out..." : "Sign out"}
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="px-4 py-2 rounded-lg bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors"
            >
              Sign in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
