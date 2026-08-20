import React from 'react';
import { View, Text, Image, TouchableOpacity, Linking } from 'react-native';
import { LucideIcon } from '../../../components/LucideIcon';

export default function OwnerCard({ owner }) {
  const handleCall = () => {
    Linking.openURL(`tel:${owner.phone}`);
  };

  const handleWhatsApp = () => {
    const phone = owner.phone.replace(/[^0-9]/g, '');
    Linking.openURL(`whatsapp://send?phone=${phone}`);
  };

  return (
    <View
      className="bg-white rounded-2xl p-4 mx-5 mb-5"
      style={{
        shadowColor: '#083281',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <Text className="text-base font-bold text-text-primary mb-3">Owner Details</Text>
      <View className="flex-row items-center mb-4">
        <Image
          source={{ uri: owner.image }}
          className="w-14 h-14 rounded-full"
        />
        <View className="ml-3 flex-1">
          <Text className="text-base font-bold text-text-primary">{owner.name}</Text>
          <Text className="text-sm text-text-secondary">{owner.phone}</Text>
        </View>
        <View className="bg-primary/10 px-2.5 py-1 rounded-lg">
          <Text className="text-xs font-bold text-primary">Owner</Text>
        </View>
      </View>

      <View className="flex-row gap-3">
        <TouchableOpacity
          onPress={handleCall}
          activeOpacity={0.8}
          className="flex-1 bg-primary py-3.5 rounded-xl flex-row items-center justify-center"
        >
          <LucideIcon name="Phone" size={18} color="#FFFFFF" />
          <Text className="text-white font-bold text-sm ml-2">Call Owner</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleWhatsApp}
          activeOpacity={0.8}
          className="flex-1 bg-success py-3.5 rounded-xl flex-row items-center justify-center"
        >
          <LucideIcon name="MessageCircle" size={18} color="#FFFFFF" />
          <Text className="text-white font-bold text-sm ml-2">WhatsApp</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        className="bg-primary-light py-3.5 rounded-xl flex-row items-center justify-center mt-3"
      >
        <LucideIcon name="Mail" size={18} color="#083281" />
        <Text className="text-primary font-bold text-sm ml-2">Send Inquiry</Text>
      </TouchableOpacity>
    </View>
  );
}
