// App.js
import React, { useContext } from "react";
import { StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import UserLoginScreen from "./screens/UserLoginScreen";
import UserSignupScreen from "./screens/UserSignupScreen";
import ForgotPasswordScreen from "./screens/ForgotPasswordScreen";
import HomeScreen from "./screens/HomeScreen";
import ProfileScreen from "./screens/ProfileScreen";
import BooksScreen from "./screens/BooksScreen";
import EditProfileScreen from "./screens/EditProfileScreen";
import ChatScreen from "./screens/ChatScreen";
import LawyersListScreen from "./screens/LawyersListScreen";
import LawyerProfileScreen from "./screens/LawyerProfileScreen";
import BookAppointmentScreen from "./screens/BookAppointmentScreen";
import UserConsultationChatScreen from "./screens/UserConsultationChatScreen";
import UserAppointmentsScreen from "./screens/UserAppointmentsScreen";
import UserChatsListScreen from "./screens/UserChatsListScreen";
import NotificationsScreen from "./screens/NotificationsScreen";
import BookDetailScreen from "./screens/BookDetailScreen";
import CustomTabBar from "./components/CustomTabBar";

import app from "./firebase";
import { ThemeProvider, ThemeContext } from "./context/ThemeContext";
import { usePushNotifications } from "./hooks/usePushNotifications";

const API_ORIGIN = `${process.env.EXPO_PUBLIC_API_ORIGIN || "http://192.168.100.50:4000"}`;

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const { isDark } = useContext(ThemeContext);
  return (
    <Tab.Navigator 
      tabBar={props => <CustomTabBar {...props} isDark={isDark} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="HomeTab" component={HomeScreen} />
      <Tab.Screen name="AIChatTab" component={ChatScreen} />
      <Tab.Screen name="ChatsTab" component={UserChatsListScreen} />
      <Tab.Screen name="BookStoreTab" component={BooksScreen} />
      <Tab.Screen name="AppointmentsTab" component={UserAppointmentsScreen} />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

import { navigationRef } from "./utils/navigationRef";

function RootApp() {
  const { isDark } = useContext(ThemeContext);
  // Re-run endpoint if token refreshed / login status changes
  usePushNotifications(`${API_ORIGIN}/api/auth/push-token`);

  return (
    // set the safe area background to match theme, and choose status bar style
    <SafeAreaView style={[styles.safe, { backgroundColor: isDark ? "#071019" : "#FFFFFF" }]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="UserLogin" component={UserLoginScreen} />
          <Stack.Screen name="UserSignup" component={UserSignupScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          
          <Stack.Screen name="Home" component={MainTabs} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen name="Chat" component={ChatScreen} />
          <Stack.Screen name="Directory" component={LawyersListScreen} />
          <Stack.Screen name="LawyerProfile" component={LawyerProfileScreen} />
          <Stack.Screen name="BookAppointment" component={BookAppointmentScreen} />
          <Stack.Screen name="Consultation" component={UserConsultationChatScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="BookDetail" component={BookDetailScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
});
