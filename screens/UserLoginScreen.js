// screens/UserLoginScreen.js
import React, { useState, useRef, useEffect, useContext } from "react";
import { registerPushToken } from "../hooks/usePushNotifications";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Animated,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import * as Animatable from "react-native-animatable";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";

let ThemeContext;
try {
  ThemeContext = require("../context/ThemeContext").ThemeContext;
} catch (e) {
  ThemeContext = React.createContext({ isDark: false, colors: null, anim: null });
}

const { width } = Dimensions.get("window");
const API_BASE = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;
const LOGIN_ENDPOINT = `${API_BASE}/api/auth/login`;
const SESSION_DAYS = 60;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export default function AdminLoginScreen() {
  const navigation = useNavigation();
  const formRef = useRef(null);
  const { isDark } = useContext(ThemeContext) || { isDark: false };

  // Home Screen Theme Tokens
  const backgroundGradient = isDark ? ["#1E222D", "#11141E"] : ["#E6F0F9", "#CBDDF2"];
  const popAccent = "#3B82F6"; 
  const pillActiveGradient = ["#4E8DFF", "#2563EB"];
  const cardGradient = isDark ? ["#2A3042", "#222736"] : ["#FFFFFF", "#F8FAFC"];
  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const border = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,36,0.08)";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [secureEntry, setSecureEntry] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem("auth");
        if (!raw) return;
        const auth = JSON.parse(raw);
        if (auth?.token && auth?.expiresAt && Date.now() < auth.expiresAt && mounted) navigation.replace("Home");
      } catch (_) {}
    })();
    return () => { mounted = false; };
  }, [navigation]);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      formRef.current?.shake?.(600);
      return Alert.alert("Validation", "Please enter email and password.");
    }
    setLoading(true);
    try {
      const response = await fetch(LOGIN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Invalid credentials");
      
      const expiresAt = Date.now() + SESSION_DAYS * MS_PER_DAY;
      await AsyncStorage.setItem("auth", JSON.stringify({ token: data.token, user: data.user ?? null, expiresAt }));
      await AsyncStorage.setItem("token", data.token);
      if (data.user) await AsyncStorage.setItem("user", JSON.stringify(data.user));

      registerPushToken(`${API_BASE}/api/auth/push-token`).catch(() => {});
      navigation.replace("Home");
    } catch (err) {
      formRef.current?.shake?.(600);
      Alert.alert("Login Failed", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={backgroundGradient} style={styles.fullScreen}>
      <SafeAreaView style={styles.safe}>
        
        {/* Background Decorative Blobs */}
        <Animatable.View animation="pulse" iterationCount="infinite" duration={6000} style={[styles.blob, styles.blobOne]} />
        <Animatable.View animation="pulse" iterationCount="infinite" duration={5000} style={[styles.blob, styles.blobTwo]} />

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            
            {/* Logo/Brand */}
            <Animatable.View animation="fadeInDown" style={styles.topHero}>
              <LinearGradient colors={pillActiveGradient} style={styles.brandIcon}>
                <Ionicons name="sparkles" size={24} color="#fff" />
              </LinearGradient>
              <Text style={[styles.brandText, { color: textColor }]}>LawyerHub</Text>
            </Animatable.View>

            {/* Glassmorphic Card */}
            <Animatable.View ref={formRef} animation="fadeInUp" duration={800} style={[styles.cardContainer, { shadowColor: isDark ? "#000" : "#3B82F6" }]}>
              <LinearGradient colors={cardGradient} style={styles.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                
                <View style={styles.cardHeader}>
                   <Animatable.Text animation="fadeIn" delay={300} style={[styles.title, { color: textColor }]}>Welcome Back</Animatable.Text>
                   <Animatable.Text animation="fadeIn" delay={400} style={[styles.sub, { color: muted }]}>Sign in to access your legal dashboard</Animatable.Text>
                </View>

                {/* Inputs Staggered */}
                <Animatable.View animation="fadeInLeft" delay={500} style={[styles.inputWrapper, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", borderColor: border }]}>
                  <Ionicons name="mail-outline" size={20} color={popAccent} />
                  <TextInput
                    style={[styles.input, { color: textColor }]}
                    placeholder="Email Address"
                    placeholderTextColor={muted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </Animatable.View>

                <Animatable.View animation="fadeInLeft" delay={600} style={[styles.inputWrapper, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", borderColor: border }]}>
                  <Ionicons name="lock-closed-outline" size={20} color={popAccent} />
                  <TextInput
                    style={[styles.input, { color: textColor }]}
                    placeholder="Password"
                    placeholderTextColor={muted}
                    secureEntry={secureEntry}
                    autoCapitalize="none"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={secureEntry}
                  />
                  <TouchableOpacity onPress={() => setSecureEntry((s) => !s)} style={styles.eyeBtn}>
                    <Ionicons name={secureEntry ? "eye-off-outline" : "eye-outline"} size={20} color={muted} />
                  </TouchableOpacity>
                </Animatable.View>

                <TouchableOpacity style={styles.forgotBtn} onPress={() => navigation.navigate("ForgotPassword")}>
                  <Text style={[styles.forgotText, { color: popAccent }]}>Forgot password?</Text>
                </TouchableOpacity>

                <Animatable.View animation="zoomIn" delay={800} style={styles.primaryAction}>
                  <TouchableOpacity activeOpacity={0.8} onPress={handleLogin} disabled={loading}>
                    <LinearGradient colors={pillActiveGradient} style={styles.primaryBtn}>
                      {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Sign In</Text>}
                    </LinearGradient>
                  </TouchableOpacity>
                </Animatable.View>

                <View style={styles.separatorRow}>
                  <View style={[styles.sepLine, { backgroundColor: border }]} />
                  <Text style={[styles.sepText, { color: muted }]}>or continue with</Text>
                  <View style={[styles.sepLine, { backgroundColor: border }]} />
                </View>

                <View style={styles.socialRow}>
                  {['logo-google', 'logo-apple', 'logo-facebook'].map(icon => (
                    <TouchableOpacity key={icon} style={[styles.socialBtn, { borderColor: border, backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#FFF" }]}>
                      <Ionicons name={icon} size={22} color={textColor} />
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.footer}>
                  <Text style={[styles.small, { color: muted }]}>Don’t have an account?</Text>
                  <TouchableOpacity onPress={() => navigation.navigate("UserSignup")}>
                    <Text style={[styles.link, { color: popAccent }]}>Sign up now</Text>
                  </TouchableOpacity>
                </View>

              </LinearGradient>
            </Animatable.View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingVertical: 40, flexGrow: 1, justifyContent: "center" },
  
  blob: { position: "absolute", borderRadius: 100, opacity: 0.15 },
  blobOne: { width: 300, height: 300, backgroundColor: "#3B82F6", top: -50, right: -100 },
  blobTwo: { width: 250, height: 250, backgroundColor: "#4F46E5", bottom: 0, left: -60 },

  topHero: { alignItems: "center", marginBottom: 40 },
  brandIcon: { width: 64, height: 64, borderRadius: 22, alignItems: "center", justifyContent: "center", marginBottom: 16, shadowColor: "#3B82F6", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
  brandText: { fontSize: 28, fontWeight: "900", letterSpacing: -0.5 },

  cardContainer: {
    borderRadius: 32,
    elevation: 10,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    overflow: 'hidden',
  },
  card: { padding: 32 },
  cardHeader: { alignItems: 'center', marginBottom: 32 },
  title: { fontSize: 28, fontWeight: "800", marginBottom: 8 },
  sub: { fontSize: 14, textAlign: "center", lineHeight: 20 },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
    borderWidth: 1,
  },
  input: { marginLeft: 12, fontSize: 16, flex: 1 },
  eyeBtn: { padding: 4 },
  
  forgotBtn: { alignSelf: "flex-end", marginBottom: 24 },
  forgotText: { fontSize: 14, fontWeight: "600" },

  primaryAction: { marginBottom: 24 },
  primaryBtn: { height: 58, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  primaryText: { color: "#fff", fontSize: 17, fontWeight: "700" },

  separatorRow: { flexDirection: "row", alignItems: "center", marginBottom: 24 },
  sepLine: { flex: 1, height: 1 },
  sepText: { marginHorizontal: 16, fontSize: 13, fontWeight: "600" },

  socialRow: { flexDirection: "row", justifyContent: "center", gap: 16, marginBottom: 32 },
  socialBtn: { width: 60, height: 60, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center" },

  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  small: { fontSize: 14, fontWeight: "500" },
  link: { fontSize: 14, fontWeight: "700" },
});
