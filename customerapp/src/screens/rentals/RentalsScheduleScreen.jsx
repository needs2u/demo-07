import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../store/useStore';
import { getPropertyImage } from './utils/imageUtils';

// 27 slots = 9:00 AM to 10:00 PM in 30-min intervals
const TIME_SLOTS = Array.from({ length: 27 }, (_, i) => {
  const totalMinutes = 9 * 60 + i * 30; // Start at 9:00 AM (540 min), step by 30
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const period = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 || 12; // Convert 24h to 12h format
  const label = `${h12}:${String(minute).padStart(2, "0")} ${period}`;
  return { id: `${hour}:${String(minute).padStart(2, "0")}`, hour, minute, label };
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Helper to generate monthly grid days
const generateCalendarGrid = (viewDate) => {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  
  const firstDay = new Date(year, month, 1);
  const startDayOfWeek = firstDay.getDay(); // 0: Sun, 1: Mon, etc.
  
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = [];
  
  // Previous month padding
  for (let i = 0; i < startDayOfWeek; i++) {
    grid.push(null);
  }
  
  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    grid.push(new Date(year, month, d));
  }
  
  return grid;
};

export default function ScheduleVisitScreen({ navigation, route }) {
  const { id } = route.params || {};
  const { properties, subcategories, bookings, addBooking, walletBalance } = useStore();

  // Find property by ID, or fallback to first
  const property = properties.find((p) => p.id === id) || properties[0];

  const subcategory = subcategories.find(s => s.name === property.type && s.categoryId === 'rentals') || {};
  
  // Free visits calculation
  const pastVisits = bookings.filter(b => 
    b.subcategoryId && 
    (typeof b.subcategoryId === 'string' ? b.subcategoryId : b.subcategoryId.id) === subcategory.id && 
    b.status !== 'Cancelled'
  ).length;
  
  const freeVisitsAllowed = subcategory.freeVisitsPerUser || 0;
  const isFree = pastVisits < freeVisitsAllowed;
  
  const baseAmount = isFree ? 0 : (subcategory.price || 0);
  const gstAmount = isFree ? 0 : (baseAmount * ((subcategory.gstRate || 0) / 100));
  const convenienceFee = isFree ? 0 : (baseAmount * ((subcategory.convenienceRate || 0) / 100));
  const totalAmount = baseAmount + gstAmount + convenienceFee;

  const [selectedDate, setSelectedDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow;
  });
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(TIME_SLOTS[4]); // Defaults to 11:00 AM
  const [visitors, setVisitors] = useState(1);
  const [name, setName] = useState('Rahul Sharma');
  const [mobile, setMobile] = useState('9876543210');
  
  // Calendar UI states
  const [showCalendar, setShowCalendar] = useState(false);
  const [viewDate, setViewDate] = useState(() => new Date());

  const incrementVisitors = () => setVisitors(prev => prev + 1);
  const decrementVisitors = () => setVisitors(prev => (prev > 1 ? prev - 1 : 1));

  const handleConfirmVisit = async () => {
    if (!name.trim() || !mobile.trim()) {
      Alert.alert('Error', 'Please fill in your name and mobile number.');
      return;
    }

    const dayVal = selectedDate.getDate();
    const monthName = MONTHS[selectedDate.getMonth()];
    const weekdayName = DAYS[selectedDate.getDay()];

    if (totalAmount > 0 && walletBalance < totalAmount) {
      Alert.alert('Insufficient Balance', 'Please recharge your wallet to schedule this visit.');
      return;
    }

    try {
      const bookingData = {
        propertyId: property.id,
        propertyOwnerId: property.ownerId,
        subcategoryId: subcategory.id,
        date: `${dayVal} ${monthName} ${selectedDate.getFullYear()}`,
        time: selectedTimeSlot.label,
        address: property.location,
        baseAmount,
        gstAmount,
        convenienceFee,
        totalAmount,
        paymentMethod: 'Wallet',
        subServicePreference: `${visitors} visitors - Name: ${name}, Mobile: ${mobile}`,
      };
      
      await addBooking(bookingData);

      Alert.alert(
        'Visit Scheduled!',
        `Your visit for ${property.title} on ${dayVal} ${monthName} (${weekdayName}) at ${selectedTimeSlot.label} has been requested.`,
        [
          {
            text: 'Submit Interest Form',
            onPress: () => navigation.navigate('RentalsApply', { id: property.id }),
          },
          {
            text: 'Go to Bookings',
            onPress: () => navigation.navigate('Bookings'),
          }
        ]
      );
    } catch (err) {
      Alert.alert('Error', 'Failed to schedule visit. Please try again.');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      {/* Header */}
      <View className="flex-row items-center px-5 py-3 border-b border-gray-100">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-text-primary">Schedule Visit</Text>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        {/* Property Summary Card */}
        <View className="bg-gray-50 rounded-2xl p-3 flex-row mb-6 border border-gray-100">
          <Image
            source={{ uri: getPropertyImage(property) }}
            style={{ width: 80, height: 80, borderRadius: 12 }}
            contentFit="cover"
          />
          <View className="flex-1 ml-3.5 justify-center">
            <Text className="text-sm font-bold text-text-primary" numberOfLines={1}>
              {property.title}
            </Text>
            <View className="flex-row items-center mt-1">
              <Ionicons name="location-outline" size={12} color="#6B7280" />
              <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
                {property.location}
              </Text>
            </View>
            <Text className="text-sm font-bold text-primary mt-1.5">
              ₹{property.price.toLocaleString()}
              <Text className="text-[10px] font-normal text-text-secondary">/month</Text>
            </Text>
          </View>
        </View>

        {/* Select Date Section */}
        <Text className="text-sm font-bold text-text-primary mb-3">Select Date</Text>
        <TouchableOpacity
          onPress={() => setShowCalendar(!showCalendar)}
          className="flex-row items-center justify-between bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3.5 mb-4"
          activeOpacity={0.7}
        >
          <View className="flex-row items-center">
            <Ionicons name="calendar-outline" size={20} color="#083281" style={{ marginRight: 12 }} />
            <Text className="text-base text-text-primary font-semibold">
              {selectedDate.toDateString() === new Date().toDateString()
                ? "Today, "
                : selectedDate.toDateString() === new Date(Date.now() + 86400000).toDateString()
                ? "Tomorrow, "
                : ""}
              {selectedDate.getDate()} {MONTHS[selectedDate.getMonth()]} {selectedDate.getFullYear()}
            </Text>
          </View>
          <Ionicons name={showCalendar ? "chevron-up" : "chevron-down"} size={20} color="#6B7280" />
        </TouchableOpacity>

        {showCalendar && (
          <View className="bg-white border border-gray-100 rounded-2xl p-4 mb-6 shadow-sm">
            {/* Calendar Month Selector */}
            <View className="flex-row items-center justify-between mb-4">
              <TouchableOpacity
                onPress={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}
                className="p-2 rounded-full bg-gray-50"
              >
                <Ionicons name="chevron-back" size={16} color="#111827" />
              </TouchableOpacity>
              <Text className="text-base font-bold text-text-primary">
                {MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
              </Text>
              <TouchableOpacity
                onPress={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}
                className="p-2 rounded-full bg-gray-50"
              >
                <Ionicons name="chevron-forward" size={16} color="#111827" />
              </TouchableOpacity>
            </View>

            {/* Weekdays Header */}
            <View className="flex-row justify-between mb-2">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day, idx) => (
                <View key={idx} className="w-[14%] items-center">
                  <Text className="text-xs font-bold text-text-secondary">{day}</Text>
                </View>
              ))}
            </View>

            {/* Days Grid */}
            <View className="flex-row flex-wrap">
              {generateCalendarGrid(viewDate).map((date, idx) => {
                if (!date) {
                  return <View key={`empty-${idx}`} className="w-[14%] h-10" />;
                }
                const isSelected = date.toDateString() === selectedDate.toDateString();
                const isPast = date < new Date(new Date().setHours(0,0,0,0));
                
                return (
                  <TouchableOpacity
                    key={`day-${idx}`}
                    disabled={isPast}
                    onPress={() => {
                      setSelectedDate(date);
                      setShowCalendar(false);
                    }}
                    className={`w-[14%] h-10 items-center justify-center rounded-full ${
                      isSelected
                        ? 'bg-primary'
                        : isPast
                        ? 'opacity-25'
                        : 'active:bg-gray-50'
                    }`}
                  >
                    <Text className={`text-sm font-semibold ${
                      isSelected
                        ? 'text-white'
                        : isPast
                        ? 'text-text-secondary'
                        : 'text-text-primary'
                    }`}>
                      {date.getDate()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Select Time Section */}
        <Text className="text-sm font-bold text-text-primary mb-3">Select Time (Available Times)</Text>
        <View
          className="bg-white border border-gray-100 rounded-2xl p-3 mb-6"
          style={{ height: 180 }}
        >
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
            <View className="flex-row flex-wrap justify-between">
              {TIME_SLOTS.map((slot) => {
                const active = selectedTimeSlot.id === slot.id;
                return (
                  <TouchableOpacity
                    key={slot.id}
                    onPress={() => setSelectedTimeSlot(slot)}
                    activeOpacity={0.7}
                    style={{ width: '31%', marginHorizontal: '1%' }}
                    className={`py-3 rounded-xl mb-3 border items-center justify-center ${active
                        ? 'bg-primary border-primary'
                        : 'bg-white border-gray-100'
                      }`}
                  >
                    <Text className={`text-[10px] font-bold ${active ? 'text-white' : 'text-text-primary'}`}>
                      {slot.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Visitors Counter */}
        <View className="flex-row items-center justify-between mb-6 bg-gray-50 rounded-2xl p-4 border border-gray-100/50">
          <View>
            <Text className="text-sm font-bold text-text-primary">Number of Visitors</Text>
            <Text className="text-xs text-text-secondary mt-0.5">Including yourself</Text>
          </View>
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={decrementVisitors}
              className="w-10 h-10 rounded-xl bg-white border border-gray-200 items-center justify-center"
            >
              <Ionicons name="remove" size={18} color="#111827" />
            </TouchableOpacity>
            <Text className="text-base font-bold text-text-primary mx-4">{visitors}</Text>
            <TouchableOpacity
              onPress={incrementVisitors}
              className="w-10 h-10 rounded-xl bg-white border border-gray-200 items-center justify-center"
            >
              <Ionicons name="add" size={18} color="#111827" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Your Details */}
        <Text className="text-sm font-bold text-text-primary mb-3">Owner Details</Text>
        <View className="mb-8">
          <View className="mb-4">
            <Text className="text-xs text-text-secondary mb-2 font-semibold">Full Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Enter your name"
              placeholderTextColor="#9CA3AF"
              className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-text-primary border border-gray-100"
            />
          </View>
          <View className="mb-4">
            <Text className="text-xs text-text-secondary mb-2 font-semibold">Mobile Number</Text>
            <TextInput
              value={mobile}
              onChangeText={setMobile}
              placeholder="Enter your mobile number"
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-text-primary border border-gray-100"
            />
          </View>
        </View>

        {/* Payment Summary */}
        <Text className="text-sm font-bold text-text-primary mb-3">Visit Charges (Wallet)</Text>
        <View className="mb-8 bg-gray-50 p-4 rounded-2xl border border-gray-100">
          <View className="flex-row justify-between mb-2">
            <Text className="text-sm text-text-secondary">Base Price</Text>
            <Text className="text-sm font-medium text-text-primary">₹{baseAmount.toFixed(2)}</Text>
          </View>
          <View className="flex-row justify-between mb-2">
            <Text className="text-sm text-text-secondary">GST ({subcategory.gstRate || 0}%)</Text>
            <Text className="text-sm font-medium text-text-primary">₹{gstAmount.toFixed(2)}</Text>
          </View>
          <View className="flex-row justify-between mb-3">
            <Text className="text-sm text-text-secondary">Convenience Fee</Text>
            <Text className="text-sm font-medium text-text-primary">₹{convenienceFee.toFixed(2)}</Text>
          </View>
          <View className="flex-row justify-between pt-3 border-t border-gray-200">
            <Text className="text-sm font-bold text-text-primary">Total Amount</Text>
            <Text className="text-sm font-bold text-primary">₹{totalAmount.toFixed(2)}</Text>
          </View>
          {isFree && (
            <View className="mt-3 -[#2CA01C] rounded-lg p-2 items-center">
              <Text className="text-xs font-bold -[#2CA01C]">
                You have {freeVisitsAllowed - pastVisits} free visits remaining for this category!
              </Text>
            </View>
          )}
          <View className="mt-3 flex-row justify-between items-center">
            <Text className="text-xs text-text-secondary">Available Wallet Balance:</Text>
            <Text className={`text-xs font-bold ${walletBalance < totalAmount ? 'text-red-500' : '-[#2CA01C]'}`}>
              ₹{walletBalance.toFixed(2)}
            </Text>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Confirm Button */}
      <View
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white px-5 pt-3 pb-8 border-t border-gray-100"
      >
        <TouchableOpacity
          onPress={handleConfirmVisit}
          activeOpacity={0.8}
          className="bg-primary py-4 rounded-xl items-center justify-center"
          style={{ borderRadius: 12, opacity: walletBalance < totalAmount ? 0.6 : 1 }}
          disabled={walletBalance < totalAmount}
        >
          <Text className="text-white font-bold text-base">
            Confirm Visit (Pay ₹{totalAmount.toFixed(2)})
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

