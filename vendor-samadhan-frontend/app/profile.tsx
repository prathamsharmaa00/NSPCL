// File: app/profile.tsx
import * as DocumentPicker from "expo-document-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "@react-navigation/native";
import { useCallback } from "react";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { Image } from "expo-image";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError, API_BASE_URL } from "../services/api";

type ProfileData = {
  id: string;
  VendorName: string;
  VendorType: string;
  companyName: string;
  Branch: string;
  phone: string;
  email: string;
  location: string;
  registeredAddress: string;
  vendorId: string;
  isMSME: boolean | null;
  profilePicture: string | null;
  isTwoFactorEnabled: boolean;
  twoFactorMethod?: "sms" | "none";
};

const MyProfileScreen: React.FC = () => {
  const isFocused = useIsFocused();
  const [profile, setProfile] = useState<ProfileData>({
    id: "",
    VendorName: "",
    VendorType: "",
    companyName: "",
    Branch: "",
    phone: "",
    email: "",
    location: "",
    registeredAddress: "",
    vendorId: "",
    isMSME: null,
    profilePicture: null,
    isTwoFactorEnabled: false,
    twoFactorMethod: "none",
  });

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Display URI for the image
  const [displayUri, setDisplayUri] = useState<string | null>(null);
  // Auth Token state for image headers
  const [authToken, setAuthToken] = useState<string | null>(null);

  // File to upload
  const [newAvatarFile, setNewAvatarFile] = useState<any>(null);

  const getMimeType = (uri: string) => {
    const extension = uri.split(".").pop()?.toLowerCase();
    if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
    if (extension === "png") return "image/png";
    return "image/jpeg";
  };

  const getSecureImageUrl = (dbPath: string | null) => {
    if (!dbPath) return null;
    if (dbPath.startsWith("http")) return dbPath;

    const filename = dbPath.split("/").pop();
    return `${API_BASE_URL}/api/files/${filename}`;
  };

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync("authToken");
      setAuthToken(token); // Save token for <Image /> component

      if (!token) {
        setLoading(false);
        return;
      }

      const headers: any = { Authorization: `Bearer ${token}` };
      const res = await api.get("/api/vendor/profile", { headers });
      const data = res.data || {};

      const normalized: ProfileData = {
        id: data._id || data.id || "",
        VendorName: data.VendorName || "",
        VendorType: data.VendorType || "",
        companyName: data.companyName || "",
        Branch: data.Branch || "",
        phone: data.phone || "",
        email: data.email || "",
        location: data.location || "",
        registeredAddress: data.registeredAddress || "",
        vendorId: data.vendorId || "",
        isMSME: data.isMSME ?? null,
        profilePicture: data.profilePicture || null,
        isTwoFactorEnabled: Boolean(data.isTwoFactorEnabled),
        twoFactorMethod: data.twoFactorMethod || "none",
      };

      setProfile(normalized);
      setDisplayUri(getSecureImageUrl(normalized.profilePicture));

      await SecureStore.setItemAsync("vendorInfo", JSON.stringify(normalized));
    } catch (error: any) {
      console.log("fetchProfile error:", error);
      handleApiError(error);
      if (error?.response?.status === 401) {
        await SecureStore.deleteItemAsync("authToken");
        router.replace("/auth");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) {
      fetchProfile();
    }
  }, [isFocused, fetchProfile]);

  const handlePickProfileImage = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/jpg"],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];

        // Update UI immediately (Local URI doesn't need auth headers)
        setDisplayUri(asset.uri);

        const safeName = asset.name || `profile.${asset.uri.split(".").pop()}`;
        const safeType = getMimeType(asset.uri);

        setNewAvatarFile({
          uri: asset.uri,
          name: safeName,
          mimeType: safeType,
        });
      }
    } catch (e) {
      console.log("Image picker error:", e);
      Alert.alert("Error", "Could not select image.");
    }
  };

  const handleChangeField = (key: keyof ProfileData, value: string) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const handleEditOrSave = async () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }
    setSaving(true);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      if (!token) {
        Alert.alert("Error", "You are not logged in.");
        setSaving(false);
        return;
      }

      const formData = new FormData();

      // Append text fields
      formData.append("VendorName", profile.VendorName || "");
      formData.append("companyName", profile.companyName || "");
      formData.append("phone", profile.phone || "");
      formData.append("location", profile.location || "");
      formData.append("registeredAddress", profile.registeredAddress || "");
      formData.append("VendorType", profile.VendorType || "");
      formData.append("Branch", profile.Branch || "");

      if (profile.isMSME !== null && profile.isMSME !== undefined) {
        formData.append("isMSME", String(profile.isMSME));
      }

      // Append File
      if (newAvatarFile) {
        const fileToUpload = {
          uri: newAvatarFile.uri,
          name: newAvatarFile.name || "profile.jpg",
          type: newAvatarFile.mimeType || "image/jpeg",
        };
        // @ts-ignore
        formData.append("avatar", fileToUpload);
      }

      console.log("🚀 Sending Profile Update...");

      // ✅ AUDIT FIX: Use 'fetch' correctly for FormData
      // Removing explicit 'Content-Type' lets the browser/engine set the boundary
      const response = await fetch(`${API_BASE_URL}/api/vendor/profile`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          // Accept: "application/json", <-- Optional, mostly fine
          // DO NOT ADD CONTENT-TYPE HERE
        },
        body: formData,
      });

      const text = await response.text();
      let responseJson;
      try {
        responseJson = JSON.parse(text);
      } catch (e) {
        console.error("Server returned non-JSON:", text);
        throw new Error("Server error: Invalid response format");
      }

      if (!response.ok) {
        throw new Error(responseJson.message || "Update failed");
      }

      console.log("✅ Update Success:", responseJson);

      setNewAvatarFile(null);
      await fetchProfile();
      setIsEditing(false);
      Alert.alert("Success", "Profile updated successfully!");
    } catch (error: any) {
      console.error("❌ Save Error:", error);
      Alert.alert("Error", error.message || "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync("authToken");
    await SecureStore.deleteItemAsync("vendorInfo");
    router.replace("/login");
  };

  function renderRow(
    icon: string,
    label: string,
    key: keyof ProfileData,
    value: string | null,
    editable = true,
    keyboardType: any = "default",
    multiline = false
  ) {
    return (
      <View style={styles.row}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>{icon}</Text>
        </View>
        <View style={styles.rowTextBlock}>
          <Text style={styles.fieldLabel}>{label}</Text>
          {isEditing && editable && key !== "vendorId" ? (
            <TextInput
              style={[styles.fieldInput, multiline && { height: 60 }]}
              value={value || ""}
              onChangeText={(t) => handleChangeField(key, t)}
              keyboardType={keyboardType}
              multiline={multiline}
            />
          ) : (
            <Text style={styles.fieldValue}>{value || "-"}</Text>
          )}
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator size="small" />
          <Text style={{ marginTop: 8 }}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.root}>
        <LinearGradient
          colors={["#0047B3", "#167BF7"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.headerTopRow}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>

            <View style={styles.headerTextBlock}>
              <Text style={styles.headerTitle}>My Profile</Text>
              <Text style={styles.headerSubtitle}>
                Manage your account details
              </Text>
            </View>
          </View>

          <View style={styles.avatarRow}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={isEditing ? handlePickProfileImage : undefined}
              activeOpacity={isEditing ? 0.7 : 1}
            >
              {displayUri ? (
                // ✅ AUDIT FIX: Using Expo Image with Headers for Secure Auth
                <Image
                  source={{
                    uri: displayUri,
                    headers: { Authorization: `Bearer ${authToken}` },
                  }}
                  style={styles.avatarImage}
                  cachePolicy="disk" // Cache secure images to reduce load
                  contentFit="cover"
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarIcon}>👤</Text>
                </View>
              )}
              {isEditing && (
                <View style={styles.editBadge}>
                  <Text style={{ fontSize: 12 }}>✏️</Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.avatarNameBlock}>
              <Text style={styles.avatarName}>{profile.VendorName}</Text>
              <Text style={styles.avatarSub}>
                {profile.vendorId ? `ID: ${profile.vendorId}` : ""}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.card}>
            {renderRow("👤", "Vendor Name", "VendorName", profile.VendorName)}
            <View style={styles.separator} />
            {renderRow("🏷", "Vendor ID", "vendorId", profile.vendorId, false)}
            <View style={styles.separator} />
            {renderRow("🏭", "Vendor Type", "VendorType", profile.VendorType)}
            <View style={styles.separator} />
            {renderRow("📍", "Branch", "Branch", profile.Branch)}
            <View style={styles.separator} />
            {renderRow(
              "🏢",
              "Company Name",
              "companyName",
              profile.companyName
            )}
            <View style={styles.separator} />
            {renderRow(
              "📞",
              "Phone",
              "phone",
              profile.phone,
              true,
              "phone-pad"
            )}
            <View style={styles.separator} />
            {renderRow(
              "✉",
              "Email",
              "email",
              profile.email,
              true,
              "email-address"
            )}
            <View style={styles.separator} />
            {renderRow(
              "🏠",
              "Address",
              "registeredAddress",
              profile.registeredAddress,
              true,
              "default",
              true
            )}
          </View>

          <View style={styles.buttonsWrapper}>
            <TouchableOpacity
              style={[styles.editButton, saving && { opacity: 0.7 }]}
              onPress={handleEditOrSave}
              disabled={saving}
            >
              <Text style={styles.editButtonText}>
                {saving
                  ? "Saving..."
                  : isEditing
                  ? "Save Changes"
                  : "Edit Profile"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.editButton,
                {
                  backgroundColor: profile.isTwoFactorEnabled
                    ? "#EF4444"
                    : "#059669",
                },
              ]}
              onPress={async () => {
                const token = await SecureStore.getItemAsync("authToken");

                if (!profile.isTwoFactorEnabled) {
                  await api.post(
                    "/api/auth/vendor/2fa/sms-enable",
                    {},
                    { headers: { Authorization: `Bearer ${token}` } }
                  );
                  Alert.alert("Success", "2FA Enabled");
                } else {
                  Alert.alert(
                    "Disable 2FA",
                    "Are you sure you want to disable Two-Factor Authentication?",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Disable",
                        style: "destructive",
                        onPress: async () => {
                          await api.post(
                            "/api/auth/vendor/2fa/disable",
                            {},
                            { headers: { Authorization: `Bearer ${token}` } }
                          );
                          Alert.alert("Success", "2FA Disabled");
                        },
                      },
                    ]
                  );
                }

                fetchProfile(); // refresh UI
              }}
            >
              <Text style={styles.editButtonText}>
                {profile.isTwoFactorEnabled
                  ? "Disable 2-Factor Authentication"
                  : "Enable 2-Factor Authentication"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Text style={styles.logoutButtonText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

export default MyProfileScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F3F5FB" },
  root: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 22,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTopRow: { flexDirection: "row", alignItems: "center" },
  backButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  backArrow: { color: "#FFFFFF", fontSize: 18 },
  headerTextBlock: { flex: 1 },
  headerTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
  headerSubtitle: { color: "#E5E7EB", fontSize: 11 },
  avatarRow: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  avatarWrapper: { width: 80, height: 80 },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: { width: 80, height: 80, borderRadius: 24 },
  avatarIcon: { fontSize: 36, color: "#FFF" },
  avatarNameBlock: { marginLeft: 14 },
  avatarName: { color: "#FFF", fontSize: 16, fontWeight: "700" },
  avatarSub: { color: "#EEE", fontSize: 11 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 12, paddingBottom: 24 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 12,
    elevation: 4,
  },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#0F6FFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  iconText: { color: "#FFF", fontSize: 18 },
  rowTextBlock: { flex: 1 },
  fieldLabel: { fontSize: 11, color: "#6B7280", marginBottom: 2 },
  fieldValue: { fontSize: 14, color: "#111827" },
  fieldInput: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    backgroundColor: "#F9FAFB",
  },
  separator: { height: 1, backgroundColor: "#E5E7EB", marginVertical: 4 },
  buttonsWrapper: { marginTop: 14 },
  editButton: {
    backgroundColor: "#0F6FFF",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 8,
  },
  editButtonText: { color: "#FFF", fontWeight: "700" },
  logoutButton: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EF4444",
  },
  logoutButtonText: { color: "#EF4444", fontWeight: "700" },
  editBadge: {
    position: "absolute",
    bottom: -5,
    right: -5,
    backgroundColor: "#FFF",
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
    elevation: 2,
  },
});
