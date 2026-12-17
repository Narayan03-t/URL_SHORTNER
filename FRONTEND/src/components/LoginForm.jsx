import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "@tanstack/react-router";
import { loginUser } from "../api/user.api";
import { login } from "../store/slice/authSlice";
import { queryClient } from "../main";

const LoginForm = ({ onSwitchToRegister }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await loginUser({ email: email.trim(), password });
      dispatch(login(data.user));
      queryClient.setQueryData(["currentUser"], { user: data.user });
      navigate({ to: "/dashboard" });
    } catch (err) {
      setError(err.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 shadow-sm rounded-2xl px-8 pt-7 pb-8"
      >
        <h1 className="text-2xl font-bold text-slate-900 text-center">Welcome back</h1>
        <p className="text-sm text-slate-500 text-center mt-1 mb-6">
          Sign in to manage custom aliases and analytics
        </p>

        {error && (
          <div
            id="login-error"
            role="alert"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg"
          >
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="block text-slate-700 text-sm font-medium mb-1.5" htmlFor="login-email">
            Email address
          </label>
          <input
            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "login-error" : undefined}
            required
          />
        </div>

        <div className="mb-6">
          <label className="block text-slate-700 text-sm font-medium mb-1.5" htmlFor="login-password">
            Password
          </label>
          <input
            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "login-error" : undefined}
            required
          />
        </div>

        <button
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          type="submit"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>

        <p className="text-center mt-5 text-sm text-slate-600">
          Don&apos;t have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
          >
            Create one
          </button>
        </p>
      </form>
    </div>
  );
};

export default LoginForm;
