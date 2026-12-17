import axios from "axios";

const rawBaseUrl = import.meta.env.VITE_API_URL;
const baseURL = rawBaseUrl !== undefined ? rawBaseUrl : "http://localhost:5000";

const axiosInstance = axios.create({
  baseURL,
  timeout: 10000,
  withCredentials: true,
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      (error.request ? "Unable to reach the server. Please check your connection." : error.message) ||
      "An unexpected error occurred";

    return Promise.reject({
      message,
      code: error.response?.data?.code || "REQUEST_FAILED",
      status: error.response?.status || 0,
      data: error.response?.data || null,
    });
  }
);

export default axiosInstance;
