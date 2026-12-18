import React from 'react';
import { Pressable, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BackNavButton, SidebarToggleButton } from '@/src/components/AppSidebar';
import { AvatarBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useSidebar } from '@/src/context/SidebarContext';
import { useAppTheme } from '@/src/context/ThemeContext';

export default function TabLayout() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const { isDesktop } = useSidebar();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSubtle,
        tabBarStyle: isDesktop
          ? { display: 'none' }
          : {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
              height: 62,
              paddingBottom: 8,
              paddingTop: 6,
            },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        headerStyle: {
          backgroundColor: theme.surface,
        },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        headerLeft: () => <SidebarToggleButton color={theme.text} />,
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: 14 }}>
            <Pressable onPress={() => router.push('/notifications')} hitSlop={10} accessibilityLabel="Notifications">
              <Ionicons name="notifications-outline" size={22} color={theme.text} />
            </Pressable>
            <Pressable onPress={() => router.push('/search')} hitSlop={10} accessibilityLabel="Search">
              <Ionicons name="search" size={22} color={theme.text} />
            </Pressable>
            <Pressable onPress={() => router.push('/profile')} hitSlop={10} accessibilityLabel="Open Profile">
              {user?.name ? (
                <AvatarBadge name={user.name} size={28} />
              ) : (
                <Ionicons name="person-circle-outline" size={26} color={theme.text} />
              )}
            </Pressable>
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'Smart CRM',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={22}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Leads',
          headerTitle: 'All Leads',
          headerLeft: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <BackNavButton color={theme.text} />
              <SidebarToggleButton color={theme.text} />
            </View>
          ),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              size={22}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="leads"
        options={{
          title: 'Pipeline',
          headerTitle: 'Leads & Pipeline',
          headerLeft: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <BackNavButton color={theme.text} />
              <SidebarToggleButton color={theme.text} />
            </View>
          ),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'trending-up' : 'trending-up-outline'}
              size={22}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          headerTitle: 'Follow-Ups & Tasks',
          headerLeft: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <BackNavButton color={theme.text} />
              <SidebarToggleButton color={theme.text} />
            </View>
          ),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'checkbox' : 'checkbox-outline'}
              size={22}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'Workspace',
          headerLeft: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <BackNavButton color={theme.text} />
              <SidebarToggleButton color={theme.text} />
            </View>
          ),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'grid' : 'grid-outline'}
              size={22}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
    </Tabs>
  );
}
