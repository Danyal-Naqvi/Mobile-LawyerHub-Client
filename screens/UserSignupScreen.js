import React, { useState, useRef, useEffect, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
  ActivityIndicator,
  ScrollView,
  Modal,
  FlatList,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import * as Animatable from "react-native-animatable";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { Country, City } from "country-state-city";

let ThemeContext;
try {
  ThemeContext = require("../context/ThemeContext").ThemeContext;
} catch (e) {
  ThemeContext = React.createContext({ isDark: false });
}

const { width, height } = Dimensions.get("window");
const BASE_URL = process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000";

const LocationModal = ({ visible, onClose, type, data, onSelect, isPhoneCode }) => {
  const { isDark } = useContext(ThemeContext) || { isDark: false };
  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const border = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,36,0.08)";
  const inputBg = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)";

  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!visible) setSearchQuery("");
  }, [visible]);

  const filtered = (data || []).filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (isPhoneCode && item.phonecode && item.phonecode.includes(searchQuery))
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Animatable.View animation="slideInUp" duration={400} style={[styles.modalSheet, { backgroundColor: isDark ? "#1E293B" : "#FFFFFF" }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: textColor }]}>Select {type}</Text>
            <TouchableOpacity onPress={() => { onClose(); setSearchQuery(""); }} style={styles.modalClose}>
              <Ionicons name="close" size={24} color={muted} />
            </TouchableOpacity>
          </View>
          <View style={[styles.searchInputWrap, { backgroundColor: inputBg, borderColor: border }]}>
            <Ionicons name="search" size={20} color={muted} />
            <TextInput 
              style={[styles.searchInput, { color: textColor }]} 
              placeholder={`Search ${type}...`} 
              placeholderTextColor={muted}
              value={searchQuery}
              onChangeText={setSearchQuery} />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.name + Math.random()}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity style={[styles.modalItem, { borderBottomColor: border }]} onPress={() => { onSelect(item); setSearchQuery(""); }}>
                <Text style={[styles.modalItemText, { color: textColor }]}>
                  {item.flag || ""} {item.name} {isPhoneCode && item.phonecode ? `(+${item.phonecode})` : ""}
                </Text>
              </TouchableOpacity>
            )}
            initialNumToRender={20}
            ListEmptyComponent={<Text style={{ textAlign: "center", color: muted, padding: 20 }}>No results found</Text>}
          />
        </Animatable.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default function UserSignupScreen() {
  const navigation = useNavigation();
  const { isDark } = useContext(ThemeContext) || { isDark: false };
  const formRef = useRef(null);

  // Theme Tokens
  const backgroundGradient = isDark ? ["#1E222D", "#11141E"] : ["#E6F0F9", "#CBDDF2"];
  const popAccent = "#3B82F6"; 
  const pillActiveGradient = ["#4E8DFF", "#2563EB"];
  const cardGradient = isDark ? ["#2A3042", "#222736"] : ["#FFFFFF", "#F8FAFC"];
  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const border = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,36,0.08)";
  const inputBg = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)";

  // Multi-step State
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step 1: Email Verification
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Step 2: Personal Info
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedCity, setSelectedCity] = useState(null);
  const [selectedPhoneCode, setSelectedPhoneCode] = useState("+1");

  // Step 3: Security
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [secureEntry, setSecureEntry] = useState(true);

  // Step 4: Photo
  const [photo, setPhoto] = useState(null);

  // Modals for Country/City
  const [isCountryModalOpen, setIsCountryModalOpen] = useState(false);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isPhoneCodeModalOpen, setIsPhoneCodeModalOpen] = useState(false);

  // Countdown timer for OTP
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  // Generators for Dynamic Monogram
  const generateMonogramColors = (name) => {
    const defaultColors = [["#4E8DFF", "#2563EB"], ["#F472B6", "#DB2777"], ["#34D399", "#059669"], ["#FBBF24", "#D97706"], ["#A78BFA", "#7C3AED"]];
    const index = name ? name.charCodeAt(0) % defaultColors.length : 0;
    return defaultColors[index];
  };

  // Step 1 Action: Send OTP
  const handleSendOTP = async () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (formRef.current?.shake) formRef.current.shake(500);
      return Alert.alert("Invalid Email", "Please enter a valid email address.");
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to send code");
      setOtpSent(true);
      setCooldown(60);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 1 Action: Verify OTP
  const handleVerifyOTP = async () => {
    if (otp.length < 5) return Alert.alert("Validation", "Please enter the valid OTP code.");
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Invalid OTP");
      setStep(2);
    } catch (err) {
      if (formRef.current?.shake) formRef.current.shake(500);
      Alert.alert("Verification Failed", err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2 Action: Validations
  const handleNextPersonal = () => {
    if (!fullName.trim() || !username.trim() || !selectedCountry || !selectedCity || !phone.trim()) {
      if (formRef.current?.shake) formRef.current.shake(500);
      return Alert.alert("Validation", "Please fill out all required personal fields.");
    }
    setStep(3);
  };

  // Step 3: Password Requirements Evaluation
  const passReqs = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    match: password !== "" && password === confirmPassword,
  };
  const isPasswordValid = Object.values(passReqs).every(Boolean);

  const handleNextPassword = () => {
    if (!isPasswordValid) {
      if (formRef.current?.shake) formRef.current.shake(500);
      return Alert.alert("Validation", "Please ensure all password requirements are met.");
    }
    setStep(4);
  };

  // Step 4: Photo Picker & Final Submission
  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") return Alert.alert("Permission", "Photos access is required.");
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
      });
      if (!result.canceled && result.assets?.length) {
        setPhoto(result.assets[0].uri);
      }
    } catch (err) {}
  };

  const handleCompleteSignup = async () => {
    setLoading(true);
    try {
      const addressString = `${selectedCity.name}, ${selectedCountry.name}`;
      const form = new FormData();
      form.append("fullName", fullName.trim());
      form.append("username", username.trim());
      form.append("email", email.trim().toLowerCase());
      form.append("password", password);
      form.append("phone", `${selectedPhoneCode} ${phone.trim()}`);
      form.append("address", addressString);
      
      if (photo) {
        form.append("photo", {
          uri: photo,
          name: `profile_${Date.now()}.jpg`,
          type: "image/jpeg",
        });
      }

      const response = await fetch(`${BASE_URL}/api/auth/signup`, {
        method: "POST",
        body: form,
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to create account");
      
      Alert.alert("Success", "Account created successfully! Please login.", [
        { text: "OK", onPress: () => navigation.replace("UserLogin") }
      ]);
    } catch (error) {
      Alert.alert("Signup Error", error.message);
    } finally {
      setLoading(false);
    }
  };


  /* Render Helpers */
  const renderProgressBar = () => {
    return (
      <View style={styles.progressContainer}>
        {[1, 2, 3, 4].map((i) => {
          const isActive = step >= i;
          return (
             <Animatable.View key={i} duration={400} transition={["backgroundColor", "width"]} 
               style={[
                 styles.progressSegment, 
                 { flex: isActive ? 3 : 1, backgroundColor: isActive ? popAccent : border }
               ]} 
             />
          );
        })}
      </View>
    );
  };

  return (
    <LinearGradient colors={backgroundGradient} style={styles.fullScreen}>
      <SafeAreaView style={styles.safe}>
        
        {/* Background Decorative Blobs */}
        <Animatable.View animation="pulse" iterationCount="infinite" duration={6000} style={[styles.blob, styles.blobOne]} />
        <Animatable.View animation="pulse" iterationCount="infinite" duration={5000} style={[styles.blob, styles.blobTwo]} />

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            
            <View style={styles.topHero}>
              <TouchableOpacity style={styles.backBtn} onPress={() => {
                if (step > 1) setStep(step - 1);
                else navigation.goBack();
              }}>
                <Ionicons name="arrow-back" size={24} color={textColor} />
              </TouchableOpacity>
              <Text style={[styles.brandText, { color: textColor }]}>LawyerHub</Text>
              <View style={styles.backBtn} />
            </View>

            <Animatable.View ref={formRef} style={[styles.cardContainer, { shadowColor: isDark ? "#000" : "#3B82F6" }]}>
              <LinearGradient colors={cardGradient} style={styles.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                
                {renderProgressBar()}

                {/* ═══════════ STEP 1: EMAIL VERIFICATION ═══════════ */}
                {step === 1 && (
                  <Animatable.View animation="fadeIn" duration={500}>
                    <Text style={[styles.title, { color: textColor }]}>Verify Email</Text>
                    <Text style={[styles.sub, { color: muted }]}>We need to verify your email address to keep your account secure.</Text>
                    
                    <View style={styles.inputGroup}>
                      <Text style={[styles.inputLabel, { color: muted }]}>Email Address</Text>
                      <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                        <Ionicons name="mail-outline" size={20} color={popAccent} />
                        <TextInput style={[styles.input, { color: textColor }]} placeholder="you@email.com" placeholderTextColor={muted} keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} editable={!otpSent} />
                        {otpSent && <Ionicons name="checkmark-circle" size={20} color="#10B981" />}
                      </View>
                    </View>

                    {otpSent && (
                      <Animatable.View animation="fadeInDown" duration={400} style={styles.inputGroup}>
                        <Text style={[styles.inputLabel, { color: muted }]}>Verification Code</Text>
                        <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                          <Ionicons name="keypad-outline" size={20} color={popAccent} />
                          <TextInput style={[styles.input, { color: textColor }]} placeholder="Enter 6-digit code" placeholderTextColor={muted} keyboardType="number-pad" maxLength={6} value={otp} onChangeText={setOtp} />
                        </View>
                        <TouchableOpacity style={styles.resendBtn} disabled={cooldown > 0} onPress={handleSendOTP}>
                           <Text style={[styles.resendTxt, { color: cooldown > 0 ? muted : popAccent }]}>
                             {cooldown > 0 ? `Resend available in ${cooldown}s` : "Resend Code"}
                           </Text>
                        </TouchableOpacity>
                      </Animatable.View>
                    )}

                    <TouchableOpacity style={{ marginTop: 24 }} activeOpacity={0.8} onPress={otpSent ? handleVerifyOTP : handleSendOTP} disabled={loading}>
                      <LinearGradient colors={pillActiveGradient} style={styles.primaryBtn}>
                        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{otpSent ? "Verify Code" : "Send Verification Code"}</Text>}
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animatable.View>
                )}

                {/* ═══════════ STEP 2: PERSONAL INFO ═══════════ */}
                {step === 2 && (
                  <Animatable.View animation="fadeInRight" duration={500}>
                    <Text style={[styles.title, { color: textColor }]}>Personal Details</Text>
                    <Text style={[styles.sub, { color: muted }]}>Tell us a bit about yourself to set up your profile.</Text>

                    <Text style={[styles.inputLabel, { color: muted }]}>Full Name</Text>
                    <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                      <Ionicons name="person-outline" size={20} color={popAccent} />
                      <TextInput style={[styles.input, { color: textColor }]} placeholder="John Doe" placeholderTextColor={muted} value={fullName} onChangeText={setFullName} />
                    </View>

                    <Text style={[styles.inputLabel, { color: muted }]}>Username</Text>
                    <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                      <Ionicons name="at-outline" size={20} color={popAccent} />
                      <TextInput style={[styles.input, { color: textColor }]} placeholder="johndoe" placeholderTextColor={muted} autoCapitalize="none" value={username} onChangeText={t => setUsername(t.toLowerCase())} />
                    </View>

                    <Text style={[styles.inputLabel, { color: muted }]}>Phone Number</Text>
                    <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border, paddingHorizontal: 0 }]}>
                      <TouchableOpacity 
                         style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderRightWidth: 1, borderRightColor: border, height: '100%' }} 
                         onPress={() => { Keyboard.dismiss(); setIsPhoneCodeModalOpen(true) }}>
                         <Text style={{ color: selectedPhoneCode ? textColor : muted, marginRight: 4, fontWeight: '600' }}>
                            {selectedPhoneCode}
                         </Text>
                         <Ionicons name="chevron-down" size={14} color={muted} />
                      </TouchableOpacity>
                      <TextInput style={[styles.input, { color: textColor, paddingLeft: 8 }]} placeholder="234 567 8900" placeholderTextColor={muted} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
                    </View>

                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.inputLabel, { color: muted }]}>Country</Text>
                        <TouchableOpacity style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]} onPress={() => { Keyboard.dismiss(); setIsCountryModalOpen(true) }}>
                          <Text style={[{ color: selectedCountry ? textColor : muted, flex: 1 }]} numberOfLines={1}>{selectedCountry ? selectedCountry.name : "Select"}</Text>
                          <Ionicons name="chevron-down" size={16} color={muted} />
                        </TouchableOpacity>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.inputLabel, { color: muted }]}>City</Text>
                        <TouchableOpacity style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border, opacity: selectedCountry ? 1 : 0.5 }]} disabled={!selectedCountry} onPress={() => { Keyboard.dismiss(); setIsCityModalOpen(true) }}>
                          <Text style={[{ color: selectedCity ? textColor : muted, flex: 1 }]} numberOfLines={1}>{selectedCity ? selectedCity.name : "Select"}</Text>
                          <Ionicons name="chevron-down" size={16} color={muted} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <TouchableOpacity style={{ marginTop: 24 }} activeOpacity={0.8} onPress={handleNextPersonal}>
                      <LinearGradient colors={pillActiveGradient} style={styles.primaryBtn}>
                        <Text style={styles.primaryText}>Next Step</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animatable.View>
                )}

                {/* ═══════════ STEP 3: SECURITY ═══════════ */}
                {step === 3 && (
                  <Animatable.View animation="fadeInRight" duration={500}>
                    <Text style={[styles.title, { color: textColor }]}>Create Password</Text>
                    <Text style={[styles.sub, { color: muted }]}>Protect your account with a highly secure password.</Text>

                    <Text style={[styles.inputLabel, { color: muted }]}>Password</Text>
                    <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                      <Ionicons name="lock-closed-outline" size={20} color={popAccent} />
                      <TextInput style={[styles.input, { color: textColor }]} placeholder="••••••••" placeholderTextColor={muted} secureTextEntry={secureEntry} value={password} onChangeText={setPassword} />
                      <TouchableOpacity onPress={() => setSecureEntry(!secureEntry)}>
                        <Ionicons name={secureEntry ? "eye-off-outline" : "eye-outline"} size={20} color={muted} />
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.inputLabel, { color: muted }]}>Confirm Password</Text>
                    <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                      <Ionicons name="checkmark-circle-outline" size={20} color={popAccent} />
                      <TextInput style={[styles.input, { color: textColor }]} placeholder="••••••••" placeholderTextColor={muted} secureTextEntry={secureEntry} value={confirmPassword} onChangeText={setConfirmPassword} />
                    </View>

                    {/* Dynamic Password Checklist */}
                    <View style={styles.checkWrap}>
                       {Object.entries({
                         "At least 8 characters": passReqs.length,
                         "One Uppercase Letter": passReqs.upper,
                         "One Lowercase Letter": passReqs.lower,
                         "One Numeric Value": passReqs.number,
                         "One Special Symbol": passReqs.special,
                         "Passwords Match": passReqs.match
                       }).map(([label, active], idx) => (
                          <View key={idx} style={styles.checkRow}>
                            <Ionicons name={active ? "checkmark-circle" : "ellipse-outline"} size={16} color={active ? "#10B981" : muted} style={{ marginTop: 2, marginRight: 8 }} />
                            <Text style={{ fontSize: 13, color: active ? textColor : muted }}>{label}</Text>
                          </View>
                       ))}
                    </View>

                    <TouchableOpacity style={{ marginTop: 24 }} activeOpacity={0.8} onPress={handleNextPassword} disabled={!isPasswordValid}>
                      <LinearGradient colors={isPasswordValid ? pillActiveGradient : [inputBg, inputBg]} style={styles.primaryBtn}>
                        <Text style={[styles.primaryText, { color: isPasswordValid ? "#fff" : muted }]}>Next Step</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animatable.View>
                )}

                {/* ═══════════ STEP 4: PHOTO & COMPLETE ═══════════ */}
                {step === 4 && (
                  <Animatable.View animation="fadeInRight" duration={500}>
                    <Text style={[styles.title, { color: textColor, textAlign: 'center' }]}>Almost Done!</Text>
                    <Text style={[styles.sub, { color: muted, textAlign: 'center' }]}>Add a profile photo so others can recognize you, or skip it for now.</Text>

                    <View style={styles.avatarSection}>
                      <View style={{ padding: 6, borderRadius: 100, borderWidth: 2, borderColor: border, borderStyle: 'dashed' }}>
                        <TouchableOpacity style={[styles.avatarWrapper, { backgroundColor: inputBg, borderColor: popAccent }]} onPress={pickImage} activeOpacity={0.9}>
                          {photo ? (
                            <Image source={{ uri: photo }} style={styles.avatar} />
                          ) : (
                            <LinearGradient colors={generateMonogramColors(fullName)} style={[styles.avatarPlaceholder]}>
                              <Text style={styles.monogramTxt}>{fullName ? fullName.charAt(0).toUpperCase() : "A"}</Text>
                            </LinearGradient>
                          )}
                          <View style={[styles.editBadge, { backgroundColor: isDark ? "#fff" : "#1E293B" }]}>
                             <Ionicons name="camera" size={14} color={isDark ? "#1E293B" : "#fff"} />
                          </View>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <TouchableOpacity style={{ marginTop: 32 }} activeOpacity={0.8} onPress={handleCompleteSignup} disabled={loading}>
                      <LinearGradient colors={pillActiveGradient} style={styles.primaryBtn}>
                        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Complete Signup</Text>}
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animatable.View>
                )}

              </LinearGradient>
            </Animatable.View>

            <View style={styles.footer}>
              <Text style={[styles.small, { color: muted }]}>Already have an account?</Text>
              <TouchableOpacity onPress={() => navigation.navigate("UserLogin")}>
                <Text style={[styles.link, { color: popAccent }]}>Sign in</Text>
              </TouchableOpacity>
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* RENDER MODALS */}
      <LocationModal 
        visible={isPhoneCodeModalOpen} 
        onClose={() => setIsPhoneCodeModalOpen(false)} 
        type="Phone Code"
        data={Country.getAllCountries()} 
        onSelect={(itm) => { setSelectedPhoneCode(`+${itm.phonecode}`); setIsPhoneCodeModalOpen(false); }} 
        isPhoneCode
      />
      <LocationModal 
        visible={isCountryModalOpen} 
        onClose={() => setIsCountryModalOpen(false)} 
        type="Country"
        data={Country.getAllCountries()} 
        onSelect={(itm) => { setSelectedCountry(itm); setSelectedCity(null); setSelectedPhoneCode(`+${itm.phonecode}`); setIsCountryModalOpen(false); }} 
      />
      {selectedCountry && (
        <LocationModal 
          visible={isCityModalOpen} 
          onClose={() => setIsCityModalOpen(false)} 
          type="City"
          data={City.getCitiesOfCountry(selectedCountry.isoCode)} 
          onSelect={(itm) => { setSelectedCity(itm); setIsCityModalOpen(false); }} 
        />
      )}

    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingVertical: 20, flexGrow: 1, justifyContent: "center" },
  
  blob: { position: "absolute", borderRadius: 200, opacity: 0.15 },
  blobOne: { width: 300, height: 300, backgroundColor: "#3B82F6", top: -50, right: -100 },
  blobTwo: { width: 250, height: 250, backgroundColor: "#4F46E5", bottom: 0, left: -60 },

  topHero: { flexDirection: 'row', alignItems: "center", justifyContent: "space-between", marginBottom: 30 },
  brandText: { fontSize: 20, fontWeight: "900", letterSpacing: -0.5 },
  backBtn: { width: 44, height: 44, justifyContent: "center" },

  progressContainer: { flexDirection: "row", gap: 6, marginBottom: 24, height: 4 },
  progressSegment: { borderRadius: 4 },

  cardContainer: { borderRadius: 32, elevation: 12, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 20, overflow: 'hidden', marginBottom: 24 },
  card: { paddingHorizontal: 28, paddingVertical: 36 },
  
  title: { fontSize: 26, fontWeight: "800", marginBottom: 10 },
  sub: { fontSize: 13, lineHeight: 20, marginBottom: 24 },

  inputGroup: { marginBottom: 4 },
  inputLabel: { fontSize: 12, fontWeight: "700", textTransform: 'uppercase', marginBottom: 8, marginLeft: 4, letterSpacing: 0.5 },
  inputWrapper: { flexDirection: "row", alignItems: "center", justifyContent: "flex-start", borderRadius: 18, paddingHorizontal: 16, height: 60, marginBottom: 18, borderWidth: 1 },
  input: { marginLeft: 12, fontSize: 16, flex: 1 },

  resendBtn: { alignSelf: 'flex-end', marginBottom: 16 },
  resendTxt: { fontSize: 13, fontWeight: "600" },

  checkWrap: { backgroundColor: "rgba(0,0,0,0.02)", padding: 16, borderRadius: 16, marginTop: -4 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },

  avatarSection: { alignItems: "center", marginVertical: 12 },
  avatarWrapper: { width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center", overflow: "visible" },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  avatarPlaceholder: { width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center" },
  monogramTxt: { fontSize: 48, fontWeight: "800", color: "#FFF" },
  editBadge: { position: "absolute", bottom: 0, right: 0, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 6 },

  primaryBtn: { height: 60, borderRadius: 20, alignItems: "center", justifyContent: "center", shadowColor: "#3B82F6", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 8 },
  primaryText: { color: "#fff", fontSize: 17, fontWeight: "800", letterSpacing: 0.5 },

  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 20 },
  small: { fontSize: 14, fontWeight: "500" },
  link: { fontSize: 14, fontWeight: "700" },

  /* Modal Location Styles */
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { height: height * 0.85, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 0 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: "800" },
  modalClose: { padding: 6 },
  searchInputWrap: { flexDirection: "row", alignItems: "center", borderRadius: 16, paddingHorizontal: 16, height: 50, marginBottom: 16, borderWidth: 1 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 15 },
  modalItem: { paddingVertical: 16, borderBottomWidth: 1 },
  modalItemText: { fontSize: 16, fontWeight: "500" }
});
