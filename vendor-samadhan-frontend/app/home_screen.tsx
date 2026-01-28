// File: app/home_screen.tsx
import { useIsFocused } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { Image } from "expo-image";
import * as Device from "expo-device"; // ✅ AUDIT
import * as ScreenCapture from "expo-screen-capture"; // ✅ AUDIT
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  GestureResponderEvent,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, API_BASE_URL } from "../services/api";

const LOGO_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRgfNjK8EV5nMY0_8CCDUSti6hAzYOsVAAwxQ&s";

export default function HomeScreen() {
  // ✅ AUDIT: Security Checks on Dashboard
  ScreenCapture.usePreventScreenCapture();

  const [vendorName, setVendorName] = useState("Vendor");
  const [loading, setLoading] = useState(true);
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const isFocused = useIsFocused();

  const getSecureImageUrl = (dbPath: string | null) => {
    if (!dbPath) return null;
    if (dbPath.startsWith("http")) return dbPath;
    const filename = dbPath.split("/").pop();
    return `${API_BASE_URL}/api/files/${filename}`;
  };

  const loadVendorInfo = useCallback(async () => {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync("authToken");
      setAuthToken(token);

      if (!token) {
        setLoading(false);
        return;
      }

      // Check root only once on load
      const isRooted = await Device.isRootedExperimentalAsync();
      if (isRooted) {
        console.log("Security Audit: Root access detected on Dashboard.");
      }

      const res = await api.get("/api/vendor/profile", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Cache-Control": "no-cache",
        },
      });

      const data = res.data || {};

      const freshName = data.VendorName || data.Vendorname || "Vendor";
      setVendorName(freshName);

      if (data.profilePicture) {
        setProfilePicture(getSecureImageUrl(data.profilePicture));
      } else {
        setProfilePicture(null);
      }

      await SecureStore.setItemAsync("vendorInfo", JSON.stringify(data));
    } catch (error: any) {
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
      loadVendorInfo();
    }
  }, [isFocused, loadVendorInfo]);

  const goTocom = () => router.push("/issuescreen");
  const goToScreen = () => router.push("/SuggestionScreen");
  const goTotrack = () => router.push("/track-issues");
  const goToProfile = async (e?: GestureResponderEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    router.push("/profile");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <LinearGradient
          colors={["#0052D4", "#4364F7"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerCard}
        >
          <View style={styles.headerTopRow}>
            <View style={styles.logoRow}>
              <View style={styles.logoBox}>
                <Image
                  source={{ uri: LOGO_URL }}
                  style={styles.logoImage}
                  contentFit="contain"
                />
              </View>
              <View>
                <Text style={styles.logoTitle}>NSPCL </Text>
                <Text style={styles.logoSubtitle}>Vendor Portal</Text>
              </View>
            </View>

            <Pressable style={styles.profileIcon} onPress={goToProfile}>
              {profilePicture ? (
                <Image
                  source={{
                    uri: profilePicture,
                    headers: { Authorization: `Bearer ${authToken}` },
                  }}
                  style={styles.avatarImage}
                  cachePolicy="disk"
                  contentFit="cover"
                />
              ) : (
                <Text style={styles.profileIconText}>👤</Text>
              )}
            </Pressable>
          </View>
          {/* ... Rest of JSX same as before ... */}
          <View style={styles.headerTextBlock}>
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Text style={styles.welcomeText}>Welcome {vendorName}.</Text>
                <Text style={styles.welcomeSubText}>
                  How can we assist you today?
                </Text>
              </>
            )}
          </View>
        </LinearGradient>

        <View style={styles.portalCard}>
          <Text style={styles.portalTitle}>Vendor Samadhan Portal</Text>
          <Text style={styles.portalText}>
            Your trusted platform for seamless communication with NSPCL. Submit
            issues, share suggestions, and track resolutions.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionIconCircle}>
              <Text style={styles.sectionIconText}>📝</Text>
            </View>
            <View>
              <Text style={styles.sectionTitle}>Submit New</Text>
              <Text style={styles.sectionSubtitle}>
                File issue or suggestion
              </Text>
            </View>
          </View>

          <View style={styles.submitButtonsRow}>
            <Pressable style={styles.issueButton} onPress={goTocom}>
              <Text style={styles.submitButtonText}>Issue</Text>
            </Pressable>
            <Pressable style={styles.suggestionButton} onPress={goToScreen}>
              <Text style={styles.submitButtonText}>Suggestion</Text>
            </Pressable>
          </View>
        </View>

        <Pressable style={styles.trackCard} onPress={goTotrack}>
          <View style={styles.trackLeftRow}>
            <View style={styles.trackIconCircle}>
              <Text style={styles.trackIconText}>🔍</Text>
            </View>
            <View>
              <Text style={styles.trackTitle}>Track Issues</Text>
              <Text style={styles.trackSubtitle}>View status and updates</Text>
            </View>
          </View>
          <View style={styles.trackArrowCircle}>
            <Text style={styles.trackArrowText}>➜</Text>
          </View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F4F6FB" },
  scrollContent: { padding: 16, paddingBottom: 40 },
  headerCard: { borderRadius: 24, padding: 20, marginBottom: 18 },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logoRow: { flexDirection: "row", alignItems: "center" },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 12,
    marginRight: 10,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: "#0082C8",
  },
  logoImage: { width: "100%", height: "100%" },
  logoTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
  logoSubtitle: { color: "rgba(255,255,255,0.9)", fontSize: 12 },
  profileIcon: {
    width: 56,
    height: 56,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 50,
  },
  avatarImage: { width: 44, height: 44, borderRadius: 22 },
  profileIconText: { fontSize: 20, color: "#fff" },
  headerTextBlock: { marginTop: 16 },
  welcomeText: { fontSize: 20, fontWeight: "700", color: "#fff" },
  welcomeSubText: { color: "#E8EBF3", fontSize: 14, marginTop: 4 },
  portalCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 20,
    marginBottom: 18,
  },
  portalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0E3260",
    marginBottom: 6,
  },
  portalText: { fontSize: 14, color: "#6B7280", lineHeight: 20 },
  sectionCard: {
    backgroundColor: "#ffffff",
    padding: 20,
    borderRadius: 20,
    marginBottom: 18,
  },
  sectionHeaderRow: { flexDirection: "row", alignItems: "center" },
  sectionIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#0F6FFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  sectionIconText: { color: "#fff", fontSize: 22 },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#0E3260" },
  sectionSubtitle: { color: "#6B7280", marginTop: 2 },
  submitButtonsRow: { flexDirection: "row", marginTop: 18 },
  issueButton: {
    flex: 1,
    backgroundColor: "#0F6FFF",
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  suggestionButton: {
    flex: 1,
    backgroundColor: "#FBB03B",
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  submitButtonText: { color: "#ffffff", fontSize: 15, fontWeight: "600" },
  trackCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  trackLeftRow: { flexDirection: "row", alignItems: "center" },
  trackIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#16A34A",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  trackIconText: { color: "#fff", fontSize: 24 },
  trackTitle: { fontSize: 18, fontWeight: "700", color: "#0E3260" },
  trackSubtitle: { fontSize: 14, color: "#6B7280" },
  trackArrowCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#0F6FFF",
    justifyContent: "center",
    alignItems: "center",
  },
  trackArrowText: { color: "#ffffff", fontSize: 20 },
});
