import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { useNavigation } from '@react-navigation/native';
import apiClient from '../../api/client';
import { globalStyles, colors } from './b2bStyles';

export default function EditB2BBusinessScreen({ route }: any) {
  const { business } = route.params;
  const navigation = useNavigation<any>();
  
  const [name, setName] = useState(business?.name || '');
  const [category, setCategory] = useState(business?.category || '');
  const [location, setLocation] = useState(business?.location || '');
  const [email, setEmail] = useState(business?.email || '');
  const [phone, setPhone] = useState(business?.phone || '');
  const [description, setDescription] = useState(business?.description || '');
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    if (!name || !category || !location || !email) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    
    setLoading(true);
    try {
      await apiClient.put(`/b2b/${business.id}`, {
        name,
        category,
        location,
        email,
        phone,
        description
      });
      Alert.alert('Success', 'Business updated successfully', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (error) {
      console.error('Update failed', error);
      Alert.alert('Error', 'Failed to update business details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.container}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 15 }}>
          <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
        </TouchableOpacity>
        <Text style={globalStyles.heading}>Edit Business</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View style={globalStyles.card}>
          <Text style={globalStyles.heading2}>Business Details</Text>
          
          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Business Name *</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. Acme Corp"
            value={name}
            onChangeText={setName}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Category *</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. Manufacturing"
            value={category}
            onChangeText={setCategory}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Location *</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. Mumbai, MH"
            value={location}
            onChangeText={setLocation}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Contact Email *</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. hello@acme.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Contact Phone</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. +91 98765 43210"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Description</Text>
          <TextInput
            style={[globalStyles.input, { height: 100, textAlignVertical: 'top' }]}
            placeholder="Tell us about your business..."
            multiline
            value={description}
            onChangeText={setDescription}
          />

          <TouchableOpacity 
            style={[globalStyles.btnPrimary, { marginTop: 25 }]}
            onPress={handleUpdate}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={globalStyles.btnPrimaryText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
