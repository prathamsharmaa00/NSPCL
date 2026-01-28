// app/login.tsx
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as Device from "expo-device"; // ✅ AUDIT: Root Check
import * as ScreenCapture from "expo-screen-capture"; // ✅ AUDIT: Screen Capture Prevention
import React, { useEffect, useState } from "react";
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
import { api, handleApiError } from "../services/api";

const LoginScreen: React.FC = () => {
  const router = useRouter();

  // ✅ AUDIT: Prevent screen recording on sensitive login screen
  ScreenCapture.usePreventScreenCapture();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loading, setLoading] = useState(false);

  // ✅ AUDIT: Check for compromised device
  useEffect(() => {
    const checkSecurity = async () => {
      const isRooted = await Device.isRootedExperimentalAsync();
      if (isRooted) {
        Alert.alert(
          "Security Warning",
          "This device appears to be rooted. Usage may be restricted."
        );
      }
    };
    checkSecurity();
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const authToken = await SecureStore.getItemAsync("authToken");
        const securityCodeSet = await SecureStore.getItemAsync(
          "securityCodeSet"
        );

        // If auth token exists, try to auto-route
        // if (authToken) {
        //   if (securityCodeSet === "true") {
        //     router.replace("/security-code-login");
        //   } else {
        //     router.replace("/home_screen");
        //   }
        // }
      } catch (err) {
        console.log("Session check error:", err);
      } finally {
        setCheckingSession(false);
      }
    };
    checkSession();
  }, []);

  const handleLogin = async () => {
    if (!username || !password) {
      Alert.alert("Error", "Please enter both email and password");
      return;
    }

    try {
      setLoading(true);

      // Audit: Ensure HTTPS is used (enforced in api.ts)
      const res = await api.post("/api/auth/login", {
        email: username.trim(),
        password,
      });
      // ✅ 2FA CHECK
      if (res.data.require2FA && res.data.tempToken) {
        setLoading(false);
        // Navigate to 2FA screen, passing the temp token
        router.push({
          pathname: "/login-2fa",
          params: { tempToken: res.data.tempToken },
        } as any);
        return; // Stop here
      }
      const { token, vendor } = res.data ?? {};

      if (!token) {
        throw new Error("Invalid server response: No token received");
      }

      // ✅ Store session securely
      await SecureStore.setItemAsync("authToken", token);

      // Store minimal vendor info
      if (vendor) {
        await SecureStore.setItemAsync("vendorInfo", JSON.stringify(vendor));
      }

      // Store email for PIN login convenience
      await SecureStore.setItemAsync("vendorEmail", username.trim());

      // ✅ Check if the backend says the user has a PIN set (if your backend sends this flag)
      // Or check local storage if you rely on that.
      // Ideally, backend response `vendor` object should have `hasPin: true/false`.
      // For now, assuming successful login means we can proceed.

      // We assume if they log in successfully here, they might want to set up a PIN if they haven't.
      // But your logic relies on `securityCodeSet`.
      // If the user *just* logged in, they might not have set a PIN on this device yet.

      // Navigate to Home
      router.replace("/home_screen");
    } catch (error: any) {
      handleApiError(error);
      // Audit: Generic error message is handled in handleApiError or here
    } finally {
      setLoading(false);
    }
  };

  const goToRegister = () => router.push("/register");

  // Only show PIN login button if we actually have a record of it being set locally
  const goToPinLogin = async () => {
    // Navigate regardless of local flag, because user might have cleared app data
    // but still has an account. The new SecurityCodeLogin screen asks for Email + PIN.
    router.push("/security-code-login");
  };

  if (checkingSession) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Verifying security...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.headerBox}>
          <Text style={styles.appTitle}>Vendor Samadhan Portal</Text>
          <Text style={styles.appSubtitle}>
            Secure login for vendors & admins
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Login</Text>

          <Text style={styles.label}>Email</Text>
          <View style={styles.inputContainer}>
            <MaterialCommunityIcons
              name="email-outline"
              size={20}
              color="#6B7280"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.inputField}
              placeholder="Enter email"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <Text style={styles.label}>Password</Text>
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
            onPress={() => router.push("/forgot-password")}
            style={{ alignSelf: "flex-end", marginBottom: 15 }}
          >
            <Text style={{ color: "#4F46E5", fontSize: 14, fontWeight: "500" }}>
              Forgot Password?
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading ? "Authenticating..." : "Login"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={goToRegister}
          >
            <Text style={styles.secondaryButtonText}>Create New Account</Text>
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity style={styles.pinButton} onPress={goToPinLogin}>
            <Text style={styles.pinButtonText}>
              Login with 4-digit Security Code
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default LoginScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#EEF2FF" },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 24,
    justifyContent: "center",
  },
  headerBox: { marginBottom: 24 },
  appTitle: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    color: "#111827",
  },
  appSubtitle: {
    fontSize: 13,
    textAlign: "center",
    color: "#6B7280",
    marginTop: 4,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 16,
    color: "#111827",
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
  primaryButtonText: { color: "white", fontSize: 16, fontWeight: "600" },
  secondaryButton: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#10B981",
    paddingVertical: 10,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#059669",
    fontSize: 15,
    fontWeight: "600",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 16,
  },
  divider: { flex: 1, height: 1, backgroundColor: "#E5E7EB" },
  dividerText: { marginHorizontal: 8, fontSize: 11, color: "#9CA3AF" },
  pinButton: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#6366F1",
    paddingVertical: 10,
    alignItems: "center",
  },
  pinButtonText: {
    color: "#4F46E5",
    fontSize: 14,
    fontWeight: "600",
  },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { fontSize: 16, color: "#4B5563" },
});
