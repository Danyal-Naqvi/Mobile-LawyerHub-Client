// screens/StartScreen.js
import React, { useEffect, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigation } from "@react-navigation/native";

const { width } = Dimensions.get("window");

export default function StartScreen() {
  const { isDark, toggle, anim, colors } = useContext(ThemeContext);
  const navigation = useNavigation();

  // In case anim isn't available for some reason, use a fallback Animated.Value.
  // But ThemeContext should provide anim.
  const localAnim = anim ?? new Animated.Value(isDark ? 1 : 0);

  useEffect(() => {
    // keep localAnim in sync if ThemeContext didn't animate it already
    if (!anim) {
      Animated.timing(localAnim, {
        toValue: isDark ? 1 : 0,
        duration: 420,
        useNativeDriver: false,
      }).start();
    }
  }, [isDark, anim, localAnim]);

  // cross-fade opacities
  const darkOpacity = localAnim;
  const lightOpacity = localAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  // knob translate animation (left -> right)
  const knobTranslate = localAnim.interpolate({ inputRange: [0, 1], outputRange: [2, 38] });

  const handleUser = () => navigation.navigate("UserLogin");
  const handleLawyer = () => {
    // prefer AdminLogin if available; otherwise fallback to alert
    try {
      navigation.navigate("AdminLogin");
    } catch (e) {
      Alert.alert("Navigate", "Please implement AdminLogin route.");
    }
  };

  // accessible colors from ThemeContext
  const textColor = colors?.text ?? (isDark ? "#e6eef6" : "#0f1724");
  const mutedText = colors?.muted ?? (isDark ? "rgba(230,238,246,0.9)" : "rgba(15,23,36,0.7)");
  const cardBg = colors?.card ?? (isDark ? "rgba(255,255,255,0.02)" : "#ffffff");
  const cardBorder = colors?.border ?? (isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,36,0.06)");
  const cardLeftBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const accent = colors?.accent ?? (isDark ? "#6EE7B7" : "#2563EB");

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors?.background ?? (isDark ? "#071019" : "#FFF") }]}>
      {/* Light gradient */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: lightOpacity }]}>
        <LinearGradient
          colors={["#FFDEE9", "#B5FFFC"]}
          start={[0, 0]}
          end={[1, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Dark gradient */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: darkOpacity }]}>
        <LinearGradient
          colors={["#0f2027", "#203a43", "#2c5364"]}
          start={[0, 0]}
          end={[1, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Blobs (animated) */}
      <Animated.View
        style={[
          styles.blob,
          styles.blobOne,
          {
            transform: [
              {
                translateY: localAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -30],
                }),
              },
            ],
            opacity: localAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0.5] }),
          },
        ]}
      />
      <Animated.View
        style={[
          styles.blob,
          styles.blobTwo,
          {
            transform: [
              {
                translateX: localAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -20],
                }),
              },
            ],
            opacity: localAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0.4] }),
          },
        ]}
      />

      {/* Top row: title + theme toggle */}
      <View style={styles.topRow}>
        <Text style={[styles.title, { color: textColor }]}>AI Lawyers Hub</Text>

        <View style={styles.switchWrap}>
          <Text style={[styles.switchLabel, { color: mutedText }]}>{isDark ? "Dark" : "Light"}</Text>

          <TouchableOpacity activeOpacity={0.9} onPress={toggle} style={styles.switchTouchable}>
            <Animated.View style={[styles.switchTrack, { backgroundColor: isDark ? "#344055" : "#e6e9ef" }]}>
              <Animated.View
                style={[
                  styles.knob,
                  {
                    transform: [{ translateX: knobTranslate }],
                    backgroundColor: isDark ? "#243043" : "#fff",
                  },
                ]}
              >
                <Ionicons name={isDark ? "moon" : "sunny"} size={18} color={isDark ? "#fff" : "#FFb86b"} />
              </Animated.View>
            </Animated.View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Greeting */}
      <View style={styles.center}>
        <Text style={[styles.greeting, { color: textColor }]}>Welcome</Text>
        <Text style={[styles.subtitle, { color: mutedText }]}>Choose how you want to continue</Text>
      </View>

      {/* Cards */}
      <View style={styles.buttons}>
        <TouchableOpacity
          style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}
          activeOpacity={0.88}
          onPress={handleLawyer}
          android_ripple={{ color: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.04)" }}
        >
          <View style={[styles.accentBar, { backgroundColor: accent }]} />

          <View style={[styles.cardLeft, { backgroundColor: cardLeftBg }]}>
            <Ionicons name="briefcase" size={24} color={isDark ? "#fff" : "#111"} />
          </View>

          <View style={styles.cardRight}>
            <Text style={[styles.cardTitle, { color: textColor }]}>Login as Lawyer</Text>
            <Text style={[styles.cardText, { color: mutedText }]}>
              Manage clients · Answer queries · Appointments
            </Text>
          </View>

          <View style={styles.metaWrap}>
            <Text style={[styles.metaText, { color: mutedText }]}>Pro</Text>
            <Ionicons name="chevron-forward" size={20} color={mutedText} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, { marginTop: 14, backgroundColor: cardBg, borderColor: cardBorder }]}
          activeOpacity={0.88}
          onPress={handleUser}
          android_ripple={{ color: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.04)" }}
        >
          <View style={[styles.accentBar, { backgroundColor: isDark ? "#F59E0B" : "#10B981" }]} />

          <View style={[styles.cardLeft, { backgroundColor: "rgba(0,0,0,0.06)" }]}>
            <Ionicons name="person-circle" size={24} color={isDark ? "#fff" : "#111"} />
          </View>

          <View style={styles.cardRight}>
            <Text style={[styles.cardTitle, { color: textColor }]}>Login as User</Text>
            <Text style={[styles.cardText, { color: mutedText }]}>Ask legal questions · Book appointments</Text>
          </View>

          <View style={styles.metaWrap}>
            <Text style={[styles.metaText, { color: mutedText }]}>Free</Text>
            <Ionicons name="chevron-forward" size={20} color={mutedText} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: mutedText }]}>Secure · Private · AI assisted</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    paddingHorizontal: 20,
  },
  topRow: {
    marginTop: Platform.OS === "ios" ? 28 : 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 26, fontWeight: "800" },
  switchWrap: { alignItems: "flex-end" },
  switchLabel: { fontSize: 12, marginBottom: 6, opacity: 0.95 },
  switchTouchable: {},
  switchTrack: { width: 70, height: 36, borderRadius: 20, padding: 4, justifyContent: "center" },
  knob: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },

  center: { marginTop: 40, alignItems: "flex-start" },
  greeting: { fontSize: 38, fontWeight: "800" },
  subtitle: { marginTop: 8, fontSize: 16, opacity: 0.95 },

  buttons: { marginTop: 36 },

  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  accentBar: { width: 6, height: 56, borderRadius: 4, marginRight: 12, alignSelf: "center" },
  cardLeft: {
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardRight: { flex: 1, justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  cardText: { marginTop: 4, fontSize: 13 },

  metaWrap: { marginLeft: 12, alignItems: "center", justifyContent: "center", flexDirection: "row" },
  metaText: { fontSize: 12, fontWeight: "700", marginRight: 6 },

  footer: { position: "absolute", bottom: 28, left: 20, right: 20, alignItems: "center" },
  footerText: { fontSize: 12, opacity: 0.95 },

  // blobs
  blob: { position: "absolute", width: 220, height: 220, borderRadius: 110, opacity: 0.6 },
  blobOne: { backgroundColor: "rgba(255, 200, 150, 0.35)", top: -30, right: -40 },
  blobTwo: { backgroundColor: "rgba(150, 200, 255, 0.25)", bottom: -60, left: -50 },
});
