import { Tabs, router } from 'expo-router';
import { TouchableOpacity, StyleSheet, View, Text, ActivityIndicator } from 'react-native';
import { Home, Compass, PlusSquare, Search, User, Zap, LogIn } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { FontFamily } from '@/theme/fonts';
import { Spacing, Radii } from '@/theme/spacing';

export default function TabLayout() {
  const { isAuthenticated, login, isLoading } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: Palette.background,
          borderBottomWidth: 1,
          borderBottomColor: Palette.borderSubtle,
        },
        headerTintColor: Palette.textPrimary,
        headerTitleStyle: {
          fontFamily: FontFamily.headingBold,
          fontSize: 18,
          letterSpacing: -0.3,
        },
        headerShadowVisible: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: '#ffffff',
        tabBarInactiveTintColor: Palette.tabInactive,
        tabBarShowLabel: true,
        tabBarLabelStyle: styles.tabBarLabel,
        headerRight: () =>
          isAuthenticated ? (
            <TouchableOpacity
              style={styles.sparksPill}
              onPress={() => router.push('/wallet')}
              activeOpacity={0.7}
              accessibilityLabel="View wallet and Sparks"
            >
              <Zap size={14} color={Palette.accentGold} fill={Palette.accentGold} />
              <Text style={styles.sparksPillText}>50</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.loginHeaderBtn}
              onPress={login}
              disabled={isLoading}
              activeOpacity={0.8}
              accessibilityLabel="Sign in with Google"
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#000000" />
              ) : (
                <>
                  <LogIn size={13} color="#000000" strokeWidth={2.5} />
                  <Text style={styles.loginHeaderText}>Sign In</Text>
                </>
              )}
            </TouchableOpacity>
          ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'Socio3',
          tabBarIcon: ({ color, size }) => <Home size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          headerTitle: 'Explore Socio3',
          tabBarIcon: ({ color, size }) => <Compass size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="upload"
        options={{
          title: 'Create',
          headerTitle: 'Create Post',
          tabBarIcon: ({ color, size }) => <PlusSquare size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          headerTitle: 'Search',
          tabBarIcon: ({ color, size }) => <Search size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerTitle: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={22} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Palette.tabBarBackground,
    borderTopWidth: 1,
    borderTopColor: Palette.tabBarBorder,
    height: 62,
    paddingBottom: 8,
    paddingTop: 8,
  },
  tabBarLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    marginTop: 2,
  },
  sparksPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.full,
    marginRight: Spacing.lg,
  },
  sparksPillText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.xs,
  },
  loginHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.full,
    marginRight: Spacing.lg,
    minWidth: 78,
    justifyContent: 'center',
  },
  loginHeaderText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.xs,
    color: '#000000',
  },
});
