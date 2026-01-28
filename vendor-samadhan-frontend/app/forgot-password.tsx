// app/forgot-password.tsx
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api";

const ForgotPasswordScreen: React.FC = () => {
  // Step 1 fields
  const [email, setEmail] = useState("");
  const [answer1, setAnswer1] = useState("");
  const [answer2, setAnswer2] = useState("");
  const [verificationError, setVerificationError] = useState("");

  // Step 2 fields
  const [isVerified, setIsVerified] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null); // token from backend

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // STEP 1: call backend /api/auth/vendor/verify-identity
  const handleVerifyIdentity = async () => {
    setVerificationError("");
    setSuccessMessage("");

    if (!email || !answer1 || !answer2) {
      setVerificationError("Please fill all fields to verify identity.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        email: email.trim(),
        securityAnswer1: answer1.trim(),
        securityAnswer2: answer2.trim(),
      };

      // backend verifyIdentity controller
      const res = await api.post("/api/auth/vendor/verify-identity", payload);

      // { message: "Identity Verified", token: tempToken }
      const token = res.data?.token;
      if (!token) {
        setVerificationError(
          "Verification succeeded but token missing. Please try again."
        );
        return;
      }

      setResetToken(token);
      setIsVerified(true);
    } catch (error: any) {
      handleApiError(error);
      const msg =
        error?.response?.data?.message || "Details do not match our records.";
      setVerificationError(msg);
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: call backend /api/auth/vendor/reset-password with Bearer token
  const handleResetPassword = async () => {
    setPasswordError("");
    setSuccessMessage("");

    if (!newPassword || !confirmNewPassword) {
      setPasswordError("Please enter and confirm password.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    if (!resetToken) {
      setPasswordError("Session expired. Please verify your identity again.");
      setIsVerified(false);
      return;
    }

    try {
      setLoading(true);

      await api.post(
        "/api/auth/vendor/reset-password",
        { newPassword },
        {
          headers: {
            Authorization: `Bearer ${resetToken}`,
          },
        }
      );

      setSuccessMessage("Password reset successfully! Redirecting to login...");
      Alert.alert(
        "Success",
        "Password reset successfully. Please login again.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/login"),
          },
        ]
      );
    } catch (error: any) {
      handleApiError(error);
      const msg =
        error?.response?.data?.message ||
        "Could not reset password. Please try again.";
      setPasswordError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => router.back();

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* HEADER */}
          <LinearGradient colors={["#1C3E8A", "#2563EB"]} style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Text style={styles.backIcon}>{"←"}</Text>
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Forgot Password</Text>
            <Text style={styles.headerSubtitle}>
              Verify your identity to reset your password
            </Text>
          </LinearGradient>

          {/* CARD */}
          <View style={styles.card}>
            {!isVerified ? (
              <>
                <Text style={styles.cardTitle}>Verify Identity</Text>
                <Text style={styles.cardSubtitle}>
                  Enter your registered email and answer the security questions.
                </Text>

                {/* EMAIL */}
                <Text style={styles.label}>Registered Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your registered email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                {/* QUESTION 1 */}
                <Text style={styles.label}>Security Question 1</Text>
                <Text style={styles.helper}>
                  In which city is your office located?
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Your answer"
                  value={answer1}
                  onChangeText={setAnswer1}
                />

                {/* QUESTION 2 */}
                <Text style={styles.label}>Security Question 2</Text>
                <Text style={styles.helper}>What is your company name?</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Your answer"
                  value={answer2}
                  onChangeText={setAnswer2}
                />

                {verificationError ? (
                  <Text style={styles.error}>{verificationError}</Text>
                ) : null}

                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleVerifyIdentity}
                  disabled={loading}
                >
                  <Text style={styles.primaryButtonText}>
                    {loading ? "Verifying..." : "Verify & Continue"}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* RESET PASSWORD */}
                <Text style={styles.cardTitle}>Reset Password</Text>
                <Text style={styles.cardSubtitle}>
                  Create a new password for your account
                </Text>

                <Text style={styles.label}>New Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter new password"
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                />

                <Text style={styles.label}>Confirm New Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Confirm password"
                  secureTextEntry
                  value={confirmNewPassword}
                  onChangeText={setConfirmNewPassword}
                />

                {passwordError ? (
                  <Text style={styles.error}>{passwordError}</Text>
                ) : null}
                {successMessage ? (
                  <Text style={styles.success}>{successMessage}</Text>
                ) : null}

                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleResetPassword}
                  disabled={loading}
                >
                  <Text style={styles.primaryButtonText}>
                    {loading ? "Saving..." : "Reset Password"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handleBack}
                >
                  <Text style={styles.secondaryButtonText}>Back to Login</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ForgotPasswordScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#EEF2FF" },
  container: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },

  header: {
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 20,
    marginTop: 14,
    marginBottom: 18,
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  backIcon: { color: "#fff", fontSize: 20, fontWeight: "700" },
  headerTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  headerSubtitle: { color: "#e6e9ff", fontSize: 13, marginTop: 4 },

  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  cardTitle: { fontSize: 18, fontWeight: "700", marginBottom: 4 },
  cardSubtitle: { fontSize: 13, color: "#6B7280", marginBottom: 14 },

  label: { fontSize: 13, color: "#444", marginTop: 12, marginBottom: 4 },
  helper: { fontSize: 11, color: "#888", marginBottom: 4 },

  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
  },

  primaryButton: {
    backgroundColor: "#2563EB",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 20,
  },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "600" },

  secondaryButton: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#d0d7ff",
    alignItems: "center",
  },
  secondaryButtonText: { color: "#1D4ED8", fontSize: 14, fontWeight: "600" },

  error: { color: "#DC2626", fontSize: 12, marginTop: 6 },
  success: { color: "#16A34A", fontSize: 12, marginTop: 6 },
});
