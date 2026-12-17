import { redirect } from "@tanstack/react-router";
import { getCurrentUser } from "../api/user.api";
import { login, logout } from "../store/slice/authSlice";

export const checkAuth = async ({ context }) => {
  try {
    const { queryClient, store } = context;
    const data = await queryClient.ensureQueryData({
      queryKey: ["currentUser"],
      queryFn: getCurrentUser,
      retry: false,
    });
    if (!data?.user) {
      store.dispatch(logout());
      throw redirect({ to: "/auth" });
    }
    store.dispatch(login(data.user));
    return true;
  } catch (err) {
    if (err && typeof err === "object" && "to" in err) {
      throw err;
    }
    context.store.dispatch(logout());
    throw redirect({ to: "/auth" });
  }
};
