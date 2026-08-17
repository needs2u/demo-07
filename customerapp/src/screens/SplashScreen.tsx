import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, Animated, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useStore } from '../store/useStore';
import { TRANSLATIONS } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';

// Reusable Animated Floating Wrapper Component
const FloatingIcon: React.FC<{
  delay: number;
  duration?: number;
  style: any;
  className?: string;
  children: React.ReactNode;
}> = ({ delay, duration = 2000, style, className, children }) => {
  const animatedValue = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    const startAnimation = () => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(animatedValue, {
            toValue: 1,
            duration: duration,
            useNativeDriver: true,
          }),
          Animated.timing(animatedValue, {
            toValue: 0,
            duration: duration,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };

    const timeout = setTimeout(startAnimation, delay);
    return () => clearTimeout(timeout);
  }, [animatedValue, delay, duration]);

  const translateY = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10], // floating distance
  });

  return (
    <Animated.View
      style={[
        style,
        {
          transform: [{ translateY }],
        },
      ]}
      className={className}
    >
      {children}
    </Animated.View>
  );
};

export const SplashScreen: React.FC<RootStackScreenProps<'Splash'>> = ({ navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const { language, setLanguage, isLanguageSelected, setIsLanguageSelected, checkAuth, isAuthenticated, isAuthLoading } = useStore();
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

  const languages = [
    { code: 'en' as const, label: 'English', subLabel: 'English' },
    { code: 'te' as const, label: 'తెలుగు', subLabel: 'Telugu' },
    { code: 'hi' as const, label: 'हिंदी', subLabel: 'Hindi' },
    { code: 'ta' as const, label: 'தமிழ்', subLabel: 'Tamil' },
    { code: 'ml' as const, label: 'മലയാളം', subLabel: 'Malayalam' },
    { code: 'kn' as const, label: 'ಕನ್ನಡ', subLabel: 'Kannada' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-white justify-between px-6 py-8">
      <StatusBar style="dark" />
      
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
        <Text className="text-4xl font-extrabold text-primary-brand tracking-tight">
          Needs<Text className="-[#2CA01C]">2</Text><Text className="-[#083281]">U</Text>
        </Text>
        <Text className="text-slate-500 font-medium text-base mt-2 text-center">
          {t.slogan}
        </Text>
      </View>

      {/* Illustration Area */}
      <View className="items-center justify-center my-6 relative" style={[styles.illustrationContainer, { height: Math.min(380, screenWidth * 0.8) }]}>
        {/* Abstract Skyline Backdrop */}
        {/* <View className="absolute bottom-0 w-full h-40 bg-slate-50 rounded-3xl flex-row items-end justify-around px-4 pb-2 opacity-80">
          <View className="w-10 h-28 bg-slate-200 rounded-t-lg" />
          <View className="w-12 h-36 bg-slate-100 rounded-t-lg" />
          <View className="w-8 h-20 bg-slate-200 rounded-t-lg" />
          <View className="w-14 h-32 bg-slate-100 rounded-t-lg" />
          <View className="w-10 h-24 bg-slate-200 rounded-t-lg" />
        </View> */}

        {/* Floating Icons representing services */}
        <FloatingIcon 
          delay={0}
          duration={2200}
          style={{ width: 72, height: 72, borderRadius: 36, position: 'absolute', top: 10, left: 24 }} 
          className="bg-primary-50 shadow-sm justify-center items-center overflow-hidden"
        >
          <Image 
            source={require('../../assets/n2pics/utensilscleaning.png')} 
            style={{ width: 72, height: 72, borderRadius: 36, resizeMode: 'cover' }} 
          />
        </FloatingIcon>
        <FloatingIcon 
          delay={400}
          duration={2500}
          style={{ width: 72, height: 72, borderRadius: 36, position: 'absolute', top: 76, alignSelf: 'center' }} 
          className="bg-indigo-55 shadow-sm justify-center items-center overflow-hidden"
        >
          <Image 
            source={require('../../assets/n2pics/bike.png')} 
            style={{ width: 72, height: 72, borderRadius: 36, resizeMode: 'cover' }} 
          />
        </FloatingIcon>
        <FloatingIcon 
          delay={800}
          duration={2000}
          style={{ width: 72, height: 72, borderRadius: 36, position: 'absolute', top: 15, right: 24 }} 
          className="bg-[#eaf5e8] shadow-sm justify-center items-center overflow-hidden"
        >
          <Image 
            source={require('../../assets/n2pics/homecleaning.png')} 
            style={{ width: 72, height: 72, borderRadius: 36, resizeMode: 'cover' }} 
          />
        </FloatingIcon>
        <FloatingIcon 
          delay={1200}
          duration={2700}
          style={{ width: 72, height: 72, borderRadius: 36, position: 'absolute', top: 120, left: 10 }} 
          className="bg-primary-50 shadow-sm justify-center items-center overflow-hidden"
        >
          <Image 
            source={require('../../assets/n2pics/plumber.png')} 
            style={{ width: 72, height: 72, borderRadius: 36, resizeMode: 'cover' }} 
          />
        </FloatingIcon>
        <FloatingIcon 
          delay={1600}
          duration={2400}
          style={{ width: 72, height: 72, borderRadius: 36, position: 'absolute', top: 124, right: 10 }} 
          className="bg-pink-50 shadow-sm justify-center items-center overflow-hidden"
        >
          <Image 
            source={require('../../assets/n2pics/ironing.png')} 
            style={{ width: 72, height: 72, borderRadius: 36, resizeMode: 'cover' }} 
          />
        </FloatingIcon>

        {/* Main worker silhouettes / characters simulated with modern iconography */}
        <View 
          style={{ position: 'absolute', bottom: -36, left: 0, right: 0 }} 
          className="flex-row items-end justify-center space-x-6 z-10"
        >
          {/* Worker 1: Delivery Partner */}
          <View className="items-center">
            <View 
              style={{ width: 140, height: 140, borderRadius: 70 }} 
              className="bg-primary-brand shadow-lg overflow-hidden justify-center items-center"
            >
              <Image 
                source={require('../../assets/n2pics/delivery.png')} 
                style={{ width: 140, height: 140, borderRadius: 70, resizeMode: 'cover' }} 
              />
            </View>
            <View className="-[#083281] px-3 py-1 rounded-full mt-2">
              <Text className="text-white text-xs font-bold">{t.delivery}</Text>
            </View>
          </View>
          
          {/* Worker 2: Household Helper */}
          <View className="items-center">
            <View 
              style={{ width: 140, height: 140, borderRadius: 70 }} 
              className="bg-amber-500 shadow-lg overflow-hidden justify-center items-center"
            >
              <Image 
                source={require('../../assets/n2pics/householdhelper.png')} 
                style={{ width: 140, height: 140, borderRadius: 70, resizeMode: 'cover' }} 
              />
            </View>
            <View className="bg-amber-600 px-3 py-1 rounded-full mt-2">
              <Text className="text-white text-xs font-bold">{t.services}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Action Buttons Section */}
      <View className="w-full mb-4" style={{ minHeight: 120, justifyContent: 'flex-end' }}>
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
                        ? '-[#083281] bg-primary-50/50' 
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
