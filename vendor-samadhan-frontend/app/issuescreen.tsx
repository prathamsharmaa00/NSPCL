import { Picker } from "@react-native-picker/picker";
import * as DocumentPicker from "expo-document-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as Device from "expo-device"; // ✅ AUDIT: Root Detection
import * as ScreenCapture from "expo-screen-capture"; // ✅ AUDIT: Privacy
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api";

// ⚠️ Labels must EXACTLY match backend enums
const issueCategories = [
  { id: "Payment", label: "Payment Issue" },
  { id: "Tender", label: "Tender Issue" },
  { id: "Technology", label: "Technology Issue" },
  { id: "Contract", label: "Contract Dispute" },
  { id: "Documentation", label: "Documentation Error" },
  { id: "Vendor", label: "Vendor Registration Issue " }, // Note the space matching backend
  { id: "Delivery", label: "Delivery Issue" },
  { id: "Other", label: "Other" },
] as const;

type issueCategory = (typeof issueCategories)[number];

const BRANCHES = [
  { label: "Bhilai", value: "Bhilai" },
  { label: "Durgapur", value: "Durgapur" },
  { label: "Rourkela", value: "Rourkela" },
  { label: "Corporate", value: "Corporate" },
];

const PAYMENT_RELATED = new Set(["Payment", "Tender", "Contract"]);

// ✅ AUDIT: Strict File Size Limit (5MB)
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

type AttachmentState = {
  uri: string;
  name?: string;
  size?: number;
};

const getMimeTypeFromName = (fileName?: string) => {
  if (!fileName) return "application/octet-stream";
  const ext = fileName.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "pdf":
      return "application/pdf";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    default:
      return "application/octet-stream";
  }
};

const IssueScreen: React.FC = () => {
  const router = useRouter();

  // ✅ FIXED: This hook returns void. Do not destructure { isAvailable } from it.
  // It automatically prevents screen capture when this screen is focused.
  ScreenCapture.usePreventScreenCapture();

  const [selectedCategory, setSelectedCategory] =
    useState<issueCategory | null>(null);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [description, setDescription] = useState("");
  const [attachment, setAttachment] = useState<AttachmentState | null>(null);
  const [loading, setLoading] = useState(false);

  const [branch, setBranch] = useState<string>(BRANCHES[0].value);

  const [referenceType, setReferenceType] = useState<"None" | "PO" | "Tender">(
    "None"
  );
  const [referenceNumber, setReferenceNumber] = useState<string>("");

  // ✅ AUDIT: Check for Rooted/Jailbroken Devices on Mount
  useEffect(() => {
    const checkSecurity = async () => {
      // isRootedExperimentalAsync returns true if device is likely rooted
      const isRooted = await Device.isRootedExperimentalAsync();
      if (isRooted) {
        Alert.alert(
          "Security Risk Detected",
          "This device appears to be rooted or jailbroken. For security reasons (NSPCL Compliance), some features may be disabled.",
          [{ text: "OK" }]
        );
      }
    };
    checkSecurity();
  }, []);

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset || !asset.uri) {
        Alert.alert("Error", "Selected file has no URI.");
        return;
      }

      // ✅ AUDIT: File Size Check
      if (asset.size && asset.size > MAX_FILE_SIZE_BYTES) {
        Alert.alert(
          "File Too Large",
          "Please select a file smaller than 5MB to comply with security policies."
        );
        return;
      }

      // ✅ FIXED: Using standardized properties (no fileName/fileSize)
      const uri: string = asset.uri;
      const name: string = asset.name;
      const size: number | undefined = asset.size;

      setAttachment({ uri, name, size });
    } catch (error) {
      console.warn("Error picking document:", error);
      Alert.alert("Error", "Could not pick the document.");
    }
  };

  const validateBeforeSubmit = (): { ok: boolean; message?: string } => {
    if (!selectedCategory)
      return { ok: false, message: "Please select an issue category." };

    // ✅ AUDIT: Input Sanitization
    if (!description.trim())
      return { ok: false, message: "Please enter issue description." };

    if (description.length > 2000)
      return { ok: false, message: "Description too long (max 2000 chars)." };

    if (!branch) return { ok: false, message: "Please select a branch." };

    const needsRef = PAYMENT_RELATED.has(selectedCategory.id);
    if (needsRef && referenceType !== "None") {
      if (!referenceNumber.trim())
        return { ok: false, message: `${referenceType} number is required.` };
      // ✅ AUDIT: Basic pattern check for Ref Numbers (alphanumeric only)
      const alphaNumericRegex = /^[a-zA-Z0-9\-\/]+$/;
      if (!alphaNumericRegex.test(referenceNumber.trim())) {
        return {
          ok: false,
          message: "Reference number contains invalid characters.",
        };
      }
    }
    return { ok: true };
  };

  const handleSubmit = async () => {
    const check = validateBeforeSubmit();
    if (!check.ok) {
      Alert.alert("Validation", check.message || "Validation failed");
      return;
    }

    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync("authToken");
      if (!token) {
        Alert.alert("Session Expired", "Please login again.");
        setLoading(false);
        return;
      }

      // Prepare Data
      const categoryToSend = selectedCategory!.label;
      const descriptionToSend = description.trim();
      const BranchToSend = branch;

      const form = new FormData();
      form.append("category", categoryToSend);
      form.append("description", descriptionToSend);
      form.append("Branch", BranchToSend);
      form.append("referenceType", referenceType);

      if (referenceType === "PO" && referenceNumber.trim()) {
        form.append("PONumber", referenceNumber.trim());
      } else if (referenceType === "Tender" && referenceNumber.trim()) {
        form.append("TenderNumber", referenceNumber.trim());
      }

      if (attachment) {
        const fileName =
          (attachment.name || "attachment").replace(/\?.*$/, "") ||
          "attachment";
        const mimeType = getMimeTypeFromName(fileName);

        // @ts-ignore
        form.append("attachment", {
          uri: attachment.uri,
          name: fileName,
          type: mimeType,
        });
      }

      const res = await api.post("/api/vendor/issues", form, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      const tokenId = res.data?.tokenId;
      Alert.alert(
        "Submitted Successfully",
        tokenId ? `Token ID: ${tokenId}` : "Issue submitted.",
        [
          {
            text: "OK",
            onPress: () => {
              setSelectedCategory(null);
              setDescription("");
              setAttachment(null);
              setReferenceNumber("");
              setReferenceType("None");
              setBranch(BRANCHES[0].value);
              router.back();
            },
          },
        ]
      );
    } catch (error: any) {
      console.error("submit issue error:", error?.response?.data || error);
      if (error?.response?.status === 429) {
        Alert.alert("Busy", "Too many requests. Please wait.");
      } else if (error?.response?.status === 413) {
        Alert.alert("Failed", "File too large.");
      } else {
        const msg = error?.response?.data?.message || "Failed to submit.";
        Alert.alert("Error", msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const isPaymentRelated = selectedCategory
    ? PAYMENT_RELATED.has(selectedCategory.id)
    : false;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={["#0052D4", "#002F6C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <View style={styles.headerIconCircle}>
              <Text style={styles.headerIconText}>📄</Text>
            </View>
            <Text style={styles.headerTitle}>File New Issue</Text>
          </View>
        </LinearGradient>

        <View style={styles.card}>
          <Text style={styles.label}>Issue Category</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setCategoryModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.dropdownText,
                !selectedCategory && styles.dropdownPlaceholder,
              ]}
            >
              {selectedCategory ? selectedCategory.label : "Select a category"}
            </Text>
            <Text style={styles.dropdownArrow}>▾</Text>
          </TouchableOpacity>

          <Text style={[styles.label, { marginTop: 16 }]}>Branch</Text>
          <View style={[styles.pickerBox]}>
            <Picker
              selectedValue={branch}
              onValueChange={(v) => setBranch(String(v))}
            >
              {BRANCHES.map((s) => (
                <Picker.Item key={s.value} label={s.label} value={s.value} />
              ))}
            </Picker>
          </View>

          {isPaymentRelated ? (
            <>
              <Text style={[styles.label, { marginTop: 16 }]}>
                Reference Type
              </Text>
              <View style={[styles.pickerBox]}>
                <Picker
                  selectedValue={referenceType}
                  onValueChange={(v) => setReferenceType(v as any)}
                >
                  <Picker.Item label="None" value="None" />
                  <Picker.Item label="PO" value="PO" />
                  <Picker.Item label="Tender" value="Tender" />
                </Picker>
              </View>

              {referenceType !== "None" ? (
                <>
                  <Text style={[styles.label, { marginTop: 12 }]}>
                    {referenceType === "PO" ? "PO Number" : "Tender Number"}
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder={
                      referenceType === "PO"
                        ? "Enter PO Number"
                        : "Enter Tender Number"
                    }
                    value={referenceNumber}
                    onChangeText={setReferenceNumber}
                    maxLength={50}
                  />
                </>
              ) : null}
            </>
          ) : null}

          <Text style={[styles.label, { marginTop: 20 }]}>
            Issue Description
          </Text>
          <TextInput
            style={styles.textArea}
            placeholder="Describe your issue in detail..."
            placeholderTextColor="#A0AEC0"
            multiline
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
            maxLength={2000}
          />

          <Text style={[styles.label, { marginTop: 20 }]}>
            Attach Document (Optional)
          </Text>
          <TouchableOpacity
            style={styles.uploadBox}
            activeOpacity={0.8}
            onPress={handlePickDocument}
          >
            <View style={styles.uploadIconCircle}>
              <Text style={styles.uploadIconText}>⤴</Text>
            </View>
            <Text style={styles.uploadTitle}>
              {attachment
                ? attachment.name || "Selected file"
                : "Click to upload"}
            </Text>
            <Text style={styles.uploadSubText}>PDF, JPG, or PNG (Max 5MB)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.submitButton,
              (loading || !selectedCategory || !description.trim()) && {
                opacity: 0.75,
              },
            ]}
            activeOpacity={0.85}
            onPress={handleSubmit}
            disabled={loading || !selectedCategory || !description.trim()}
          >
            <Text style={styles.submitButtonText}>
              {loading ? "Submitting..." : "Submit Issue"}
            </Text>
          </TouchableOpacity>
        </View>

        <Modal visible={categoryModalVisible} animationType="fade" transparent>
          <TouchableWithoutFeedback
            onPress={() => setCategoryModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View style={styles.modalContent}>
                  <FlatList
                    data={issueCategories}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={styles.modalItem}
                        onPress={() => {
                          setSelectedCategory(item);
                          setReferenceType("None");
                          setReferenceNumber("");
                          setCategoryModalVisible(false);
                        }}
                      >
                        <Text style={styles.modalItemText}>
                          {item.label.trim()}
                        </Text>
                      </TouchableOpacity>
                    )}
                    ItemSeparatorComponent={() => (
                      <View style={styles.modalSeparator} />
                    )}
                  />
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
};

export default IssueScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EBF0F7",
  },
  container: { flex: 1 },
  scrollContent: { paddingBottom: 32 },

  header: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingTop: 24,
    paddingBottom: 36,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  backButton: {
    position: "absolute",
    left: 20,
    top: 24,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.16)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  backArrow: { color: "#FFFFFF", fontSize: 20, fontWeight: "600" },
  headerCenter: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },
  headerIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  headerIconText: { fontSize: 26, color: "#FFFFFF" },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },

  card: {
    marginHorizontal: 16,
    marginTop: -12,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 20,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    shadowOpacity: 0.08,
    elevation: 5,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1A2B4C",
    marginBottom: 8,
  },

  dropdown: {
    height: 46,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 16,
    backgroundColor: "#F9FAFB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dropdownText: { fontSize: 14, color: "#1A202C" },
  dropdownPlaceholder: { color: "#A0AEC0" },
  dropdownArrow: { fontSize: 16, color: "#4A5568" },

  pickerBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
    backgroundColor: "#F9FAFB",
  },

  textArea: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F9FAFB",
    minHeight: 120,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: "#1A202C",
  },

  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#1A202C",
  },

  uploadBox: {
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#C3D1E8",
    backgroundColor: "#F8FAFF",
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  uploadIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E1EEFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  uploadIconText: { fontSize: 22, color: "#2B6CB0" },
  uploadTitle: { fontSize: 14, fontWeight: "600", color: "#1A202C" },
  uploadSubText: { fontSize: 12, color: "#718096", marginTop: 4 },

  submitButton: {
    marginTop: 24,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#3B82F6",
    justifyContent: "center",
    alignItems: "center",
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    maxHeight: "60%",
    paddingVertical: 8,
  },
  modalItem: { paddingVertical: 12, paddingHorizontal: 16 },
  modalItemText: { fontSize: 14, color: "#1A202C" },
  modalSeparator: { height: 1, backgroundColor: "#EDF2F7" },
});
