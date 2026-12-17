import React, { useEffect } from "react";
import { Outlet } from "@tanstack/react-router";
import { useDispatch } from "react-redux";
import Navbar from "./components/NavBar";
import { ToastProvider } from "./components/ToastContext";
import { getCurrentUser } from "./api/user.api";
import { login, logout } from "./store/slice/authSlice";

const RootLayout = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((data) => {
        if (active && data?.user) {
          dispatch(login(data.user));
        }
      })
      .catch(() => {
        if (active) {
          dispatch(logout());
        }
      });
    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <ToastProvider>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </ToastProvider>
  );
};

export default RootLayout;
