// screens/HomeScreen.js
import React, { useContext, useMemo, useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  Image,
  ScrollView,
  RefreshControl
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, FontAwesome5, Feather } from "@expo/vector-icons";
import * as Animatable from "react-native-animatable";
import { ThemeContext } from "../context/ThemeContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useFocusEffect } from "@react-navigation/native";

const { width } = Dimensions.get("window");
const H_PADDING = 24;

const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;
const API_ME = `${API_ORIGIN}/api/auth/me`;
const API_CHATS = `${API_ORIGIN}/api/chats`;

// Actionable shortcuts replacing static categories
const ACTIONS = [
  { id: "find_lawyer", label: "Lawyers", icon: "users", type: "feather", route: "Directory" },
  { id: "appoint", label: "Schedule", icon: "calendar", type: "feather", route: "AppointmentsTab" },
  { id: "ai_chat", label: "AI Help", icon: "cpu", type: "feather", route: "Chat" },
  { id: "docs", label: "Library", icon: "book", type: "feather", route: "BookStoreTab" },
];

const HERO_SERVICES = [
  { id: "hero_ai", title: "AI Legal Assistant", subtitle: "Smart guidance in seconds", tag: "AI Help", icon: "brain", iconType: "fa5", route: "Chat", isChatNew: true },
  { id: "hero_books", title: "Book Store", subtitle: "Legal resources and ebooks", tag: "Library", icon: "library-outline", route: "BookStoreTab" },
  { id: "hero_schedule", title: "Appointment Scheduling", subtitle: "Book consultations quickly", tag: "Schedule", icon: "calendar-clear-outline", route: "AppointmentsTab" },
  { id: "hero_live", title: "Live Chats", subtitle: "Connect with lawyers instantly", tag: "Live Chat", icon: "chatbubbles-outline", route: "ChatsTab" },
  { id: "hero_docs", title: "Document Filing Guidance", subtitle: "AI support for legal forms", tag: "Doc AI", icon: "document-text-outline", route: "Chat", isChatNew: true },
];

export default function HomeScreen() {
  const { isDark } = useContext(ThemeContext);
  const navigation = useNavigation();

  // Premium Cinematic Palette based on reference
  const backgroundGradient = isDark ? ["#1E222D", "#11141E"] : ["#E6F0F9", "#CBDDF2"];
  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  
  // Card styling matching the reference (glassmorphic dark/slate)
  const cardGradient = isDark ? ["#2A3042", "#222736"] : ["#FFFFFF", "#F8FAFC"];
  const popAccent = "#3B82F6"; // Vivid primary blue from reference
  const pillGradientNeutral = isDark ? ["#333A4D", "#2A3042"] : ["#FFFFFF", "#F1F5F9"];
  const pillActiveGradient = ["#4E8DFF", "#2563EB"];

  const [user, setUser] = useState(null);
  const [chats, setChats] = useState([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const [activeHeroIdx, setActiveHeroIdx] = useState(0);
  const heroScrollRef = useRef(null);

  const normalizePhotoUrl = useCallback((photoUrl) => {
    if (!photoUrl) return null;
    if (photoUrl.startsWith("http://") || photoUrl.startsWith("https://")) return photoUrl;
    if (photoUrl.startsWith("/")) return `${API_ORIGIN}${photoUrl}`;
    return `${API_ORIGIN}/${photoUrl}`;
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const cached = await AsyncStorage.getItem("user");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.photoUrl) parsed.photoUrl = normalizePhotoUrl(parsed.photoUrl);
        setUser(parsed);
      }
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      if (token) {
        const resp = await fetch(API_ME, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.ok) {
          const data = await resp.json();
          const serverUser = data?.user ?? data;
          if (serverUser) {
            if (serverUser.photoUrl) serverUser.photoUrl = normalizePhotoUrl(serverUser.photoUrl);
            setUser(serverUser);
            await AsyncStorage.setItem("user", JSON.stringify(serverUser));
          }
        }
      }
    } catch (err) {}
  }, [normalizePhotoUrl]);

  const fetchChats = useCallback(async () => {
    setLoadingChats(true);
    try {
      const raw = await AsyncStorage.getItem("auth");
      const token = raw ? JSON.parse(raw).token : await AsyncStorage.getItem("token");
      if (!token) return;
      const res = await fetch(API_CHATS, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (res.ok) setChats(json.chats || []);
    } catch (e) {
    } finally {
      setLoadingChats(false);
    }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);
  useFocusEffect(useCallback(() => { loadUser(); fetchChats(); }, [loadUser, fetchChats]));

  const displayName = useMemo(() => {
    if (!user) return "Guest";
    const name = user.fullName || user.username || "Guest";
    return name.split(" ")[0];
  }, [user]);

  function chatTitleFallback(chat) {
    if (!chat) return "Consultation";
    if (chat.title && chat.title !== "New chat") return chat.title;
    if (chat.messages && chat.messages.length) {
      const firstUser = chat.messages.find(m => m.role === "user") || chat.messages[0];
      return firstUser?.text ? firstUser.text.trim().split(/\s+/).slice(0, 4).join(" ") + "..." : "Legal Query";
    }
    return "Legal Query";
  }

  const renderCategoryIcon = (category, isActive) => {
    const color = isActive ? "#FFF" : muted;
    if (category.type === "feather") return <Feather name={category.icon} size={20} color={color} />;
    return <Ionicons name={category.icon} size={20} color={color} />;
  };

  const renderChatCard = (chat, index) => {
    const title = chatTitleFallback(chat);
    const lastMsg = chat.messages?.[chat.messages.length - 1];
    const preview = lastMsg ? lastMsg.text : "Tap to open context";
    
    return (
      <Animatable.View animation="fadeInUp" delay={200 + index * 100} key={chat._id}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.glassCard, { shadowColor: isDark ? "#000" : "#B4C4D4" }]}
          onPress={() => navigation.navigate("Chat", { threadId: chat._id })}
        >
          <LinearGradient colors={cardGradient} style={styles.cardGradientLayer} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            
            <View style={styles.cardTopRow}>
              <View style={[styles.iconCircle, { backgroundColor: isDark ? '#1E222D' : '#E2E8F0' }]}>
                 <Ionicons name="chatbubbles" size={20} color={popAccent} />
              </View>
              <Ionicons name="heart-outline" size={22} color={muted} />
            </View>
            
            <View style={styles.cardBottom}>
              <Text style={{ color: muted, fontSize: 12, marginBottom: 4, fontWeight: "600" }}>Consultation</Text>
              <Text style={{ color: textColor, fontSize: 16, fontWeight: "800", marginBottom: 2 }} numberOfLines={1}>{title}</Text>
              <Text style={{ color: popAccent, fontSize: 14, fontWeight: "500" }} numberOfLines={1}>$ Active</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animatable.View>
    );
  };

  const openService = (service) => {
    if (service.route === "Chat") {
      navigation.navigate("Chat", service.isChatNew ? { new: true } : undefined);
    } else if (service.route === "Directory") {
      navigation.navigate("Directory");
    } else {
      navigation.navigate("Home", { screen: service.route });
    }
  };

  const renderHeroIcon = (service) => {
    if (service.iconType === "fa5") {
      return <FontAwesome5 name={service.icon} size={52} color="rgba(255,255,255,0.92)" solid />;
    }
    return <Ionicons name={service.icon} size={58} color="rgba(255,255,255,0.9)" />;
  };

  useEffect(() => {
    const cardWidth = width - H_PADDING * 2;
    const timer = setInterval(() => {
      const nextIdx = (activeHeroIdx + 1) % HERO_SERVICES.length;
      heroScrollRef.current?.scrollTo({ x: nextIdx * cardWidth, animated: true });
      setActiveHeroIdx(nextIdx);
    }, 3500);

    return () => clearInterval(timer);
  }, [activeHeroIdx]);

  return (
    <LinearGradient colors={backgroundGradient} style={styles.fullScreen} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={loadingChats} onRefresh={fetchChats} tintColor={popAccent} />}
        >
          
          {/* Header Row */}
          <Animatable.View animation="fadeInDown" style={styles.header}>
            <View>
              <Text style={[styles.titleLine, { color: textColor }]}>Find Your</Text>
              <Text style={[styles.titleLine, { color: textColor, fontWeight: "800" }]}>Lawyer</Text>
            </View>
            <View style={styles.headerRight}>
              <TouchableOpacity style={styles.headerIconBtn} onPress={() => navigation.navigate("Notifications")}>
                 <View style={[styles.iconCircleHeader, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }]}>
                   <Ionicons name="notifications-outline" size={24} color={textColor} />
                   <View style={styles.unreadDot} />
                 </View>
              </TouchableOpacity>
              <TouchableOpacity style={styles.searchBtn} onPress={() => navigation.navigate("Directory")}>
                 <LinearGradient colors={pillActiveGradient} style={styles.searchGradient}>
                   <Feather name="search" size={20} color="#FFF" />
                 </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animatable.View>

          {/* Service Carousel */}
          <Animatable.View animation="fadeIn" delay={100} style={styles.heroWrapper}>
            <ScrollView
              ref={heroScrollRef}
              horizontal
              pagingEnabled
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              snapToInterval={width - H_PADDING * 2}
              snapToAlignment="start"
              onMomentumScrollEnd={(e) => {
                const cardWidth = width - H_PADDING * 2;
                const idx = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
                setActiveHeroIdx(idx);
              }}
            >
              {HERO_SERVICES.map((service) => (
                <TouchableOpacity
                  key={service.id}
                  activeOpacity={0.9}
                  onPress={() => openService(service)}
                  style={styles.heroTouchable}
                >
                  <LinearGradient
                    colors={isDark ? ["#3B82F6", "#1E3A8A"] : ["#4E8DFF", "#8FA8FF"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heroCard}
                  >
                    <View style={styles.heroContent}>
                      <Text style={styles.heroSubtitle}>{service.tag}</Text>
                      <Text style={styles.heroTitle} numberOfLines={2}>{service.title}</Text>
                      <Text style={styles.heroDesc} numberOfLines={1}>{service.subtitle}</Text>
                    </View>
                    <View style={styles.heroIconWrap}>
                      {renderHeroIcon(service)}
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.heroDots}>
              {HERO_SERVICES.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.heroDot,
                    idx === activeHeroIdx && styles.heroDotActive
                  ]}
                />
              ))}
            </View>
          </Animatable.View>

          {/* Quick Actions / Shortcuts */}
          <Animatable.View animation="fadeInLeft" delay={200} style={styles.categoriesWrap}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesScroll}>
              {ACTIONS.map((action, i) => {
                // Using the first and last to show a bit of variety in gradients
                const isPrimary = i % 2 === 0; 
                return (
                  <TouchableOpacity 
                    key={action.id} 
                    onPress={() => {
                        if (action.route === 'Chat') navigation.navigate("Chat", { new: true });
                        else if (action.route === 'Directory') navigation.navigate("Directory");
                        else navigation.navigate("Home", { screen: action.route });
                    }} 
                    activeOpacity={0.8} 
                    style={styles.pillContainer}
                  >
                    <LinearGradient 
                      colors={isPrimary ? pillActiveGradient : pillGradientNeutral} 
                      style={[styles.pillGradient, isPrimary && styles.pillActiveShadow]}
                    >
                      {renderCategoryIcon(action, isPrimary)}
                      <Text style={[styles.pillActiveText, !isPrimary && { color: textColor }]}>{action.label}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animatable.View>

          {/* Listings Grid / Vertical Cards */}
          <View style={styles.listingsWrap}>
             {chats.length > 0 ? (
               <View style={styles.gridContainer}>
                 {chats.map((chat, i) => renderChatCard(chat, i))}
               </View>
             ) : (
               <Animatable.View animation="fadeInUp" delay={300} style={styles.emptyWrap}>
                 <Text style={{ color: muted, textAlign: "center", fontSize: 16 }}>No active consultations yet.</Text>
               </Animatable.View>
             )}
          </View>

        </ScrollView>

        {/* Elevated FAB overlapping safely above the new Custom Tab Bar */}
        <Animatable.View animation="zoomIn" delay={600} style={styles.fabWrap}>
          <TouchableOpacity 
            onPress={() => navigation.navigate("Chat", { new: true })} 
            style={styles.fabShadow} 
            activeOpacity={0.9}
          >
            <LinearGradient colors={["#3B82F6", "#2563EB"]} style={styles.fabGradient}>
              <Ionicons name="add" size={32} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        </Animatable.View>

      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  safe: { flex: 1 },
  scrollContent: {
    paddingBottom: 140, // massive padding to clear custom tab bar AND FAB
  },
  
  // Header
  header: {
    paddingHorizontal: H_PADDING,
    paddingTop: Platform.OS === 'ios' ? 10 : 30,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIconBtn: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  iconCircleHeader: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  unreadDot: { position: 'absolute', top: 12, right: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444', borderWidth: 1.5, borderColor: '#FFF' },
  titleLine: { fontSize: 26, fontWeight: "400", letterSpacing: 0.5 },
  searchBtn: {
    width: 50,
    height: 50,
    borderRadius: 16, // squircle
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  searchGradient: {
    flex: 1,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  // Hero Card
  heroWrapper: {
    paddingHorizontal: H_PADDING,
    marginBottom: 30,
  },
  heroTouchable: {
    width: width - H_PADDING * 2,
  },
  heroCard: {
    height: 180,
    borderRadius: 24,
    overflow: "hidden",
    padding: 24,
    flexDirection: "row",
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 10,
  },
  heroContent: { flex: 1, justifyContent: "center" },
  heroSubtitle: { color: "rgba(255,255,255,0.7)", fontSize: 14, fontWeight: "600", marginBottom: 6, letterSpacing: 1, textTransform: "uppercase" },
  heroTitle: { color: "#FFF", fontSize: 26, fontWeight: "800", lineHeight: 31 },
  heroDesc: { color: "rgba(255,255,255,0.88)", fontSize: 13, marginTop: 8, fontWeight: "500" },
  heroIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.16)",
    alignSelf: "center",
    marginRight: 6,
  },
  heroDots: { flexDirection: "row", justifyContent: "center", marginTop: 12, gap: 6 },
  heroDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(148,163,184,0.5)" },
  heroDotActive: { width: 20, backgroundColor: "#3B82F6" },

  // Categories
  categoriesWrap: { marginBottom: 30 },
  categoriesScroll: { paddingHorizontal: H_PADDING, gap: 16 },
  pillContainer: { height: 50 },
  pillGradient: {
    flexDirection: "row",
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    minWidth: 50,
  },
  pillActiveShadow: {
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  pillActiveText: { color: "#FFF", marginLeft: 8, fontWeight: "700", fontSize: 14 },

  // Listings Grid
  listingsWrap: { paddingHorizontal: H_PADDING },
  gridContainer: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  
  glassCard: {
    width: (width - H_PADDING * 2 - 16) / 2, // 2 column grid
    height: 200,
    borderRadius: 24,
    marginBottom: 16,
    elevation: 5,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  cardGradientLayer: {
    flex: 1,
    borderRadius: 24,
    padding: 16,
    justifyContent: "space-between",
  },
  cardTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  iconCircle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  cardBottom: {},
  emptyWrap: { marginTop: 40, alignItems: "center" },

  // FAB Fix
  fabWrap: {
    position: "absolute",
    right: 24,
    bottom: 100, // positioned high enough to clearly be above the new 70px CustomTabBar
  },
  fabShadow: {
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  fabGradient: {
    width: 60,
    height: 60,
    borderRadius: 20, // squircle reference
    alignItems: "center",
    justifyContent: "center",
  }
});
