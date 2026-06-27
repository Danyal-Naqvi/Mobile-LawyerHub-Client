import React, { useState, useRef, useEffect, useContext, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
  Animated,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;
const API_ME = `${API_ORIGIN}/api/auth/me`;
const API_CHANGE_PW = `${API_ORIGIN}/api/auth/change-password`;

export default function EditProfileScreen() {
  const navigation = useNavigation();
  const { isDark } = useContext(ThemeContext || {});
  const cardAnim = useRef(new Animated.Value(0)).current;

  const palette = useMemo(
    () => ({
      bg: isDark ? ["#1E222D", "#11141E"] : ["#E6F0F9", "#CBDDF2"],
      card: isDark ? "#2A3042" : "#FFFFFF",
      cardSoft: isDark ? "#222736" : "#F8FAFC",
      text: isDark ? "#F8FAFC" : "#0F172A",
      muted: isDark ? "#94A3B8" : "#475569",
      border: isDark ? "rgba(255,255,255,0.09)" : "rgba(15,23,36,0.08)",
      accent: "#3B82F6",
      accent2: "#2563EB",
    }),
    [isDark]
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [secureEntry, setSecureEntry] = useState(true);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    Animated.spring(cardAnim, { toValue: 1, useNativeDriver: true, friction: 8 }).start();
  }, [cardAnim]);

  const normalizePhotoUrl = useCallback((photoUrl) => {
    if (!photoUrl) return null;
    if (photoUrl.startsWith("http://") || photoUrl.startsWith("https://")) return photoUrl;
    if (photoUrl.startsWith("/")) return `${API_ORIGIN}${photoUrl}`;
    return `${API_ORIGIN}/${photoUrl}`;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const cached = await AsyncStorage.getItem("user");
        if (cached && mounted) {
          const u = JSON.parse(cached);
          setName(u.fullName || u.username || "");
          setEmail(u.email || "");
          setPhone(u.phone || "");
          setAddress(u.address || "");
          setPhoto(normalizePhotoUrl(u.photoUrl) || null);
        }
        const token = await AsyncStorage.getItem("token");
        if (token) {
          const resp = await fetch(API_ME, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          });
          if (resp.ok) {
            const data = await resp.json();
            const serverUser = data?.user ?? data;
            if (serverUser && mounted) {
              const absPhoto = normalizePhotoUrl(serverUser.photoUrl);
              setName(serverUser.fullName || serverUser.username || "");
              setEmail(serverUser.email || "");
              setPhone(serverUser.phone || "");
              setAddress(serverUser.address || "");
              setPhoto(absPhoto || null);
              await AsyncStorage.setItem("user", JSON.stringify({ ...serverUser, photoUrl: absPhoto }));
            }
          }
        }
      } catch (err) {
        console.warn("Error loading profile:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [normalizePhotoUrl]);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Allow access to your photos.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.82,
      });
      if (!result.canceled && result.assets?.length) setPhoto(result.assets[0].uri);
    } catch (err) {
      Alert.alert("Error", "Could not pick image.");
    }
  };

  const validate = () => {
    if (!name.trim()) {
      Alert.alert("Validation", "Please enter your name.");
      return false;
    }
    if (password || confirmPassword) {
      if (password.length < 6) {
        Alert.alert("Validation", "New password must be at least 6 characters.");
        return false;
      }
      if (password !== confirmPassword) {
        Alert.alert("Validation", "Passwords do not match.");
        return false;
      }
    }
    return true;
  };

  const getMimeType = (uri) => {
    if (!uri) return "image/jpeg";
    const lower = uri.toLowerCase();
    if (lower.endsWith(".png")) return "image/png";
    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
    return "image/jpeg";
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) throw new Error("Please sign in again.");
      const form = new FormData();
      form.append("fullName", name.trim());
      form.append("phone", phone ? String(phone).trim() : "");
      form.append("address", address ? String(address).trim() : "");

      const isLocalFile =
        photo &&
        (photo.startsWith("file://") ||
          photo.startsWith("content://") ||
          photo.startsWith("expo-file://") ||
          (!photo.startsWith("http://") && !photo.startsWith("https://") && !photo.startsWith(API_ORIGIN)));

      if (photo && isLocalFile) {
        const uriParts = photo.split("/");
        const fileName = uriParts[uriParts.length - 1] || `photo_${Date.now()}.jpg`;
        form.append("photo", {
          uri: photo,
          name: fileName.includes(".") ? fileName : `${fileName}.jpg`,
          type: getMimeType(photo),
        });
      }

      const resp = await fetch(API_ME, { method: "PUT", headers: { Authorization: `Bearer ${token}` }, body: form });
      if (!resp.ok) throw new Error(`Could not update profile (${resp.status})`);
      const updated = await resp.json();
      const serverUser = updated?.user ?? updated;
      if (serverUser?.photoUrl) serverUser.photoUrl = normalizePhotoUrl(serverUser.photoUrl);
      if (typeof serverUser.phone === "undefined") serverUser.phone = phone;
      if (typeof serverUser.address === "undefined") serverUser.address = address;
      await AsyncStorage.setItem("user", JSON.stringify(serverUser));

      if (password) {
        try {
          await fetch(API_CHANGE_PW, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ password }),
          });
        } catch (_) {}
      }

      Alert.alert("Saved", "Your profile has been updated.");
      navigation.goBack();
    } catch (err) {
      Alert.alert("Update failed", err.message || "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <LinearGradient colors={palette.bg} style={StyleSheet.absoluteFill} />
        <ActivityIndicator size="large" color={palette.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <LinearGradient colors={palette.bg} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={styles.topRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.navBtn, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Ionicons name="chevron-back" size={20} color={palette.text} />
          </TouchableOpacity>
          <Text style={[styles.topTitle, { color: palette.text }]}>Edit Profile</Text>
          <View style={{ width: 40 }} />
        </View>

        <Animated.View
          style={[
            styles.formCard,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
              opacity: cardAnim,
              transform: [{ translateY: cardAnim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
            },
          ]}
        >
          <TouchableOpacity onPress={pickImage} style={[styles.avatarRing, { borderColor: palette.accent }]}>
            {photo ? <Image source={{ uri: photo }} style={styles.avatar} /> : <View style={[styles.avatarFill, { backgroundColor: palette.cardSoft }]}><Ionicons name="camera-outline" size={26} color={palette.muted} /></View>}
          </TouchableOpacity>
          <Text style={[styles.avatarHint, { color: palette.muted }]}>Tap image to change photo</Text>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ width: "100%" }}>
            <Field label="Full name" value={name} onChangeText={setName} icon="person-outline" palette={palette} />
            <Field label="Email" value={email} editable={false} icon="mail-outline" palette={palette} />
            <Field label="Phone (optional)" value={phone} onChangeText={setPhone} icon="call-outline" keyboardType="phone-pad" palette={palette} />
            <Field label="Address (optional)" value={address} onChangeText={setAddress} icon="location-outline" palette={palette} />

            <Text style={[styles.label, { color: palette.muted }]}>New password (optional)</Text>
            <View style={[styles.inputWrap, { borderColor: palette.border, backgroundColor: palette.cardSoft }]}>
              <Ionicons name="lock-closed-outline" size={18} color={palette.accent} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="New password"
                placeholderTextColor={palette.muted}
                secureTextEntry={secureEntry}
                style={[styles.input, { color: palette.text, flex: 1 }]}
              />
              <TouchableOpacity onPress={() => setSecureEntry((s) => !s)}>
                <Ionicons name={secureEntry ? "eye-off-outline" : "eye-outline"} size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <Field
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              icon="lock-closed-outline"
              secureTextEntry={secureEntry}
              palette={palette}
            />

            <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtnWrap}>
              <LinearGradient colors={[palette.accent, palette.accent2]} style={styles.saveBtn}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save Changes</Text>}
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChangeText, icon, palette, editable = true, ...rest }) {
  return (
    <>
      <Text style={[styles.label, { color: palette.muted }]}>{label}</Text>
      <View style={[styles.inputWrap, { borderColor: palette.border, backgroundColor: palette.cardSoft }]}>
        <Ionicons name={icon} size={18} color={palette.accent} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          placeholder={label}
          placeholderTextColor={palette.muted}
          style={[styles.input, { color: editable ? palette.text : palette.muted }]}
          {...rest}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { justifyContent: "center", alignItems: "center" },
  topRow: { paddingHorizontal: 20, paddingTop: Platform.OS === "ios" ? 8 : 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  navBtn: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: 20, fontWeight: "800" },
  formCard: { flex: 1, marginHorizontal: 16, marginBottom: 18, borderRadius: 24, borderWidth: 1, padding: 14, overflow: "hidden" },
  avatarRing: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, alignSelf: "center", overflow: "hidden", marginTop: 2 },
  avatar: { width: "100%", height: "100%" },
  avatarFill: { width: "100%", height: "100%", justifyContent: "center", alignItems: "center" },
  avatarHint: { textAlign: "center", fontSize: 12, marginTop: 8, marginBottom: 12 },
  label: { fontSize: 12, marginBottom: 6, marginTop: 6 },
  inputWrap: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, height: 50, flexDirection: "row", alignItems: "center" },
  input: { marginLeft: 10, fontSize: 15, flex: 1 },
  saveBtnWrap: { marginTop: 16, marginBottom: 10, borderRadius: 14, overflow: "hidden" },
  saveBtn: { height: 50, alignItems: "center", justifyContent: "center" },
  saveText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});
