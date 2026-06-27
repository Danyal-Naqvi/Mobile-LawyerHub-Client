// client/screens/ForgotPasswordScreen.js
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
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import * as Animatable from "react-native-animatable";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

const { width } = Dimensions.get("window");
const API_BASE = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;

const STEPS = { EMAIL: 1, OTP: 2, PASSWORD: 3 };
const OTP_EXPIRY_SECONDS = 15 * 60; // 15 minutes

let ThemeContext;
try {
  ThemeContext = require("../context/ThemeContext").ThemeContext;
} catch (e) {
  ThemeContext = React.createContext({ isDark: false, colors: null, anim: null });
}

export default function ForgotPasswordScreen() {
  const navigation = useNavigation();
  const cardRef = useRef(null);
  
  const { isDark } = useContext(ThemeContext) || { isDark: false };

  // Theme Tokens
  const backgroundGradient = isDark ? ["#1E222D", "#11141E"] : ["#E6F0F9", "#CBDDF2"];
  const popAccent = "#3B82F6"; 
  const pillActiveGradient = ["#4E8DFF", "#2563EB"];
  const surface = isDark ? "#2A3042" : "#FFFFFF";
  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#64748B";
  const border = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,36,0.08)";
  const inputBg = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)";

  const [step, setStep] = useState(STEPS.EMAIL);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Countdown timer for OTP step
  const [secondsLeft, setSecondsLeft] = useState(OTP_EXPIRY_SECONDS);
  const [canResend, setCanResend] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (step === STEPS.OTP) {
      setSecondsLeft(OTP_EXPIRY_SECONDS);
      setCanResend(false);
      timerRef.current = setInterval(() => {
        setSecondsLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setCanResend(true);
            return 0;
          }
          if (prev === OTP_EXPIRY_SECONDS - 60) setCanResend(true); // Allow resend after 1 min
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [step]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const showError = (msg) => {
    setError(msg);
    setSuccess("");
    cardRef.current?.shake?.(600);
  };

  // ── Step 1: Send OTP ───────────────────────────────────────────────────────
  const handleSendOTP = async () => {
    if (!email.trim()) return showError("Please enter your email address.");
    setLoading(true); setError("");
    try {
      const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) return showError(data.message || "Failed to send reset code.");
      setSuccess("A 6-digit code was sent to your email.");
      setStep(STEPS.OTP);
    } catch {
      showError("Unable to connect. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Verify OTP ─────────────────────────────────────────────────────
  const handleVerifyOTP = async () => {
    if (otp.trim().length !== 6) return showError("Please enter the 6-digit code.");
    setLoading(true); setError("");
    try {
      const res = await fetch(`${API_BASE}/api/auth/verify-reset-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) return showError(data.message || "Invalid code.");
      clearInterval(timerRef.current);
      setSuccess("Code verified! Set your new password below.");
      setStep(STEPS.PASSWORD);
    } catch {
      showError("Unable to connect. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  };

  // ── Resend OTP ─────────────────────────────────────────────────────────────
  const handleResend = async () => {
    setCanResend(false);
    setOtp("");
    await handleSendOTP();
  };

  // ── Step 3: Reset Password ─────────────────────────────────────────────────
  const handleResetPassword = async () => {
    if (newPassword.length < 6) return showError("Password must be at least 6 characters.");
    if (newPassword !== confirmPassword) return showError("Passwords do not match.");
    setLoading(true); setError("");
    try {
      const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), newPassword }),
      });
      const data = await res.json();
      if (!res.ok) return showError(data.message || "Reset failed.");
      Alert.alert(
        "✅ Password Reset",
        "Your password has been reset successfully. Please log in with your new password.",
        [{ text: "Login", onPress: () => navigation.replace("UserLogin") }]
      );
    } catch {
      showError("Unable to connect. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  };

  const stepTitles = {
    [STEPS.EMAIL]: { icon: "mail-outline", title: "Forgot Password?", sub: "Enter your registered email to receive a reset code." },
    [STEPS.OTP]: { icon: "shield-checkmark-outline", title: "Verify Code", sub: `We sent a 6-digit code to ${email}` },
    [STEPS.PASSWORD]: { icon: "lock-closed-outline", title: "New Password", sub: "Set a strong new password for your account." },
  };

  const current = stepTitles[step];

  return (
    <LinearGradient colors={backgroundGradient} style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <Animatable.View animation="pulse" iterationCount="infinite" duration={6000} style={[styles.blob, styles.blobOne]} />
        <Animatable.View animation="pulse" iterationCount="infinite" duration={5000} style={[styles.blob, styles.blobTwo]} />

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {/* Back button */}
            <TouchableOpacity onPress={() => step === STEPS.EMAIL ? navigation.goBack() : setStep(s => s - 1)} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={22} color="#3B82F6" />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>

            {/* Step indicator */}
            <Animatable.View animation="fadeInDown" style={styles.topHero}>
              <LinearGradient colors={pillActiveGradient} style={styles.heroIcon}>
                <Ionicons name={current.icon} size={26} color="#fff" />
              </LinearGradient>
              <Text style={[styles.brandText, { color: textColor }]}>LawyerHub</Text>
              <View style={styles.stepRow}>
                {[1, 2, 3].map(n => (
                  <View key={n} style={[styles.stepDot, step >= n && styles.stepDotActive]} />
                ))}
              </View>
            </Animatable.View>

            {/* Card */}
            <Animatable.View ref={cardRef} animation="fadeInUp" duration={700} style={[styles.card, { backgroundColor: surface, shadowColor: isDark ? "#000" : popAccent }]}>
              <Text style={[styles.title, { color: textColor }]}>{current.title}</Text>
              <Text style={[styles.sub, { color: muted }]}>{current.sub}</Text>

              {/* Error / Success */}
              {!!error && (
                <Animatable.View animation="shake" style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={16} color="#EF4444" />
                  <Text style={styles.errorText}>{error}</Text>
                </Animatable.View>
              )}
              {!!success && !error && (
                <View style={styles.successBox}>
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text style={styles.successText}>{success}</Text>
                </View>
              )}

              {/* ── Step 1: Email ── */}
              {step === STEPS.EMAIL && (
                <Animatable.View animation="fadeIn" delay={200}>
                  <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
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
                  </View>
                  <TouchableOpacity onPress={handleSendOTP} disabled={loading} activeOpacity={0.85}>
                    <LinearGradient colors={pillActiveGradient} style={styles.primaryBtn}>
                      {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Send Reset Code</Text>}
                    </LinearGradient>
                  </TouchableOpacity>
                </Animatable.View>
              )}

              {/* ── Step 2: OTP ── */}
              {step === STEPS.OTP && (
                <Animatable.View animation="fadeIn" delay={200}>
                  {/* Timer */}
                  <View style={styles.timerRow}>
                    <Ionicons name="time-outline" size={16} color={secondsLeft < 60 ? "#EF4444" : popAccent} />
                    <Text style={[styles.timerText, { color: secondsLeft < 60 ? "#EF4444" : popAccent }]}>
                      Expires in {formatTime(secondsLeft)}
                    </Text>
                  </View>

                  <View style={[styles.inputWrapper, { marginBottom: 8, backgroundColor: inputBg, borderColor: border }]}>
                    <Ionicons name="keypad-outline" size={20} color={popAccent} />
                    <TextInput
                      style={[styles.input, { color: textColor, letterSpacing: 8, fontSize: 22, fontWeight: "800" }]}
                      placeholder="000000"
                      placeholderTextColor={muted}
                      keyboardType="number-pad"
                      maxLength={6}
                      value={otp}
                      onChangeText={setOtp}
                    />
                  </View>

                  {canResend && (
                    <TouchableOpacity onPress={handleResend} style={styles.resendBtn}>
                      <Text style={[styles.resendText, { color: muted }]}>Didn't receive it? <Text style={[styles.resendLink, { color: popAccent }]}>Resend Code</Text></Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity onPress={handleVerifyOTP} disabled={loading} activeOpacity={0.85} style={{ marginTop: 16 }}>
                    <LinearGradient colors={pillActiveGradient} style={styles.primaryBtn}>
                      {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Verify Code</Text>}
                    </LinearGradient>
                  </TouchableOpacity>
                </Animatable.View>
              )}

              {/* ── Step 3: New Password ── */}
              {step === STEPS.PASSWORD && (
                <Animatable.View animation="fadeIn" delay={200}>
                  <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                    <Ionicons name="lock-closed-outline" size={20} color={popAccent} />
                    <TextInput
                      style={[styles.input, { color: textColor }]}
                      placeholder="New Password"
                      placeholderTextColor={muted}
                      secureTextEntry={!showNewPass}
                      autoCapitalize="none"
                      value={newPassword}
                      onChangeText={setNewPassword}
                    />
                    <TouchableOpacity onPress={() => setShowNewPass(p => !p)}>
                      <Ionicons name={showNewPass ? "eye-off-outline" : "eye-outline"} size={20} color={muted} />
                    </TouchableOpacity>
                  </View>

                  <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: border }]}>
                    <Ionicons name="lock-open-outline" size={20} color={popAccent} />
                    <TextInput
                      style={[styles.input, { color: textColor }]}
                      placeholder="Confirm Password"
                      placeholderTextColor={muted}
                      secureTextEntry={!showConfirmPass}
                      autoCapitalize="none"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                    />
                    <TouchableOpacity onPress={() => setShowConfirmPass(p => !p)}>
                      <Ionicons name={showConfirmPass ? "eye-off-outline" : "eye-outline"} size={20} color={muted} />
                    </TouchableOpacity>
                  </View>

                  {/* Password match indicator */}
                  {confirmPassword.length > 0 && (
                    <View style={[styles.matchRow, { borderColor: newPassword === confirmPassword ? "#10B981" : "#EF4444" }]}>
                      <Ionicons
                        name={newPassword === confirmPassword ? "checkmark-circle" : "close-circle"}
                        size={16}
                        color={newPassword === confirmPassword ? "#10B981" : "#EF4444"}
                      />
                      <Text style={{ color: newPassword === confirmPassword ? "#10B981" : "#EF4444", fontSize: 13, marginLeft: 6, fontWeight: "600" }}>
                        {newPassword === confirmPassword ? "Passwords match" : "Passwords do not match"}
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity onPress={handleResetPassword} disabled={loading} activeOpacity={0.85} style={{ marginTop: 8 }}>
                    <LinearGradient colors={pillActiveGradient} style={styles.primaryBtn}>
                      {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Reset Password</Text>}
                    </LinearGradient>
                  </TouchableOpacity>
                </Animatable.View>
              )}
            </Animatable.View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingVertical: 32, flexGrow: 1 },

  blob: { position: "absolute", borderRadius: 100, opacity: 0.15 },
  blobOne: { width: 300, height: 300, backgroundColor: "#3B82F6", top: -50, right: -100 },
  blobTwo: { width: 250, height: 250, backgroundColor: "#4F46E5", bottom: 0, left: -60 },

  backBtn: { flexDirection: "row", alignItems: "center", marginBottom: 24, gap: 6 },
  backText: { color: "#3B82F6", fontSize: 15, fontWeight: "700" },

  topHero: { alignItems: "center", marginBottom: 32 },
  heroIcon: {
    width: 72, height: 72, borderRadius: 24, alignItems: "center", justifyContent: "center",
    marginBottom: 14, shadowColor: "#3B82F6", shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35, shadowRadius: 12, elevation: 10,
  },
  brandText: { fontSize: 26, fontWeight: "900", color: "#0F172A", letterSpacing: -0.5, marginBottom: 16 },

  stepRow: { flexDirection: "row", gap: 8 },
  stepDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "rgba(59,130,246,0.2)" },
  stepDotActive: { backgroundColor: "#3B82F6", width: 28, borderRadius: 5 },

  card: {
    backgroundColor: "#fff",
    borderRadius: 32,
    padding: 28,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  title: { fontSize: 24, fontWeight: "800", color: "#0F172A", marginBottom: 8, textAlign: "center" },
  sub: { fontSize: 14, color: "#64748B", textAlign: "center", lineHeight: 20, marginBottom: 24 },

  errorBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(239,68,68,0.08)", borderRadius: 14,
    padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: "#EF4444",
  },
  errorText: { color: "#EF4444", fontSize: 13, fontWeight: "600", flex: 1 },

  successBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(16,185,129,0.08)", borderRadius: 14,
    padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: "#10B981",
  },
  successText: { color: "#10B981", fontSize: 13, fontWeight: "600", flex: 1 },

  inputWrapper: {
    flexDirection: "row", alignItems: "center", borderRadius: 18,
    paddingHorizontal: 16, paddingVertical: 14, marginBottom: 16,
    backgroundColor: "rgba(0,0,0,0.02)", borderWidth: 1, borderColor: "rgba(15,23,36,0.08)",
  },
  input: { marginLeft: 12, fontSize: 16, flex: 1, color: "#0F172A" },

  primaryBtn: { height: 58, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  primaryText: { color: "#fff", fontSize: 17, fontWeight: "700" },

  timerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 },
  timerText: { fontSize: 14, fontWeight: "700", color: "#3B82F6" },

  resendBtn: { alignItems: "center", paddingVertical: 4 },
  resendText: { color: "#64748B", fontSize: 14 },
  resendLink: { color: "#3B82F6", fontWeight: "700" },

  matchRow: {
    flexDirection: "row", alignItems: "center",
    borderWidth: 1, borderRadius: 10, padding: 8, marginBottom: 8,
  },
});
