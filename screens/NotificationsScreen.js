import React, { useContext, useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Dimensions,
  Linking
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigation } from "@react-navigation/native";

const { width } = Dimensions.get("window");

const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;

export default function NotificationsScreen() {
  const { isDark } = useContext(ThemeContext);
  const navigation = useNavigation();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const backgroundGradient = isDark ? ["#0F172A", "#1E293B"] : ["#F8FAFC", "#E2E8F0"];
  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const mutedColor = isDark ? "#94A3B8" : "#64748B";
  const surfaceColor = isDark ? "#1E293B" : "#FFFFFF";
  const borderColor = isDark ? "#334155" : "#E2E8F0";
  const accentColor = "#3B82F6";

  const fetchNotifications = useCallback(async () => {
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? JSON.parse(authRaw).token : await AsyncStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${API_ORIGIN}/api/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications);
      }
    } catch (err) {
      console.warn("fetchNotifications error", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const markAllAsRead = async () => {
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? JSON.parse(authRaw).token : await AsyncStorage.getItem("token");
      await fetch(`${API_ORIGIN}/api/notifications/mark-read`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err) {}
  };

  const clearAll = async () => {
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? JSON.parse(authRaw).token : await AsyncStorage.getItem("token");
      await fetch(`${API_ORIGIN}/api/notifications`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications([]);
    } catch (err) {}
  };

  const handleNotificationPress = (item) => {
    if (item.data?.route) {
      const tabRoutes = ['HomeTab', 'ChatsTab', 'BookStoreTab', 'AppointmentsTab', 'ProfileTab'];
      let targetRoute = item.data.route;
      
      // Normalize common typos or variations
      if (targetRoute === 'Appointments' || targetRoute === 'AppointmentTab') targetRoute = 'AppointmentsTab';
      if (targetRoute === 'Chat' || targetRoute === 'Chats') targetRoute = 'ChatsTab';
      if (targetRoute === 'Home') targetRoute = 'HomeTab';
      if (targetRoute === 'Profile') targetRoute = 'ProfileTab';

      if (tabRoutes.includes(targetRoute)) {
        navigation.navigate('Home', { 
          screen: targetRoute,
          params: item.data.params || {}
        });
      } else {
        navigation.navigate(targetRoute, item.data.params || {});
      }
    }
  };

  const renderItem = ({ item }) => {
    const isNewAppointment = item.data?.type === 'new_appointment' || item.data?.type?.includes('appointment');
    const isMessage = item.data?.type === 'new_message';

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => handleNotificationPress(item)}
        style={[
          styles.card,
          {
            backgroundColor: item.isRead ? surfaceColor : (isDark ? "#1E293B" : "#F0F7FF"),
            borderColor: item.isRead ? borderColor : accentColor,
            borderLeftWidth: item.isRead ? 1 : 4
          }
        ]}
      >
        <View style={styles.cardIcon}>
          <View style={[styles.iconCircle, { backgroundColor: isDark ? "#2D3748" : "#EFF6FF" }]}>
            {isNewAppointment ? (
              <Ionicons name="calendar" size={20} color={accentColor} />
            ) : isMessage ? (
              <Ionicons name="chatbubble" size={20} color={accentColor} />
            ) : (
              <Ionicons name="notifications" size={20} color={accentColor} />
            )}
          </View>
        </View>
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: textColor }]} numberOfLines={1}>{item.title}</Text>
            <Text style={[styles.cardTime, { color: mutedColor }]}>
              {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
          <Text style={[styles.cardBody, { color: mutedColor }]} numberOfLines={3}>{item.body}</Text>
          
          {item.data?.url && (
            <View style={styles.actionRow}>
              <View style={styles.divider} />
              <View style={styles.actionInner}>
                <TouchableOpacity 
                   onPress={() => Linking.openURL(item.data.url)}
                   style={styles.linkBtn}
                >
                  <Text style={styles.linkText}>OPEN LINK</Text>
                </TouchableOpacity>
                <Ionicons name="send" size={16} color={accentColor} />
              </View>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <LinearGradient colors={backgroundGradient} style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={textColor} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: textColor }]}>Notifications</Text>
          <TouchableOpacity onPress={clearAll} style={styles.clearBtn}>
            <Text style={{ color: accentColor, fontWeight: "700" }}>Clear</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={accentColor} />
          </View>
        ) : (
          <FlatList
            data={notifications}
            keyExtractor={item => item._id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentColor} />}
            onEndReached={markAllAsRead}
            onEndReachedThreshold={0.1}
            ListEmptyComponent={
              <View style={styles.empty}>
                <View style={[styles.emptyIcon, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]}>
                  <Ionicons name="notifications-off-outline" size={64} color={mutedColor} />
                </View>
                <Text style={[styles.emptyText, { color: textColor }]}>No notifications yet</Text>
                <Text style={[styles.emptySub, { color: mutedColor }]}>Your alerts and messages will show up here</Text>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  clearBtn: { padding: 8 },
  list: { padding: 20, paddingBottom: 40 },
  card: {
    flexDirection: "row",
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardIcon: { marginRight: 15, justifyContent: "center" },
  iconCircle: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  cardContent: { flex: 1 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  cardTitle: { fontSize: 16, fontWeight: "700", flex: 1, marginRight: 10 },
  cardTime: { fontSize: 11, fontWeight: "600" },
  cardBody: { fontSize: 14, lineHeight: 20 },
  actionRow: { marginTop: 12 },
  divider: { height: 1, backgroundColor: '#00000010', marginBottom: 12 },
  actionInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkBtn: { paddingVertical: 4 },
  linkText: { fontSize: 13, fontWeight: '900', color: '#3B82F6', letterSpacing: 0.5 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", marginTop: 100 },
  emptyIcon: { width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  emptyText: { fontSize: 20, fontWeight: "800", marginBottom: 10 },
  emptySub: { fontSize: 15, textAlign: "center", maxWidth: "80%" },
});
