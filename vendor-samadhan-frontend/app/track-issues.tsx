// app/track-issues.tsx
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api";

// Backend status enum: "Submitted" | "In-Progress" | "Resolved"
type issueStatus = "Submitted" | "In-Progress" | "Resolved";

type Backendissue = {
  _id: string;
  tokenId: string;
  category: string;
  Branch?: string;
  status: issueStatus;
  createdAt: string;
  description?: string;
  referenceType?: "PO" | "Tender" | "None";
  PONumber?: string;
  TenderNumber?: string;
  adminRemark?: string;
  // attachment?: { fileName: string; fileUrl: string; fileType: string };
};

type issue = {
  _id: string;
  tokenId: string;
  title: string;
  category: string;
  status: issueStatus;
  createdAt: string;
  Branch?: string;
  referenceType?: "PO" | "Tender" | "None";
  PONumber?: string;
  TenderNumber?: string;
  adminRemark?: string;
};

const STATUS_OPTIONS = ["All", "Submitted", "In-Progress", "Resolved"] as const;
type StatusFilter = (typeof STATUS_OPTIONS)[number];

const TrackissuesScreen: React.FC = () => {
  const router = useRouter();

  const [tokenId, setTokenId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>("All");
  const [statusModalVisible, setStatusModalVisible] = useState(false);

  const [issues, setissues] = useState<issue[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch issues from backend when filters change
  useEffect(() => {
    const fetchissues = async () => {
      try {
        setLoading(true);
        setError(null);

        const token = await SecureStore.getItemAsync("authToken");
        if (!token) {
          setLoading(false);
          setissues([]);
          setError("You are not logged in. Please login again.");
          return;
        }

        const params: any = {};
        if (tokenId.trim()) params.tokenId = tokenId.trim();
        if (selectedStatus !== "All") params.status = selectedStatus;

        const res = await api.get<{
          meta: { total: number; page: number; limit: number; pages: number };
          data: Backendissue[];
        }>("/api/vendor/issues", {
          params,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const items = res.data.data || [];

        const mapped: issue[] = items.map((item) => {
          let title = item.description?.trim() || item.category || "issue";
          if (title.length > 50) {
            title = title.slice(0, 47) + "...";
          }

          return {
            _id: item._id,
            tokenId: item.tokenId,
            category: item.category,
            status: item.status,
            createdAt: item.createdAt,
            title,
            Branch: item.Branch,
            referenceType: item.referenceType,
            PONumber: item.PONumber,
            TenderNumber: item.TenderNumber,
            adminRemark: item.adminRemark,
          };
        });

        setissues(mapped);
      } catch (err: any) {
        console.log("fetch issues error:", err?.response?.data || err?.message);
        handleApiError(err);
        setError("Failed to load issues. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchissues();
  }, [tokenId, selectedStatus]);

  const renderissueItem = ({ item }: { item: issue }) => {
    const dateStr = new Date(item.createdAt).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    // Build reference line text
    let referenceLine = "";
    if (item.referenceType === "PO" && item.PONumber) {
      referenceLine = `PO No: ${item.PONumber}`;
    } else if (item.referenceType === "Tender" && item.TenderNumber) {
      referenceLine = `Tender No: ${item.TenderNumber}`;
    }

    const hasAdminRemark =
      !!item.adminRemark && item.adminRemark.trim().length > 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <View style={[styles.statusChip, getStatusChipStyle(item.status)]}>
            <Text style={styles.statusChipText}>
              {item.status === "In-Progress" ? "In Progress" : item.status}
            </Text>
          </View>
        </View>

        <View style={styles.cardRow}>
          <Text style={styles.cardLabel}>Token ID: </Text>
          <Text style={styles.cardValue}>{item.tokenId}</Text>
        </View>

        <View style={styles.cardRow}>
          <Text style={styles.cardLabel}>Category: </Text>
          <Text style={styles.cardValue}>{item.category}</Text>
        </View>

        {item.Branch ? (
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Branch: </Text>
            <Text style={styles.cardValue}>{item.Branch}</Text>
          </View>
        ) : null}

        {referenceLine ? (
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Reference: </Text>
            <Text style={styles.cardValue}>{referenceLine}</Text>
          </View>
        ) : null}

        <View style={styles.cardRow}>
          <Text style={styles.cardLabel}>Date: </Text>
          <Text style={styles.cardValue}>{dateStr}</Text>
        </View>

        {hasAdminRemark ? (
          <View style={styles.replyBox}>
            <Text style={styles.replyLabel}>Admin Remark</Text>
            <Text style={styles.replyText}>{item.adminRemark}</Text>
          </View>
        ) : null}
      </View>
    );
  };

  const renderListEmpty = () => {
    if (loading) {
      return (
        <View style={styles.emptyState}>
          <ActivityIndicator />
          <Text style={[styles.emptyTitle, { marginTop: 8 }]}>
            Loading issues...
          </Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Something went wrong</Text>
          <Text style={styles.emptySubtitle}>{error}</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>No issues found</Text>
        <Text style={styles.emptySubtitle}>
          Try changing the token ID or status filter.
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      {/* HEADER */}
      <View style={styles.headerContainer}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Track issues</Text>
        </View>
        <Text style={styles.headerSubtitle}>
          Check the status and admin replies of your issues.
        </Text>
      </View>

      {/* FILTERS */}
      <View style={styles.filtersContainer}>
        {/* Token ID input */}
        <View style={styles.filterBlock}>
          <Text style={styles.filterLabel}>Token ID</Text>
          <TextInput
            value={tokenId}
            onChangeText={setTokenId}
            placeholder="Enter token ID"
            placeholderTextColor="#9CA3AF"
            style={styles.input}
          />
        </View>

        {/* Status Dropdown */}
        <View style={styles.filterBlock}>
          <Text style={styles.filterLabel}>Status</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setStatusModalVisible(true)}
          >
            <Text
              style={
                selectedStatus === "All"
                  ? styles.dropdownPlaceholder
                  : styles.dropdownText
              }
            >
              {selectedStatus === "All"
                ? "Select status"
                : selectedStatus === "In-Progress"
                ? "In Progress"
                : selectedStatus}
            </Text>
            <Text style={styles.dropdownArrow}>▾</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* issueS LIST */}
      <FlatList
        data={issues}
        keyExtractor={(item) => item._id}
        renderItem={renderissueItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={renderListEmpty}
      />

      {/* STATUS DROPDOWN MODAL */}
      <Modal
        visible={statusModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPressOut={() => setStatusModalVisible(false)}
        >
          <View style={styles.modalContent}>
            {STATUS_OPTIONS.map((status) => (
              <TouchableOpacity
                key={status}
                style={styles.modalOption}
                onPress={() => {
                  setSelectedStatus(status);
                  setStatusModalVisible(false);
                }}
              >
                <Text style={styles.modalOptionText}>
                  {status === "In-Progress" ? "In Progress" : status}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const getStatusChipStyle = (status: issueStatus) => {
  switch (status) {
    case "Submitted":
      return {
        backgroundColor: "rgba(251, 191, 36, 0.15)",
        borderColor: "#FBBF24",
      };
    case "In-Progress":
      return {
        backgroundColor: "rgba(59, 130, 246, 0.12)",
        borderColor: "#3B82F6",
      };
    case "Resolved":
      return {
        backgroundColor: "rgba(34, 197, 94, 0.15)",
        borderColor: "#22C55E",
      };
    default:
      return {};
  }
};

export default TrackissuesScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F4F6FB",
  },

  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: "#0F6FFF",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  backArrow: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  headerSubtitle: {
    marginTop: 6,
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
  },

  filtersContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  filterBlock: {
    marginBottom: 12,
  },
  filterLabel: {
    fontSize: 13,
    color: "#4B5563",
    marginBottom: 6,
    fontWeight: "500",
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  dropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dropdownText: {
    fontSize: 14,
    color: "#111827",
  },
  dropdownPlaceholder: {
    fontSize: 14,
    color: "#9CA3AF",
  },
  dropdownArrow: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 8,
  },

  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginRight: 8,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#111827",
  },
  cardRow: {
    flexDirection: "row",
    marginTop: 2,
  },
  cardLabel: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },
  cardValue: {
    fontSize: 13,
    color: "#111827",
  },

  replyBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: "#EEF2FF",
  },
  replyLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4B5563",
    marginBottom: 2,
    textTransform: "uppercase",
  },
  replyText: {
    fontSize: 13,
    color: "#111827",
  },

  emptyState: {
    marginTop: 40,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    paddingHorizontal: 32,
  },

  // MODAL DROPDOWN
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.35)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "75%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 8,
    elevation: 6,
  },
  modalOption: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  modalOptionText: {
    fontSize: 14,
    color: "#111827",
  },
});
