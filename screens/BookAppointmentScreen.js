import React, { useContext, useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  Platform,
  Modal,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigation, useRoute } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Animatable from "react-native-animatable";

const { width } = Dimensions.get("window");
const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;


const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function BookAppointmentScreen() {
  const { isDark } = useContext(ThemeContext);
  const navigation = useNavigation();
  const route = useRoute();
  const { lawyerId, lawyerName } = route.params;

  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#64748B";
  const surface = isDark ? "#1E293B" : "#FFFFFF";
  const border = isDark ? "#334155" : "#E2E8F0";
  const background = isDark ? "#0F172A" : "#F8FAFC";
  const accent = "#3B82F6";

  const [slots, setSlots] = useState([]);
  const [activeAppointments, setActiveAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  
  // Selection State
  const [selectedSlot, setSelectedSlot] = useState(null); // The Availability Rule
  const [selectedWeekday, setSelectedWeekday] = useState(null); // e.g. Monday
  const [selectedDateKey, setSelectedDateKey] = useState(null); // e.g. 2026-04-09
  const [selectedTime, setSelectedTime] = useState(null); // The specific 1-hour subslot

  const fetchSlots = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch(`${API_ORIGIN}/api/public-lawyers/${lawyerId}`);
      const json = await resp.json();
      if (json.success) {
        setSlots(json.data.availableSlots || []);
        setActiveAppointments(json.data.activeAppointments || []);
      }
    } catch (err) {
      console.warn("fetchSlots error", err);
    } finally {
      setLoading(false);
    }
  }, [lawyerId]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  const handleBook = async () => {
    if (!selectedSlot || !selectedTime) {
      Alert.alert("Selection Required", "Please select a specific date and time slot.");
      return;
    }

    setSubmitting(true);
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      
      if (!token) {
        setSubmitting(false);
        navigation.navigate("UserLogin");
        return;
      }

      const resp = await fetch(`${API_ORIGIN}/api/user-appointments/request`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ 
          slotId: selectedSlot._id,
          startTimeUtc: selectedTime.start,
          endTimeUtc: selectedTime.end,
          notes: "Consultation request" 
        })
      });
      const json = await resp.json();
      
      setSubmitting(false); // Reset BEFORE alert to prevent lock

      if (json.success) {

        setShowSuccessModal(true);
      } else {
        Alert.alert("Request Failed", json.message || "Could not complete booking.");
      }
    } catch (err) {
      setSubmitting(false);
      Alert.alert("Error", "Network error. Please try again.");
    }
  };

  /**
   * Generates discrete bookable days for an availability slot.
   * For recurring, generates next 4 occurrences.
   * For specific_date, generates 1 occurrence.
   */
  const getSlotDays = (slot) => {
    const days = [];
    const now = new Date();

    if (slot.type === 'recurring_day') {
      // Find the next 4 occurrences using LOCAL date
      let currentCheck = new Date(now);
      currentCheck.setHours(0, 0, 0, 0);

      const currentDay = currentCheck.getDay(); // local day of week
      let diff = slot.dayOfWeek - currentDay;
      if (diff <= 0) diff += 7; // If today or passed, go to next week

      let firstDate = new Date(currentCheck);
      firstDate.setDate(currentCheck.getDate() + diff);

      for (let i = 0; i < 4; i++) {
        const d = new Date(firstDate);
        d.setDate(firstDate.getDate() + (i * 7));
        days.push(d);
      }
    } else {
      // specific_date
      const d = new Date(slot.startTimeUtc);
      if (d >= now) days.push(d);
    }
    return days;
  };

  /**
   * Generates 1-hour subslots for a specific day and rule.
   */
  const getSubSlotsForDay = (slot, dayDate) => {
    let start, end;
    // Use a clean local-midnight base for the day
    const dayBase = new Date(dayDate);
    dayBase.setHours(0, 0, 0, 0);

    if (slot.type === 'recurring_day') {
      // startTime/endTime are stored as local-time strings (e.g. "09:00", "17:00")
      const sParts = slot.startTime.split(':');
      const eParts = slot.endTime.split(':');
      start = new Date(dayBase);
      start.setHours(parseInt(sParts[0]), parseInt(sParts[1]), 0, 0);
      end = new Date(dayBase);
      end.setHours(parseInt(eParts[0]), parseInt(eParts[1]), 0, 0);
    } else {
      start = new Date(slot.startTimeUtc);
      end = new Date(slot.endTimeUtc);
    }

    const subSlots = [];
    let current = new Date(start);
    while (current < end) {
      const next = new Date(current);
      next.setHours(current.getHours() + 1);
      if (next > end) break;

      // Check Overlap with activeAppointments
      const isBooked = activeAppointments.some(app => {
          const appStart = new Date(app.startTimeUtc);
          const appEnd = new Date(app.endTimeUtc);
          return (current < appEnd) && (next > appStart);
      });

      subSlots.push({
        start: current.toISOString(),
        end: next.toISOString(),
        label: current.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isBooked
      });
      current = next;
    }
    return subSlots;
  };

  const getDateKey = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const availabilityByDay = useMemo(() => {
    const grouped = {};

    slots.forEach((slot) => {
      const dates = getSlotDays(slot);
      dates.forEach((dateObj) => {
        const subSlots = getSubSlotsForDay(slot, dateObj);
        if (subSlots.length === 0) return;

        const dayIndex = dateObj.getDay();
        const dayLabel = DAYS_FULL[dayIndex];
        const dateKey = getDateKey(dateObj);

        if (!grouped[dayLabel]) {
          grouped[dayLabel] = {
            dayLabel,
            dayIndex,
            dates: {}
          };
        }

        if (!grouped[dayLabel].dates[dateKey]) {
          grouped[dayLabel].dates[dateKey] = {
            dateObj,
            dateKey,
            displayDate: dateObj.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
            times: []
          };
        }

        subSlots.forEach((sub) => {
          grouped[dayLabel].dates[dateKey].times.push({
            ...sub,
            slot
          });
        });
      });
    });

    return Object.values(grouped)
      .map((g) => ({
        ...g,
        dates: Object.values(g.dates).sort((a, b) => a.dateObj - b.dateObj)
      }))
      .sort((a, b) => {
        const aNext = a.dates[0]?.dateObj?.getTime?.() || Number.MAX_SAFE_INTEGER;
        const bNext = b.dates[0]?.dateObj?.getTime?.() || Number.MAX_SAFE_INTEGER;
        return aNext - bNext;
      });
  }, [slots, activeAppointments]);

  const selectedDayGroup = useMemo(
    () => availabilityByDay.find((g) => g.dayLabel === selectedWeekday) || null,
    [availabilityByDay, selectedWeekday]
  );

  const selectedDateEntry = useMemo(
    () => selectedDayGroup?.dates?.find((d) => d.dateKey === selectedDateKey) || null,
    [selectedDayGroup, selectedDateKey]
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={textColor} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textColor }]}>Book Appointment</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.lawyerSection}>
          <Text style={[styles.lawyerLabel, { color: muted }]}>LAWYER</Text>
          <Text style={[styles.lawyerName, { color: textColor }]}>{lawyerName}</Text>
        </View>

        <Text style={[styles.sectionTitle, { color: textColor }]}>Select Day</Text>

        {loading ? (
          <ActivityIndicator size="large" color={accent} style={{ marginTop: 40 }} />
        ) : availabilityByDay.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="calendar-outline" size={64} color={muted} />
            <Text style={[styles.emptyText, { color: muted }]}>No available dates found.</Text>
          </View>
        ) : (
          <View style={styles.flowContainer}>
            <View style={[styles.dayCard, { borderColor: border, backgroundColor: surface }]}>
              <Text style={[styles.dayLabel, { color: textColor }]}>Step 1: Choose a Day</Text>
              <View style={styles.subSlotsWrapper}>
                {availabilityByDay.map((dayGroup) => {
                  const isSelected = selectedWeekday === dayGroup.dayLabel;
                  return (
                    <TouchableOpacity
                      key={dayGroup.dayLabel}
                      onPress={() => {
                        setSelectedWeekday(dayGroup.dayLabel);
                        setSelectedDateKey(null);
                        setSelectedSlot(null);
                        setSelectedTime(null);
                      }}
                      style={[
                        styles.dayChip,
                        { borderColor: border, backgroundColor: surface },
                        isSelected && { backgroundColor: accent, borderColor: accent }
                      ]}
                    >
                      <Text style={[styles.dayChipText, { color: isSelected ? "#FFF" : textColor }]}>
                        {dayGroup.dayLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {selectedDayGroup ? (
              <View style={[styles.dayCard, { borderColor: border, backgroundColor: surface }]}>
                <Text style={[styles.dayLabel, { color: textColor }]}>Step 2: Choose a Date</Text>
                <View style={styles.subSlotsWrapper}>
                  {selectedDayGroup.dates.map((dateItem) => {
                    const isSelected = selectedDateKey === dateItem.dateKey;
                    return (
                      <TouchableOpacity
                        key={dateItem.dateKey}
                        onPress={() => {
                          setSelectedDateKey(dateItem.dateKey);
                          setSelectedSlot(null);
                          setSelectedTime(null);
                        }}
                        style={[
                          styles.timeChip,
                          { borderColor: border },
                          isSelected && { backgroundColor: accent, borderColor: accent }
                        ]}
                      >
                        <Text style={[styles.timeLabel, { color: isSelected ? "#FFF" : textColor }]}>
                          {dateItem.displayDate}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {selectedDateEntry ? (
              <View style={[styles.dayCard, { borderColor: border, backgroundColor: surface }]}>
                <Text style={[styles.dayLabel, { color: textColor }]}>Step 3: Choose a Time</Text>
                <View style={styles.subSlotsWrapper}>
                  {selectedDateEntry.times.map((sub, sIdx) => {
                    const isSelected = selectedTime?.start === sub.start && selectedSlot?._id === sub.slot._id;
                    const isBooked = sub.isBooked;

                    return (
                      <TouchableOpacity
                        key={`${sub.start}-${sub.slot._id}-${sIdx}`}
                        onPress={() => {
                          if (isBooked) return;
                          setSelectedSlot(sub.slot);
                          setSelectedTime(sub);
                        }}
                        disabled={isBooked}
                        style={[
                          styles.timeChip,
                          { borderColor: border },
                          isSelected && { backgroundColor: accent, borderColor: accent },
                          isBooked && { opacity: 0.4, backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }
                        ]}
                      >
                        <Text
                          style={[
                            styles.timeLabel,
                            { color: isBooked ? muted : textColor },
                            isSelected && { color: "#FFF" },
                            isBooked && { textDecorationLine: "line-through" }
                          ]}
                        >
                          {sub.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: border }]}>
        <TouchableOpacity 
          style={[styles.bookBtn, (!selectedTime || submitting) && { opacity: 0.6 }]} 
          onPress={handleBook} 
          disabled={!selectedTime || submitting}
        >
          <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.bookGradient}>
            {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.bookBtnText}>Confirm Appointment</Text>}
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Success Modal */}
      <Modal transparent visible={showSuccessModal} animationType="fade">
        <View style={styles.modalOverlay}>
          <Animatable.View animation="zoomIn" duration={400} style={[styles.modalCard, { backgroundColor: surface, borderColor: border }]}>
            <View style={styles.modalIconWrap}>
              <LinearGradient colors={['#10B981', '#34D399']} style={styles.modalIconGradient}>
                <Ionicons name="checkmark-done" size={40} color="#FFF" />
              </LinearGradient>
            </View>
            <Text style={[styles.modalTitle, { color: textColor }]}>Request Sent!</Text>
            <Text style={[styles.modalSub, { color: muted }]}>Your appointment request for {lawyerName} has been submitted securely.</Text>
            
            <TouchableOpacity 
              onPress={() => {
                setShowSuccessModal(false);
                navigation.navigate("Home", { screen: "AppointmentsTab" });
              }} 
              style={styles.modalPrimaryBtn}
            >
              <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.modalBtnGradient}>
                <Text style={styles.modalBtnText}>View Appointments</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => {
                setShowSuccessModal(false);
                navigation.goBack();
              }} 
              style={styles.modalSecondaryBtn}
            >
              <Text style={[styles.modalSecondaryBtnText, { color: muted }]}>Dismiss</Text>
            </TouchableOpacity>
          </Animatable.View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  scroll: { padding: 24, paddingBottom: 120 },
  lawyerSection: { marginBottom: 30 },
  lawyerLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 4 },
  lawyerName: { fontSize: 28, fontWeight: '800' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 20, textTransform: 'uppercase', letterSpacing: 0.5 },
  dayCard: { padding: 20, borderRadius: 24, borderWidth: 1, marginBottom: 20 },
  dayLabel: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  flowContainer: { gap: 16 },
  typeBadge: { fontSize: 10, fontWeight: '800', marginBottom: 16, opacity: 0.7 },
  subSlotsWrapper: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dayChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, minWidth: 90, alignItems: "center" },
  dayChipText: { fontSize: 14, fontWeight: "700" },
  timeChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, minWidth: 80, alignItems: 'center' },
  timeLabel: { fontSize: 14, fontWeight: '600' },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24, borderTopWidth: 1, backgroundColor: 'transparent' },
  bookBtn: { borderRadius: 18, overflow: 'hidden' },
  bookGradient: { height: 58, alignItems: 'center', justifyContent: 'center' },
  bookBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { marginTop: 16, fontSize: 15 },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: { borderRadius: 32, padding: 32, width: '100%', maxWidth: 360, alignItems: 'center', borderWidth: 1, elevation: 20, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 20 },
  modalIconWrap: { marginBottom: 24 },
  modalIconGradient: { width: 80, height: 80, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  modalTitle: { fontSize: 24, fontWeight: '800', marginBottom: 12 },
  modalSub: { fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 32, paddingHorizontal: 10 },
  modalPrimaryBtn: { width: '100%', height: 56, borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
  modalBtnGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  modalSecondaryBtn: { padding: 10 },
  modalSecondaryBtnText: { fontSize: 14, fontWeight: '600' },
});
