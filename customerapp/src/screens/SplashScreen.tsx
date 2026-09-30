import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, Modal, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { TRANSLATIONS } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';

export const SplashScreen: React.FC<RootStackScreenProps<'Splash'>> = ({ navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();
  const { language, setLanguage, isLanguageSelected, setIsLanguageSelected, checkAuth, isAuthenticated, isAuthLoading } = useStore(
    useShallow((state) => ({
      language: state.language,
      setLanguage: state.setLanguage,
      isLanguageSelected: state.isLanguageSelected,
      setIsLanguageSelected: state.setIsLanguageSelected,
      checkAuth: state.checkAuth,
      isAuthenticated: state.isAuthenticated,
      isAuthLoading: state.isAuthLoading,
    }))
  );
  const [modalVisible, setModalVisible] = React.useState(false);

  React.useEffect(() => {
    checkAuth();
  }, []);

  React.useEffect(() => {
    if (!isAuthLoading && !isAuthenticated && !isLanguageSelected) {
      setModalVisible(true);
    } else if (isLanguageSelected) {
      setModalVisible(false);
    }
  }, [isAuthLoading, isAuthenticated, isLanguageSelected]);

  React.useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      navigation.replace('Main', { screen: 'HomeTab' });
    }
  }, [isAuthLoading, isAuthenticated, navigation]);

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  // Returning, already-logged-in users hit this screen for a moment while
  // checkAuth() resolves (it calls /auth/me over the network, so this isn't
  // instant) before the redirect effect above sends them to Home. Show just
  // the logo instead of the full Welcome layout (illustration, slogan,
  // language button) so that window isn't mistaken for a real screen.
  if (isAuthLoading || isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center">
        <StatusBar style="dark" />
        <Image
          source={require('../../assets/n2pics/logo-full-color.png')}
          style={{ width: 176, height: 176, borderRadius: 24 }}
          resizeMode="contain"
        />
      </SafeAreaView>
    );
  }

  const languages = [
    { code: 'en' as const, label: 'English', subLabel: 'English' },
    { code: 'te' as const, label: 'తెలుగు', subLabel: 'Telugu' },
    { code: 'hi' as const, label: 'हिंदी', subLabel: 'Hindi' },
    { code: 'ta' as const, label: 'தமிழ்', subLabel: 'Tamil' },
    { code: 'ml' as const, label: 'മലയാളം', subLabel: 'Malayalam' },
    { code: 'kn' as const, label: 'ಕನ್ನಡ', subLabel: 'Kannada' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      {/* ScrollView instead of a fixed justify-between layout — on shorter
          screens/tablets the illustration + both buttons didn't all fit,
          so the Login/Signup button (the second, outline one) was getting
          clipped or squeezed off the bottom of the visible screen with no
          way to reach it. Scrolling guarantees it's always reachable, while
          flexGrow + justify-between keeps the same spaced-out look on
          screens where everything already fits. */}
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 32 }}
        showsVerticalScrollIndicator={false}
      >
      {/* Header utility bar (Language button) */}
      <View className="flex-row justify-end w-full px-2">
        <TouchableOpacity 
          onPress={() => setModalVisible(true)}
          className="flex-row items-center bg-slate-100/85 px-3 py-1.5 rounded-full border border-slate-200/50"
        >
          <Text className="text-slate-600 font-extrabold text-[10px] uppercase">
            {language}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Header section */}
      <View className="items-center mt-4">
        <Image
          source={require('../../assets/n2pics/logo-full-color.png')}
          style={{ width: 176, height: 176, borderRadius: 24 }}
          resizeMode="contain"
        />
        <Text className="text-slate-500 font-medium text-base -mt-2 text-center">
          {t.slogan}
        </Text>
      </View>

      {/* Illustration Area — Welcome image */}
      <View className="items-center justify-center my-6" style={[styles.illustrationContainer, { width: isTablet ? layout.maxContentWidth : '100%', alignSelf: 'center', height: Math.min(380, (isTablet ? layout.maxContentWidth : screenWidth) * 0.8) }]}>
        <Image
          source={require('../../assets/1.jpeg')}
          style={{ width: '100%', height: '100%', resizeMode: 'cover', borderRadius: 28, overflow: 'hidden' }}
        />
      </View>

      {/* Action Buttons Section — explicit insets.bottom on top of the
          SafeAreaView's own bottom inset, since the Login/Signup button
          here was still rendering under the gesture bar on some devices.
          Math.max(insets.bottom, 20): on some Android devices/OS versions,
          react-native-safe-area-context reports insets.bottom as 0 (or
          too small) for the gesture-nav area even though it's still there
          on screen — plain `16 + insets.bottom` degrades to just 16px on
          those devices, not enough clearance, so this floors it at the
          same 20px minimum already used elsewhere in the app
          (DeliveryFlowScreen.tsx) for the same reason. */}
      <View className="w-full" style={{ minHeight: 120, justifyContent: 'flex-end', marginBottom: 16 + Math.max(insets.bottom, 20) }}>
        {!(isAuthLoading || isAuthenticated) && (
          <View className="w-full space-y-4">
            {/* Get Started Button */}
            <TouchableOpacity 
              className="w-full bg-primary-brand py-4 rounded-xl items-center shadow-md active:bg-primary-700"
              style={styles.primaryBtn}
              onPress={() => navigation.navigate('Onboarding')}
            >
              <Text className="text-white font-bold text-lg">{t.get_started}</Text>
            </TouchableOpacity>

            {/* Login / Signup Outline Button */}
            <TouchableOpacity 
              className="w-full bg-slate-50 border border-slate-200 py-4 rounded-xl items-center active:bg-slate-100"
              onPress={() => navigation.navigate('Login')}
            >
              <Text className="text-slate-700 font-semibold text-base">{t.login_signup}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
      </ScrollView>

      {/* Language Selection Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => {
          if (isLanguageSelected) setModalVisible(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View className="items-center mb-4">
              <Text className="text-xl font-extrabold text-slate-800 text-center">
                {t.select_language}
              </Text>
              <Text className="text-xs font-bold text-slate-500 text-center mt-1.5 px-4 leading-5">
                {t.choose_language}
              </Text>
            </View>

            <View className="my-2">
              {languages.map((lang) => {
                const isSelected = language === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    onPress={() => {
                      setLanguage(lang.code);
                      setIsLanguageSelected(true);
                      setModalVisible(false);
                    }}
                    className={`flex-row items-center justify-between p-3.5 rounded-2xl border mb-2.5 ${
                      isSelected
                        ? 'border-[#083281] bg-primary-50/50'
                        : 'border-slate-100 bg-white'
                    }`}
                  >
                    <View className="flex-row items-center">
                      <View 
                        className={`w-8 h-8 rounded-full justify-center items-center mr-3 ${
                          isSelected ? 'bg-primary-brand' : 'bg-slate-100'
                        }`}
                      >
                        <Text className={`font-bold text-xs ${isSelected ? 'text-white' : 'text-slate-500'}`}>
                          {lang.code.toUpperCase()}
                        </Text>
                      </View>
                      <View>
                        <Text className={`font-bold text-sm ${isSelected ? 'text-primary-brand' : 'text-slate-800'}`}>
                          {lang.label}
                        </Text>
                        <Text className="text-[10px] text-slate-400">
                          {lang.subLabel}
                        </Text>
                      </View>
                    </View>
                    {isSelected && (
                      <View className="w-5 h-5 bg-primary-brand rounded-full justify-center items-center">
                        <LucideIcon name="Check" size={11} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  illustrationContainer: {
    width: '100%',
  },
  primaryBtn: {
    backgroundColor: '#063970',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 20,
    width: '100%',
    maxWidth: 320,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
});

export default SplashScreen;
