import React from 'react';
import { Slot } from 'expo-router';

export default function TabLayout() {
  return <Slot />;
}

// import { Tabs } from 'expo-router';
// import { Ionicons } from '@expo/vector-icons';
// import { View } from 'react-native';
// 
// export default function TabLayout() {
//   return (
//     <Tabs
//       screenOptions={{
//         headerShown: false,
//         tabBarActiveTintColor: '#5B3DF5',
//         tabBarInactiveTintColor: '#9CA3AF',
//         tabBarStyle: {
//           backgroundColor: '#FFFFFF',
//           borderTopWidth: 0,
//           elevation: 20,
//           shadowColor: '#5B3DF5',
//           shadowOffset: { width: 0, height: -4 },
//           shadowOpacity: 0.08,
//           shadowRadius: 16,
//           height: 70,
//           paddingBottom: 10,
//           paddingTop: 8,
//         },
//         tabBarLabelStyle: {
//           fontSize: 11,
//           fontWeight: '600',
//         },
//         tabBarIconStyle: {
//           width: 54,
//           height: 32,
//           marginBottom: 4,
//         },
//       }}
//     >
//       <Tabs.Screen
//         name="home"
//         options={{
//           title: 'Home',
//           tabBarIcon: ({ color, focused }) => (
//             <View
//               style={{ alignItems: 'center', justifyContent: 'center' }}
//               className={`${focused ? 'bg-primary/10' : ''} rounded-xl px-3 py-1.5`}
//             >
//               <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color} />
//             </View>
//           ),
//         }}
//       />
//       <Tabs.Screen
//         name="saved"
//         options={{
//           title: 'Saved',
//           tabBarIcon: ({ color, focused }) => (
//             <View
//               style={{ alignItems: 'center', justifyContent: 'center' }}
//               className={`${focused ? 'bg-primary/10' : ''} rounded-xl px-3 py-1.5`}
//             >
//               <Ionicons name={focused ? 'heart' : 'heart-outline'} size={22} color={color} />
//             </View>
//           ),
//         }}
//       />
//       <Tabs.Screen
//         name="chats"
//         options={{
//           title: 'Chats',
//           tabBarIcon: ({ color, focused }) => (
//             <View
//               style={{ alignItems: 'center', justifyContent: 'center' }}
//               className={`${focused ? 'bg-primary/10' : ''} rounded-xl px-3 py-1.5`}
//             >
//               <Ionicons name={focused ? 'chatbubbles' : 'chatbubbles-outline'} size={22} color={color} />
//             </View>
//           ),
//         }}
//       />
//       <Tabs.Screen
//         name="profile"
//         options={{
//           title: 'Profile',
//           tabBarIcon: ({ color, focused }) => (
//             <View
//               style={{ alignItems: 'center', justifyContent: 'center' }}
//               className={`${focused ? 'bg-primary/10' : ''} rounded-xl px-3 py-1.5`}
//             >
//               <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />
//             </View>
//           ),
//         }}
//       />
//     </Tabs>
//   );
// }
