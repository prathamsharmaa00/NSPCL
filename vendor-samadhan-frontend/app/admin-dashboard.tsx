// File: app/admin-dashboard.tsx
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as Device from "expo-device";
import * as ScreenCapture from "expo-screen-capture";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api";
import { Ionicons } from "@expo/vector-icons";
import { PieChart } from "react-native-chart-kit";

const screenWidth = Dimensions.get("window").width;

type TabKey = "overview" | "issues" | "suggestions" | "analytics" | "vendors";

type IssueItem = {
  _id: string;
  tokenId?: string;
  category?: string;
  status?: string;
  createdAt?: string;
  resolvedAt?: string;
  description?: string;
  vendor?: {
    VendorName?: string;
    companyName?: string;
  };
};

type SuggestionItem = {
  _id: string;
  description?: string;
  status?: string;
  createdAt?: string;
  vendor?: {
    VendorName?: string;
    companyName?: string;
    vendorId?: string;
  };
};

type VendorItem = {
  _id: string;
  VendorName?: string;
  companyName?: string;
  Branch?: string;
  location?: string;
  vendorId?: string;
  email?: string;
  phone?: string;
  VendorType?: string;
};

type AnalyticsCards = {
  totalissues: number | string;
  avgResolutionTime: number | string;
  responseRate: number | string;
};

type StatusDistItem = {
  status: string;
  count: number;
};

type CategoryDistItem = {
  name: string;
  value: number;
};

type TrendPoint = {
  date: string;
  issues?: number;
  count?: number;
};

type DashboardAnalytics = {
  cards: AnalyticsCards;
  statusDist: StatusDistItem[];
  categoryDist: CategoryDistItem[];
  trend: TrendPoint[];
  vendorTrend?: TrendPoint[];
};

const AdminDashboard: React.FC = () => {
  const router = useRouter();
  ScreenCapture.usePreventScreenCapture();

  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [suggestionStatusCounts, setSuggestionStatusCounts] = useState<
    Record<string, number>
  >({});
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number | null>(null);

  useEffect(() => {
    const checkIntegrity = async () => {
      const isRooted = await Device.isRootedExperimentalAsync();
      if (isRooted) {
        Alert.alert("Security Warning", "Rooted device detected.");
      }
    };
    checkIntegrity();
  }, []);

  const safeNumber = (v: any, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  const filteredIssues = issues.filter((c) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const tokenMatch = c.tokenId?.toLowerCase().includes(query);
    const vendorMatch = c.vendor?.VendorName?.toLowerCase().includes(query);
    return tokenMatch || vendorMatch;
  });

  const fetchAll = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      if (!token) {
        router.replace("/admin-login" as any);
        return;
      }

      const headers: any = { Authorization: `Bearer ${token}` };

      const [analyticsRes, issuesRes, suggestionsRes, vendorsRes] =
        await Promise.all([
          api.get("/api/admin/analytics", { headers }),
          api.get("/api/admin/issues", { headers }),
          api.get("/api/admin/suggestions", { headers }),
          api.get("/api/admin/vendors", { headers }),
        ]);

      setAnalytics(analyticsRes.data || null);

      const compItems: IssueItem[] = (issuesRes.data || []).map((c: any) => ({
        _id: c._id,
        tokenId: c.tokenId,
        category: c.category,
        status: c.status,
        createdAt: c.createdAt,
        resolvedAt: c.resolvedAt,
        description: c.description,
        vendor: c.vendor,
      }));
      setIssues(compItems);

      const sData = suggestionsRes.data;
      const rawSuggestions = Array.isArray(sData?.data) ? sData.data : sData;
      const sugItems: SuggestionItem[] = (rawSuggestions || []).map(
        (s: any) => ({
          _id: s._id,
          description: s.description,
          status: s.status,
          createdAt: s.createdAt,
          vendor: s.vendor,
        })
      );
      setSuggestions(sugItems);
      setSuggestionStatusCounts(sData?.statusCounts || {});

      const vendItems: VendorItem[] = (vendorsRes.data || []).map((v: any) => ({
        _id: v._id,
        VendorName: v.VendorName,
        companyName: v.companyName,
        Branch: v.Branch,
        location: v.location,
        vendorId: v.vendorId,
        email: v.email,
        phone: v.phone,
        VendorType: v.VendorType,
      }));
      setVendors(vendItems);

      setLastRefreshedAt(Date.now());
    } catch (err: any) {
      console.log("Dashboard fetch error:", err?.message || err);
      handleApiError(err);
      if (err?.message && err.message.toLowerCase().includes("network")) {
        setErrorMsg("Network error. Please check your connection.");
      } else {
        setErrorMsg("Failed to load dashboard data.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
  };

  const openIssue = (id: string) => {
    router.push({ pathname: "/issue-action", params: { id } } as any);
  };
  const openSuggestion = (id: string) => {
    router.push({ pathname: "/suggestion-action", params: { id } } as any);
  };

  // --- LOCAL CALCULATIONS ---
  const totalIssuesLocal = issues.length;
  const totalVendors = vendors.length;
  const issueStatusCountsLocal = issues.reduce<Record<string, number>>(
    (acc, c) => {
      const s = c.status || "Submitted";
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    },
    {}
  );

  const firstissueDate =
    issues.length > 0 && issues[issues.length - 1].createdAt
      ? new Date(
          issues[issues.length - 1].createdAt as string
        ).toLocaleDateString()
      : null;

  const latestissueDate =
    issues.length > 0 && issues[0].createdAt
      ? new Date(issues[0].createdAt as string).toLocaleDateString()
      : null;

  const latestResolvedDate = (() => {
    const resolved = issues.filter((c) => c.resolvedAt);
    if (resolved.length === 0) return null;
    const max = resolved.reduce((acc, c) =>
      new Date(c.resolvedAt as string) > new Date(acc.resolvedAt as string)
        ? c
        : acc
    );
    return new Date(max.resolvedAt as string).toLocaleDateString();
  })();

  const totalCount = safeNumber(
    analytics?.cards?.totalissues,
    totalIssuesLocal
  );
  const getStatusFromAnalytics = (status: string) =>
    analytics?.statusDist?.find((s) => s.status === status)?.count;

  const submittedCount = safeNumber(
    getStatusFromAnalytics("Submitted"),
    issueStatusCountsLocal["Submitted"] ?? 0
  );
  const inProgressCount = safeNumber(
    getStatusFromAnalytics("In-Progress"),
    issueStatusCountsLocal["In-Progress"] ?? 0
  );
  const resolvedCount = safeNumber(
    getStatusFromAnalytics("Resolved"),
    issueStatusCountsLocal["Resolved"] ?? 0
  );

  const avgResolutionDays = analytics?.cards?.avgResolutionTime ?? "-";
  const responseRate = analytics?.cards?.responseRate ?? "-";

  // --- RENDER FUNCTIONS ---

  const renderOverviewTab = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dashboard Overview</Text>
        <Text style={styles.sectionSubtitle}>
          Summary of issues and onboarded vendors for your location.
        </Text>
      </View>
      <View style={styles.row}>
        <StatCard label="Total Issues" value={totalCount} />
        <StatCard label="Total Vendors" value={totalVendors} />
      </View>
      <View style={styles.row}>
        <StatCard label="Submitted" value={submittedCount} />
        <StatCard label="In-Progress" value={inProgressCount} />
      </View>
      <View style={styles.row}>
        <StatCard label="Resolved" value={resolvedCount} />
        <View style={{ flex: 1 }} />
      </View>
      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={styles.cardTitle}>Service Performance</Text>
        <Text style={styles.metaText}>
          Avg resolution time: {avgResolutionDays} days
        </Text>
        <Text style={styles.metaText}>Response rate: {responseRate}%</Text>
      </View>
      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={styles.cardTitle}>Issue Timeline</Text>
        <Text style={styles.metaText}>Start date: {firstissueDate || "—"}</Text>
        <Text style={styles.metaText}>
          Latest Issue: {latestissueDate || "—"}
        </Text>
        <Text style={styles.metaText}>
          Latest resolved: {latestResolvedDate || "—"}
        </Text>
      </View>
    </>
  );

  const renderIssuesTab = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Issues ({filteredIssues.length})
        </Text>
        <Text style={styles.sectionSubtitle}>
          Tap any issue to open the action page.
        </Text>
      </View>
      <View style={styles.searchContainer}>
        <Ionicons
          name="search"
          size={20}
          color="#9CA3AF"
          style={{ marginRight: 8 }}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by Token ID or Vendor Name..."
          placeholderTextColor="#9CA3AF"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery("")}>
            <Ionicons name="close-circle" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Latest Issues</Text>
        {filteredIssues.length === 0 ? (
          <Text style={styles.emptyText}>
            {searchQuery ? "No matching issues found." : "No issues."}
          </Text>
        ) : (
          filteredIssues.map((c) => (
            <TouchableOpacity
              key={c._id}
              style={styles.issueRow}
              onPress={() => openIssue(c._id)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.issueCategory}>
                  {c.category || "No category"}
                </Text>
                {c.tokenId && (
                  <Text style={styles.tokenIdText}>ID: #{c.tokenId}</Text>
                )}
                <Text style={styles.issueDescription} numberOfLines={2}>
                  {c.description || "(no description)"}
                </Text>
                <Text style={styles.metaText}>
                  {c.vendor?.VendorName || "Vendor"}
                </Text>
              </View>
              <View style={{ marginLeft: 8, alignItems: "flex-end" }}>
                <StatusPill text={c.status || "Submitted"} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>
    </>
  );

  const renderSuggestionsTab = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Suggestions ({suggestions.length})
        </Text>
        <Text style={styles.sectionSubtitle}>
          Improvement ideas submitted by vendors.
        </Text>
      </View>
      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={styles.cardTitle}>Latest Suggestions</Text>
        {suggestions.length === 0 ? (
          <Text style={styles.emptyText}>No suggestions.</Text>
        ) : (
          suggestions.map((s) => (
            <TouchableOpacity
              key={s._id}
              style={styles.suggestionRow}
              onPress={() => openSuggestion(s._id)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.suggestionDesc}>
                  {s.description || "(no description)"}
                </Text>
                <Text style={styles.metaText}>
                  {s.vendor?.VendorName || "Vendor"}
                </Text>
              </View>
              <StatusPill text={s.status || "Submitted"} />
            </TouchableOpacity>
          ))
        )}
      </View>
    </>
  );

  // ✅ ANALYTICS TAB: PIE CHART + LISTS
  const renderAnalyticsTab = () => {
    if (!analytics)
      return <ActivityIndicator color="#4F46E5" style={{ marginTop: 20 }} />;

    const chartConfig = {
      backgroundGradientFrom: "#ffffff",
      backgroundGradientTo: "#ffffff",
      color: (opacity = 1) => `rgba(79, 70, 229, ${opacity})`,
      strokeWidth: 2,
    };

    // 1. Data for "Issue Status" (Pie Chart)
    const statusPieData = analytics.statusDist.map((item, index) => {
      const colors = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#6B7280"];
      return {
        name: item.status,
        population: item.count,
        color: colors[index % colors.length],
        legendFontColor: "#374151",
        legendFontSize: 12,
      };
    });

    // 2. Data for "Issues by Category" (List)
    const categoryData = analytics.categoryDist || [];
    const sortedCategories = [...categoryData].sort(
      (a, b) => b.value - a.value
    );
    const maxCatVal = Math.max(...sortedCategories.map((c) => c.value), 1);

    // 3. Data for "Vendor Boarding" (List)
    const vendorBoarding = analytics.vendorTrend || [];
    const maxVendorVal = Math.max(
      ...vendorBoarding.map((v) => v.count || 0),
      1
    );

    return (
      <>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Analytics & Reports</Text>
          <Text style={styles.sectionSubtitle}>
            Visual insights from backend data.
          </Text>
        </View>

        {/* --- KPI CARDS --- */}
        <View style={styles.row}>
          <StatCard
            label="Total Issues"
            value={safeNumber(analytics.cards.totalissues, totalIssuesLocal)}
          />
          <StatCard
            label="Response Rate"
            value={`${Number(analytics.cards.responseRate) || 0}%`}
          />
        </View>

        {/* --- 1. ISSUE STATUS (PIE CHART) --- */}
        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>Issues Status Distribution</Text>
          {statusPieData.length > 0 ? (
            <PieChart
              data={statusPieData}
              width={screenWidth - 48}
              height={220}
              chartConfig={chartConfig}
              accessor={"population"}
              backgroundColor={"transparent"}
              paddingLeft={"15"}
              center={[0, 0]}
              absolute
            />
          ) : (
            <Text style={styles.emptyText}>No status data available.</Text>
          )}
        </View>

        {/* --- 2. ISSUES BY CATEGORY (LIST BARS) --- */}
        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>Issues by Category</Text>
          {sortedCategories.length === 0 ? (
            <Text style={styles.emptyText}>No category data.</Text>
          ) : (
            sortedCategories.map((item) => {
              const widthPct = (item.value / maxCatVal) * 100;
              return (
                <View key={item.name} style={styles.barRow}>
                  <Text
                    style={[styles.barLabel, { width: 130 }]}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${widthPct}%`, backgroundColor: "#6366F1" },
                      ]}
                    />
                  </View>
                  <Text style={styles.barCount}>{item.value}</Text>
                </View>
              );
            })
          )}
        </View>

        {/* --- 3. VENDOR BOARDING (DATE WISE LIST BARS) --- */}
        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>Vendor Boarding (Date Wise)</Text>
          {vendorBoarding.length === 0 ? (
            <Text style={styles.emptyText}>No new vendors in last 7 days.</Text>
          ) : (
            vendorBoarding.map((item) => {
              const widthPct = ((item.count || 0) / maxVendorVal) * 100;
              return (
                <View key={item.date} style={styles.barRow}>
                  <Text style={[styles.barLabel, { width: 100 }]}>
                    {item.date}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${widthPct}%`, backgroundColor: "#4F46E5" },
                      ]}
                    />
                  </View>
                  <Text style={styles.barCount}>{item.count}</Text>
                </View>
              );
            })
          )}
        </View>
      </>
    );
  };

  const renderVendorsTab = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Vendors Onboarded ({vendors.length})
        </Text>
        <Text style={styles.sectionSubtitle}>
          List of vendors registered under your branch.
        </Text>
      </View>
      <View style={styles.card}>
        {vendors.length === 0 ? (
          <Text style={styles.emptyText}>No vendors found.</Text>
        ) : (
          vendors.map((v) => (
            <View key={v._id} style={styles.vendorRow}>
              <View style={styles.vendorIcon}>
                <Text style={styles.vendorIconText}>
                  {v.VendorName?.charAt(0) || "V"}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Text style={styles.vendorName}>{v.VendorName}</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {v.VendorType || "Dealer"}
                    </Text>
                  </View>
                </View>
                <Text style={styles.companyName}>{v.companyName}</Text>
                <Text style={styles.vendorMeta}>🆔 {v.vendorId || "N/A"}</Text>
                <Text style={styles.vendorMeta}>
                  📍 {v.Branch || "Unknown"}
                </Text>
                <Text style={styles.vendorMeta}>📧 {v.email}</Text>
                <Text style={styles.vendorMeta}>📞 {v.phone}</Text>
              </View>
            </View>
          ))
        )}
      </View>
    </>
  );

  const renderActiveTab = () => {
    switch (activeTab) {
      case "overview":
        return renderOverviewTab();
      case "issues":
        return renderIssuesTab();
      case "suggestions":
        return renderSuggestionsTab();
      case "analytics":
        return renderAnalyticsTab();
      case "vendors":
        return renderVendorsTab();
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.root}>
        <LinearGradient colors={["#6366F1", "#8B5CF6"]} style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Admin Dashboard</Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {lastRefreshedAt && (
                <Text
                  style={{ color: "#E5E7EB", fontSize: 10, marginRight: 10 }}
                >
                  Last: {new Date(lastRefreshedAt).toLocaleTimeString()}
                </Text>
              )}
              <TouchableOpacity onPress={onRefresh}>
                <Text style={styles.refreshText}>Refresh</Text>
              </TouchableOpacity>
            </View>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabScrollContent}
          >
            <View style={styles.tabRow}>
              {(
                [
                  "overview",
                  "issues",
                  "suggestions",
                  "analytics",
                  "vendors",
                ] as TabKey[]
              ).map((key) => (
                <TouchableOpacity
                  key={key}
                  onPress={() => setActiveTab(key)}
                  style={[
                    styles.tabButton,
                    activeTab === key && styles.tabButtonActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabButtonText,
                      activeTab === key && styles.tabButtonTextActive,
                    ]}
                  >
                    {key.charAt(0).toUpperCase() + key.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </LinearGradient>

        {loading && (
          <View style={{ paddingTop: 8 }}>
            <ActivityIndicator size="small" color="#4F46E5" />
          </View>
        )}
        {errorMsg && (
          <View style={{ paddingTop: 4, alignItems: "center" }}>
            <Text style={{ fontSize: 12, color: "#DC2626" }}>{errorMsg}</Text>
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {renderActiveTab()}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

export default AdminDashboard;

// --- Styles & Components ---
const StatCard = ({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) => (
  <View style={styles.statCard}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const getStatusColor = (status: string) => {
  switch (status) {
    case "Submitted":
      return { bg: "#DBEAFE", text: "#1D4ED8", border: "#93C5FD" };
    case "Reviewed":
      return { bg: "#FEF3C7", text: "#92400E", border: "#FCD34D" };
    case "Implemented":
      return { bg: "#DCFCE7", text: "#166534", border: "#86EFAC" };
    case "Rejected":
      return { bg: "#FEE2E2", text: "#991B1B", border: "#FCA5A5" };
    case "In-Progress":
      return { bg: "#FEF9C3", text: "#854D0E", border: "#FDE047" };
    case "Resolved":
      return { bg: "#DCFCE7", text: "#166534", border: "#86EFAC" };
    default:
      return { bg: "#E5E7EB", text: "#374151", border: "#D1D5DB" };
  }
};

const StatusPill = ({ text }: { text: string }) => {
  const colors = getStatusColor(text);
  return (
    <View
      style={[
        styles.statusPill,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: 1,
        },
      ]}
    >
      <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text }}>
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F3F4F6" },
  root: { flex: 1 },
  header: {
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  headerTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
  refreshText: { color: "#FFFFFF", fontWeight: "600", fontSize: 13 },
  tabScrollContent: { paddingVertical: 4 },
  tabRow: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: 999,
    padding: 4,
  },
  tabButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginHorizontal: 2,
  },
  tabButtonActive: { backgroundColor: "#FFFFFF" },
  tabButtonText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "500",
  },
  tabButtonTextActive: { color: "#7C3AED" },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 },
  section: { marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  sectionSubtitle: { fontSize: 13, color: "#6B7280", marginTop: 2 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  statCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    width: "48%",
  },
  statValue: { fontSize: 20, fontWeight: "700", color: "#111827" },
  statLabel: { fontSize: 12, color: "#6B7280", marginTop: 4 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 10,
  },
  metaText: { fontSize: 11, color: "#6B7280", marginTop: 4 },
  emptyText: { fontSize: 13, color: "#6B7280" },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  searchInput: { flex: 1, fontSize: 14, color: "#111827", height: "100%" },
  issueRow: {
    flexDirection: "row",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E7EB",
    justifyContent: "space-between",
    alignItems: "center",
  },
  issueCategory: { fontSize: 13, fontWeight: "600", color: "#111827" },
  tokenIdText: {
    fontSize: 11,
    color: "#6366F1",
    fontWeight: "500",
    marginTop: 2,
  },
  issueDescription: { fontSize: 12, color: "#4B5563", marginTop: 2 },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 10,
  },
  barLabel: { fontSize: 13, color: "#374151", fontWeight: "500" },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 999 },
  barCount: {
    fontSize: 13,
    color: "#111827",
    width: 25,
    textAlign: "right",
    fontWeight: "600",
  },
  suggestionRow: {
    flexDirection: "row",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E7EB",
    justifyContent: "space-between",
    alignItems: "center",
  },
  suggestionDesc: { fontSize: 13, color: "#111827", marginBottom: 4 },
  vendorRow: {
    flexDirection: "row",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E7EB",
    alignItems: "flex-start",
  },
  vendorIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  vendorIconText: { color: "#4F46E5", fontWeight: "700", fontSize: 16 },
  vendorName: { fontSize: 14, fontWeight: "700", color: "#111827" },
  companyName: { fontSize: 13, color: "#4B5563", marginBottom: 4 },
  vendorMeta: { fontSize: 12, color: "#6B7280", marginTop: 1 },
  badge: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: { fontSize: 10, color: "#374151", fontWeight: "600" },
});
