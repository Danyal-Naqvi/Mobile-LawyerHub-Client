import React, { useContext, useMemo, useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Image,
  Platform,
  Linking,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { ThemeContext } from "../context/ThemeContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import * as Animatable from "react-native-animatable";

const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;
const API_ME = `${API_ORIGIN}/api/auth/me`;
const API_DELETE_ME = `${API_ORIGIN}/api/auth/me`;

export default function ProfileScreen() {
  const { isDark, toggle } = useContext(ThemeContext);
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [themeProgress] = useState(new Animated.Value(isDark ? 1 : 0));
  const [cardEnter] = useState(new Animated.Value(0));
  const [rowEnter] = useState(new Animated.Value(0));
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    Animated.timing(themeProgress, {
      toValue: isDark ? 1 : 0,
      duration: 260,
      useNativeDriver: false,
    }).start();
  }, [isDark, themeProgress]);

  useEffect(() => {
    Animated.stagger(120, [
      Animated.spring(cardEnter, { toValue: 1, useNativeDriver: true, friction: 8 }),
      Animated.spring(rowEnter, { toValue: 1, useNativeDriver: true, friction: 8 }),
    ]).start();
  }, [cardEnter, rowEnter]);

  const palette = useMemo(
    () => ({
      bgLight: ["#E6F0F9", "#CBDDF2"],
      bgDark: ["#1E222D", "#11141E"],
      card: isDark ? "#2A3042" : "#FFFFFF",
      cardSoft: isDark ? "#222736" : "#F8FAFC",
      text: isDark ? "#F8FAFC" : "#0F172A",
      muted: isDark ? "#94A3B8" : "#475569",
      border: isDark ? "rgba(255,255,255,0.09)" : "rgba(15,23,36,0.08)",
      accent: "#3B82F6",
      accent2: "#2563EB",
      danger: isDark ? "#7f1d1d" : "#dc2626",
    }),
    [isDark]
  );

  const normalizePhotoUrl = (photoUrl) => {
    if (!photoUrl) return null;
    if (photoUrl.startsWith("http://") || photoUrl.startsWith("https://")) return photoUrl;
    if (photoUrl.startsWith("/")) return `${API_ORIGIN}${photoUrl}`;
    return `${API_ORIGIN}/${photoUrl}`;
  };

  const fetchProfileFromServer = useCallback(async (token) => {
    if (!token) return null;
    try {
      const resp = await fetch(API_ME, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const serverUser = data?.user ?? data;
      if (!serverUser) return null;
      const normalized = { ...serverUser, photoUrl: normalizePhotoUrl(serverUser.photoUrl) };
      await AsyncStorage.setItem("user", JSON.stringify(normalized));
      return normalized;
    } catch (err) {
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem("user");
        if (stored && mounted) {
          const parsed = JSON.parse(stored);
          if (parsed?.photoUrl) parsed.photoUrl = normalizePhotoUrl(parsed.photoUrl);
          setUser(parsed);
        }
        const token = await AsyncStorage.getItem("token");
        const fresh = await fetchProfileFromServer(token);
        if (fresh && mounted) setUser(fresh);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [fetchProfileFromServer]);

  useFocusEffect(
    useCallback(() => {
      let canceled = false;
      (async () => {
        const token = await AsyncStorage.getItem("token");
        const fresh = await fetchProfileFromServer(token);
        if (!canceled && fresh) setUser(fresh);
      })();
      return () => {
        canceled = true;
      };
    }, [fetchProfileFromServer])
  );

  const displayName = user?.fullName || user?.username || user?.email?.split?.("@")?.[0] || "User";
  const username = user?.username ? `@${user.username}` : "Member";
  const email = user?.email || "—";
  const phone = user?.phone || null;
  const address = user?.address || null;
  const initials = useMemo(() => {
    const parts = (displayName || "").split(" ").filter(Boolean);
    if (!parts.length) return "U";
    return (parts[0][0] || "").toUpperCase() + (parts[1]?.[0] || "").toUpperCase();
  }, [displayName]);

  const onSignOut = async () => {
    setShowLogoutModal(true);
  };

  const confirmSignOut = async () => {
    setShowLogoutModal(false);
    await AsyncStorage.removeItem("auth");
    await AsyncStorage.removeItem("token");
    await AsyncStorage.removeItem("user");
    navigation.replace("UserLogin");
  };

  const openPhone = async (p) => {
    if (!p) return;
    const formatted = p.replace(/\s+/g, '');
    const url = `tel:${formatted}`;
    try {
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert("Error", "Your device does not support making calls directly.");
    }
  };

  const openAddressInMaps = async (addr) => {
    if (!addr) return;
    const query = encodeURIComponent(addr);
    const url = Platform.select({
      ios: `http://maps.apple.com/?q=${query}`,
      android: `geo:0,0?q=${query}`,
    });
    const supported = await Linking.canOpenURL(url);
    if (supported) await Linking.openURL(url);
  };

  const deleteAccount = async () => {
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    setShowDeleteModal(false);
    try {
      setDeleting(true);
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(API_DELETE_ME, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Could not delete account");
      await AsyncStorage.multiRemove(["auth", "token", "user"]);
      navigation.replace("UserLogin");
    } catch (e) {
      Alert.alert("Delete failed", e.message || "Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const openExternal = (url) => {
    Linking.openURL(url).catch(() => {});
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { justifyContent: "center", alignItems: "center", backgroundColor: isDark ? "#11141E" : "#E6F0F9" }]}>
        <ActivityIndicator size="large" color={palette.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: themeProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
        <LinearGradient colors={palette.bgLight} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: themeProgress }]}>
        <LinearGradient colors={palette.bgDark} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
      </Animated.View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.headerIcon, { borderColor: palette.border, backgroundColor: palette.card, marginRight: 12 }]}>
            <Ionicons name="arrow-back" size={20} color={palette.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: palette.text }]}>My Profile</Text>
            <Text style={[styles.headerSub, { color: palette.muted }]}>Personal Dashboard</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={onSignOut} style={[styles.headerIcon, { borderColor: palette.border, backgroundColor: palette.card }]}>
              <Ionicons name="log-out-outline" size={18} color={palette.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={toggle} style={[styles.headerIcon, { borderColor: palette.border, backgroundColor: palette.card }]}>
              <Ionicons name={isDark ? "moon" : "sunny"} size={18} color={palette.accent} />
            </TouchableOpacity>
          </View>
        </View>

        <Animated.View
          style={[
            styles.profileCard,
            { backgroundColor: palette.card, borderColor: palette.border, opacity: cardEnter, transform: [{ translateY: cardEnter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] },
          ]}
        >
          <LinearGradient colors={[palette.accent, palette.accent2]} style={styles.profileGlow} />
          <View style={[styles.avatarWrap, { borderColor: "rgba(255,255,255,0.25)" }]}>
            {user?.photoUrl ? (
              <Image source={{ uri: user.photoUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: palette.cardSoft }]}>
                <Text style={[styles.initials, { color: palette.text }]}>{initials}</Text>
              </View>
            )}
          </View>

          <View style={{ flex: 1 }}>
            <View style={styles.badge}>
              <Ionicons name="shield-checkmark" size={12} color="#fff" />
              <Text style={styles.badgeText}>Trusted User</Text>
            </View>
            <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>{displayName}</Text>
            <Text style={[styles.username, { color: palette.muted }]} numberOfLines={1}>{username}</Text>
            <Text style={[styles.email, { color: palette.muted }]} numberOfLines={1}>{email}</Text>
          </View>

          <TouchableOpacity onPress={() => navigation.navigate("EditProfile", { user })} style={[styles.editBtn, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <Ionicons name="create-outline" size={18} color={palette.accent} />
          </TouchableOpacity>
        </Animated.View>

        <Animated.View
          style={{
            opacity: rowEnter,
            transform: [{ translateY: rowEnter.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }],
          }}
        >
          <View style={styles.quickRow}>
            <QuickChip label="Edit" icon="person-outline" onPress={() => navigation.navigate("EditProfile", { user })} palette={palette} />
            {phone ? <QuickChip label="Call" icon="call-outline" onPress={() => openPhone(phone)} palette={palette} /> : null}
            {address ? <QuickChip label="Map" icon="navigate-outline" onPress={() => openAddressInMaps(address)} palette={palette} /> : null}
          </View>

          <ActionCard title="Account Settings" subtitle="Update profile and credentials" icon="settings-outline" onPress={() => navigation.navigate("EditProfile", { user })} palette={palette} />
          <ActionCard title="About LawyerHub" subtitle="Product details and vision" icon="information-circle-outline" onPress={() => openExternal("https://qubitkode.com/about/")} palette={palette} />
          <ActionCard title="Contact Support" subtitle="Questions, feedback, and help" icon="chatbubble-ellipses-outline" onPress={() => openExternal("https://qubitkode.com/contact/")} palette={palette} />

          <TouchableOpacity onPress={deleteAccount} disabled={deleting} style={[styles.deleteBtn, { backgroundColor: palette.danger }]}>
            {deleting ? <ActivityIndicator color="#fff" /> : <Text style={styles.deleteText}>Delete Account</Text>}
          </TouchableOpacity>

          <Text style={[styles.footerText, { color: palette.muted }]}>Secure · Private · Professional</Text>
        </Animated.View>
      </ScrollView>

      {/* Logout Confirmation Modal */}
      <Modal transparent visible={showLogoutModal} animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowLogoutModal(false)}>
          <Animatable.View animation="zoomIn" duration={400} style={[styles.modalCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <LinearGradient colors={isDark ? ['rgba(59,130,246,0.05)', 'transparent'] : ['rgba(59,130,246,0.02)', 'transparent']} style={StyleSheet.absoluteFill} />
            
            <View style={styles.modalIconWrap}>
              <View style={[styles.modalIconBg, { backgroundColor: isDark ? 'rgba(59,130,246,0.1)' : 'rgba(59,130,246,0.05)' }]}>
                 <Ionicons name="log-out" size={36} color={palette.accent} />
              </View>
            </View>

            <Text style={[styles.modalTitle, { color: palette.text }]}>Sign Out?</Text>
            <Text style={[styles.modalSub, { color: palette.muted }]}>Are you sure you want to end your current legal dashboard session?</Text>
            
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowLogoutModal(false)} style={[styles.modalBtn, styles.modalBtnSecondary, { borderColor: palette.border }]}>
                <Text style={[styles.modalBtnText, { color: palette.muted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmSignOut} style={styles.modalBtn}>
                <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.modalBtnGradient} start={{x:0, y:0}} end={{x:1, y:0}}>
                  <Text style={[styles.modalBtnText, { color: '#FFF' }]}>Sign Out</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animatable.View>
        </Pressable>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal transparent visible={showDeleteModal} animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => !deleting && setShowDeleteModal(false)}>
          <Animatable.View animation="zoomIn" duration={400} style={[styles.modalCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <LinearGradient colors={isDark ? ['rgba(239,68,68,0.05)', 'transparent'] : ['rgba(239,68,68,0.02)', 'transparent']} style={StyleSheet.absoluteFill} />

            <View style={styles.modalIconWrap}>
               <View style={[styles.modalIconBg, { backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.05)' }]}>
                 <Ionicons name="trash" size={36} color="#EF4444" />
              </View>
            </View>

            <Text style={[styles.modalTitle, { color: palette.text }]}>Delete Account?</Text>
            <Text style={[styles.modalSub, { color: palette.muted }]}>This action is permanent. All your legal documents and records will be cleared.</Text>
            
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowDeleteModal(false)} disabled={deleting} style={[styles.modalBtn, styles.modalBtnSecondary, { borderColor: palette.border }]}>
                <Text style={[styles.modalBtnText, { color: palette.muted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDelete} disabled={deleting} style={styles.modalBtn}>
                <LinearGradient colors={['#EF4444', '#B91C1C']} style={styles.modalBtnGradient} start={{x:0, y:0}} end={{x:1, y:0}}>
                  {deleting ? <ActivityIndicator color="#FFF" /> : <Text style={[styles.modalBtnText, { color: '#FFF' }]}>Delete</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animatable.View>
        </Pressable>
      </Modal>

    </SafeAreaView>
  );
}

function QuickChip({ label, icon, onPress, palette }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.quickChip, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <Ionicons name={icon} size={16} color={palette.accent} />
      <Text style={[styles.quickChipText, { color: palette.text }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function ActionCard({ title, subtitle, icon, onPress, palette }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.actionCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={[styles.actionIconWrap, { backgroundColor: palette.cardSoft }]}>
        <Ionicons name={icon} size={18} color={palette.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.actionTitle, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.actionSub, { color: palette.muted }]}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={palette.muted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 34, paddingTop: Platform.OS === "ios" ? 12 : 18 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: "800" },
  headerSub: { fontSize: 13, marginTop: 2 },
  headerActions: { flexDirection: "row", gap: 8 },
  headerIcon: { width: 38, height: 38, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" },

  profileCard: { borderWidth: 1, borderRadius: 24, padding: 16, flexDirection: "row", alignItems: "center", overflow: "hidden", marginBottom: 14 },
  profileGlow: { position: "absolute", right: -36, top: -36, width: 130, height: 130, borderRadius: 65, opacity: 0.25 },
  avatarWrap: { width: 78, height: 78, borderRadius: 20, borderWidth: 2, marginRight: 12, overflow: "hidden" },
  avatar: { width: "100%", height: "100%" },
  avatarFallback: { width: "100%", height: "100%", justifyContent: "center", alignItems: "center" },
  initials: { fontSize: 24, fontWeight: "800" },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(59,130,246,0.7)", borderRadius: 999, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, marginBottom: 5 },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  name: { fontSize: 18, fontWeight: "800" },
  username: { fontSize: 12, marginTop: 2 },
  email: { fontSize: 12, marginTop: 4 },
  editBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },

  quickRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  quickChip: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  quickChipText: { fontSize: 12, fontWeight: "700" },

  actionCard: { borderWidth: 1, borderRadius: 18, padding: 12, flexDirection: "row", alignItems: "center", marginBottom: 10 },
  actionIconWrap: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", marginRight: 10 },
  actionTitle: { fontSize: 14, fontWeight: "700" },
  actionSub: { fontSize: 12, marginTop: 3 },

  deleteBtn: { marginTop: 8, borderRadius: 14, height: 48, alignItems: "center", justifyContent: "center" },
  deleteText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  footerText: { textAlign: "center", marginTop: 16, fontSize: 12 },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(7, 16, 25, 0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { borderRadius: 36, padding: 32, width: '100%', maxWidth: 350, alignItems: 'center', borderWidth: 1, elevation: 24, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.4, shadowRadius: 24, overflow: 'hidden' },
  modalIconWrap: { marginBottom: 24 },
  modalIconBg: { width: 80, height: 80, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  modalTitle: { fontSize: 26, fontWeight: '900', marginBottom: 10, letterSpacing: -0.5 },
  modalSub: { fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 32, opacity: 0.8 },
  modalActions: { flexDirection: 'row', gap: 14, width: '100%' },
  modalBtn: { flex: 1, height: 56, borderRadius: 20, overflow: 'hidden' },
  modalBtnSecondary: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modalBtnGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: 16, fontWeight: '800' },
});
