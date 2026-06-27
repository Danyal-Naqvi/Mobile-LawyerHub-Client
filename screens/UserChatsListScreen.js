import React, { useContext, useEffect, useState, useCallback, useRef } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator,
  RefreshControl, Image, Modal, Animated, Pressable, Dimensions, TextInput
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Animatable from "react-native-animatable";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { io } from "socket.io-client";

import { ThemeContext } from "../context/ThemeContext";

const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;
const { width: SW } = Dimensions.get("window");

/* ══════════════════════════ DeleteModal ════════════════════════════════════ */
function DeleteModal({ visible, isDark, surface, textColor, muted, insets, onClose, onDelete }) {
  const scaleA = useRef(new Animated.Value(0.85)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleA, { toValue: visible ? 1 : 0.85, useNativeDriver: true, tension: 80, friction: 9 }),
      Animated.timing(fadeA,  { toValue: visible ? 1 : 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.58)", opacity: fadeA }]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View style={[dm.card, { backgroundColor: surface, transform: [{ scale: scaleA }] }]}>
          <TouchableOpacity onPress={onClose} style={[dm.xBtn, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]}>
            <Ionicons name="close" size={18} color={muted} />
          </TouchableOpacity>
          <View style={dm.iconWrap}>
            <View style={dm.iconCircle}>
              <Ionicons name="trash" size={32} color="#EF4444" />
            </View>
          </View>
          <Text style={[dm.title, { color: textColor }]}>Delete Chat?</Text>
          <Text style={[dm.sub, { color: muted }]}>This conversation will be permanently removed from your list.</Text>

          <TouchableOpacity onPress={() => { onClose(); setTimeout(onDelete, 100); }} style={dm.delBtn}>
            <Ionicons name="trash-outline" size={18} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={dm.delTxt}>Delete Chat</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onClose} style={dm.cancelBtn}>
            <Text style={[dm.cancelTxt, { color: muted }]}>Cancel</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}
const dm = StyleSheet.create({
  card:       { width: SW * 0.84, borderRadius: 24, padding: 24, paddingTop: 48, alignItems: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 24 },
  xBtn:       { position: "absolute", top: 14, right: 14, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  iconWrap:   { marginBottom: 14 },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#FEE2E2", alignItems: "center", justifyContent: "center" },
  title:      { fontSize: 20, fontWeight: "800", marginBottom: 6, textAlign: "center" },
  sub:        { fontSize: 13, marginBottom: 22, textAlign: "center" },
  delBtn:     { flexDirection: "row", alignItems: "center", backgroundColor: "#EF4444", borderRadius: 16, paddingVertical: 14, paddingHorizontal: 20, width: "100%", marginBottom: 10, justifyContent: "center" },
  delTxt:     { color: "#FFF", fontWeight: "700", fontSize: 15 },
  cancelBtn:  { paddingVertical: 12, width: "100%", alignItems: "center" },
  cancelTxt:  { fontSize: 15, fontWeight: "600" },
});


/* ══════════════════════════ Main Screen ════════════════════════════════════ */
export default function UserChatsListScreen() {
  const { isDark } = useContext(ThemeContext);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [consultations, setConsultations] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chatToDelete, setChatToDelete] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const socketRef = useRef(null);

  const tc = isDark ? "#F8FAFC" : "#0F172A";
  const mt = isDark ? "#94A3B8" : "#64748B";
  const sf = isDark ? "#1E293B" : "#FFFFFF";
  const bd = isDark ? "#334155" : "#E2E8F0";
  const bg = isDark ? "#0F172A" : "#F8FAFC";
  const ac = "#3B82F6";

  const getToken = async () => { const r = await AsyncStorage.getItem("auth"); return r ? JSON.parse(r).token || null : await AsyncStorage.getItem("token"); };

  const fetchConsultations = useCallback(async () => {
    try {
      const token = await getToken();
      const r = await fetch(`${API_ORIGIN}/api/user-consultations`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      if (j.success) setConsultations(j.data.consultations);
    } catch (e) { console.warn(e); } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { fetchConsultations(); }, [fetchConsultations]));

  useEffect(() => {
    let alive = true;
    (async () => {
      const t = await getToken();
      const sk = io(API_ORIGIN, { auth: { token: t }, transports: ["websocket"] });
      socketRef.current = sk;
      sk.on("online_users", ({ onlineUsers: u }) => { if (alive) setOnlineUsers(u || []); });
      sk.on("user_online",  ({ userId }) => { if (alive) setOnlineUsers(p => p.includes(userId) ? p : [...p, userId]); });
      sk.on("user_offline", ({ userId }) => { if (alive) setOnlineUsers(p => p.filter(id => id !== userId)); });
      sk.on("new_consultation_message", (m) => {
        if (!alive) return;
        setConsultations(p => {
          const u = p.map(c => c._id === m.consultationId ? { ...c, lastMessage: m, lastActivity: m.createdAt } : c);
          return u.sort((a, b) => new Date(b.lastActivity || 0) - new Date(a.lastActivity || 0));
        });
      });
      sk.on("message_deleted", ({ messageId, deletedForEveryone }) => {
        if (!alive || !deletedForEveryone) return;
        setConsultations(p => p.map(c => c.lastMessage?._id === messageId ? { ...c, lastMessage: { ...c.lastMessage, text: "This message was deleted" } } : c));
      });
      sk.on("messages_read", ({ consultationId }) => { if (alive) setConsultations(p => p.map(c => c._id === consultationId ? { ...c, isRead: true } : c)); });
    })();
    return () => { alive = false; socketRef.current?.disconnect(); };
  }, []);

  const deleteChat = async () => {
    if (!chatToDelete) return;
    const cid = chatToDelete._id;
    setChatToDelete(null);
    try {
      const token = await getToken();
      const r = await fetch(`${API_ORIGIN}/api/user-consultations/${cid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      if (j.success) setConsultations(p => p.filter(c => c._id !== cid));
    } catch (e) { console.warn(e); }
  };

  const renderLastMsgStatus = (lastMsg) => {
    if (lastMsg.senderModel !== "User") return null;
    if (lastMsg.isRead)      return <Ionicons name="checkmark-done" size={14} color="#3BBBFF" style={{ marginRight: 4 }} />;
    if (lastMsg.isDelivered) return <Ionicons name="checkmark-done" size={14} color={mt}      style={{ marginRight: 4 }} />;
    return <Ionicons name="checkmark" size={14} color={mt} style={{ marginRight: 4 }} />;
  };

  const formatTime = (d) => {
    if (!d) return "";
    const date = new Date(d);
    const diff = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diff < 86400) return date.toLocaleTimeString([], { hour: '2-digit', minute:'2-digit' });
    if (diff < 172800) return 'Yesterday';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const renderItem = ({ item, index }) => {
    const l   = item.lawyerId || {};
    const lm  = item.lastMessage || {};
    const cap = lm.text?.replace(/^Shared file:.*$/, "").trim() || "📎 Attachment";
    const hr  = lm.senderModel === "Lawyer" && !item.isRead;
    const lid = (l._id || l.id || "").toString();
    const on  = lid && onlineUsers.includes(lid);

    return (
      <Animatable.View animation="fadeInUp" delay={index * 60} useNativeDriver>
        <TouchableOpacity
          onPress={() => navigation.navigate("Consultation", { consultationId: item._id, lawyer: { ...l, id: l._id } })}
          onLongPress={() => setChatToDelete(item)}
          delayLongPress={400}
          style={[s.card, { backgroundColor: sf, borderColor: bd }]} activeOpacity={0.7}
        >
          <View style={s.avW}>
            {l.profilePhotoUrl
              ? <Image source={{ uri: l.profilePhotoUrl }} style={s.avI} />
              : <LinearGradient colors={["#3B82F6", "#2563EB"]} style={s.avI}><Text style={s.avT}>{l.name?.charAt(0).toUpperCase()}</Text></LinearGradient>
            }
            {on && <View style={s.dot} />}
          </View>
          <View style={s.cR}>
            <View style={s.row}>
              <Text style={[s.name, { color: tc }]} numberOfLines={1}>{l.name}</Text>
              <Text style={[s.time, { color: hr ? ac : mt }]}>{formatTime(item.lastActivity)}</Text>
            </View>
            <View style={s.rowB}>
              {renderLastMsgStatus(lm)}
              <Text style={[s.prev, { color: hr ? tc : mt, fontWeight: hr ? "700" : "400" }]} numberOfLines={2}>
                {lm.senderModel === "User" ? "You: " : ""}{cap}
              </Text>
            </View>
          </View>
          {hr && <View style={[s.uDot, { backgroundColor: ac }]} />}
        </TouchableOpacity>
      </Animatable.View>
    );
  };

  const filteredConsultations = consultations.filter((c) => {
    const lName = c.lawyerId?.name?.toLowerCase() || "";
    return lName.includes(searchQuery.toLowerCase());
  });

  return (
    <View style={[s.root, { backgroundColor: bg }]}>
      <DeleteModal visible={!!chatToDelete} isDark={isDark} surface={sf} textColor={tc} muted={mt} insets={insets}
        onClose={() => setChatToDelete(null)} onDelete={deleteChat}
      />
      <View style={[s.header, { paddingTop: Math.max(insets.top, 20), paddingHorizontal: 24, paddingBottom: 16 }]}>
        <Text style={[s.title, { color: tc }]}>Chats</Text>
      </View>
      
      <View style={{ paddingHorizontal: 24, paddingBottom: 16 }}>
        <View style={[s.searchBar, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)", borderColor: bd }]}>
          <Ionicons name="search" size={18} color={mt} style={{ marginRight: 8 }} />
          <TextInput
            style={{ flex: 1, color: tc, fontSize: 15 }}
            placeholder="Search by name..."
            placeholderTextColor={mt}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator size="large" color={ac} /></View>
      ) : (
        <FlatList data={filteredConsultations} keyExtractor={c => c._id} renderItem={renderItem}
          contentContainerStyle={s.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchConsultations(); }} tintColor={ac} />}
          ListEmptyComponent={
            <View style={[s.empty, { borderColor: bd }]}>
              <View style={[s.emptyIcon, { backgroundColor: isDark ? "#1E293B" : "#EFF6FF" }]}>
                <Ionicons name="chatbubbles-outline" size={48} color={ac} />
              </View>
              <Text style={[s.emptyText, { color: tc }]}>No conversations yet</Text>
              <Text style={[s.emptySub, { color: mt }]}>Start a consultation with a lawyer to begin messaging.</Text>
            </View>
           }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:   { flex: 1 },
  header: { alignItems: "flex-start", justifyContent: "flex-end", paddingTop: 60, paddingBottom: 10 },
  title:  { fontSize: 32, fontWeight: "900", letterSpacing: -0.5 },
  searchBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, height: 44, borderRadius: 22, borderWidth: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list:   { padding: 20, paddingBottom: 40 },
  card:   { flexDirection: "row", padding: 16, borderRadius: 24, borderWidth: 1, marginBottom: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 3 },
  avW:    { position: "relative", marginRight: 16 },
  avI:    { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  avT:    { color: "#FFF", fontSize: 24, fontWeight: "800" },
  dot:    { position: "absolute", bottom: -2, right: -2, width: 16, height: 16, borderRadius: 8, backgroundColor: "#10B981", borderWidth: 3, borderColor: "#FFF" },
  cR:     { flex: 1, justifyContent: "center" },
  row:    { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 3 },
  name:   { fontSize: 17, fontWeight: "700", flex: 1, marginRight: 8 },
  time:   { fontSize: 13, fontWeight: "500" },
  rowB:   { flexDirection: "row", alignItems: "center", paddingRight: 20 },
  prev:   { fontSize: 15, lineHeight: 20 },
  uDot:   { position: "absolute", right: 16, top: 44, width: 10, height: 10, borderRadius: 5 },
  empty:  { alignItems: "center", marginTop: "25%", padding: 40, borderWidth: 1, borderStyle: "dashed", borderRadius: 24 },
  emptyIcon: { width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  emptyText: { fontSize: 20, fontWeight: "800", marginBottom: 8 },
  emptySub:  { fontSize: 15, textAlign: "center", lineHeight: 22 },
});
