import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Palette } from '@/theme/colors';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: Palette.background,
          },
          headerTintColor: Palette.textPrimary,
          headerTitleStyle: {
            fontWeight: 'bold',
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
          name="wallet"
          options={{
            title: 'Wallet & Sparks',
            presentation: 'modal',
          }}
        />
      </Stack>
    </>
  );
}
