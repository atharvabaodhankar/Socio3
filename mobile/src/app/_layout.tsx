import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { Palette } from '@/theme/colors';
import { useAppFonts, FontFamily } from '@/theme/fonts';
import { PrivyProvider } from '@privy-io/expo';
import { ENV } from '@/config/env';
import { AuthProvider } from '@/context/AuthContext';

// Keep the splash screen visible while fonts are loading
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { fontsLoaded, fontError } = useAppFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <PrivyProvider
      appId={ENV.PRIVY_APP_ID}
      clientId={ENV.PRIVY_CLIENT_ID || undefined}
    >
      <AuthProvider>
        <StatusBar style="light" />
        <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: Palette.background,
          },
          headerTintColor: Palette.textPrimary,
          headerTitleStyle: {
            fontFamily: FontFamily.headingBold,
            fontSize: 18,
          },
          headerShadowVisible: false,
          contentStyle: {
            backgroundColor: Palette.background,
          },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="post/[id]"
          options={{
            title: 'Post Details',
            headerBackTitle: 'Back',
          }}
        />
        <Stack.Screen
          name="user/[address]"
          options={{
            title: 'Profile',
            headerBackTitle: 'Back',
          }}
        />
        <Stack.Screen
          name="wallet"
          options={{
            title: 'Wallet & Sparks',
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="design-system"
          options={{
            title: 'Design System Showcase',
            presentation: 'modal',
          }}
        />
      </Stack>
    </AuthProvider>
  </PrivyProvider>
  );
}
