import React, { useContext, useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Dimensions,
  Image,
  TextInput,
  ActivityIndicator,
  ScrollView,
  Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialIcons, Feather } from "@expo/vector-icons";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { LAW_EXPERTISES } from "../utils/constants";

const { width } = Dimensions.get("window");
const H_PADDING = 24;
const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;
const FAVORITE_LAWYERS_KEY = "userSavedLawyers";

export default function LawyersListScreen() {
  const { isDark } = useContext(ThemeContext);
  const navigation = useNavigation();

  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#64748B";
  const surface = isDark ? "#1E293B" : "#FFFFFF";
  const border = isDark ? "#334155" : "#E2E8F0";
  const background = isDark ? "#0F172A" : "#F8FAFC";
  const accent = "#3B82F6";

  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [savedLawyerIds, setSavedLawyerIds] = useState([]);
  const [activeTab, setActiveTab] = useState("new");

  const [selectedExpertise, setSelectedExpertise] = useState(null);
  const [citySearch, setCitySearch] = useState("");

  const fetchLawyers = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${API_ORIGIN}/api/public-lawyers?limit=100`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (selectedExpertise) url += `&practiceArea=${encodeURIComponent(selectedExpertise)}`;
      if (citySearch) url += `&city=${encodeURIComponent(citySearch)}`;

      const resp = await fetch(url);
      const json = await resp.json();
      if (json.success) {
        setLawyers(json.data.lawyers);
      }
    } catch (err) {
      console.warn("fetchLawyers error", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedExpertise, citySearch]);

  useEffect(() => {
    fetchLawyers();
  }, [fetchLawyers]);

  const loadSaved = async () => {
    try {
      const raw = await AsyncStorage.getItem(FAVORITE_LAWYERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setSavedLawyerIds(parsed);
    } catch (e) {
      setSavedLawyerIds([]);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadSaved();
    }, [])
  );

  const toggleSave = async (lawyerId) => {
    try {
      let newIds = [...savedLawyerIds];
      if (newIds.includes(lawyerId)) {
        newIds = newIds.filter(id => id !== lawyerId);
      } else {
        newIds.push(lawyerId);
      }
      setSavedLawyerIds(newIds);
      await AsyncStorage.setItem(FAVORITE_LAWYERS_KEY, JSON.stringify(newIds));
    } catch (e) {
      Alert.alert("Error", "Could not save lawyer.");
    }
  };

  const renderLawyer = ({ item }) => {
    const isSaved = savedLawyerIds.includes(item._id);
    const photoUrl = item.profilePhotoUrl 
      ? (item.profilePhotoUrl.startsWith("http") ? item.profilePhotoUrl : `${API_ORIGIN}${item.profilePhotoUrl}`)
      : null;

    return (
      <View style={[styles.lawyerCard, { backgroundColor: surface, borderColor: border }]}>
        <TouchableOpacity
          onPress={() => navigation.navigate("LawyerProfile", { lawyerId: item._id })}
          activeOpacity={0.7}
          style={styles.cardMain}
        >
          <View style={styles.cardHeader}>
            <View style={styles.photoContainer}>
              {photoUrl ? (
                <Image source={{ uri: photoUrl }} style={styles.photo} />
              ) : (
                <LinearGradient colors={["#6366F1", "#4F46E5"]} style={styles.photoFallback}>
                  <Text style={styles.photoFallbackText}>{item.name?.charAt(0).toUpperCase()}</Text>
                </LinearGradient>
              )}
            </View>
            <View style={styles.headerInfo}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, { color: textColor }]} numberOfLines={1}>{item.name}</Text>
                {item.verifiedBadge && (
                  <MaterialIcons name="verified" size={18} color={accent} style={{ marginLeft: 4 }} />
                )}
              </View>
              <Text style={[styles.specialization, { color: muted }]}>{item.practiceAreas?.join(", ") || "General Practice"}</Text>
              <View style={styles.locRow}>
                 <Ionicons name="location-outline" size={12} color={muted} />
                 <Text style={[styles.locText, { color: muted, flex: 1 }]} numberOfLines={1}>
                    {item.officeAddress ? `${item.officeAddress}${item.city ? `, ${item.city}` : ''}` : item.city || 'Global'}
                 </Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => toggleSave(item._id)} style={styles.heartBtn}>
              <Ionicons name={isSaved ? "heart" : "heart-outline"} size={26} color={isSaved ? "#EF4444" : muted} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.bio, { color: muted }]} numberOfLines={2}>{item.bio || "Legal professional ready to assist."}</Text>
          <View style={styles.cardFooter}>
            <View style={styles.stat}>
                <Ionicons name="briefcase-outline" size={14} color={accent} />
                <Text style={[styles.statText, { color: textColor }]}>{item.experienceYears || 0} years exp</Text>
            </View>
            <View style={[styles.bookBtn, { backgroundColor: accent + '10', borderColor: accent, borderWidth: 1 }]}>
                <Text style={[styles.bookBtnText, { color: accent }]}>View Profile</Text>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const listData = activeTab === "saved" 
    ? lawyers.filter(l => savedLawyerIds.includes(l._id)) 
    : lawyers;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={textColor} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: textColor }]}>Legal Experts</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.filterSection}>
        <View style={styles.tabRow}>
          <TouchableOpacity
            onPress={() => setActiveTab("saved")}
            style={[
              styles.tabBtn,
              { borderColor: border, backgroundColor: activeTab === "saved" ? accent : surface }
            ]}
          >
            <Text style={[styles.tabBtnText, { color: activeTab === "saved" ? "#FFF" : textColor }]}>Saved Lawyers</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setActiveTab("new")}
            style={[
              styles.tabBtn,
              { borderColor: border, backgroundColor: activeTab === "new" ? accent : surface }
            ]}
          >
            <Text style={[styles.tabBtnText, { color: activeTab === "new" ? "#FFF" : textColor }]}>Find New</Text>
          </TouchableOpacity>
        </View>

        {activeTab === "new" && (
          <View style={{ gap: 10, marginTop: 15 }}>
            <View style={[styles.searchBar, { backgroundColor: surface, borderColor: border }]}>
              <Feather name="search" size={20} color={muted} />
              <TextInput
                placeholder="Search by name..."
                placeholderTextColor={muted}
                style={[styles.input, { color: textColor }]}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
               <TouchableOpacity 
                 style={[styles.chip, { backgroundColor: selectedExpertise === null ? accent : surface, borderColor: border }]}
                 onPress={() => setSelectedExpertise(null)}
               >
                  <Text style={[styles.chipText, { color: selectedExpertise === null ? "#FFF" : muted }]}>All Expertises</Text>
               </TouchableOpacity>
               {LAW_EXPERTISES.slice(0, 10).map(exp => (
                  <TouchableOpacity 
                    key={exp}
                    style={[styles.chip, { backgroundColor: selectedExpertise === exp ? accent : surface, borderColor: border }]}
                    onPress={() => setSelectedExpertise(exp)}
                  >
                     <Text style={[styles.chipText, { color: selectedExpertise === exp ? "#FFF" : muted }]}>{exp}</Text>
                  </TouchableOpacity>
               ))}
            </ScrollView>

            <View style={[styles.searchBar, { backgroundColor: surface, borderColor: border, height: 44 }]}>
              <Ionicons name="location-outline" size={18} color={muted} />
              <TextInput
                placeholder="Filter by City / Region..."
                placeholderTextColor={muted}
                style={[styles.input, { color: textColor, fontSize: 13 }]}
                value={citySearch}
                onChangeText={setCitySearch}
              />
              {citySearch !== "" && <TouchableOpacity onPress={() => setCitySearch("")}><Ionicons name="close-circle" size={16} color={muted} /></TouchableOpacity>}
            </View>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      ) : (
        <FlatList
          data={listData}
          keyExtractor={item => item._id}
          renderItem={renderLawyer}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name={activeTab === 'saved' ? "heart-dislike-outline" : "search-outline"} size={64} color={muted} />
              <Text style={[styles.emptyText, { color: textColor }]}>
                {activeTab === "saved" ? "No favorited lawyers yet" : "No lawyers match your filters"}
              </Text>
              <Text style={[styles.emptySubText, { color: muted }]}>
                {activeTab === "saved" ? "Heart a lawyer to save them here." : "Try adjusting your search or location settings."}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: H_PADDING,
    paddingVertical: 16
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 20, fontWeight: "800" },
  
  filterSection: { paddingHorizontal: H_PADDING, marginBottom: 15 },
  tabRow: { flexDirection: "row", gap: 10 },
  tabBtn: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  tabBtnText: { fontSize: 13, fontWeight: "800" },
  
  searchBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, height: 50, borderRadius: 16, borderWidth: 1 },
  input: { flex: 1, marginLeft: 10, fontSize: 15, fontWeight: '500' },
  
  chipRow: { gap: 8, paddingBottom: 5 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: "700" },

  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  listContent: { paddingHorizontal: H_PADDING, paddingBottom: 40 },
  
  lawyerCard: { borderRadius: 24, borderWidth: 1, marginBottom: 16, overflow: 'hidden' },
  cardMain: { padding: 18 },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 15 },
  photoContainer: { width: 64, height: 64, borderRadius: 22, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  photoFallback: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  photoFallbackText: { color: "#FFF", fontSize: 24, fontWeight: "800" },
  headerInfo: { flex: 1, marginLeft: 14 },
  nameRow: { flexDirection: "row", alignItems: "center", marginBottom: 2 },
  name: { fontSize: 17, fontWeight: "800" },
  specialization: { fontSize: 12, fontWeight: '600', marginBottom: 2 },
  locRow: { flexDirection: 'row', alignItems: 'center' },
  locText: { fontSize: 11, fontWeight: '700', marginLeft: 4 },
  heartBtn: { padding: 5 },

  bio: { fontSize: 13, lineHeight: 18, fontWeight: '500', marginBottom: 18 },
  cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 15, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.03)' },
  stat: { flexDirection: "row", alignItems: "center" },
  statText: { fontSize: 12, fontWeight: "700", marginLeft: 6 },
  bookBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 14 },
  bookBtnText: { fontSize: 13, fontWeight: "800" },

  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", marginTop: 80 },
  emptyText: { fontSize: 18, marginTop: 16, fontWeight: "800", textAlign: 'center' },
  emptySubText: { fontSize: 14, marginTop: 6, fontWeight: "500", textAlign: 'center' }
});
