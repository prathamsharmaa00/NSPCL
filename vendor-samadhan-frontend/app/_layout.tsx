import { Stack } from "expo-router";
import React from "react";

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      {/* <Stack.Screen name="(tabs)" /> */}
      {/* <Stack.Screen name="onboarding" /> */}
      <Stack.Screen name="step1" />

      <Stack.Screen name="step2" />
      <Stack.Screen name="step3" />
      <Stack.Screen name="admin-login" />
      <Stack.Screen name="+not-found" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="register" />
      <Stack.Screen name="home_screen" />
    </Stack>
  );
}
