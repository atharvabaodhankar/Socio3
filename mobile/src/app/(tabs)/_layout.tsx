import { Tabs, router } from 'expo-router';
import { TouchableOpacity, StyleSheet, View } from 'react-native';
import { Home, Compass, PlusSquare, Search, User, Wallet } from 'lucide-react-native';
import { Palette } from '@/theme/colors';

export default function TabLayout() {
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
          fontWeight: '700',
        },
        headerShadowVisible: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: Palette.tabActive,
        tabBarInactiveTintColor: Palette.tabInactive,
        tabBarShowLabel: true,
        tabBarLabelStyle: styles.tabBarLabel,
        headerRight: () => (
          <TouchableOpacity
            style={styles.walletButton}
            onPress={() => router.push('/wallet')}
            activeOpacity={0.7}
          >
            <Wallet size={20} color={Palette.textPrimary} />
          </TouchableOpacity>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'Socio3',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          headerTitle: 'Explore Socio3',
          tabBarIcon: ({ color, size }) => <Compass size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="upload"
        options={{
          title: 'Create',
          headerTitle: 'New Post',
          tabBarIcon: ({ color, size }) => <PlusSquare size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          headerTitle: 'Search',
          tabBarIcon: ({ color, size }) => <Search size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerTitle: 'My Profile',
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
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
    height: 60,
    paddingBottom: 8,
    paddingTop: 8,
  },
  tabBarLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  walletButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});

