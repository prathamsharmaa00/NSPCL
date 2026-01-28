import { useLocalSearchParams, useRouter } from "expo-router";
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
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api";

export default function Login2FAScreen() {
  const router = useRouter();
  // Get the temp token passed from the login screen
  const { tempToken } = useLocalSearchParams<{ tempToken: string }>();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    if (code.length !== 6) {
      Alert.alert("Invalid Input", "Please enter the 6-digit code.");
      return;
    }

    setLoading(true);
    try {
      // Call the verification endpoint
      const res = await api.post("/api/auth/vendor/login-2fa", {
        tempToken,
        code,
      });

      const { token, vendor } = res.data;

      // Finalize Login
      await SecureStore.setItemAsync("authToken", token);
      if (vendor) {
        await SecureStore.setItemAsync("vendorInfo", JSON.stringify(vendor));
      }
      // Save email for quick PIN login later
      if (vendor?.email) {
        await SecureStore.setItemAsync("vendorEmail", vendor.email);
      }

      router.replace("/home_screen");
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.card}>
          <Text style={styles.title}>Two-Factor Authentication</Text>
          <Text style={styles.subtitle}>
            Enter the 6-digit OTP sent to your registered mobile number.
          </Text>

          <TextInput
            style={styles.input}
            placeholder="000000"
            keyboardType="numeric"
            maxLength={6}
            value={code}
            onChangeText={setCode}
            autoFocus
          />

          <TouchableOpacity
            style={styles.button}
            onPress={handleVerify}
            disabled={loading}
          >
            <Text style={styles.btnText}>
              {loading ? "Verifying..." : "Verify Code"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.replace("/login")}
            style={styles.cancelLink}
          >
            <Text style={styles.cancelText}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    elevation: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    color: "#111827",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 14,
    fontSize: 24,
    textAlign: "center",
    letterSpacing: 8,
    backgroundColor: "#F9FAFB",
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#4F46E5",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  btnText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  cancelLink: { marginTop: 20, alignItems: "center" },
  cancelText: { color: "#6B7280", fontSize: 14 },
});
