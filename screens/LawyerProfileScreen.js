import React, { useContext, useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  ActivityIndicator,
  Platform,
  Animated,
  Linking,
  Modal,
  TextInput,
  Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialIcons, Feather } from "@expo/vector-icons";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigation, useRoute } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Animatable from "react-native-animatable";

const { width, height } = Dimensions.get("window");
const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;

export default function LawyerProfileScreen() {
  const { isDark } = useContext(ThemeContext);
  const navigation = useNavigation();
  const route = useRoute();
  const { lawyerId } = route.params;

  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#64748B";
  const surface = isDark ? "#1E293B" : "#FFFFFF";
  const border = isDark ? "#334155" : "#E2E8F0";
  const background = isDark ? "#0F172A" : "#F8FAFC";
  const accent = "#3B82F6";

  const [lawyer, setLawyer] = useState(null);
  const [loading, setLoading] = useState(true);

  // Review states
  const [reviews, setReviews] = useState([]);
  const [isReviewModalVisible, setIsReviewModalVisible] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const scrollY = useRef(new Animated.Value(0)).current;

  const fetchLawyerDetails = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch(`${API_ORIGIN}/api/public-lawyers/${lawyerId}`);
      const json = await resp.json();
      if (json.success) {
        setLawyer(json.data.lawyer);
      }

      const revResp = await fetch(`${API_ORIGIN}/api/reviews/lawyer/${lawyerId}`);
      const revJson = await revResp.json();
      if (revJson.success) {
        setReviews(revJson.data.reviews);
      }
    } catch (err) {
      console.warn("fetchLawyerDetails error", err);
    } finally {
      setLoading(false);
    }
  }, [lawyerId]);

  useEffect(() => {
    fetchLawyerDetails();
  }, [fetchLawyerDetails]);

  const handleStartChat = async () => {
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const token = authRaw ? (JSON.parse(authRaw).token || null) : (await AsyncStorage.getItem("token"));
      
      if (!token) {
        navigation.navigate("UserLogin");
        return;
      }

      const resp = await fetch(`${API_ORIGIN}/api/user-consultations/start`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ lawyerId })
      });
      const json = await resp.json();
      if (json.success) {
        navigation.navigate("Consultation", { consultationId: json.data.consultation._id, lawyer: lawyer });
      }
    } catch (err) {
      console.warn("handleStartChat error", err);
    }
  };

  const handleOpenLink = (type, value) => {
    if (!value) return;
    if (type === 'email') Linking.openURL(`mailto:${value}`);
    if (type === 'phone') Linking.openURL(`tel:${value}`);
    if (type === 'address') Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(value)}`);
  };

  const handleSubmitReview = async () => {
    if (!reviewComment.trim()) {
      Alert.alert("Notice", "Please enter a review comment.");
      return;
    }
    setSubmittingReview(true);
    try {
      const authRaw = await AsyncStorage.getItem("auth");
      const session = authRaw ? JSON.parse(authRaw) : null;
      if (!session || !session.user) {
        Alert.alert("Authentication Required", "Please log in to submit a review.");
        navigation.navigate("UserLogin");
        setSubmittingReview(false);
        return;
      }

      const payload = {
        lawyerId,
        clientName: session.user.fullName || "User",
        clientEmail: session.user.email,
        rating: reviewRating,
        comment: reviewComment
      };

      const resp = await fetch(`${API_ORIGIN}/api/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`
        },
        body: JSON.stringify(payload)
      });
      const json = await resp.json();

      if (json.success) {
        Alert.alert("Success", "Your review has been successfully posted!");
        setReviewComment("");
        setReviewRating(5);
        setIsReviewModalVisible(false);
        // Refresh reviews
        const revResp = await fetch(`${API_ORIGIN}/api/reviews/lawyer/${lawyerId}`);
        const revJson = await revResp.json();
        if (revJson.success) setReviews(revJson.data.reviews);
      } else {
        Alert.alert("Action Required", json.message || "Failed to submit review.");
      }
    } catch (err) {
      Alert.alert("Error", "Network error while submitting review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: background }]}>
        <ActivityIndicator size="large" color={accent} />
        <Text style={[styles.loadingText, { color: muted }]}>Authenticating Professional Profile...</Text>
      </View>
    );
  }

  if (!lawyer) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: background }]}>
        <Text style={{ color: textColor }}>Lawyer not found</Text>
      </View>
    );
  }

  const photoUrl = lawyer.profilePhotoUrl 
    ? (lawyer.profilePhotoUrl.startsWith("http") ? lawyer.profilePhotoUrl : `${API_ORIGIN}${lawyer.profilePhotoUrl}`)
    : null;

  const avgRating = reviews.length > 0 
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : "5.0";
  const numReviews = reviews.length;

  const headerHeight = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [height * 0.45, height * 0.25],
    extrapolate: "clamp"
  });

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 150],
    outputRange: [1, 0],
    extrapolate: "clamp"
  });

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      
      {/* Animated Header */}
      <Animated.View style={[styles.headerWrap, { height: headerHeight }]}>
         {photoUrl ? (
           <Image source={{ uri: photoUrl }} style={styles.headerImage} resizeMode="cover" />
         ) : (
           <LinearGradient colors={[accent, "#1E40AF"]} style={styles.headerFallback}>
              <Text style={styles.fallbackText}>{lawyer.name?.charAt(0).toUpperCase()}</Text>
           </LinearGradient>
         )}
         <LinearGradient 
            colors={["transparent", isDark ? "rgba(15,23,42,0.9)" : "rgba(248,250,252,1)"]} 
            locations={[0, 1]}
            style={styles.overlay} 
         />

         {/* Floating Back Button */}
         <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <View style={styles.blurPill}>
              <Ionicons name="chevron-back" size={24} color="#FFF" />
            </View>
         </TouchableOpacity>

         {/* Animated Header Info */}
         <Animated.View style={[styles.headerInfo, { opacity: headerOpacity }]}>
            <Animatable.View animation="fadeInUp" delay={100} duration={600}>
              <View style={styles.nameRow}>
                 <Text style={[styles.name, { color: isDark ? "#FFF" : "#0F172A" }]}>{lawyer.name}</Text>
                 {lawyer.verifiedBadge && (
                   <MaterialIcons name="verified" size={24} color="#3B82F6" style={{ marginLeft: 6, marginTop: 4 }} />
                 )}
              </View>
              <Text style={[styles.specialtyHeader, { color: accent }]}>{lawyer.practiceAreas?.join(" • ")}</Text>
              
              <View style={styles.badgesRow}>
                 <View style={[styles.badge, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)' }]}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={[styles.badgeText, { color: isDark ? "#FFF" : "#0F172A" }]}>{avgRating} ({numReviews} Reviews)</Text>
                 </View>
                 <View style={[styles.badge, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)' }]}>
                    <Ionicons name="briefcase" size={14} color={accent} />
                    <Text style={[styles.badgeText, { color: isDark ? "#FFF" : "#0F172A" }]}>{lawyer.experienceYears || 0} Yrs Exp.</Text>
                 </View>
              </View>
            </Animatable.View>
         </Animated.View>
      </Animated.View>

      {/* Main Content Area */}
      <Animated.ScrollView 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={{ paddingTop: height * 0.45, paddingBottom: 150 }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
        style={styles.scrollArea}
      >
        <Animatable.View animation="fadeInUp" delay={200} duration={600} style={[styles.content, { backgroundColor: background }]}>
           
           {/* Section: Biography */}
           {lawyer.bio ? (
             <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: textColor }]}>Professional Summary</Text>
                <Text style={[styles.bioText, { color: muted }]}>{lawyer.bio}</Text>
             </View>
           ) : null}

           {/* Section: About/Description */}
           {lawyer.description ? (
             <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: textColor }]}>Detailed Biography</Text>
                <Text style={[styles.descText, { color: muted }]}>{lawyer.description}</Text>
             </View>
           ) : null}

           {/* Section: Contact & Info Box */}
           <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: textColor }]}>Contact Information</Text>
              <View style={[styles.infoCard, { backgroundColor: surface, borderColor: border }]}>
                 {lawyer.officeAddress ? (
                   <TouchableOpacity onPress={() => handleOpenLink('address', lawyer.officeAddress)} style={styles.infoRow}>
                      <View style={[styles.iconBox, { backgroundColor: accent + '15' }]}>
                        <Ionicons name="location" size={20} color={accent} />
                      </View>
                      <View style={styles.infoTextC}>
                         <Text style={[styles.infoLabel, { color: muted }]}>Office Location</Text>
                         <Text style={[styles.infoValue, { color: textColor }]}>{lawyer.officeAddress}</Text>
                      </View>
                      <Feather name="external-link" size={16} color={muted} />
                   </TouchableOpacity>
                 ) : null}

                 {lawyer.email ? (
                   <>
                     <View style={[styles.divider, { backgroundColor: border }]} />
                     <TouchableOpacity onPress={() => handleOpenLink('email', lawyer.email)} style={styles.infoRow}>
                        <View style={[styles.iconBox, { backgroundColor: accent + '15' }]}>
                          <Ionicons name="mail" size={20} color={accent} />
                        </View>
                        <View style={styles.infoTextC}>
                           <Text style={[styles.infoLabel, { color: muted }]}>Email Address</Text>
                           <Text style={[styles.infoValue, { color: textColor }]}>{lawyer.email}</Text>
                        </View>
                        <Feather name="external-link" size={16} color={muted} />
                     </TouchableOpacity>
                   </>
                 ) : null}

                 {lawyer.phone ? (
                   <>
                     <View style={[styles.divider, { backgroundColor: border }]} />
                     <TouchableOpacity onPress={() => handleOpenLink('phone', lawyer.phone)} style={styles.infoRow}>
                        <View style={[styles.iconBox, { backgroundColor: accent + '15' }]}>
                          <Ionicons name="call" size={20} color={accent} />
                        </View>
                        <View style={styles.infoTextC}>
                           <Text style={[styles.infoLabel, { color: muted }]}>Phone Number</Text>
                           <Text style={[styles.infoValue, { color: textColor }]}>{lawyer.phone}</Text>
                        </View>
                        <Feather name="external-link" size={16} color={muted} />
                     </TouchableOpacity>
                   </>
                 ) : null}
              </View>
           </View>

           {/* Section: Practice Areas */}
           {lawyer.practiceAreas && lawyer.practiceAreas.length > 0 ? (
             <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: textColor }]}>Areas of Expertise</Text>
                <View style={styles.tagsContainer}>
                   {lawyer.practiceAreas.map((area, idx) => (
                     <View key={idx} style={[styles.tag, { backgroundColor: surface, borderColor: border }]}>
                        <View style={styles.tagDot} />
                        <Text style={[styles.tagText, { color: textColor }]}>{area}</Text>
                     </View>
                   ))}
                </View>
             </View>
           ) : null}

           {/* Section: Languages */}
           {lawyer.languages && lawyer.languages.length > 0 ? (
             <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: textColor }]}>Languages Spoken</Text>
                <View style={styles.langRow}>
                   {lawyer.languages.map((lang, idx) => (
                     <View key={idx} style={[styles.langChip, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }]}>
                        <Ionicons name="language" size={16} color={muted} style={{ marginRight: 6 }} />
                        <Text style={[styles.langText, { color: textColor }]}>{lang}</Text>
                     </View>
                   ))}
                </View>
             </View>
           ) : null}

           {/* Section: Reviews */}
           <View style={styles.section}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                 <Text style={[styles.sectionTitle, { color: textColor, marginBottom: 0 }]}>Client Reviews</Text>
                 <TouchableOpacity onPress={() => setIsReviewModalVisible(true)} style={[styles.writeRevBtn, { backgroundColor: accent + '15' }]}>
                    <Text style={{ color: accent, fontSize: 13, fontWeight: '800' }}>WRITE REVIEW</Text>
                 </TouchableOpacity>
              </View>

              {reviews.length === 0 ? (
                <View style={[styles.noReviews, { borderColor: border }]}>
                   <Ionicons name="chatbubble-ellipses-outline" size={32} color={muted} />
                   <Text style={{ color: muted, marginTop: 12, fontWeight: '500' }}>No reviews yet. Be the first to leave one!</Text>
                </View>
              ) : (
                <View style={{ gap: 16 }}>
                   {reviews.map((rev) => (
                      <View key={rev._id} style={[styles.reviewCard, { backgroundColor: surface, borderColor: border }]}>
                         <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                            <Text style={[styles.revName, { color: textColor }]}>{rev.clientName}</Text>
                            <View style={{ flexDirection: 'row' }}>
                               {[1,2,3,4,5].map(star => (
                                 <Ionicons key={star} name={star <= rev.rating ? "star" : "star-outline"} size={14} color="#F59E0B" />
                               ))}
                            </View>
                         </View>
                         <Text style={[styles.revComment, { color: muted }]}>{rev.comment}</Text>
                      </View>
                   ))}
                </View>
              )}
           </View>
           
        </Animatable.View>
      </Animated.ScrollView>

      {/* Cinematic Floating Footer Actions */}
      <Animatable.View animation="slideInUp" duration={500} style={[styles.floatingFooter, { backgroundColor: surface, borderTopColor: border }]}>
         <TouchableOpacity 
           onPress={handleStartChat}
           style={[styles.outlineBtn, { borderColor: accent, backgroundColor: accent + '10' }]}
           activeOpacity={0.7}
         >
            <Ionicons name="chatbox-ellipses" size={24} color={accent} />
         </TouchableOpacity>
         
         <TouchableOpacity 
           onPress={() => navigation.navigate("BookAppointment", { lawyerId, lawyerName: lawyer.name })}
           activeOpacity={0.8}
           style={{ flex: 1 }}
         >
            <LinearGradient colors={[accent, "#1D4ED8"]} style={styles.primaryBtnGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
               <Text style={styles.primaryBtnText}>Book Appointment</Text>
               <Ionicons name="arrow-forward" size={20} color="#FFF" style={{ marginLeft: 8 }} />
            </LinearGradient>
         </TouchableOpacity>
      </Animatable.View>

      {/* Review Modal */}
      <Modal visible={isReviewModalVisible} animationType="slide" transparent>
         <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, { backgroundColor: surface }]}>
               <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, { color: textColor }]}>Leave a Review</Text>
                  <TouchableOpacity onPress={() => setIsReviewModalVisible(false)}>
                     <Ionicons name="close" size={24} color={muted} />
                  </TouchableOpacity>
               </View>

               <Text style={[styles.modalLabel, { color: muted }]}>RATING</Text>
               <View style={styles.starsRow}>
                  {[1,2,3,4,5].map(star => (
                     <TouchableOpacity key={star} onPress={() => setReviewRating(star)} style={{ padding: 5 }}>
                        <Ionicons name={star <= reviewRating ? "star" : "star-outline"} size={32} color="#F59E0B" />
                     </TouchableOpacity>
                  ))}
               </View>

               <Text style={[styles.modalLabel, { color: muted, marginTop: 24 }]}>YOUR EXPERIENCE</Text>
               <TextInput 
                  style={[styles.reviewInput, { backgroundColor: background, color: textColor, borderColor: border }]}
                  multiline
                  placeholder="Share details of your experience with this lawyer..."
                  placeholderTextColor={muted}
                  value={reviewComment}
                  onChangeText={setReviewComment}
               />

               <TouchableOpacity onPress={handleSubmitReview} style={{ marginTop: 24 }} disabled={submittingReview}>
                  <LinearGradient colors={[accent, "#1D4ED8"]} style={styles.primaryBtnGradient}>
                     {submittingReview ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryBtnText}>Submit Review</Text>}
                  </LinearGradient>
               </TouchableOpacity>
            </View>
         </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 16, fontSize: 13, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  
  headerWrap: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
  headerImage: { width: "100%", height: "100%" },
  headerFallback: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  fallbackText: { fontSize: 100, fontWeight: "900", color: "#FFF", opacity: 0.5 },
  overlay: { ...StyleSheet.absoluteFillObject },
  
  backBtn: { position: "absolute", top: Platform.OS === "ios" ? 50 : 30, left: 20, zIndex: 20 },
  blurPill: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" },
  
  headerInfo: { position: "absolute", bottom: 20, left: 24, right: 24 },
  nameRow: { flexDirection: "row", alignItems: "center" },
  name: { fontSize: 36, fontWeight: "900", letterSpacing: -0.5 },
  specialtyHeader: { fontSize: 15, fontWeight: "800", marginTop: 4, letterSpacing: 0.5 },
  badgesRow: { flexDirection: "row", marginTop: 12, gap: 10 },
  badge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: "700", marginLeft: 6 },
  
  scrollArea: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
  content: { paddingHorizontal: 24, paddingTop: 10 },
  
  section: { marginBottom: 36 },
  sectionTitle: { fontSize: 14, fontWeight: "900", marginBottom: 16, letterSpacing: 1.5, textTransform: "uppercase" },
  
  bioText: { fontSize: 16, lineHeight: 26, fontWeight: "500" },
  descText: { fontSize: 15, lineHeight: 24 },
  
  infoCard: { borderWidth: 1, borderRadius: 24, overflow: 'hidden' },
  infoRow: { flexDirection: "row", alignItems: "center", padding: 16 },
  iconBox: { width: 44, height: 44, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  infoTextC: { flex: 1, marginLeft: 16 },
  infoLabel: { fontSize: 12, fontWeight: "700", marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoValue: { fontSize: 15, fontWeight: "600" },
  divider: { height: 1, marginHorizontal: 16 },
  
  tagsContainer: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tag: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: 1 },
  tagDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#3B82F6', marginRight: 8 },
  tagText: { fontSize: 14, fontWeight: "700" },
  
  langRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  langChip: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  langText: { fontSize: 14, fontWeight: "600" },
  
  floatingFooter: { 
    position: "absolute", 
    bottom: 0, 
    left: 0, 
    right: 0, 
    paddingHorizontal: 24, 
    paddingTop: 16, 
    paddingBottom: Platform.OS === "ios" ? 40 : 20,
    flexDirection: "row", 
    borderTopWidth: 1,
    zIndex: 100,
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.05,
    shadowRadius: 20
  },
  outlineBtn: { 
    width: 60, 
    height: 60, 
    borderRadius: 20, 
    borderWidth: 2, 
    alignItems: "center", 
    justifyContent: "center", 
    marginRight: 16 
  },
  primaryBtnGradient: { 
    height: 60, 
    borderRadius: 20, 
    flexDirection: "row",
    alignItems: "center", 
    justifyContent: "center" 
  },
  primaryBtnText: { color: "#FFF", fontSize: 16, fontWeight: "800", letterSpacing: 0.5 },

  writeRevBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  noReviews: { padding: 24, borderWidth: 1, borderRadius: 20, borderStyle: 'dashed', alignItems: 'center' },
  reviewCard: { padding: 16, borderRadius: 16, borderWidth: 1 },
  revName: { fontSize: 14, fontWeight: '700' },
  revComment: { fontSize: 14, lineHeight: 22, marginTop: 4 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: '900' },
  modalLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  starsRow: { flexDirection: 'row', marginTop: 8 },
  reviewInput: { height: 120, borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 12, fontSize: 15, textAlignVertical: 'top' }
});
