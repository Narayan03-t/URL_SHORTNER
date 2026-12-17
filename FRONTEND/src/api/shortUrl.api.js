import axiosInstance from "../utils/axiosInstance";

export const createShortUrl = async ({ url, customAlias, expiresAt, title }) => {
  const payload = { url };
  if (customAlias && customAlias.trim()) {
    payload.customAlias = customAlias.trim();
  }
  if (expiresAt) {
    payload.expiresAt = expiresAt;
  }
  if (title && title.trim()) {
    payload.title = title.trim();
  }
  const { data } = await axiosInstance.post("/api/urls", payload);
  return data;
};

export const checkAliasAvailability = async (alias) => {
  const { data } = await axiosInstance.get(
    `/api/urls/check-alias/${encodeURIComponent(alias.trim())}`
  );
  return data;
};

export const getUserUrls = async ({
  search = "",
  status = "all",
  sort = "newest",
  page = 1,
  limit = 10,
} = {}) => {
  const { data } = await axiosInstance.get("/api/urls", {
    params: { search, status, sort, page, limit },
  });
  return data;
};

export const updateUserUrl = async (id, payload) => {
  const { data } = await axiosInstance.patch(`/api/urls/${id}`, payload);
  return data;
};

export const deleteUserUrl = async (id) => {
  const { data } = await axiosInstance.delete(`/api/urls/${id}`);
  return data;
};

export const getUrlAnalytics = async (id, days = 30) => {
  const { data } = await axiosInstance.get(`/api/urls/${id}/analytics`, {
    params: { days },
  });
  return data;
};

export const getAnalyticsOverview = async (days = 14) => {
  const { data } = await axiosInstance.get("/api/analytics/overview", {
    params: { days },
  });
  return data;
};
