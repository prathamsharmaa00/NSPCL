import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../services/api";

const SUGGESTION_STATUSES = [
  "Submitted",
  "Reviewed",
  "Implemented",
  "Rejected",
];

export default function SuggestionAction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [suggestion, setSuggestion] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");

  const fetchSuggestion = async () => {
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const res = await api.get(`/api/admin/suggestions/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSuggestion(res.data);
      setStatus(res.data.status);
    } catch (err: any) {
      console.log("fetchSuggestion error:", err?.response?.data || err);
      Alert.alert("Error", "Could not load suggestion. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  const getStatusColor = (status: string) => {
    switch (status) {
      case "Submitted":
        return { bg: "#DBEAFE", text: "#1D4ED8", border: "#93C5FD" }; // Blue
      case "Reviewed":
        return { bg: "#FEF3C7", text: "#92400E", border: "#FCD34D" }; // Yellow/Orange
      case "Implemented":
        return { bg: "#DCFCE7", text: "#166534", border: "#86EFAC" }; // Green
      case "Rejected":
        return { bg: "#FEE2E2", text: "#991B1B", border: "#FCA5A5" }; // Red
      default:
        return { bg: "#E5E7EB", text: "#374151", border: "#D1D5DB" }; // Grey
    }
  };
  const updateStatus = async () => {
    try {
      const token = await SecureStore.getItemAsync("authToken");
      await api.put(
        `/api/admin/suggestions/${id}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      Alert.alert("Success", "Status updated");
      router.back();
    } catch (err: any) {
      console.log("updateStatus error:", err?.response?.data || err);
      Alert.alert("Error", "Could not update status. Please try again.");
    }
  };

  useEffect(() => {
    fetchSuggestion();
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ActivityIndicator style={{ marginTop: 30 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>Suggestion Action</Text>

          {/* Description */}
          <View style={styles.section}>
            <Text style={styles.label}>Description</Text>
            <View style={[styles.valueBox, styles.multiLineBox]}>
              <Text style={styles.valueText}>
                {suggestion?.description || "-"}
              </Text>
            </View>
          </View>

          {/* Vendor */}
          <View style={styles.section}>
            <Text style={styles.label}>Vendor</Text>
            <View style={styles.valueBox}>
              <Text style={styles.valueText}>
                {suggestion?.vendor?.VendorName || "-"}
              </Text>
            </View>
          </View>

          {/* Status selection */}
          <View style={styles.section}>
            <Text style={styles.label}>Change Status</Text>
            <View style={styles.statusRow}>
              {SUGGESTION_STATUSES.map((s) => {
                const colors = getStatusColor(s);
                const isActive = s === status;

                return (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.statusBtn,
                      {
                        backgroundColor: isActive ? colors.bg : "#F3F4F6",
                        borderColor: isActive ? colors.border : "#E5E7EB",
                        borderWidth: 1, // Ensure border is visible
                      },
                    ]}
                    onPress={() => setStatus(s)}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: isActive ? colors.text : "#6B7280",
                          fontWeight: isActive ? "700" : "500",
                        },
                      ]}
                    >
                      {s}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity style={styles.submit} onPress={updateStatus}>
            <Text style={styles.submitText}>Update</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EEF2FF",
  },
  scrollContent: {
    padding: 16,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 3,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
    textAlign: "center",
    color: "#111827",
  },
  section: {
    marginTop: 10,
  },
  label: {
    fontWeight: "600",
    marginBottom: 4,
    fontSize: 13,
    color: "#4B5563",
  },
  valueBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: "center",
  },
  multiLineBox: {
    minHeight: 60,
  },
  valueText: {
    fontSize: 14,
    color: "#111827",
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  statusBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 99, // Pill shape
    marginBottom: 8,
  },
  statusText: {
    fontSize: 13,
  },
  submit: {
    marginTop: 20,
    backgroundColor: "#4F46E5",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  submitText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
});
