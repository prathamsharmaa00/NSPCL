// // app/security-code-login.tsx
// import { useRouter } from "expo-router";
// import * as SecureStore from "expo-secure-store";
// import React, { useState } from "react";
// import {
//   Alert,
//   KeyboardAvoidingView,
//   Platform,
//   StyleSheet,
//   Text,
//   TextInput,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import { SafeAreaView } from "react-native-safe-area-context";
// import { api, handleApiError } from "../services/api"; // your shared api helper

// const STORAGE_KEYS = {
//   AUTH_TOKEN: "authToken",
//   VENDOR_EMAIL: "vendorEmail",
//   VENDOR_INFO: "vendorInfo",
// };

// const SecurityCodeLogin: React.FC = () => {
//   const router = useRouter();
//   const [email, setEmail] = useState("");
//   const [pin, setPin] = useState("");
//   const [loading, setLoading] = useState(false);

//   // Helper to read vendorEmail (or vendorInfo -> email fallback)
//   const readStoredEmail = async (): Promise<string | null> => {
//     try {
//       const emailFromKey = await SecureStore.getItemAsync(
//         STORAGE_KEYS.VENDOR_EMAIL
//       );
//       if (emailFromKey) return emailFromKey;

//       // fallback: try vendorInfo JSON (if you saved vendor info object earlier)
//       const vinf = await SecureStore.getItemAsync(STORAGE_KEYS.VENDOR_INFO);
//       if (!vinf) return null;
//       try {
//         const obj = JSON.parse(vinf);
//         return obj?.email ?? obj?.username ?? null;
//       } catch {
//         // invalid JSON -> ignore
//         return null;
//       }
//     } catch (err) {
//       console.warn("readStoredEmail error", err);
//       return null;
//     }
//   };

//   const handleVerify = async () => {
//     if (pin.trim().length !== 4) {
//       Alert.alert("Error", "Please enter your 4-digit code");
//       return;
//     }

//     setLoading(true);

//     try {
//       const email = await readStoredEmail();
//       if (!email) {
//         Alert.alert(
//           "Session error",
//           "We could not find your account details. Please login with email & password again."
//         );
//         // go back to username login
//         router.replace("/login");
//         return;
//       }

//       // POST to backend endpoint: /api/auth/vendor/login-pin?email=<email>
//       // body: { securityPin: '1234' } (your backend expects securityPin in body)
//       const res = await api.post("/api/auth/vendor/quick-login", {
//         email: email,
//         securityPin: pin,
//       });

//       // expect backend to return { token, vendor } or similar
//       const token = res?.data?.token;
//       const vendor = res?.data?.vendor;

//       if (!token) {
//         throw new Error("Authentication failed.");
//       }

//       // Save token for future API calls
//       await SecureStore.setItemAsync(STORAGE_KEYS.AUTH_TOKEN, token);

//       // Save vendor info if returned (stringify)
//       if (vendor) {
//         try {
//           await SecureStore.setItemAsync(
//             STORAGE_KEYS.VENDOR_INFO,
//             JSON.stringify(vendor)
//           );
//         } catch (e) {
//           console.warn("Failed saving vendorInfo", e);
//         }
//       }

//       // success -> navigate to home
//       router.replace("/home_screen");
//     } catch (error: any) {
//       // central error handling + friendly message
//       handleApiError(error);
//       const msg =
//         error?.response?.data?.message ??
//         error?.message ??
//         "Invalid security code. Please try again.";
//       Alert.alert("Error", msg);
//       setPin("");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleForgotPin = () => {
//     // send to your existing forgot-pin flow (you called it /forget-pin earlier)
//     router.replace("/forget-pin");
//   };

//   const handleBackToLogin = () => {
//     router.replace("/login");
//   };

//   return (
//     <SafeAreaView style={styles.safeArea}>
//       <KeyboardAvoidingView
//         style={styles.container}
//         behavior={Platform.OS === "ios" ? "padding" : undefined}
//       >
//         <View style={styles.card}>
//           <Text style={styles.title}>Enter Security Code</Text>
//           <Text style={styles.subtitle}>
//             Use your 4-digit security code for quick access.
//           </Text>

//           <TextInput
//             style={styles.input}
//             placeholder="●●●●"
//             value={pin}
//             onChangeText={setPin}
//             keyboardType="numeric"
//             maxLength={4}
//             secureTextEntry
//             editable={!loading}
//           />

//           <TouchableOpacity
//             style={styles.primaryButton}
//             onPress={handleVerify}
//             disabled={loading}
//             activeOpacity={0.85}
//           >
//             <Text style={styles.primaryButtonText}>
//               {loading ? "Checking…" : "Unlock"}
//             </Text>
//           </TouchableOpacity>

//           <TouchableOpacity style={styles.linkButton} onPress={handleForgotPin}>
//             <Text style={styles.linkButtonText}>Forgot PIN?</Text>
//           </TouchableOpacity>

//           <TouchableOpacity
//             style={styles.secondaryButton}
//             onPress={handleBackToLogin}
//           >
//             <Text style={styles.secondaryButtonText}>Back to Email Login</Text>
//           </TouchableOpacity>
//         </View>
//       </KeyboardAvoidingView>
//     </SafeAreaView>
//   );
// };

// export default SecurityCodeLogin;

// const styles = StyleSheet.create({
//   safeArea: {
//     flex: 1,
//     backgroundColor: "#EEF2FF",
//   },
//   container: {
//     flex: 1,
//     paddingHorizontal: 20,
//     paddingBottom: 24,
//     justifyContent: "center",
//   },
//   card: {
//     backgroundColor: "#FFFFFF",
//     borderRadius: 20,
//     padding: 18,
//     shadowColor: "#000",
//     shadowOpacity: 0.08,
//     shadowRadius: 6,
//     shadowOffset: { width: 0, height: 3 },
//   },
//   title: {
//     fontSize: 20,
//     fontWeight: "700",
//     color: "#111827",
//     marginBottom: 8,
//     textAlign: "center",
//   },
//   subtitle: {
//     fontSize: 13,
//     color: "#6B7280",
//     textAlign: "center",
//     marginBottom: 20,
//   },
//   input: {
//     borderRadius: 12,
//     borderWidth: 1,
//     borderColor: "#E5E7EB",
//     paddingHorizontal: 12,
//     paddingVertical: 10,
//     fontSize: 24,
//     letterSpacing: 10,
//     textAlign: "center",
//     backgroundColor: "#F9FAFB",
//   },
//   primaryButton: {
//     marginTop: 18,
//     borderRadius: 14,
//     backgroundColor: "#4F46E5",
//     alignItems: "center",
//     paddingVertical: 12,
//   },
//   primaryButtonText: {
//     color: "#FFFFFF",
//     fontSize: 16,
//     fontWeight: "600",
//   },
//   linkButton: {
//     marginTop: 10,
//     alignItems: "center",
//   },
//   linkButtonText: {
//     color: "#EF4444",
//     fontSize: 14,
//     fontWeight: "500",
//   },
//   secondaryButton: {
//     marginTop: 4,
//     borderRadius: 14,
//     borderWidth: 1,
//     borderColor: "#9CA3AF",
//     paddingVertical: 10,
//     alignItems: "center",
//   },
//   secondaryButtonText: {
//     color: "#4B5563",
//     fontSize: 14,
//     fontWeight: "500",
//   },
// });

// File: app/security-code-login.tsx
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useState, useEffect } from "react";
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

const STORAGE_KEYS = {
  AUTH_TOKEN: "authToken",
  VENDOR_EMAIL: "vendorEmail",
  VENDOR_INFO: "vendorInfo",
};

const SecurityCodeLogin: React.FC = () => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);

  // Auto-fill email if available from previous session
  useEffect(() => {
    const loadEmail = async () => {
      try {
        const savedEmail = await SecureStore.getItemAsync(
          STORAGE_KEYS.VENDOR_EMAIL
        );
        if (savedEmail) setEmail(savedEmail);
      } catch (e) {
        console.log("Error loading email", e);
      }
    };
    loadEmail();
  }, []);

  const handleVerify = async () => {
    if (!email.trim()) {
      Alert.alert("Error", "Please enter your email");
      return;
    }
    if (pin.trim().length !== 4) {
      Alert.alert("Error", "Please enter your 4-digit PIN");
      return;
    }

    setLoading(true);

    try {
      // POST to backend: Email + PIN
      const res = await api.post("/api/auth/vendor/quick-login", {
        email: email.trim(),
        securityPin: pin,
      });

      const token = res?.data?.token;
      const vendor = res?.data?.vendor;

      if (!token) {
        throw new Error("Authentication failed.");
      }

      // Save token & info
      await SecureStore.setItemAsync(STORAGE_KEYS.AUTH_TOKEN, token);
      if (vendor) {
        await SecureStore.setItemAsync(
          STORAGE_KEYS.VENDOR_INFO,
          JSON.stringify(vendor)
        );
      }
      // Update saved email for next time
      await SecureStore.setItemAsync(STORAGE_KEYS.VENDOR_EMAIL, email.trim());

      router.replace("/home_screen");
    } catch (error: any) {
      handleApiError(error);
      const msg = error?.response?.data?.message || "Invalid credentials.";
      Alert.alert("Error", msg);
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.card}>
          <Text style={styles.title}>Quick Login</Text>
          <Text style={styles.subtitle}>
            Enter your Email and 4-digit Security PIN.
          </Text>

          {/* EMAIL INPUT */}
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.inputText}
            placeholder="Enter your email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!loading}
          />

          {/* PIN INPUT */}
          <Text style={styles.label}>Security PIN</Text>
          <TextInput
            style={styles.inputPin}
            placeholder="●●●●"
            value={pin}
            onChangeText={setPin}
            keyboardType="numeric"
            maxLength={4}
            secureTextEntry
            editable={!loading}
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleVerify}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading ? "Verifying..." : "Login"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.replace("/login")}
          >
            <Text style={styles.secondaryButtonText}>
              Back to Password Login
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SecurityCodeLogin;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#EEF2FF" },
  container: { flex: 1, paddingHorizontal: 20, justifyContent: "center" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    elevation: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
  },
  label: { fontSize: 13, color: "#374151", marginBottom: 6, fontWeight: "500" },
  inputText: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    padding: 12,
    fontSize: 16,
    backgroundColor: "#F9FAFB",
    marginBottom: 16,
  },
  inputPin: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    padding: 12,
    fontSize: 24,
    letterSpacing: 10,
    textAlign: "center",
    backgroundColor: "#F9FAFB",
    marginBottom: 20,
  },
  primaryButton: {
    backgroundColor: "#4F46E5",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryButtonText: { color: "#FFF", fontSize: 16, fontWeight: "600" },
  secondaryButton: { alignItems: "center", paddingVertical: 10 },
  secondaryButtonText: { color: "#6B7280", fontSize: 14 },
});
