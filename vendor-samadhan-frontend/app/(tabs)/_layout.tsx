// import { Stack } from 'expo-router';

// export default function OnboardingLayout() {
//     return (
//         <Stack
//             screenOptions={{
//                 headerShown: false,
//                 animation: 'slide_from_right',
//             }}
//         >
//             <Stack.Screen name="step1" />
//             <Stack.Screen name="step2" />
//             <Stack.Screen name="step3" />
//         </Stack>
//     );
// }
// File: app/(tabs)/_layout.tsx
import { Tabs } from "expo-router";
import React from "react";

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      {/* This "index" refers to app/(tabs)/index.tsx.
         We are just setting up a basic Tab layout here 
         so the error goes away.
      */}
      <Tabs.Screen name="index" options={{ title: "Home" }} />
    </Tabs>
  );
}
