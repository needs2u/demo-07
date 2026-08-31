import '../global.css';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LogBox, Text, TextInput } from 'react-native';

LogBox.ignoreLogs([
  'ProgressBarAndroid has been extracted',
  'SafeAreaView has been deprecated',
  'Clipboard has been extracted',
  'PushNotificationIOS has been extracted',
]);

// Apply Montserrat as the default font for every Text/TextInput in the app.
Text.defaultProps = Text.defaultProps || {};
Text.defaultProps.style = [{ fontFamily: 'Montserrat_400Regular' }, Text.defaultProps.style];
TextInput.defaultProps = TextInput.defaultProps || {};
TextInput.defaultProps.style = [{ fontFamily: 'Montserrat_400Regular' }, TextInput.defaultProps.style];

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ...Ionicons.font,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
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
