// app/api.ts
import axios, { AxiosError } from "axios";
import { Alert } from "react-native";

// 🖥 CHANGE THIS to your laptop's IP + backend port
// Example: "http://10.10.118.199 :5000"
export const API_BASE_URL = "http://192.168.1.27:5000";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Optional helper if you want global auth header from login
export const setAuthToken = (token?: string | null) => {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
  }
};

export const handleApiError = (error: any) => {
  const axiosErr = error as AxiosError | any;

  if (axiosErr.message === "Network Error" || !axiosErr.response) {
    console.log("🌐 Network error / cannot reach backend");
    Alert.alert(
      "Network Error",
      "Cannot reach the server. Check:\n\n• Backend is running\n• Phone/emulator and laptop are on same Wi-Fi\n• API_BASE_URL IP & port are correct",
    );
    return;
  }

  const status = axiosErr.response?.status;
  const data = axiosErr.response?.data as any;

  console.log("API error status:", status, "data:", data);

  let message = "Something went wrong. Please try again.";

  if (data?.message) {
    message = data.message;
  } else if (status === 401) {
    message = "Session expired or unauthorized. Please login again.";
  } else if (status === 403) {
    message = "You do not have permission for this action.";
  } else if (status === 404) {
    message = "Requested resource not found.";
  } else if (status === 500) {
    message = "Server error. Please try again later.";
  }

  Alert.alert("Error", message);
};
