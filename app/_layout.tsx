import { useFonts } from 'expo-font';
import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { SidebarProvider } from '@/src/context/SidebarContext';
import { ThemeProvider, useAppTheme } from '@/src/context/ThemeContext';
import { AppSidebarShell, BackNavButton, SidebarToggleButton } from '@/src/components/AppSidebar';
import { LoadingState } from '@/src/components/UI';
import { canAccessRoute, isAccountApproved } from '@/src/utils/permissions';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <ThemeProvider>
      <AuthProvider>
        <SidebarProvider>
          <RootNavigator />
        </SidebarProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { user, authLoading } = useAuth();
  const { isDark, theme } = useAppTheme();
  const segments = useSegments();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (authLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    const approvedSession = Boolean(user && isAccountApproved(user));

    if (!approvedSession && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (approvedSession && inAuthGroup) {
      router.replace('/(tabs)');
    } else if (approvedSession && !inAuthGroup && !canAccessRoute(user, pathname)) {
      router.replace('/(tabs)');
    }
  }, [user, authLoading, segments, pathname, router]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppSidebarShell>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: theme.surface },
            headerTintColor: theme.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: theme.bg },
            headerLeft: () => <BackNavButton color={theme.text} />,
            headerRight: () => <SidebarToggleButton color={theme.text} />,
          }}
        >
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="customer/[id]" options={{ title: 'Lead 360°' }} />
          <Stack.Screen name="lead/[id]" options={{ title: 'Lead Pipeline Detail' }} />
          <Stack.Screen name="calls" options={{ title: 'Call History & Dialer' }} />
          <Stack.Screen name="eod" options={{ title: 'End of Day (EOD) Sheet' }} />
          <Stack.Screen name="meetings" options={{ title: 'Meetings & Events' }} />
          <Stack.Screen name="notes" options={{ title: 'Notes' }} />
          <Stack.Screen name="applications" options={{ title: 'Applications & Docs' }} />
          <Stack.Screen name="application/[id]" options={{ title: 'Application Documents' }} />
          <Stack.Screen name="admin-users" options={{ title: 'Team & Approvals' }} />
          <Stack.Screen name="admin-system" options={{ title: 'Audit & Diagnostics' }} />
          <Stack.Screen name="ai-copilot" options={{ title: 'AI Copilot' }} />
          <Stack.Screen name="rewards" options={{ title: 'Coupons, Referrals & Loyalty' }} />
          <Stack.Screen name="whatsapp" options={{ title: 'WhatsApp Center' }} />
          <Stack.Screen name="emails" options={{ title: 'Emails Center' }} />
          <Stack.Screen name="quick-message" options={{ title: 'Quick Message' }} />
          <Stack.Screen name="broadcast" options={{ title: 'Broadcast Campaigns' }} />
          <Stack.Screen name="automations" options={{ title: 'Automations' }} />
          <Stack.Screen name="reports" options={{ title: 'Reports & Insights' }} />
          <Stack.Screen name="teams" options={{ title: 'Teams' }} />
          <Stack.Screen name="wallet" options={{ title: 'Wallet & Plans' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="search" options={{ title: 'Global CRM Search' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings & Server' }} />
          <Stack.Screen name="profile" options={{ title: 'My Profile' }} />
        </Stack>
      </AppSidebarShell>
      {authLoading ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg, zIndex: 99 }]}>
          <LoadingState message="Restoring Smart CRM session..." />
        </View>
      ) : null}
    </View>
  );
}
