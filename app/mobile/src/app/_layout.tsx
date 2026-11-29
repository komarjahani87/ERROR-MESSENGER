import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider } from '@/lib/i18n';
import { View } from 'react-native';
import { palette } from '@/theme/tokens';

export default function RootLayout() {
  return (
    <I18nProvider>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: palette.bg }}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: palette.bg },
            }}
          />
        </View>
      </SafeAreaProvider>
    </I18nProvider>
  );
}
