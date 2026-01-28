// app/SuggestionScreen.tsx
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { API_BASE_URL } from "../services/api";

type PickedFile = {
  uri: string;
  name: string;
  mimeType?: string;
};

// 🔑 Try all common keys – use whatever exists
const getAuthToken = async (): Promise<{
  token: string;
  key: string;
} | null> => {
  const possibleKeys = ["vendorToken", "userToken", "token", "authToken"];

  for (const key of possibleKeys) {
    try {
      const value = await SecureStore.getItemAsync(key);
      if (value) {
        console.log("✅ Found token in SecureStore with key:", key);
        return { token: value, key };
      }
    } catch (e) {
      console.log("Error reading token for key", key, e);
    }
  }

  console.log("❌ No auth token found in SecureStore for any known key");
  return null;
};

const SuggestionScreen: React.FC = () => {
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
    if (ideaText.trim().length === 0) {
      Alert.alert("Validation", "Please enter your suggestion.");
      return;
    }

    try {
      setLoading(true);

      // 1️⃣ Get auth token
      const auth = await getAuthToken();
      if (!auth) {
        Alert.alert(
          "Auth Error",
          "You are not logged in. Please login again so we can send your suggestion."
        );
        return;
      }

      const { token, key } = auth;
      console.log("Using token from key:", key);

      // 2️⃣ Build FormData EXACTLY as backend expects
      // Backend createSuggestion: const { description } = req.body;
      const formData = new FormData();
      formData.append("description", ideaText.trim());

      // Optional file: field name MUST be "attachment" (multer upload.single("attachment"))
      if (pickedFile) {
        formData.append("attachment", {
          uri: pickedFile.uri,
          name: pickedFile.name,
          type: pickedFile.mimeType || "application/octet-stream",
        } as any);
      }

      console.log(
        "Submitting suggestion to:",
        `${API_BASE_URL}/api/suggestions`
      );

      // 3️⃣ Use fetch to avoid axios+RN file upload issues
      const response = await fetch(`${API_BASE_URL}/api/suggestions`, {
        method: "POST",
        headers: {
          // DO NOT set "Content-Type" here – RN will set the correct multipart boundary
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      console.log("Raw response status:", response.status);

      // 4️⃣ Handle response
      let data: any = null;
      try {
        data = await response.json();
      } catch (e) {
        console.log("No JSON body in response or parse error", e);
      }

      if (!response.ok) {
        console.log("Error response body:", data);
        const msg = data?.message || "Failed to submit suggestion.";
        Alert.alert("Error", msg);
        return;
      }

      console.log("Suggestion submitted successfully:", data);

      // Clear UI
      setIdeaText("");
      setPickedFile(null);
      setShowThanks(true);
    } catch (error: any) {
      console.error("Submit suggestion error (fetch):", error);

      // Typical fetch network error is a TypeError
      Alert.alert(
        "Network Error",
        "Cannot reach the server. Check:\n\n• Backend is running\n• Phone/emulator and laptop are on same Wi-Fi\n• API_BASE_URL IP & port are correct"
      );
    } finally {
      setLoading(false);
    }
  };

  const isSubmitDisabled = ideaText.trim().length === 0 || loading;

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
                <Text style={styles.uploadIcon}>☁</Text>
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
      </View>
    </SafeAreaView>
  );
};

export default SuggestionScreen;

// --- styles ---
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
});
