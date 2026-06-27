import React, { useContext, useState, useCallback, useMemo, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Image,
  Modal,
  TextInput,
  Keyboard,
  Platform,
  TouchableWithoutFeedback,
  LayoutAnimation,
  UIManager
} from "react-native";

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";

const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;


export default function UserAppointmentsScreen() {
  const { isDark } = useContext(ThemeContext);
  const navigation = useNavigation();

  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#64748B";
  const surface = isDark ? "#1E293B" : "#FFFFFF";
  const border = isDark ? "#334155" : "#E2E8F0";
  const background = isDark ? "#0F172A" : "#F8FAFC";
  const accent = "#3B82F6";

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("today");
  // Track which tabs have been locally seen so polling never reverts badge clearing
  const seenTabsRef = useRef(new Set());
  const [requestModal, setRequestModal] = useState({ visible: false, appointmentId: null, action: "change_date" });
  const [requestReason, setRequestReason] = useState("");
  const [proposedDate, setProposedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [responding, setResponding] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Keyboard listener — track height so modal card floats above keyboard
  useEffect(() => {
    const onShow = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const onHide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setKeyboardHeight(0);
      }
    );
    return () => { onShow.remove(); onHide.remove(); };
  }, []);

  // Helper: is a UTC date string on today's local calendar date?
  const isToday = useCallback((utcStr) => {
    if (!utcStr) return false;
    const d = new Date(utcStr);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }, []);

  const fetchAppointments = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      
      const resp = await fetch(`${API_ORIGIN}/api/user-appointments/my-appointments`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await resp.json();
      if (json.success) {
        const nextAppointments = json.data.appointments || [];

        // Apply local seen-overrides so polling never reverts cleared badges
        const processedAppointments = nextAppointments.map(item => {
          const now = new Date();
          const endAt = new Date(item.endTimeUtc || item.startTimeUtc);
          const isPast = endAt < now;
          const isTodayItem = item.status === 'confirmed' && isToday(item.startTimeUtc);
          const isReq = item.adjustmentRequest && item.adjustmentRequest.status === 'pending' && item.adjustmentRequest.requestedBy === 'lawyer';

          const tabsSeenLocally = [];
          if (seenTabsRef.current.has('today') && isTodayItem) tabsSeenLocally.push(true);
          if (seenTabsRef.current.has('pending') && item.status === 'pending' && !isPast) tabsSeenLocally.push(true);
          if (seenTabsRef.current.has('confirmed') && item.status === 'confirmed' && !isPast && !isReq) tabsSeenLocally.push(true);
          if (seenTabsRef.current.has('past') && isPast && !isReq) tabsSeenLocally.push(true);
          if (seenTabsRef.current.has('requests') && isReq) tabsSeenLocally.push(true);

          if (tabsSeenLocally.length > 0) return { ...item, isSeenByClient: true };
          return item;
        });

        setAppointments(processedAppointments);

      }
    } catch (err) {
      console.warn("fetchAppointments error", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchAppointments();
      const intervalId = setInterval(() => {
        fetchAppointments(true);
      }, 10000);
      return () => clearInterval(intervalId);
    }, [fetchAppointments])
  );

  const filteredAppointments = useMemo(() => {
    const now = new Date();
    return appointments.filter((item) => {
      const endAt = new Date(item.endTimeUtc || item.startTimeUtc);
      const isPast = endAt < now;

      if (activeFilter === "today") {
        return item.status === "confirmed" && isToday(item.startTimeUtc);
      }
      if (activeFilter === "requests") {
        return (
          item.adjustmentRequest &&
          item.adjustmentRequest.status === "pending" &&
          item.adjustmentRequest.requestedBy === "lawyer"
        );
      }
      if (activeFilter === "past") return isPast;
      if (activeFilter === "confirmed") return item.status === "confirmed" && !isPast;
      return item.status === "pending" && !isPast;
    });
  }, [appointments, activeFilter, isToday]);

  const unseenCounts = useMemo(() => {
    const counts = { today: 0, pending: 0, confirmed: 0, past: 0, requests: 0 };
    const now = new Date();
    
    appointments.forEach(item => {
      if (item.isSeenByClient === false) {
        const endAt = new Date(item.endTimeUtc || item.startTimeUtc);
        const isPast = endAt < now;
        const isTodayItem = item.status === 'confirmed' && isToday(item.startTimeUtc);

        if (item.adjustmentRequest && item.adjustmentRequest.status === "pending" && item.adjustmentRequest.requestedBy === "lawyer") {
          counts.requests++;
        } else if (isPast) {
          counts.past++;
        } else if (isTodayItem) {
          counts.today++;
          counts.confirmed++; // also count in confirmed
        } else if (item.status === "confirmed") {
          counts.confirmed++;
        } else if (item.status === "pending") {
          counts.pending++;
        }
      }
    });
    return counts;
  }, [appointments, isToday]);

  const markSeen = useCallback(async (filterKey) => {
    // Immediately register as locally seen so polling doesn't revert it
    seenTabsRef.current.add(filterKey);

    if (!unseenCounts[filterKey]) return;
    try {
      // Optimistic local update first
      setAppointments(prev => prev.map(item => {
          const endAt = new Date(item.endTimeUtc || item.startTimeUtc);
          const isPast = endAt < new Date();
          const isTodayItem = item.status === 'confirmed' && isToday(item.startTimeUtc);
          const isReq = item.adjustmentRequest && item.adjustmentRequest.status === "pending" && item.adjustmentRequest.requestedBy === "lawyer";
          
          let match = false;
          if (filterKey === 'today' && isTodayItem) match = true;
          else if (filterKey === 'requests' && isReq) match = true;
          else if (filterKey === 'past' && isPast && !isReq) match = true;
          else if (filterKey === 'confirmed' && item.status === 'confirmed' && !isPast && !isReq) match = true;
          else if (filterKey === 'pending' && item.status === 'pending' && !isPast && !isReq) match = true;

          if (match) return { ...item, isSeenByClient: true };
          return item;
      }));

      // Persist to server ('today' maps to 'confirmed' since server has no today concept)
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      const serverFilter = filterKey === 'today' ? 'confirmed' : filterKey;
      await fetch(`${API_ORIGIN}/api/user-appointments/mark-seen`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ filter: serverFilter })
      });
    } catch (e) {
      console.warn("markSeen error", e);
    }
  }, [unseenCounts, isToday]);

  useEffect(() => {
    markSeen(activeFilter);
  }, [activeFilter, markSeen]);

  const incomingRequestsCount = unseenCounts.requests;

  const openRequestModal = (appointmentId, action) => {
    setRequestModal({ visible: true, appointmentId, action });
    setRequestReason("");
    setProposedDate(new Date());
  };

  const submitAdjustmentRequest = async () => {
    if (!requestReason.trim()) return;
    setRequesting(true);
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      const payload = {
        action: requestModal.action,
        reason: requestReason.trim(),
      };
      if (requestModal.action === "change_date") {
        const start = new Date(proposedDate);
        const end = new Date(start);
        end.setHours(start.getHours() + 1);
        payload.proposedStartTimeUtc = start.toISOString();
        payload.proposedEndTimeUtc = end.toISOString();
      }

      const resp = await fetch(`${API_ORIGIN}/api/user-appointments/${requestModal.appointmentId}/request-adjustment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const json = await resp.json();
      if (!json.success) {
        alert(json.message || "Failed to submit request");
      } else {
        setRequestModal({ visible: false, appointmentId: null, action: "change_date" });
        fetchAppointments();
      }
    } catch (e) {
      alert("Network error");
    } finally {
      setRequesting(false);
    }
  };

  const respondIncomingRequest = async (appointmentId, decision) => {
    setResponding(appointmentId + decision);
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      const resp = await fetch(`${API_ORIGIN}/api/user-appointments/${appointmentId}/respond-adjustment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ decision })
      });
      const json = await resp.json();
      if (!json.success) alert(json.message || "Failed to respond");
      fetchAppointments();
    } catch (e) {
      alert("Network error");
    } finally {
      setResponding(null);
    }
  };

  const deletePastAppointment = async (appointmentId) => {
    setDeletingId(appointmentId);
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      const resp = await fetch(`${API_ORIGIN}/api/user-appointments/${appointmentId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await resp.json();
      if (!json.success) {
        alert(json.message || "Failed to delete appointment");
      } else {
        fetchAppointments();
      }
    } catch (e) {
      alert("Network error");
    } finally {
      setDeletingId(null);
    }
  };

  const renderAppointment = ({ item }) => {
    const lawyer = item.lawyerId || {};
    const photoUrl = lawyer.profilePhotoUrl 
      ? (lawyer.profilePhotoUrl.startsWith("http") ? lawyer.profilePhotoUrl : `${API_ORIGIN}${lawyer.profilePhotoUrl}`)
      : null;

    const dateStr = new Date(item.startTimeUtc).toLocaleDateString("en-US", { weekday: 'short', month: 'short', day: 'numeric' });
    const timeStr = new Date(item.startTimeUtc).toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit' });

    const statusColors = {
      pending: "#F59E0B",
      confirmed: "#10B981",
      declined: "#EF4444",
      cancelled: "#64748B"
    };

    const isRequestTab = activeFilter === "requests";
    const isTodayTab = activeFilter === "today";
    const adjustmentRequest = item.adjustmentRequest;
    const hasPendingAdjustment = adjustmentRequest?.status === "pending";

    return (
      <View style={[styles.card, { backgroundColor: surface, borderColor: isTodayTab ? '#F59E0B' : border, borderWidth: isTodayTab ? 1.5 : 1 }]}>
        {isTodayTab && (
          <View style={styles.todayBanner}>
            <Text style={styles.todayBannerText}>📅 Today's Appointment</Text>
          </View>
        )}
        <View style={styles.cardHeader}>
          <View style={styles.lawyerInfo}>
             <View style={styles.photoWrap}>
                {photoUrl ? (
                   <Image source={{ uri: photoUrl }} style={styles.photo} />
                ) : (
                   <View style={styles.photoFallback}><Ionicons name="person" size={24} color="#FFF" /></View>
                )}
             </View>
             <View style={{ marginLeft: 12 }}>
                <Text style={[styles.lawyerName, { color: textColor }]}>{lawyer.name || "Legal Expert"}</Text>
                <Text style={[styles.specialty, { color: muted }]}>{lawyer.practiceAreas?.join(", ")}</Text>
             </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: (statusColors[item.status] || muted) + "20" }]}>
             <Text style={[styles.statusText, { color: statusColors[item.status] || muted }]}>
               {item.status.toUpperCase()}
             </Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: border }]} />

        <View style={styles.cardFooter}>
           <View style={styles.dateTime}>
              <Ionicons name="calendar-outline" size={16} color={muted} />
              <Text style={[styles.footerText, { color: textColor, marginLeft: 6 }]}>{dateStr}</Text>
           </View>
           <View style={styles.dateTime}>
              <Ionicons name="time-outline" size={16} color={muted} />
              <Text style={[styles.footerText, { color: textColor, marginLeft: 6 }]}>{timeStr}</Text>
           </View>
        </View>
        {!isRequestTab && item.status === "confirmed" && (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: border }, hasPendingAdjustment && { opacity: 0.5 }]}
              disabled={hasPendingAdjustment}
              onPress={() => openRequestModal(item._id, "change_date")}
            >
              <Text style={[styles.actionBtnText, { color: textColor }]}>Request Date Change</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.cancelBtn, hasPendingAdjustment && { opacity: 0.5 }]}
              disabled={hasPendingAdjustment}
              onPress={() => openRequestModal(item._id, "cancel")}
            >
              <Text style={styles.cancelBtnText}>Request Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
        {!isRequestTab && item.status === "confirmed" && hasPendingAdjustment ? (
          <Text style={[styles.pendingNote, { color: muted }]}>
            You already have a pending request for this appointment.
          </Text>
        ) : null}
        {isRequestTab && adjustmentRequest ? (
          <View style={styles.requestContent}>
            <Text style={[styles.requestMain, { color: textColor }]}>
              {adjustmentRequest.action === "change_date" ? "Date change requested by lawyer" : "Cancellation requested by lawyer"}
            </Text>
            <Text style={[styles.requestSub, { color: muted }]}>Reason: {adjustmentRequest.reason}</Text>
            {adjustmentRequest.action === "change_date" && adjustmentRequest.proposedStartTimeUtc ? (
              <Text style={[styles.requestSub, { color: muted }]}>
                Proposed: {new Date(adjustmentRequest.proposedStartTimeUtc).toLocaleString()}
              </Text>
            ) : null}
            <View style={styles.requestActions}>
              <TouchableOpacity
                style={[styles.requestBtn, styles.rejectReqBtn]}
                disabled={responding !== null}
                onPress={() => respondIncomingRequest(item._id, "reject")}
              >
                <Text style={styles.rejectReqText}>Reject</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.requestBtn, styles.acceptReqBtn]}
                disabled={responding !== null}
                onPress={() => respondIncomingRequest(item._id, "accept")}
              >
                {responding === item._id + "accept" ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.acceptReqText}>Accept</Text>}
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
        {activeFilter === "past" ? (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.deleteBtn]}
              disabled={deletingId === item._id}
              onPress={() => deletePastAppointment(item._id)}
            >
              {deletingId === item._id ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.deleteBtnText}>Delete</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={textColor} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: textColor }]}>My Appointments</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate("Directory")}
          style={[styles.headerAddBtn, { borderColor: border }]}
        >
          <Ionicons name="add" size={20} color={accent} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      ) : (
        <FlatList
          data={filteredAppointments}
          keyExtractor={item => item._id}
          renderItem={renderAppointment}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View>


              <View style={styles.filtersRow}>
                {["today", "pending", "confirmed", "past", "requests"].map((filterKey) => {
                  const selected = activeFilter === filterKey;
                  const unseenCount = unseenCounts[filterKey];
                  const isTodayChip = filterKey === "today";
                  const chipAccent = isTodayChip ? "#F59E0B" : accent;
                  return (
                    <TouchableOpacity
                      key={filterKey}
                      onPress={() => setActiveFilter(filterKey)}
                      style={[
                        styles.filterChip,
                        styles.filterChipRow,
                        { borderColor: selected ? chipAccent : border, backgroundColor: selected ? chipAccent : surface }
                      ]}
                    >
                      <Text style={[styles.filterChipText, { color: selected ? "#FFF" : textColor }]}>
                        {filterKey.charAt(0).toUpperCase() + filterKey.slice(1)}
                      </Text>
                      {unseenCount > 0 ? (
                        <View style={[styles.requestsBadge, { backgroundColor: selected ? "#FFFFFF33" : (isTodayChip ? "#F59E0B" : "#EF4444") }]}>
                          <Text style={styles.requestsBadgeText}>{unseenCount}</Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name={activeFilter === "today" ? "sunny-outline" : activeFilter === "requests" ? "git-compare-outline" : "calendar-outline"} size={64} color={muted} />
              <Text style={[styles.emptyTitle, { color: textColor }]}>
                {activeFilter === "today" ? "No appointments today" : `No ${activeFilter} appointments`}
              </Text>
              <Text style={[styles.emptyDesc, { color: muted }]}>
                {activeFilter === "today"
                  ? "You have no confirmed consultations scheduled for today."
                  : activeFilter === "requests"
                  ? "No pending change date/cancel requests right now."
                  : activeFilter === "past"
                  ? "Your completed appointment history will appear here."
                  : `You don't have any ${activeFilter} appointments right now.`}
              </Text>
              {activeFilter !== "today" && (
                <TouchableOpacity 
                  style={[styles.bookBtn, { backgroundColor: accent }]}
                  onPress={() => navigation.navigate("Directory")}
                >
                  <Text style={styles.bookBtnText}>Find a Lawyer</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {activeFilter === "requests" ? (
        <View style={[styles.requestsInfo, { borderColor: border, backgroundColor: surface }]}>
          <Ionicons name="information-circle-outline" size={16} color={muted} />
          <Text style={[styles.requestsInfoText, { color: muted }]}>
            Here you can review lawyer requests to change date or cancel, then accept or reject them.
          </Text>
        </View>
      ) : null}

      {/* Floating Action Button for New Booking */}
      <TouchableOpacity 
        onPress={() => navigation.navigate("Directory")} 
        style={[styles.fab, { shadowColor: accent }]} 
        activeOpacity={0.9}
      >
        <LinearGradient colors={["#3B82F6", "#2563EB"]} style={styles.fabGradient}>
          <Ionicons name="add" size={28} color="#fff" />
        </LinearGradient>
      </TouchableOpacity>

      <Modal
        visible={requestModal.visible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          Keyboard.dismiss();
          setRequestModal({ visible: false, appointmentId: null, action: "change_date" });
        }}
      >
        {/* Outer wrapper: flex column, dark overlay fills top, card sits at bottom */}
        <View style={styles.modalBackdrop}>
          {/* Tapping the dark overlay area dismisses the keyboard */}
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={{ flex: 1 }} />
          </TouchableWithoutFeedback>

          {/* Card floats above keyboard — marginBottom = keyboard height */}
          <View style={[styles.modalCard, { backgroundColor: surface, borderColor: border, marginBottom: keyboardHeight }]}>
            <Text style={[styles.modalTitle, { color: textColor }]}>
              {requestModal.action === "change_date" ? "Request Date Change" : "Request Cancel"}
            </Text>
            <TextInput
              value={requestReason}
              onChangeText={setRequestReason}
              placeholder="Write your reason..."
              placeholderTextColor={muted}
              style={[styles.reasonInput, { color: textColor, borderColor: border }]}
              multiline
            />
            {requestModal.action === "change_date" ? (
              <View>
                <TouchableOpacity style={[styles.pickerBtn, { borderColor: border }]} onPress={() => setShowDatePicker(true)}>
                  <Text style={{ color: textColor }}>Date: {proposedDate.toLocaleDateString()}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.pickerBtn, { borderColor: border }]} onPress={() => setShowTimePicker(true)}>
                  <Text style={{ color: textColor }}>Time: {proposedDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={proposedDate}
                    mode="date"
                    display="default"
                    onChange={(e, d) => {
                      setShowDatePicker(false);
                      if (d) {
                        const next = new Date(proposedDate);
                        next.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
                        setProposedDate(next);
                      }
                    }}
                  />
                )}
                {showTimePicker && (
                  <DateTimePicker
                    value={proposedDate}
                    mode="time"
                    display="default"
                    onChange={(e, d) => {
                      setShowTimePicker(false);
                      if (d) {
                        const next = new Date(proposedDate);
                        next.setHours(d.getHours(), d.getMinutes(), 0, 0);
                        setProposedDate(next);
                      }
                    }}
                  />
                )}
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalCancel]}
                onPress={() => {
                  Keyboard.dismiss();
                  setRequestModal({ visible: false, appointmentId: null, action: "change_date" });
                }}
              >
                <Text style={styles.modalCancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalSubmit]} onPress={submitAdjustmentRequest} disabled={requesting || !requestReason.trim()}>
                {requesting ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.modalSubmitText}>Send Request</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerAddBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 20, fontWeight: "800" },
  loading: { flex: 1, justifyContent: "center", alignItems: "center" },
  listContent: { padding: 20 },

  filtersRow: { flexDirection: "row", gap: 8, marginBottom: 18, flexWrap: "wrap" },
  filterChip: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 20 },
  filterChipRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  filterChipText: { fontSize: 12, fontWeight: "700" },
  todayBanner: { backgroundColor: '#FEF3C7', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 12, alignSelf: 'flex-start' },
  todayBannerText: { color: '#92400E', fontWeight: '700', fontSize: 12 },
  requestsBadge: { minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  requestsBadgeText: { color: "#FFF", fontSize: 10, fontWeight: "800" },
  card: { padding: 16, borderRadius: 20, borderWidth: 1, marginBottom: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  lawyerInfo: { flexDirection: "row", alignItems: "center", flex: 1 },
  photoWrap: { width: 48, height: 48, borderRadius: 24, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  photoFallback: { width: "100%", height: "100%", backgroundColor: "#3B82F6", alignItems: "center", justifyContent: "center" },
  lawyerName: { fontSize: 16, fontWeight: "700" },
  specialty: { fontSize: 12, marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: "800" },
  divider: { height: 1, width: "100%", marginBottom: 16 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between" },
  actionsRow: { marginTop: 12, flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
  actionBtnText: { fontSize: 12, fontWeight: "700" },
  cancelBtn: { backgroundColor: "#FEF2F2", borderColor: "#FECACA" },
  cancelBtnText: { color: "#DC2626", fontSize: 12, fontWeight: "700" },
  pendingNote: { marginTop: 8, fontSize: 12 },
  deleteBtn: { backgroundColor: "#334155", borderColor: "#334155" },
  deleteBtnText: { color: "#FFF", fontSize: 12, fontWeight: "700" },
  dateTime: { flexDirection: "row", alignItems: "center" },
  footerText: { fontSize: 14, fontWeight: "600" },
  emptyContainer: { alignItems: "center", marginTop: 80, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 20, fontWeight: "700", marginTop: 16, marginBottom: 8 },
  emptyDesc: { fontSize: 14, textAlign: "center", lineHeight: 22 },
  bookBtn: { marginTop: 24, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  bookBtnText: { color: "#FFF", fontSize: 16, fontWeight: "700" },
  requestsInfo: { marginHorizontal: 20, marginBottom: 10, borderWidth: 1, borderRadius: 12, padding: 10, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  requestsInfoText: { flex: 1, fontSize: 12, lineHeight: 18 },
  requestContent: { marginTop: 12, borderTopWidth: 1, borderTopColor: "#E2E8F0", paddingTop: 12 },
  requestMain: { fontSize: 13, fontWeight: "700", marginBottom: 4 },
  requestSub: { fontSize: 12 },
  requestActions: { flexDirection: "row", gap: 10, marginTop: 10 },
  requestBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: "center" },
  rejectReqBtn: { backgroundColor: "#FEF2F2" },
  rejectReqText: { color: "#DC2626", fontWeight: "700", fontSize: 12 },
  acceptReqBtn: { backgroundColor: "#3B82F6" },
  acceptReqText: { color: "#FFF", fontWeight: "700", fontSize: 12 },
  // justifyContent removed — layout is controlled manually via flex:1 overlay + marginBottom on card
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, padding: 16 },
  modalTitle: { fontSize: 16, fontWeight: "800", marginBottom: 12 },
  reasonInput: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 86, textAlignVertical: "top", marginBottom: 10 },
  pickerBtn: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 10 },
  modalBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: "center" },
  modalCancel: { backgroundColor: "#E2E8F0" },
  modalCancelText: { color: "#0F172A", fontWeight: "700" },
  modalSubmit: { backgroundColor: "#2563EB" },
  modalSubmitText: { color: "#FFF", fontWeight: "700" },
  fab: {
    position: "absolute",
    right: 24,
    bottom: 32,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  fabGradient: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  }
});
