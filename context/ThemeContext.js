// context/ThemeContext.js
import React, { createContext, useEffect, useRef, useState } from "react";
import { Animated } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const ThemeContext = createContext({
  isDark: false,
  toggle: () => {},
  anim: new Animated.Value(0),
  colors: {},
});

const THEME_KEY = "app:isDark";

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const [ready, setReady] = useState(false);

  // palettes (centralized)
  const light = {
    background: "#FFFFFF",
    page: "#F8FAFC",
    surface: "#FFFFFF",
    card: "#FFFFFF",
    text: "#0F1724",
    muted: "rgba(15,23,36,0.65)",
    border: "rgba(15,23,36,0.06)",
    accent: "#2563EB",
    primary: "#2563EB",
  };

  const dark = {
    background: "#071019",
    page: "#071019",
    surface: "rgba(255,255,255,0.02)",
    card: "rgba(255,255,255,0.03)",
    text: "#E6EEF6",
    muted: "rgba(230,238,246,0.8)",
    border: "rgba(255,255,255,0.06)",
    accent: "#6EE7B7",
    primary: "#6EE7B7",
  };

  const colors = isDark ? dark : light;

  // read persisted preference on mount
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(THEME_KEY);
        // Accept 'true' (string), true (boolean), '1' etc.
        const persisted = raw === "true" || raw === "1" || raw === true;
        setIsDark(Boolean(persisted));
        anim.setValue(persisted ? 1 : 0);
      } catch (e) {
        console.warn("Theme: failed to read preference", e);
      } finally {
        setReady(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // toggle theme (animates and persists)
  const toggle = async () => {
    const next = !isDark;
    setIsDark(next);
    try {
      await AsyncStorage.setItem(THEME_KEY, next ? "true" : "false");
    } catch (e) {
      console.warn("Theme: failed to persist preference", e);
    }
    Animated.timing(anim, {
      toValue: next ? 1 : 0,
      duration: 420,
      useNativeDriver: false, // colors cannot use native driver
    }).start();
  };

  // While reading stored preference we still render children to avoid blank app,
  // theme will apply right after ready. If you prefer, you can return null/loader until ready.
  return (
    <ThemeContext.Provider value={{ isDark, toggle, anim, colors }}>
      {children}
    </ThemeContext.Provider>
  );
}
