// navigation/AuthStack.js (example)
import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import StartScreen from "../screens/StartScreen";
import UserLoginScreen from "../screens/UserLoginScreen";
import UserSignupScreen from "../screens/UserSignupScreen";

const Stack = createNativeStackNavigator();

export default function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Start" component={StartScreen} />
      <Stack.Screen name="UserLogin" component={UserLoginScreen} />
      <Stack.Screen name="UserSignup" component={UserSignupScreen} />
    </Stack.Navigator>
  );
}
