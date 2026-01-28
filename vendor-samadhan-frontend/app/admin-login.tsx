// File: app/admin-login.tsx
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api"; // 🔹 use your shared API client

const AdminLogin: React.FC = () => {
  const router = useRouter();
  const [username, setUsername] = useState(""); // this will act as email
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const handleLogin = async () => {
    if (!username || !password) {
      Alert.alert("Error", "Please enter both username and password");
      return;
    }

    try {
      setLoading(true);

      // 🔹 Backend expects: { email, password }
      const res = await api.post("/api/auth/admin/login", {
        email: username,
        password,
      });

      console.log("Admin login response:", res.data);

      // 🔹 Save token securely under the same key your admin dashboard expects
      // (your other screens read "authToken" from SecureStore).
      if (res.data?.token) {
        await SecureStore.setItemAsync("authToken", res.data.token);
      }

      // Optionally store some admin basic info
      if (res.data?.admin) {
        await SecureStore.setItemAsync(
          "adminInfo",
          JSON.stringify(res.data.admin)
        );
      }

      // Go to Admin Dashboard
      router.replace("/admin-dashboard");
    } catch (error: any) {
      handleApiError(error);
      const msg =
        error?.response?.data?.message ||
        "Admin login failed. Please check credentials.";
      Alert.alert("Login Failed", msg);
    } finally {
      setLoading(false);
    }
  };

  const handleTemporaryAccess = () => {
    // TEMP access button – always goes to dashboard (no API)
    // Useful for demo/testing; remove in production if you want strict auth.
    router.push("/admin-dashboard");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <LinearGradient
          colors={["#4C1D95", "#7C3AED"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <Text style={styles.headerTitle}>NSPCL Admin Portal</Text>
          <Text style={styles.headerSubtitle}>
            Sign in to manage vendors & issues
          </Text>
        </LinearGradient>

        <View style={styles.card}>
          <Text style={styles.title}>Admin Login</Text>

          <Text style={styles.label}>Username (Admin Email)</Text>
          <View style={styles.inputContainer}>
            <MaterialCommunityIcons
              name="account-tie"
              size={20}
              color="#6B7280"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.inputField}
              placeholder="Enter admin email"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <Text style={styles.label}>Password</Text>
          {/* PASSWORD INPUT */}
          <View style={styles.inputContainer}>
            <MaterialCommunityIcons
              name="lock-outline"
              size={20}
              color="#6B7280"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.inputField}
              placeholder="Enter password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!isPasswordVisible}
            />
            <TouchableOpacity
              onPress={() => setIsPasswordVisible(!isPasswordVisible)}
            >
              <MaterialCommunityIcons
                name={isPasswordVisible ? "eye-off" : "eye"}
                size={22}
                color="#6B7280"
              />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading ? "Logging in..." : "Login"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default AdminLogin;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EEF2FF",
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 24,
    justifyContent: "flex-start",
  },
  header: {
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    marginTop: 12,
    marginBottom: 18,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 4,
  },
  headerSubtitle: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    ...Platform.select({
      web: {
        boxShadow: "0 10px 25px rgba(15,23,42,0.10)",
      },
      default: {
        elevation: 4,
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
      },
    }),
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
    textAlign: "center",
  },
  label: {
    fontSize: 13,
    color: "#4B5563",
    marginBottom: 4,
    marginTop: 8,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 12,
    height: 50,
  },
  inputIcon: {
    marginRight: 10,
  },
  inputField: {
    flex: 1,
    fontSize: 15,
    color: "#111827",
    height: "100%",
  },
  primaryButton: {
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 14,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  orText: {
    marginHorizontal: 8,
    color: "#9CA3AF",
    fontSize: 12,
  },
  tempButton: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#6366F1",
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  tempButtonText: {
    color: "#4F46E5",
    fontSize: 15,
    fontWeight: "600",
  },
  tempHint: {
    marginTop: 4,
    fontSize: 11,
    color: "#6B7280",
  },
  demoBox: {
    marginTop: 18,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    padding: 10,
  },
  demoTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1D4ED8",
    marginBottom: 4,
  },
  demoText: {
    fontSize: 12,
    color: "#4B5563",
  },
});
