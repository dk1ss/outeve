import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { showAlert } from "../../lib/utils";

export default function ProfileScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [showEditName, setShowEditName] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [newName, setNewName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      supabase.auth.getUser().then(({ data }) => {
        if (data.user) {
          setEmail(data.user.email || "");
          setName(data.user.user_metadata?.full_name || "");
        }
      });
    }, []),
  );

  const handleUpdateName = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    const { error } = await supabase.auth.updateUser({
      data: { full_name: newName.trim() },
    });
    setLoading(false);
    if (error) {
      showAlert("Error", "Could not update name.");
    } else {
      setName(newName.trim());
      setShowEditName(false);
      showAlert("Success", "Name updated successfully.");
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      showAlert("Error", "Please fill in all fields.");
      return;
    }
    if (newPassword.length < 6) {
      showAlert("Error", "Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert("Error", "Passwords do not match.");
      return;
    }
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (signInError) {
      setLoading(false);
      showAlert("Error", "Current password is incorrect.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setLoading(false);
    if (error) {
      showAlert("Error", "Could not update password.");
    } else {
      setShowChangePassword(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showAlert("Success", "Password updated successfully.");
    }
  };

  const handleDeleteAccount = async () => {
    setLoading(true);
    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: "Deleted User",
        account_status: "deactivated",
        deleted_at: new Date().toISOString(),
      },
    });
    if (!error) {
      await supabase.auth.signOut();
    } else {
      setLoading(false);
      showAlert("Error", "Could not delete account. Please try again.");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile</Text>
      </View>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {name ? name[0].toUpperCase() : "?"}
          </Text>
        </View>
        <Text style={styles.name}>{name || "No name"}</Text>
        <Text style={styles.email}>{email}</Text>
      </View>

      {/* Account Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>

        <TouchableOpacity
          style={styles.row}
          onPress={() => {
            setNewName(name);
            setShowEditName(true);
          }}
        >
          <View style={styles.rowLeft}>
            <Ionicons name="person-outline" size={18} color="#666" />
            <Text style={styles.rowText}>Edit Name</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#333" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => setShowChangePassword(true)}
        >
          <View style={styles.rowLeft}>
            <Ionicons name="lock-closed-outline" size={18} color="#666" />
            <Text style={styles.rowText}>Change Password</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#333" />
        </TouchableOpacity>
      </View>

      {/* App Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>App</Text>

        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Ionicons name="notifications-outline" size={18} color="#666" />
            <Text style={styles.rowText}>Notifications</Text>
          </View>
          <Switch
            value={notifications}
            onValueChange={setNotifications}
            trackColor={{ false: "#2a2a2a", true: "#ffffff" }}
            thumbColor={notifications ? "#0a0a0a" : "#555"}
          />
        </View>

        <TouchableOpacity
          style={styles.row}
          onPress={() => showAlert("Language", "More languages coming soon.")}
        >
          <View style={styles.rowLeft}>
            <Ionicons name="language-outline" size={18} color="#666" />
            <Text style={styles.rowText}>Language</Text>
          </View>
          <View style={styles.rowRight}>
            <Text style={styles.rowValue}>English</Text>
            <Ionicons name="chevron-forward" size={16} color="#333" />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() =>
            showAlert(
              "Privacy Policy",
              "Visit outeve.com/privacy for our full privacy policy.",
            )
          }
        >
          <View style={styles.rowLeft}>
            <Ionicons name="shield-outline" size={18} color="#666" />
            <Text style={styles.rowText}>Privacy Policy</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#333" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() =>
            showAlert(
              "Terms of Service",
              "Visit outeve.com/terms for our full terms of service.",
            )
          }
        >
          <View style={styles.rowLeft}>
            <Ionicons name="document-text-outline" size={18} color="#666" />
            <Text style={styles.rowText}>Terms of Service</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#333" />
        </TouchableOpacity>
      </View>

      {/* Actions */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color="#ffffff" />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => setShowDeleteAccount(true)}
        >
          <Ionicons name="trash-outline" size={18} color="#ff4444" />
          <Text style={styles.deleteText}>Delete Account</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.version}>
        <Text style={styles.versionText}>outeve v0.1.0</Text>
      </View>

      <View style={{ height: 48 }} />

      {/* Edit Name Modal */}
      <Modal visible={showEditName} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => setShowEditName(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Edit Name</Text>
              <TextInput
                style={styles.modalInput}
                value={newName}
                onChangeText={setNewName}
                placeholder="Your name"
                placeholderTextColor="#555"
                autoCapitalize="words"
              />
              <TouchableOpacity
                style={[styles.modalButton, loading && { opacity: 0.6 }]}
                onPress={() => {
                  Keyboard.dismiss();
                  handleUpdateName();
                }}
                disabled={loading}
              >
                <Text style={styles.modalButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={showChangePassword} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => setShowChangePassword(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Change Password</Text>

              <View style={styles.passwordRow}>
                <TextInput
                  style={styles.modalInputFlex}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Current password"
                  placeholderTextColor="#555"
                  secureTextEntry={!showCurrentPw}
                />
                <TouchableOpacity
                  onPress={() => setShowCurrentPw(!showCurrentPw)}
                >
                  <Text style={styles.showHide}>
                    {showCurrentPw ? "Hide" : "Show"}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.passwordRow}>
                <TextInput
                  style={styles.modalInputFlex}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="New password"
                  placeholderTextColor="#555"
                  secureTextEntry={!showNewPw}
                />
                <TouchableOpacity onPress={() => setShowNewPw(!showNewPw)}>
                  <Text style={styles.showHide}>
                    {showNewPw ? "Hide" : "Show"}
                  </Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.modalInput}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Confirm new password"
                placeholderTextColor="#555"
                secureTextEntry={!showNewPw}
              />

              <TouchableOpacity
                style={[styles.modalButton, loading && { opacity: 0.6 }]}
                onPress={() => {
                  Keyboard.dismiss();
                  handleChangePassword();
                }}
                disabled={loading}
              >
                <Text style={styles.modalButtonText}>Update Password</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Delete Account Modal */}
      <Modal visible={showDeleteAccount} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => setShowDeleteAccount(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Delete Account</Text>
            <Text style={styles.deleteWarning}>
              Your personal data will be anonymized immediately. Transaction
              records are kept for 7 years as required by law. This action
              cannot be undone.
            </Text>
            <TouchableOpacity
              style={[styles.modalButtonDanger, loading && { opacity: 0.6 }]}
              onPress={handleDeleteAccount}
              disabled={loading}
            >
              <Text style={styles.modalButtonDangerText}>
                Yes, Delete My Account
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalButtonCancel}
              onPress={() => setShowDeleteAccount(false)}
            >
              <Text style={styles.modalButtonCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a0a" },
  header: { paddingHorizontal: 24, paddingTop: 64, paddingBottom: 8 },
  title: { fontSize: 24, fontWeight: "bold", color: "#ffffff" },
  avatarSection: { alignItems: "center", paddingVertical: 32 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#1f1f1f",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  avatarText: { fontSize: 32, color: "#ffffff", fontWeight: "bold" },
  name: { fontSize: 20, fontWeight: "bold", color: "#ffffff", marginBottom: 4 },
  email: { fontSize: 14, color: "#555" },
  section: { paddingHorizontal: 24, marginBottom: 24 },
  sectionTitle: {
    fontSize: 11,
    color: "#444",
    marginBottom: 8,
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#111",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 2,
    borderWidth: 1,
    borderColor: "#1a1a1a",
  },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowText: { color: "#ffffff", fontSize: 15 },
  rowValue: { color: "#555", fontSize: 14 },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#111",
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 2,
    borderWidth: 1,
    borderColor: "#1a1a1a",
  },
  logoutText: { color: "#ffffff", fontSize: 15, fontWeight: "500" },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#111",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#2a1a1a",
  },
  deleteText: { color: "#ff4444", fontSize: 15, fontWeight: "500" },
  version: { alignItems: "center", paddingBottom: 8 },
  versionText: { color: "#2a2a2a", fontSize: 12 },
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  modalSheet: {
    backgroundColor: "#111",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 48,
    paddingTop: 8,
    borderWidth: 1,
    borderColor: "#1f1f1f",
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: "#333",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 20,
  },
  modalInput: {
    backgroundColor: "#1a1a1a",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: "#ffffff",
    fontSize: 15,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    marginBottom: 12,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1a1a1a",
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    marginBottom: 12,
  },
  modalInputFlex: {
    flex: 1,
    paddingVertical: 14,
    color: "#ffffff",
    fontSize: 15,
  },
  showHide: { color: "#555", fontSize: 13 },
  modalButton: {
    backgroundColor: "#ffffff",
    paddingVertical: 14,
    borderRadius: 50,
    alignItems: "center",
    marginTop: 8,
  },
  modalButtonText: { color: "#0a0a0a", fontSize: 15, fontWeight: "600" },
  deleteWarning: {
    color: "#666",
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 24,
    textAlign: "center",
  },
  modalButtonDanger: {
    backgroundColor: "#ff4444",
    paddingVertical: 14,
    borderRadius: 50,
    alignItems: "center",
    marginBottom: 8,
  },
  modalButtonDangerText: { color: "#ffffff", fontSize: 15, fontWeight: "600" },
  modalButtonCancel: {
    backgroundColor: "#1a1a1a",
    paddingVertical: 14,
    borderRadius: 50,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  modalButtonCancelText: { color: "#888", fontSize: 15 },
});
