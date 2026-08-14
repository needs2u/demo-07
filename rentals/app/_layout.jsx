import '../global.css';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';

LogBox.ignoreLogs([
  'ProgressBarAndroid has been extracted',
  'SafeAreaView has been deprecated',
  'Clipboard has been extracted',
  'PushNotificationIOS has been extracted',
]);

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ...Ionicons.font,
  });

  if (!loaded && !error) {
    return null;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: '#FFFFFF' },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="listing"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="property/[id]"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="post"
          options={{ animation: 'slide_from_bottom' }}
        />
      </Stack>
    </>
  );
}
