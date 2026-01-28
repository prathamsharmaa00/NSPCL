// File: app/issue-action/[id].tsx
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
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
import { api } from "../services/api";

const STATUSES = ["Submitted", "In-Progress", "Resolved"];

export default function issueAction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [issue, setIssue] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [remark, setRemark] = useState("");

  const fetchIssue = async () => {
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const res = await api.get(`/api/admin/issues/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setIssue(res.data);
      setStatus(res.data.status);
      if (res.data.adminRemark) setRemark(res.data.adminRemark);
    } catch (err: any) {
      console.log("fetchIssue error:", err?.response?.data || err);
      Alert.alert("Error", "Could not load issue. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async () => {
    try {
      const token = await SecureStore.getItemAsync("authToken");
      await api.put(
        `/api/admin/issues/${id}/status`,
        { status, adminRemark: remark },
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
    fetchIssue();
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
          <Text style={styles.title}>Issue Action</Text>

          {/* Category */}
          <View style={styles.section}>
            <Text style={styles.label}>Category</Text>
            <View style={styles.valueBox}>
              <Text style={styles.valueText}>{issue?.category || "-"}</Text>
            </View>
          </View>

          {/* Description */}
          <View style={styles.section}>
            <Text style={styles.label}>Description</Text>
            <View style={[styles.valueBox, styles.multiLineBox]}>
              <Text style={styles.valueText}>{issue?.description || "-"}</Text>
            </View>
          </View>

          {/* Vendor */}
          <View style={styles.section}>
            <Text style={styles.label}>Vendor</Text>
            <View style={styles.valueBox}>
              <Text style={styles.valueText}>
                {issue?.vendor?.VendorName || "-"}
              </Text>
            </View>
          </View>

          {/* Reply Section */}
          <View style={styles.section}>
            <Text style={styles.label}>Reply to Vendor / Remark</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Type a message for the vendor..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={remark}
              onChangeText={setRemark}
            />
          </View>

          {/* Status Selection */}
          <View style={styles.section}>
            <Text style={styles.label}>Change Status</Text>
            <View style={styles.statusRow}>
              {STATUSES.map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.statusBtn,
                    s === status && styles.statusBtnActive,
                  ]}
                  onPress={() => setStatus(s)}
                >
                  <Text
                    style={[
                      styles.statusText,
                      s === status && styles.statusTextActive,
                    ]}
                  >
                    {s === "In-Progress" ? "In Progress" : s}
                  </Text>
                </TouchableOpacity>
              ))}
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
  textArea: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#111827",
    minHeight: 100, // height for multiline
    textAlignVertical: "top", // ensures text starts at top on Android
  },
  statusBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#E5E7EB",
  },
  statusBtnActive: {
    backgroundColor: "#3B82F6",
  },
  statusText: {
    fontSize: 13,
    color: "#111827",
    fontWeight: "500",
  },
  statusTextActive: {
    color: "#FFFFFF",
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
