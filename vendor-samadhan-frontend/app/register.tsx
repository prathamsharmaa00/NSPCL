// File: app/register.tsx
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { Link, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useState } from "react";
import {
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api";

const { width, height } = Dimensions.get("window");

// --- Default form structure ---
const formFields = {
  vendorName: "",
  companyName: "",
  location: "",
  registeredAddress: "",
  email: "",
  phoneNumber: "",
  password: "",
  confirmPassword: "",
  securityPin: "",
  vendorType: "",
  branch: "",
} as const;

type FormField = keyof typeof formFields;
type FormState = { [K in FormField]: string };

// Map UI labels/keys to backend-expected values
const VENDOR_TYPE_MAP: Record<string, string> = {
  OEM: "OEM",
  DEALER: "Dealer",
  TRADER: "Trader",
  SELLER: "Saler",
};

const BRANCH_MAP: Record<string, string> = {
  Bhilai: "Bhilai",
  Durgapur: "Durgapur",
  Rourkela: "Rourkela",
  Corporate: "Corporate",
};

export default function RegisterScreen(): React.ReactElement {
  const router = useRouter();
  const [formData, setFormData] = useState<FormState>({ ...formFields });
  const [isMsme, setIsMsme] = useState<boolean>(false); // MSME slider state
  const [errors, setErrors] = useState<Record<FormField, string>>(() =>
    Object.keys(formFields).reduce((acc, k) => {
      acc[k as FormField] = "";
      return acc;
    }, {} as Record<FormField, string>)
  );
  const [loading, setLoading] = useState<boolean>(false);

  const handleInputChange = (field: FormField, value: string): void => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    const err = validateFieldSync(field, value);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const validateFieldSync = (field: FormField, value: string): string => {
    let error = "";

    switch (field) {
      case "email": {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!value.trim()) error = "Email is required";
        else if (!emailRegex.test(value)) error = "Enter valid email";
        // Requirement: Email cannot start with capital letter
        else if (/^[A-Z]/.test(value.trim()))
          error = "Email cannot start with a capital letter";
        break;
      }
      case "phoneNumber": {
        // Requirement: Must start with +91 followed by 10 digits
        if (!value.trim()) {
          error = "Phone number is required";
        } else if (!value.startsWith("+91")) {
          error = "Phone number must start with +91";
        } else {
          // Remove +91 prefix to check remaining digits
          const numberPart = value.substring(3);
          if (!/^\d{10}$/.test(numberPart)) {
            error = "Enter 10-digit number after +91";
          }
        }
        break;
      }
      case "vendorName":
        if (!value.trim()) error = "Vendor name required";
        break;
      case "companyName":
        if (!value.trim()) error = "Company name required";
        break;
      case "location":
        if (!value.trim()) error = "Location required";
        break;
      case "registeredAddress":
        if (!value.trim()) error = "Address required";
        else if (value.length < 10) error = "Address must be 10+ chars";
        break;
      case "password":
        if (!value.trim()) error = "Password is required";
        else if (value.length < 6)
          error = "Password must be at least 6 characters";
        break;
      case "confirmPassword":
        if (!value.trim()) error = "Confirm Password is required";
        else if (value !== formData.password) error = "Passwords do not match";
        break;
      case "securityPin": {
        const digits = value.replace(/\D/g, "");
        if (!digits) error = "Security PIN is required";
        else if (!/^\d{4}$/.test(digits)) error = "PIN must be 4 digits";
        break;
      }
      case "vendorType":
        if (!value) error = "Select vendor type";
        else if (!Object.keys(VENDOR_TYPE_MAP).includes(value))
          error = "Invalid vendor type";
        break;
      case "branch":
        if (!value) error = "Select branch";
        else if (!Object.keys(BRANCH_MAP).includes(value))
          error = "Invalid branch";
        break;
    }

    return error;
  };

  const validateForm = (): boolean => {
    const newErrors: Record<FormField, string> = {
      vendorName: "",
      companyName: "",
      location: "",
      registeredAddress: "",
      email: "",
      phoneNumber: "",
      password: "",
      confirmPassword: "",
      securityPin: "",
      vendorType: "",
      branch: "",
    };

    let isValid = true;

    (Object.keys(formData) as FormField[]).forEach((field) => {
      const err = validateFieldSync(field, formData[field]);
      newErrors[field] = err;
      if (err) isValid = false;
    });

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleRegister = async (): Promise<void> => {
    if (!validateForm()) {
      Alert.alert("Error", "Please fix all errors before submitting.");
      return;
    }

    try {
      setLoading(true);

      const cleanedPin = formData.securityPin.replace(/\D/g, "");

      const mappedVendorType =
        VENDOR_TYPE_MAP[formData.vendorType] || formData.vendorType;
      const mappedBranch = BRANCH_MAP[formData.branch] || formData.branch;

      // 🔥 IMPORTANT: match backend exactly
      // backend expects: Branch, VendorType, isMSME
      const payload = {
        VendorName: formData.vendorName,
        companyName: formData.companyName,
        phone: formData.phoneNumber,
        email: formData.email,
        location: formData.location,
        password: formData.password,
        securityPin: cleanedPin,
        registeredAddress: formData.registeredAddress,
        VendorType: mappedVendorType,
        Branch: mappedBranch,
        isMSME: isMsme, // ✅ correct key + case for backend
      };

      const response = await api.post("/api/auth/vendor/register", payload);
      const data = response.data || {};
      console.log("Register response:", data);

      const token: string | undefined =
        data?.token || data?.authToken || data?.accessToken;
      const vendor =
        data?.vendor || data?.vendorInfo || data?.vendorData || null;

      if (token) {
        await SecureStore.setItemAsync("authToken", token);
        await SecureStore.setItemAsync("securityCodeSet", "true");
        // ✅ FIX: Store email for convenience if you want auto-fill later
        await SecureStore.setItemAsync("vendorEmail", formData.email);
        const vendorToStore: any = {};
        if (vendor) {
          vendorToStore.id =
            vendor.id || vendor._id || vendor.vendorId || undefined;
          vendorToStore.Vendorname =
            vendor.Vendorname ||
            vendor.VendorName ||
            vendor.vendorName ||
            vendor.name ||
            formData.vendorName;
          vendorToStore.VendorName =
            vendor.VendorName ||
            vendor.Vendorname ||
            vendor.vendorName ||
            vendor.name ||
            formData.vendorName;
          vendorToStore.vendorId =
            vendor.vendorId || vendor.vendorID || undefined;
          vendorToStore.profilePicture =
            vendor.profilePicture || vendor.avatar || undefined;
          vendorToStore.email = vendor.email || formData.email;
          vendorToStore.companyName =
            vendor.companyName || formData.companyName;
          // ✅ store MSME correctly from backend (fallback to current toggle)
          vendorToStore.isMSME = vendor.isMSME ?? vendor.isMsme ?? isMsme;
        } else {
          vendorToStore.id = undefined;
          vendorToStore.Vendorname = formData.vendorName;
          vendorToStore.VendorName = formData.vendorName;
          vendorToStore.vendorId = undefined;
          vendorToStore.profilePicture = undefined;
          vendorToStore.email = formData.email;
          vendorToStore.companyName = formData.companyName;
          vendorToStore.isMSME = isMsme;
        }

        try {
          await SecureStore.setItemAsync(
            "vendorInfo",
            JSON.stringify(vendorToStore)
          );
        } catch (err) {
          console.log("Failed to persist vendorInfo:", err);
        }

        Alert.alert("Success", "Registration successful — you're logged in.", [
          {
            text: "OK",
            onPress: () => router.replace("/home_screen"),
          },
        ]);
        return;
      }

      Alert.alert(
        "Registered",
        "Registration completed but token was not returned. Please login.",
        [{ text: "OK", onPress: () => router.replace("/auth") }]
      );
    } catch (error: any) {
      console.log("register error:", error?.response?.data || error);
      handleApiError(error);
      const msg =
        error?.response?.data?.message ||
        "Registration failed. Please try again.";
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  // const formatPhoneNumber = (text: string): string => {
  //   const cleaned = text.replace(/\D/g, "").slice(0, 10);
  //   let formatted = "";
  //   if (cleaned.length > 0) formatted = "(" + cleaned.slice(0, 3);
  //   if (cleaned.length > 3) formatted += ") " + cleaned.slice(3, 6);
  //   if (cleaned.length > 6) formatted += "-" + cleaned.slice(6, 10);
  //   return formatted;
  // };

  const handlePhoneChange = (text: string): void => {
    // Simple logic: If empty, set empty. If user types numbers, ensure +91 prefix.
    // This can be annoying if not handled carefully.
    // Better approach: Let user type, validate on change/blur.
    // For this implementation, I will just update state and let validation handle the error message.
    handleInputChange("phoneNumber", text);
  };

  const handleTemporaryPass = (): void => {
    router.replace("/home_screen");
  };

  const vendorTypeOptions = ["OEM", "DEALER", "TRADER", "SELLER"];
  const branchOptions = ["Bhilai", "Durgapur", "Rourkela", "Corporate"];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerBackground} />

          <View style={styles.headerContent}>
            <View style={styles.headerIconWrapper}>
              <MaterialCommunityIcons
                name="account-plus"
                size={50}
                color="white"
              />
            </View>
            <Text style={styles.headerTitle}>NSPCL</Text>
            <Text style={styles.headerSubtitle}>Vendor Registration</Text>
          </View>

          <View style={styles.cardWrapper}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Create Your Account</Text>
              <Text style={styles.cardSubtitle}>
                Register to access Vendor Samadhan Portal
              </Text>

              {/* MSME Slider (top) */}
              <View style={styles.msmeRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.msmeLabel}>
                    Are you registered as MSME?
                  </Text>
                  <Text style={styles.msmeHint}>
                    Toggle if your company is MSME-registered
                  </Text>
                </View>
                <Switch value={isMsme} onValueChange={setIsMsme} />
              </View>

              {/* Vendor Type */}
              <Text style={styles.inputLabel}>Vendor Type</Text>
              <View
                style={[
                  styles.pickerContainer,
                  errors.vendorType && styles.inputError,
                ]}
              >
                <MaterialCommunityIcons
                  name="domain"
                  size={20}
                  color="#888"
                  style={styles.icon}
                />
                <View style={styles.pickerInner}>
                  <Picker
                    selectedValue={formData.vendorType}
                    onValueChange={(
                      itemValue: string | number,
                      _itemIndex: number
                    ) => handleInputChange("vendorType", String(itemValue))}
                    mode="dropdown"
                  >
                    <Picker.Item label="Select vendor type..." value="" />
                    {vendorTypeOptions.map((opt) => (
                      <Picker.Item key={opt} label={opt} value={opt} />
                    ))}
                  </Picker>
                </View>
              </View>
              {errors.vendorType ? (
                <Text style={styles.errorText}>{errors.vendorType}</Text>
              ) : null}

              {/* Branch */}
              <Text style={styles.inputLabel}>Branch</Text>
              <View
                style={[
                  styles.pickerContainer,
                  errors.branch && styles.inputError,
                ]}
              >
                <MaterialCommunityIcons
                  name="map-marker-radius"
                  size={20}
                  color="#888"
                  style={styles.icon}
                />
                <View style={styles.pickerInner}>
                  <Picker
                    selectedValue={formData.branch}
                    onValueChange={(
                      itemValue: string | number,
                      _itemIndex: number
                    ) => handleInputChange("branch", String(itemValue))}
                    mode="dropdown"
                  >
                    <Picker.Item label="Select branch..." value="" />
                    {branchOptions.map((opt) => (
                      <Picker.Item key={opt} label={opt} value={opt} />
                    ))}
                  </Picker>
                </View>
              </View>
              {errors.branch ? (
                <Text style={styles.errorText}>{errors.branch}</Text>
              ) : null}

              {renderInput("Vendor Name", "vendorName", "account-outline")}
              {renderInput(
                "Company / Firm Name",
                "companyName",
                "office-building"
              )}
              {renderInput(
                "Phone Number (+91...)",
                "phoneNumber",
                "phone-outline",
                handlePhoneChange,
                {
                  keyboardType: "phone-pad",
                }
              )}
              {renderInput("Email Address", "email", "email-outline")}
              {renderInput(
                "Location / Place",
                "location",
                "map-marker-outline"
              )}
              {renderInput("Password", "password", "lock-outline", undefined, {
                secure: true,
              })}
              {renderInput(
                "Confirm Password",
                "confirmPassword",
                "lock-check-outline",
                undefined,
                {
                  secure: true,
                }
              )}
              {renderInput(
                "4-digit Security PIN",
                "securityPin",
                "shield-key-outline",
                undefined,
                { secure: true, keyboardType: "number-pad", maxLength: 4 }
              )}

              <Text style={styles.inputLabel}>Registered Address</Text>
              <View
                style={[
                  styles.addressInputContainer,
                  errors.registeredAddress && styles.inputError,
                ]}
              >
                <MaterialCommunityIcons
                  name="home-outline"
                  size={20}
                  color="#888"
                  style={[styles.icon, { marginTop: 8 }]}
                />
                <TextInput
                  placeholder="Enter complete registered address"
                  style={styles.addressInput}
                  value={formData.registeredAddress}
                  onChangeText={(text: string) =>
                    handleInputChange("registeredAddress", text)
                  }
                  multiline
                  textAlignVertical="top"
                />
              </View>
              {errors.registeredAddress ? (
                <Text style={styles.errorText}>{errors.registeredAddress}</Text>
              ) : null}

              <TouchableOpacity
                style={styles.registerButton}
                onPress={handleRegister}
                disabled={loading}
              >
                <Text style={styles.buttonText}>
                  {loading ? "Registering..." : "Register"}
                </Text>
              </TouchableOpacity>

              <View style={styles.registerContainer}>
                <Text style={styles.registerText}>
                  Already have an account?{" "}
                </Text>
                <Link href="/login" style={styles.registerLink}>
                  Login
                </Link>
              </View>

              <View style={styles.footerCopyright}>
                <Text style={styles.footerText}>
                  © {new Date().getFullYear()} NSPCL. All rights reserved.
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  function renderInput(
    label: string,
    field: FormField,
    icon: string,
    customHandler?: (text: string) => void,
    options?: { secure?: boolean; keyboardType?: any; maxLength?: number }
  ): React.ReactElement {
    return (
      <React.Fragment key={field}>
        <Text style={styles.inputLabel}>{label}</Text>
        <View
          style={[styles.inputContainer, errors[field] && styles.inputError]}
        >
          <MaterialCommunityIcons
            name={icon as any}
            size={20}
            color="#888"
            style={styles.icon}
          />
          <TextInput
            placeholder={"Enter " + label.toLowerCase()}
            style={styles.input}
            value={formData[field]}
            onChangeText={(text: string) =>
              customHandler
                ? customHandler(text)
                : handleInputChange(field, text)
            }
            secureTextEntry={options?.secure}
            keyboardType={options?.keyboardType}
            maxLength={options?.maxLength}
          />
        </View>
        {errors[field] ? (
          <Text style={styles.errorText}>{errors[field]}</Text>
        ) : null}
      </React.Fragment>
    );
  }
}

// Styles (unchanged except MSME styles already present)
const HEADER_HEIGHT = 300;
const OVERLAP_MARGIN = 50;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 220,
    backgroundColor: "#F7F7F7",
    minHeight: height + 200,
  },

  headerBackground: {
    position: "absolute",
    top: 0,
    width: width,
    height: HEADER_HEIGHT,
    backgroundColor: "#1C3E8A",
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },

  headerContent: {
    width: width,
    height: HEADER_HEIGHT - OVERLAP_MARGIN,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 70,
  },
  headerIconWrapper: {
    padding: 15,
    borderRadius: 50,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    marginBottom: 10,
  },
  headerTitle: { fontSize: 24, fontWeight: "bold", color: "white" },
  headerSubtitle: { fontSize: 16, color: "#D4E2F9" },

  cardWrapper: { width: width, alignItems: "center" },
  card: {
    width: width * 0.9,
    backgroundColor: "white",
    borderRadius: 20,
    padding: 25,
    marginTop: -OVERLAP_MARGIN,
    marginBottom: 40,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },

  cardTitle: { fontSize: 20, fontWeight: "bold", textAlign: "center" },
  cardSubtitle: {
    fontSize: 14,
    textAlign: "center",
    color: "#666",
    marginBottom: 10,
  },

  msmeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 12,
  },
  msmeLabel: { fontSize: 14, fontWeight: "600" },
  msmeHint: { fontSize: 11, color: "#666" },

  inputLabel: {
    fontSize: 14,
    marginTop: 12,
    marginBottom: 8,
    color: "#555",
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    paddingHorizontal: 15,
    height: 50,
  },
  addressInputContainer: {
    flexDirection: "row",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    minHeight: 100,
  },

  pickerContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    paddingHorizontal: 8,
    height: 50,
  },
  pickerInner: {
    flex: 1,
    justifyContent: "center",
  },

  icon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16 },
  addressInput: { flex: 1, fontSize: 16, minHeight: 80 },

  inputError: {
    borderWidth: 1,
    borderColor: "red",
    backgroundColor: "#FFF5F5",
  },
  errorText: { color: "red", fontSize: 12, marginTop: 5 },

  registerButton: {
    backgroundColor: "#007BFF",
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 30,
  },
  buttonText: { color: "white", fontSize: 18, fontWeight: "bold" },

  /* Temporary Pass button styles (disabled for now)
    temporaryPassButton: {
        flexDirection: "row",
        justifyContent: "center",
        paddingVertical: 12,
        borderRadius: 10,
        borderWidth: 1,
        marginTop: 15,
        borderColor: "#DDD",
    },
    temporaryIcon: { marginRight: 8 },
    temporaryPassText: { color: "#666" },
    */

  registerContainer: {
    marginTop: 15,
    flexDirection: "row",
    justifyContent: "center",
  },
  registerText: { fontSize: 14, color: "#666" },
  registerLink: { fontSize: 14, color: "#007BFF", fontWeight: "bold" },

  footerCopyright: {
    marginTop: 20,
    alignItems: "center",
  },
  footerText: { fontSize: 12, color: "#999" },
});
