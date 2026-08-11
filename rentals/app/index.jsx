import React from 'react';
import { View, Text, TouchableOpacity, ImageBackground } from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function Index() {
  return <Redirect href="/home" />;
}

// export default function AuthScreen() {
//   const router = useRouter();
// 
//   const handleContinue = () => {
//     router.replace('/home');
//   };
// 
//   return (
//     <View style={{ flex: 1 }} className="bg-bg">
//       {/* Background Image Area */}
//       <ImageBackground
//         source={{ uri: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200' }}
//         style={{ width: '100%', height: '60%' }}
//         resizeMode="cover"
//       >
//         {/* Soft dark overlay at top */}
//         <View className="absolute inset-0 bg-black/20" />
//       </ImageBackground>
// 
//       {/* Auth Control Card */}
//       <View 
//         style={{ 
//           position: 'absolute', 
//           bottom: 0, 
//           left: 0, 
//           right: 0, 
//           height: '48%', 
//           borderTopLeftRadius: 32, 
//           borderTopRightRadius: 32,
//           shadowColor: '#5B3DF5',
//           shadowOffset: { width: 0, height: -10 },
//           shadowOpacity: 0.12,
//           shadowRadius: 24,
//           elevation: 25,
//         }}
//         className="bg-white px-6 pt-8 pb-10"
//       >
//         <View className="items-center mb-6">
//           <Text className="text-3xl font-extrabold text-text-primary text-center tracking-tight leading-9">
//             Find Your{"\n"}Perfect Space
//           </Text>
//           <Text className="text-sm text-text-secondary text-center mt-2.5 font-medium">
//             Houses, Apartments, Offices and more
//           </Text>
//         </View>
// 
//         {/* Buttons List */}
//         <View className="gap-3">
//           {/* Continue with Mobile */}
//           <TouchableOpacity
//             onPress={handleContinue}
//             activeOpacity={0.8}
//             className="bg-primary py-3.5 rounded-xl flex-row items-center justify-center"
//             style={{ borderRadius: 12 }}
//           >
//             <Ionicons name="call-outline" size={20} color="#FFFFFF" className="mr-2" />
//             <Text className="text-white font-bold text-base ml-2">Continue with Mobile</Text>
//           </TouchableOpacity>
// 
//           {/* Social Logins */}
//           <View className="flex-row gap-3">
//             {/* Google */}
//             <TouchableOpacity
//               onPress={handleContinue}
//               activeOpacity={0.7}
//               className="flex-1 border border-gray-200 py-3 rounded-xl flex-row items-center justify-center bg-white"
//               style={{ borderRadius: 12 }}
//             >
//               <Ionicons name="logo-google" size={18} color="#EA4335" />
//               <Text className="text-text-primary font-bold text-sm ml-2">Google</Text>
//             </TouchableOpacity>
// 
//             {/* Apple */}
//             <TouchableOpacity
//               onPress={handleContinue}
//               activeOpacity={0.7}
//               className="flex-1 border border-gray-200 py-3 rounded-xl flex-row items-center justify-center bg-white"
//               style={{ borderRadius: 12 }}
//             >
//               <Ionicons name="logo-apple" size={18} color="#000000" />
//               <Text className="text-text-primary font-bold text-sm ml-2">Apple</Text>
//             </TouchableOpacity>
//           </View>
// 
//           {/* Skip for Now */}
//           <TouchableOpacity
//             onPress={handleContinue}
//             activeOpacity={0.7}
//             className="py-3 mt-1 items-center justify-center"
//           >
//             <Text className="text-text-secondary font-semibold text-sm">Skip for now</Text>
//           </TouchableOpacity>
//         </View>
//       </View>
//     </View>
//   );
// }
