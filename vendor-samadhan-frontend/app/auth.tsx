// app/SuggestionScreen.tsx
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, handleApiError } from "../services/api"; // 👈 use same api.ts

const categories: string[] = [
  "Process Improvement",
  "Safety Enhancement",
  "Technology Upgrade",
  "Cost Optimization",
  "Environmental Initiative",
  "Quality Improvement",
  "Other",
];

type PickedFile = {
  uri: string;
  name: string;
  mimeType?: string;
};

const SuggestionScreen: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [ideaText, setIdeaText] = useState("");
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [showThanks, setShowThanks] = useState(false);
  const [loading, setLoading] = useState(false);

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: false,
        copyToCacheDirectory: true,
        type: ["application/pdf", "image/*"],
      });

      if (result.canceled) return;

      const file = result.assets?.[0];
      if (file) {
        setPickedFile({
          uri: file.uri,
          name: file.name ?? "selected-file",
          mimeType: file.mimeType ?? undefined,
        });
      }
    } catch (error) {
      console.warn("Document pick error", error);
      Alert.alert("Error", "Could not pick the document.");
    }
  };

  const handleSubmit = async () => {
    if (!selectedCategory || ideaText.trim().length === 0) {
      Alert.alert(
        "Validation",
        "Please select a category and enter your idea."
      );
      return;
    }

    try {
      setLoading(true);
      const vinfo = await SecureStore.getItemAsync("vendorInfo");

      const vendorInfo = JSON.parse(vinfo || ""); // convert string → object
      const vendorId = vendorInfo.id; // get only id value
      console.log("Vendor ID:", vendorId);

      // SIMPLE JSON payload (no real file upload yet)
      const payload = {
        vInfo: vendorId,
        category: selectedCategory,
        description: ideaText.trim(),
        attachmentName: pickedFile?.name || null,
      };

      const res = await api.post("/api/suggestions", payload);
      console.log("Suggestion submitted:", res.data);

      // Clear form
      setSelectedCategory(null);
      setIdeaText("");
      setPickedFile(null);

      // Show small thanks note
      setShowThanks(true);
    } catch (error: any) {
      handleApiError(error);
      const msg =
        error?.response?.data?.message ||
        "Failed to submit suggestion. Please try again.";
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  const isSubmitDisabled =
    !selectedCategory || ideaText.trim().length === 0 || loading;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerCard}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Text style={styles.backArrow}>{"←"}</Text>
            </TouchableOpacity>

            <View style={styles.headerTextBlock}>
              <Text style={styles.headerTitle}>Your Suggestions</Text>
              <Text style={styles.headerSubtitle}>
                Share your ideas with us
              </Text>
            </View>

            <Text style={styles.headerDescription}>
              Help us improve! Your valuable suggestions drive positive change
              at NSPCL.
            </Text>
          </View>
        </View>

        {/* MAIN CONTENT */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* IMPORTANT NOTE CARD */}
          <View style={styles.noteCard}>
            <View style={styles.noteIconCircle}>
              <Text style={styles.noteIconText}>i</Text>
            </View>
            <View style={styles.noteTextBlock}>
              <Text style={styles.noteTitle}>Important Note</Text>
              <Text style={styles.noteBody}>
                Suggestions are submitted directly to NSPCL and do not generate
                status updates or tracking.
              </Text>
            </View>
          </View>

          {/* CATEGORY CARD */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Suggestion Category</Text>

            <TouchableOpacity
              style={styles.dropdownInput}
              activeOpacity={0.7}
              onPress={() => setIsDropdownOpen(true)}
            >
              <Text
                style={[
                  styles.dropdownText,
                  !selectedCategory && styles.dropdownPlaceholder,
                ]}
              >
                {selectedCategory || "Select a category"}
              </Text>
              <Text style={styles.dropdownArrow}>⌄</Text>
            </TouchableOpacity>
          </View>

          {/* IDEA / FEEDBACK CARD */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Suggest Your Idea or Feedback</Text>

            <View style={styles.textAreaWrapper}>
              <TextInput
                style={styles.textArea}
                placeholder="Share your thoughts, ideas, or suggestions to help us improve our services..."
                placeholderTextColor="#9CA3AF"
                multiline
                textAlignVertical="top"
                value={ideaText}
                onChangeText={setIdeaText}
                maxLength={1000}
              />
            </View>
            <Text style={styles.charCount}>
              {ideaText.length} / 1000 characters
            </Text>
          </View>

          {/* UPLOAD ATTACHMENT CARD */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Upload Attachment (Optional)</Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handlePickDocument}
              style={styles.uploadBox}
            >
              <View style={styles.uploadInner}>
                <Text style={styles.uploadIcon}>☁️</Text>
                <Text style={styles.uploadTitle}>
                  Click to upload or drag and drop
                </Text>
                <Text style={styles.uploadSubtitle}>
                  PDF, JPG, PNG up to 10MB
                </Text>

                {pickedFile?.name && (
                  <View style={styles.fileBadge}>
                    <Text style={styles.fileBadgeText}>{pickedFile.name}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          </View>

          {/* SUBMIT BUTTON */}
          <TouchableOpacity
            activeOpacity={0.7}
            disabled={isSubmitDisabled}
            onPress={handleSubmit}
            style={[
              styles.submitButton,
              isSubmitDisabled && styles.submitButtonDisabled,
            ]}
          >
            <Text style={styles.submitButtonText}>
              {loading ? "Submitting..." : "Submit Suggestion"}
            </Text>
          </TouchableOpacity>

          {/* SMALL THANKS NOTE */}
          {showThanks && (
            <View style={styles.thanksCard}>
              <Text style={styles.thanksTitle}>Thank you!</Text>
              <Text style={styles.thanksBody}>
                Your suggestion has been submitted. Our team will review it to
                help improve our services.
              </Text>
              <TouchableOpacity
                style={styles.thanksCloseButton}
                onPress={() => setShowThanks(false)}
              >
                <Text style={styles.thanksCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* FOOTER TEXT */}
          <View style={styles.footerNoteWrapper}>
            <Text style={styles.footerNote}>
              Your suggestions are valuable to us and will be reviewed by our
              team to continuously improve our services.
            </Text>
          </View>
        </ScrollView>

        {/* CATEGORY MODAL DROPDOWN */}
        <Modal
          visible={isDropdownOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsDropdownOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setIsDropdownOpen(false)}
          >
            <View style={styles.modalDropdownCard}>
              <FlatList<string>
                data={categories}
                keyExtractor={(item) => item}
                renderItem={({ item }: { item: string }) => (
                  <TouchableOpacity
                    style={styles.modalDropdownItem}
                    onPress={() => {
                      setSelectedCategory(item);
                      setIsDropdownOpen(false);
                    }}
                  >
                    <Text style={styles.modalDropdownItemText}>{item}</Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    </SafeAreaView>
  );
};

export default SuggestionScreen;

// --- styles (same as your file, unchanged) ---
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F4F6FB",
  },
  container: {
    flex: 1,
  },
  /* HEADER */
  headerWrapper: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  headerCard: {
    backgroundColor: "#FFC727",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  backArrow: {
    fontSize: 22,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  headerTextBlock: {
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#FFF7D6",
    marginTop: 2,
  },
  headerDescription: {
    fontSize: 13,
    color: "#FFF9E5",
    marginTop: 6,
    lineHeight: 18,
  },

  /* SCROLL CONTENT */
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },

  /* NOTE CARD */
  noteCard: {
    backgroundColor: "#FFF4D9",
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  noteIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFC727",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  noteIconText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  noteTextBlock: {
    flex: 1,
  },
  noteTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 4,
  },
  noteBody: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 18,
  },

  /* GENERIC CARD */
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
  },

  /* DROPDOWN */
  dropdownInput: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 16,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F9FAFB",
  },
  dropdownText: {
    fontSize: 14,
    color: "#111827",
  },
  dropdownPlaceholder: {
    color: "#9CA3AF",
  },
  dropdownArrow: {
    fontSize: 18,
    color: "#6B7280",
  },

  /* TEXT AREA */
  textAreaWrapper: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 140,
  },
  textArea: {
    fontSize: 14,
    color: "#111827",
    minHeight: 120,
  },
  charCount: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "right",
    marginTop: 6,
  },

  /* UPLOAD */
  uploadBox: {
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#D1D5DB",
    backgroundColor: "#F9FAFB",
    paddingVertical: 18,
    paddingHorizontal: 12,
  },
  uploadInner: {
    alignItems: "center",
    justifyContent: "center",
  },
  uploadIcon: {
    fontSize: 32,
    marginBottom: 6,
  },
  uploadTitle: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "600",
    textAlign: "center",
  },
  uploadSubtitle: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
    textAlign: "center",
  },
  fileBadge: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#E5F2FF",
  },
  fileBadgeText: {
    fontSize: 12,
    color: "#1D4ED8",
  },

  /* SUBMIT */
  submitButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: "#e9b014ff",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
    marginBottom: 12,
    shadowColor: "#130808ff",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  submitButtonDisabled: {
    backgroundColor: "#FCD77A",
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  /* THANKS NOTE */
  thanksCard: {
    marginBottom: 16,
    borderRadius: 18,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  thanksTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#15803D",
    marginBottom: 4,
  },
  thanksBody: {
    fontSize: 13,
    color: "#166534",
    marginBottom: 8,
  },
  thanksCloseButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#BBF7D0",
  },
  thanksCloseText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#166534",
  },

  /* FOOTER NOTE */
  footerNoteWrapper: {
    paddingHorizontal: 10,
  },
  footerNote: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 18,
  },

  /* MODAL DROPDOWN */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.2)",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  modalDropdownCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    maxHeight: "60%",
    paddingVertical: 8,
  },
  modalDropdownItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalDropdownItemText: {
    fontSize: 14,
    color: "#111827",
  },
});
