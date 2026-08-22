import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Image, 
  StyleSheet, 
  Animated, 
  Pressable, 
  LayoutAnimation, 
  Platform, 
  UIManager, 
  Modal,
  ActivityIndicator,
  TextInput,
  Switch,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { SERVICE_IMAGES } from '../constants/mockData';
import { Image as ExpoImage } from 'expo-image';
import { useResponsive } from '../lib/useResponsive';
import apiClient from '../api/client';

let WebViewComponent: any = null;
if (Platform.OS !== 'web') {
  try {
    WebViewComponent = require('react-native-webview').WebView;
  } catch (err) {
    console.warn('react-native-webview loading failed:', err);
  }
} else {
  try {
    WebViewComponent = require('../shims/WebView.web').WebView;
  } catch (err) {}
}



const PRODUCT_IMAGES: Record<string, string> = {
  // Trending
  'trend-1': 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&auto=format&fit=crop&q=80',
  'trend-2': 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  'trend-3': 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&auto=format&fit=crop&q=80',
  'trend-4': 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?w=400&auto=format&fit=crop&q=80',
  'trend-5': 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&auto=format&fit=crop&q=80',
  'trend-6': 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=400&auto=format&fit=crop&q=80',
  'trend-7': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80',
  'trend-8': 'https://images.unsplash.com/photo-1425543103986-22abb7d7e8d2?w=400&auto=format&fit=crop&q=80',

  // Electronics
  'elec-prod-1': 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=400&auto=format&fit=crop&q=80',
  'elec-prod-2': 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&auto=format&fit=crop&q=80',
  'elec-prod-3': 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=400&auto=format&fit=crop&q=80',
  'elec-prod-4': 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=400&auto=format&fit=crop&q=80',
  'elec-prod-5': 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&auto=format&fit=crop&q=80',
  'elec-prod-6': 'https://images.unsplash.com/photo-1601445638532-3c6f6c3aa1d6?w=400&auto=format&fit=crop&q=80',
  'elec-prod-7': 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=400&auto=format&fit=crop&q=80',
  'elec-prod-8': 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&auto=format&fit=crop&q=80',
  'elec-prod-9': 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=400&auto=format&fit=crop&q=80',
  'elec-prod-10': 'https://images.unsplash.com/photo-1546054454-aa26e2b734c7?w=400&auto=format&fit=crop&q=80',
  'elec-prod-11': 'https://images.unsplash.com/photo-1575311373937-040b8e1fd5b6?w=400&auto=format&fit=crop&q=80',
  'elec-prod-12': 'https://images.unsplash.com/photo-1609592424109-dd895697b973?w=400&auto=format&fit=crop&q=80',

  // Fruits
  'fruit-prod-1': 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-2': 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-3': 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-4': 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-5': 'https://images.unsplash.com/photo-1508747703725-719777637510?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-6': 'https://images.unsplash.com/photo-1589244159943-460088ed5c92?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-7': 'https://images.unsplash.com/photo-1568584711271-6c929fb49b60?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-8': 'https://images.unsplash.com/photo-1551754626-78724a734da7?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-9': 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-10': 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-11': 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-12': 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=400&auto=format&fit=crop&q=80',

  // Clothes / Textiles
  'dress-prod-1': 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&auto=format&fit=crop&q=80',
  'dress-prod-2': 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&auto=format&fit=crop&q=80',
  'dress-prod-3': 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&auto=format&fit=crop&q=80',
  'dress-prod-4': 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&auto=format&fit=crop&q=80',
  'dress-prod-5': 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&auto=format&fit=crop&q=80',
  'dress-prod-6': 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=400&auto=format&fit=crop&q=80',
  'dress-prod-7': 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=400&auto=format&fit=crop&q=80',
  'dress-prod-8': 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=400&auto=format&fit=crop&q=80',
  'dress-prod-9': 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?w=400&auto=format&fit=crop&q=80',
  'dress-prod-10': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
  'dress-prod-11': 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400&auto=format&fit=crop&q=80',
  'dress-prod-12': 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=400&auto=format&fit=crop&q=80',

  // Grocery
  'grocery-prod-1': 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-2': 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-3': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-4': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-5': 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-6': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-7': 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-8': 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-9': 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-10': 'https://images.unsplash.com/photo-1589927986089-35812388d1f4?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-11': 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-12': 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&auto=format&fit=crop&q=80',
};

const SUB_SERVICES_METADATA: Record<string, {
  price: string;
  image: any;
  duration: string;
}> = {
  electrician: { price: '299', duration: '1.5 - 2 Hours', image: require('../../assets/n2pics/electrian.png') },
  plumber: { price: '349', duration: '1 - 2 Hours', image: require('../../assets/n2pics/plumber.png') },
  carpenter: { price: '399', duration: '2 - 3 Hours', image: require('../../assets/n2pics/carpenter.png') },
  'ac-cooling': { price: '399', duration: '1 - 2 Hours', image: require('../../assets/n2pics/ac.png') },
  'appliance-repair': { price: '249', duration: '1 - 2 Hours', image: require('../../assets/n2pics/homeappliances.png') },
  painting: { price: '499', duration: '3 - 4 Hours', image: require('../../assets/n2pics/painter.png') },
  'welding-fabrication': { price: '349', duration: '2 - 3 Hours', image: require('../../assets/n2pics/welding.png') },
  'cctv-security': { price: '599', duration: '2 - 4 Hours', image: require('../../assets/n2pics/cc.png') },
  'internet-network': { price: '199', duration: '1 - 2 Hours', image: require('../../assets/n2pics/internetrepair.png') },
  'home-automation': { price: '799', duration: '2 - 3 Hours', image: require('../../assets/n2pics/homeappliances.png') },
  'mobile-computer': { price: '299', duration: '1 - 3 Hours', image: require('../../assets/n2pics/mobilerepair.png') },
  'mason-tile': { price: '699', duration: '4 - 8 Hours', image: require('../../assets/n2pics/construction.png') },
  'false-ceiling': { price: '999', duration: '6 - 12 Hours', image: require('../../assets/n2pics/flasecealing.png') },
  'glass-aluminium': { price: '499', duration: '3 - 5 Hours', image: require('../../assets/n2pics/glasswork.png') },

  'hourly-bookings': { price: '149', duration: '1 Hour', image: require('../../assets/n2pics/householdhelper.png') },
  'babysitter': { price: '499', duration: 'Per Shift', image: require('../../assets/withnobg/babycare.png') },
  'adult-care': { price: '599', duration: 'Per Shift', image: require('../../assets/withnobg/adultcare.png') },
  'bathroom-cleaning': { price: '299', duration: '1.5 - 2 Hours', image: require('../../assets/n2pics/bathcleaning.png') },
  'fridge-cleaning': { price: '199', duration: '1 Hour', image: require('../../assets/n2pics/fridgeclean.png') },
  'packing-unpacking': { price: '499', duration: '2 - 4 Hours', image: require('../../assets/n2pics/packunpack.png') },
  utensils: { price: '149', duration: '1 Hour', image: require('../../assets/n2pics/utensilscleaning.png') },
  'kitchen-prep': { price: '199', duration: '1.5 Hours', image: require('../../assets/n2pics/cook.png') },
  'dusting-wiping': { price: '179', duration: '1 - 2 Hours', image: require('../../assets/n2pics/dustingwipping.png') },
  'sweeping-mopping': { price: '149', duration: '1 Hour', image: require('../../assets/n2pics/mopping.png') },
  'pre-party-clean': { price: '349', duration: '2 Hours', image: require('../../assets/n2pics/pre-partyclean.png') },
  'wardrobe-cleaning': { price: '249', duration: '1.5 - 2.5 Hours', image: require('../../assets/n2pics/wardore.png') },
  'after-party-clean': { price: '399', duration: '2 Hours', image: require('../../assets/n2pics/afterpartyclean.png') },
  'ironing-folding': { price: '₹99', duration: '1 Hour', image: require('../../assets/n2pics/ironing.png') },
  'window-cleaning': { price: '199', duration: '1.5 Hours', image: require('../../assets/n2pics/windowclean.png') },
  laundry: { price: '149', duration: '1 - 2 Hours', image: require('../../assets/n2pics/laundary.png') },
  'kitchen-cleaning': { price: '399', duration: '2 - 3 Hours', image: require('../../assets/n2pics/kitclean.png') },
  'balcony-cleaning': { price: '149', duration: '1 Hour', image: require('../../assets/n2pics/balconyclean.png') },
  'fan-cleaning': { price: '129', duration: '1 Hour', image: require('../../assets/n2pics/fanclean.png') },
  'cabinet-cleaning': { price: '299', duration: '2 Hours', image: require('../../assets/n2pics/kitcabnitclean.png') },
  'plant-care': { price: '149', duration: '1 - 2 Hours', image: require('../../assets/n2pics/plantcare.png') },
  'car-cleaning': { price: '199', duration: '1 Hour', image: require('../../assets/n2pics/carwash.png') },

  coolie: { price: '500', duration: 'Per Day / Hour', image: require('../../assets/n2pics/loadunload.png') },
  'construction-labor': { price: '600', duration: 'Per Day', image: require('../../assets/n2pics/constructionhelper.png') },
  'loading-unloading': { price: '400', duration: 'Per Shifting', image: require('../../assets/n2pics/loadunload.png') },
  'warehouse-worker': { price: '550', duration: 'Per Shift', image: require('../../assets/n2pics/warehousehelper.png') },
  'factory-helper': { price: '500', duration: 'Per Shift', image: require('../../assets/n2pics/factoryhelper.png') },
  'farm-worker': { price: '450', duration: 'Per Day', image: require('../../assets/n2pics/farmhelper.png') },
  'event-setup': { price: '600', duration: 'Per Event', image: require('../../assets/n2pics/eventhelper.png') },
  'roadside-helper': { price: '300', duration: 'Per Task', image: require('../../assets/n2pics/scooty.png') },
  'packers-helper': { price: '500', duration: 'Per Job', image: require('../../assets/n2pics/loadunload.png') },

  'delivery-bike': { price: '₹49', duration: 'Within 30 mins', image: require('../../assets/n2pics/bike.png') },
  'delivery-auto': { price: '199', duration: 'Within 45 mins', image: require('../../assets/n2pics/auto.png') },
  'delivery-trolley': { price: '799', duration: 'Within 1 hour', image: require('../../assets/n2pics/8ft.png') },

  'apt-maid': { price: '299', duration: 'Daily Shift', image: require('../../assets/n2pics/householdhelper.png') },
  'apt-housekeeping': { price: '349', duration: 'Daily Shift', image: require('../../assets/n2pics/mopping.png') },
  'apt-security': { price: '599', duration: '12 Hours Shift', image: require('../../assets/picsn/apt_security.png') },
  'apt-plumbing': { price: '249', duration: 'Within 2 Hours', image: require('../../assets/n2pics/plumber.png') },
  'apt-electrician': { price: '249', duration: 'Within 2 Hours', image: require('../../assets/n2pics/electrian.png') },
  'apt-ac': { price: '399', duration: 'Within 2 Hours', image: require('../../assets/n2pics/ac.png') },
  'apt-pest-control': { price: '499', duration: '2 - 3 Hours', image: require('../../assets/picsn/apt_pest_control.png') },
  'apt-laundry': { price: '199', duration: '24 Hours Delivery', image: require('../../assets/n2pics/laundary.png') },
  'apt-car-wash': { price: '149', duration: '1 Hour', image: require('../../assets/n2pics/carwash.png') },
  'apt-care': { price: '499', duration: 'Per Shift', image: require('../../assets/picsn/apt_care.png') },
  'apt-lift': { price: '999', duration: 'Monthly Maintenance', image: require('../../assets/picsn/apt_lift.png') }
};

// Generates time slots from 7:00 AM to 10:00 PM with 30-min intervals
const MORNING_SLOTS = [
  '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'
];
const AFTERNOON_SLOTS = [
  '12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM'
];
const EVENING_SLOTS = [
  '4:00 PM', '4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM', '10:00 PM'
];
const ALL_SLOTS = [...MORNING_SLOTS, ...AFTERNOON_SLOTS, ...EVENING_SLOTS];

// Returns true if the given slot string has already passed for today
const isSlotInPast = (slotStr: string, isTodaySelected: boolean): boolean => {
  if (!isTodaySelected) return false;
  try {
    const now = new Date();
    const match = slotStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
    if (!match) return false;
    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && hour !== 12) hour += 12;
    else if (ampm === 'AM' && hour === 12) hour = 0;
    if (now.getHours() > hour) return true;
    if (now.getHours() === hour && now.getMinutes() >= minute) return true;
    return false;
  } catch { return false; }
};

// Calendar utility to generate next 7 days details
const getNext7Days = () => {
  const dates = [];
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    
    let label = '';
    if (i === 0) label = 'Today';
    else if (i === 1) label = 'Tomorrow';
    else label = `${daysOfWeek[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
    
    dates.push({
      id: `${d.getDate()}-${d.getMonth()}-${d.getFullYear()}`,
      dayNum: d.getDate(),
      dayName: daysOfWeek[d.getDay()],
      month: months[d.getMonth()],
      label: label,
      formattedDate: `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()}`,
      dayLabel: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : daysOfWeek[d.getDay()],
    });
  }
  return dates;
};

const TIME_SLOTS = [
  '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM',
  '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM',
  '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM',
  '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM',
  '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM',
  '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM',
  '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM',
  '9:00 PM'
];

export const getCartItemImage = (item: any) => {
  if (item?.image) {
    if (typeof item.image === 'string' && item.image.trim().length > 0) return { uri: item.image };
    return item.image;
  }

  const id = String(item?.id || '').toLowerCase();
  const idSnake = id.replace(/-/g, '_');
  const idSlug = id.replace(/[^a-z0-9]+/g, '-');
  const name = String(typeof item?.name === 'string' ? item.name : (typeof item?.title === 'string' ? item.title : (item?.name?.name || item?.name?.title || ''))).toLowerCase();
  const subcatId = String(item?.subcategoryId || item?.subcatId || '').toLowerCase();

  // 1. Direct maps
  if (PRODUCT_IMAGES[item?.id]) return { uri: PRODUCT_IMAGES[item.id] };
  if (SUB_SERVICES_METADATA[id]?.image) return SUB_SERVICES_METADATA[id].image;
  if (SUB_SERVICES_METADATA[subcatId]?.image) return SUB_SERVICES_METADATA[subcatId].image;
  if (item?.imageKey && SERVICE_IMAGES[item.imageKey]) return SERVICE_IMAGES[item.imageKey];
  if (SERVICE_IMAGES[id]) return SERVICE_IMAGES[id];
  if (SERVICE_IMAGES[idSnake]) return SERVICE_IMAGES[idSnake];
  if (SERVICE_IMAGES[idSlug]) return SERVICE_IMAGES[idSlug];

  // 2. Keyword matching
  if (name.includes('babysitter') || id.includes('babysitter') || name.includes('baby') || id.includes('baby')) return require('../../assets/withnobg/babycare.png');
  if (name.includes('adult') || id.includes('adult') || name.includes('elder') || id.includes('elder')) return require('../../assets/withnobg/adultcare.png');
  if (name.includes('move-in') || name.includes('move in') || name.includes('deep clean') || name.includes('housekeeping')) return require('../../assets/n2pics/homecleaning.png');
  if (name.includes('maid') || id.includes('maid')) return require('../../assets/withnobg/maid.png');
  if (name.includes('cook') || id.includes('cook')) return require('../../assets/n2pics/cook.png');
  if (name.includes('electric') || id.includes('electric')) return require('../../assets/n2pics/electrian.png');
  if (name.includes('plumb') || id.includes('plumb')) return require('../../assets/n2pics/plumber.png');
  if (name.includes('carpenter') || name.includes('wooden') || name.includes('wood') || name.includes('polish')) return require('../../assets/n2pics/carpenter.png');
  if (name.includes('ac') || name.includes('cooling') || id.includes('ac')) return require('../../assets/n2pics/ac.png');
  if (name.includes('advisor') || id.includes('advisor')) return require('../../assets/n2pics/hands.png');
  if (name.includes('laundry') || id.includes('laundry') || name.includes('wash')) return require('../../assets/withnobg/washmachine.png');
  if (name.includes('pest') || id.includes('pest')) return require('../../assets/withnobg/pest.png');
  if (name.includes('car wash') || name.includes('car') || id.includes('car')) return require('../../assets/n2pics/carwash.png');
  if (name.includes('security') || name.includes('guard') || id.includes('guard')) return require('../../assets/withnobg/security.png');
  if (name.includes('fan') || id.includes('fan')) return require('../../assets/n2pics/fanclean.png');
  if (name.includes('fridge') || name.includes('refrigerator')) return require('../../assets/withnobg/fridgeclean.png');
  if (name.includes('tv') || name.includes('television')) return require('../../assets/withnobg/tv.png');
  if (name.includes('microwave') || name.includes('oven')) return require('../../assets/withnobg/oven.png');
  if (name.includes('geyser')) return require('../../assets/withnobg/geyser.png');
  if (name.includes('chimney')) return require('../../assets/withnobg/kitchenchimney.png');
  if (name.includes('purifier') || name.includes('water')) return require('../../assets/withnobg/waterpurifier.png');
  if (name.includes('driver')) return require('../../assets/n2pics/auto.png');
  if (name.includes('gardener') || name.includes('plant')) return require('../../assets/withnobg/plantcare.png');
  if (name.includes('pack') || name.includes('mover') || name.includes('delivery')) return require('../../assets/n2pics/packunpack.png');

  return require('../../assets/n2pics/help.png');
};

// Premium Animated Card Component
interface CardProps {
  item: any;
  onRemove: () => void;
  onUpdateQty: (qty: number) => void;
  cardWidth?: any;
}

const CartItemCard: React.FC<CardProps> = ({ item, onRemove, onUpdateQty, cardWidth }) => {
  const itemImage = getCartItemImage(item);

  const metadata = {
    ...(SUB_SERVICES_METADATA[item.id] || {
      price: '299',
      duration: '1 - 2 Hours',
      image: itemImage
    }),
    image: itemImage
  };

  return (
    <View
      style={{
        width: cardWidth || '100%',
        backgroundColor: '#ffffff',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        padding: 16,
        marginBottom: 8,
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
        justifyContent: 'space-between',
      } as any}
    >
      {/* Top Section: Thumbnail + Title + Remove Icon */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 }}>
          <ExpoImage
            source={metadata.image}
            style={{ width: 56, height: 56, borderRadius: 14, marginRight: 12 }}
            contentFit="cover"
          />

          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a', lineHeight: 20 }} numberOfLines={2}>
              {String(typeof item.name === 'string' ? item.name : (typeof item.name === 'object' && item.name !== null ? (item.name.name || item.name.title || item.id || 'Service') : (item.title || item.id || 'Service')))}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '500', color: '#64748b', marginTop: 2 }}>
              {metadata.duration}
            </Text>
          </View>
        </View>

        {/* Delete Trash Button */}
        <TouchableOpacity
          onPress={onRemove}
          style={{ backgroundColor: '#fff1f2', padding: 8, borderRadius: 12, borderWidth: 1, borderColor: '#ffe4e6' }}
          activeOpacity={0.7}
        >
          <LucideIcon name="Trash2" size={14} color="#e11d48" />
        </TouchableOpacity>
      </View>

      {/* Bottom Section: Price & Quantity Controls */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
        <View>
          <Text style={{ fontSize: 10, fontWeight: '600', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 }}>Price</Text>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#063970', marginTop: 1 }}>
            ₹{item.price || 299}
          </Text>
        </View>

        {/* Quantity Stepper */}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 3 }}>
          <TouchableOpacity
            onPress={() => onUpdateQty((item.quantity || 1) - 1)}
            style={{ backgroundColor: '#ffffff', width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#cbd5e1' }}
            activeOpacity={0.7}
          >
            <LucideIcon name="Minus" size={12} color="#334155" />
          </TouchableOpacity>

          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginHorizontal: 12 }}>
            {item.quantity || 1}
          </Text>

          <TouchableOpacity
            onPress={() => onUpdateQty((item.quantity || 1) + 1)}
            style={{ backgroundColor: '#ffffff', width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#cbd5e1' }}
            activeOpacity={0.7}
          >
            <LucideIcon name="Plus" size={12} color="#334155" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const MOCK_SUBCAT_IDS = [
  'babysitter', 'adult-care', 'laundry', 'hob-gas-stove', 'delivery-trolley', 'utensils',
  'kitchen-prep', 'dusting-wiping', 'sweeping-mopping', 'pre-party-clean', 'wardrobe-cleaning',
  'after-party-clean', 'ironing-folding', 'window-cleaning', 'coolie', 'construction-labor',
  'loading-unloading', 'warehouse-worker', 'factory-helper', 'farm-worker', 'event-setup',
  'roadside-helper', 'packers-helper', 'hourly-bookings', 'bathroom-cleaning', 'fridge-cleaning',
  'packing-unpacking', 'kitchen-cleaning', 'balcony-cleaning', 'fan-cleaning', 'cabinet-cleaning',
  'plant-care', 'car-cleaning', 'electrician', 'plumber', 'carpenter', 'ac-cooling',
  'appliance-repair', 'chimney-repair', 'painting', 'welding-fabrication', 'cctv-security',
  'internet-network', 'home-automation', 'mobile-computer', 'mason-tile', 'false-ceiling',
  'glass-aluminium', 'refrigerator', 'washing-machine', 'television', 'microwave-oven',
  'water-purifier', 'geyser', 'kitchen-chimney', 'dishwasher', 'ceiling-fan', 'air-cooler',
  'inverter-ups', 'vacuum-cleaner', 'mixer-grinder', 'induction-cooktop', 'coffee-machine',
  'generator', 'solar-system', 'delivery-bike', 'delivery-auto', 'apt-maid', 'apt-housekeeping',
  'apt-security', 'apt-plumbing', 'apt-electrician', 'apt-ac', 'apt-pest-control',
  'apt-laundry', 'apt-car-wash', 'apt-care', 'apt-lift', 'rental-house', 'rental-apartment',
  'rental-pg', 'rental-commercial', 'rental-warehouse', 'rental-coworking'
];

const getOriginalSubcategoryId = (itemId: string, loadedSubcategories: any[]) => {
  const dbIds = (loadedSubcategories || []).map(s => s.id || s._id).filter(Boolean);
  const allIds = Array.from(new Set([...dbIds, ...MOCK_SUBCAT_IDS]));
  const sortedIds = allIds.sort((a, b) => b.length - a.length);
  for (const id of sortedIds) {
    if (itemId === id || itemId.startsWith(id + '-')) {
      return id;
    }
  }
  return itemId;
};

const CAROUSEL_ITEMS = [
  {
    id: 'slide-1',
    title: 'Audio Essentials Pro',
    subtitle: 'Everything you need, delivered.',
    action: 'SHOP NOW',
    badge: '50% OFF',
    image: require('../../assets/n2pics/ele1.png'),
    gradient: ['#014d2e', '#01643c']
  },
  {
    id: 'slide-2',
    title: 'Smart Home Gadgets',
    subtitle: 'Upgrade your lifestyle today.',
    action: 'EXPLORE',
    badge: 'NEW ARRIVALS',
    image: require('../../assets/n2pics/homeappliances.png'),
    gradient: ['#083281', '#1d4ed8']
  },
  {
    id: 'slide-3',
    title: 'Fast Delivery Promise',
    subtitle: 'Delivering happiness in 25 mins.',
    action: 'TRACK NOW',
    badge: 'ON TIME',
    image: require('../../assets/n2pics/n2u_delivery_rider.png'),
    gradient: ['#0f172a', '#1e293b']
  },
  {
    id: 'slide-4',
    title: 'Fresh Grocery Deals',
    subtitle: 'Farm fresh, delivered to your door.',
    action: 'ORDER NOW',
    badge: 'FRESH DAILY',
    image: require('../../assets/n2pics/n2u_delivery_rider.png'),
    gradient: ['#7c2d12', '#c2410c']
  }
];

export const CartScreen: React.FC<any> = ({ navigation, route }) => {
  const { width: screenWidth, height: screenHeight, spacing, layout, typography, isTablet } = useResponsive();
  const scrollViewRef = useRef<ScrollView>(null);
  const {
    cart,
    removeFromCart,
    updateCartQuantity,
    subcategories,
    categories,
    addBooking,
    clearCart,
    clearServiceCart,
    location,
    rewardCoins,
    validateCoupon,
    user,
    walletBalance,
    deductWalletFunds,
    addB2BOrder
  } = useStore();

  const isDesktop = screenWidth >= 1024;
  const mode = route?.params?.mode || 'store';
  const serviceItem = route?.params?.serviceItem || null;
  const checkoutItems = mode === 'service' ? (serviceItem ? [serviceItem] : []) : cart;

  const [placedOrderId, setPlacedOrderId] = useState<string>('');
  const [showSuccessScreen, setShowSuccessScreen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselScrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (showSuccessScreen && mode !== 'service') {
      const isWideView = screenWidth >= 768;
      const slideWidth = isWideView ? 420 : (screenWidth - 40);
      const interval = setInterval(() => {
        setActiveSlide((prev) => {
          const next = (prev + 1) % CAROUSEL_ITEMS.length;
          carouselScrollRef.current?.scrollTo({ x: next * slideWidth, animated: true });
          return next;
        });
      }, 3500);
      return () => clearInterval(interval);
    }
  }, [showSuccessScreen, mode, screenWidth]);

  const [selectedDate, setSelectedDate] = useState<any>(null);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [avoidCalling, setAvoidCalling] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Wallet' | 'Cash'>('UPI');
  const [isPlaceOrderLoading, setIsPlaceOrderLoading] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showWebViewPayment, setShowWebViewPayment] = useState(false);
  const [webViewUrl, setWebViewUrl] = useState('');
  const [placedBookingIds, setPlacedBookingIds] = useState<string[]>([]);
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [flatNo, setFlatNo] = useState('');
  const [streetAddress, setStreetAddress] = useState(location || '');
  const [landmark, setLandmark] = useState('');
  const [savedAddress, setSavedAddress] = useState<string>('');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const [couponError, setCouponError] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [useCoins, setUseCoins] = useState(false);

  const totalItems = checkoutItems.reduce((acc, item) => acc + (item.quantity || 1), 0);
  const totalAmount = checkoutItems.reduce((acc, item) => {
    const rawPrice = item.price;
    const priceNum = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice || '').replace(/[^\d.]/g, ''));
    const safePrice = isNaN(priceNum) ? 299 : priceNum;
    return acc + safePrice * (item.quantity || 1);
  }, 0);

  const next7Days = getNext7Days();
  const gstAmount = Math.round(totalAmount * 0.05);
  const platformFee = 49;
  const discountAmount = (appliedCoupon?.code === 'N2U_1' && totalAmount >= 200) ? 22 : (appliedCoupon?.discountAmount || 0);
  const maxCoinsToUse = Math.min(rewardCoins || 0, Math.floor(totalAmount * 0.1));
  const coinsUsed = useCoins ? maxCoinsToUse : 0;
  const grandTotal = Math.max(0, totalAmount + platformFee + gstAmount - discountAmount - coinsUsed);

  useEffect(() => {
    if (next7Days.length > 0 && !selectedDate) {
      setSelectedDate(next7Days[0]);
    }
  }, []);

  useEffect(() => {
    if (location && !streetAddress) {
      setStreetAddress(location);
    }
  }, [location]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsApplyingCoupon(true);
    setCouponError('');
    
    const codeUpper = couponCode.toUpperCase().trim();
    if (codeUpper === 'N2U_1') {
      if (totalAmount >= 200) {
        setAppliedCoupon({ code: 'N2U_1', discountAmount: 22 });
        setCouponError('');
        setIsApplyingCoupon(false);
        Alert.alert('Success', 'Coupon Applied! You got ₹22 discount.');
      } else {
        setCouponError(`Coupon not available for this. Add ₹${200 - totalAmount} more to apply.`);
        setAppliedCoupon(null);
        setIsApplyingCoupon(false);
      }
      return;
    }

    try {
      const categoryId = cart[0]?.categoryId;
      const subcategoryId = cart[0]?.id;
      const res = await validateCoupon(couponCode, totalAmount, categoryId, subcategoryId);
      setAppliedCoupon({ ...res, code: couponCode });
    } catch (err: any) {
      setCouponError(err.message || 'Invalid coupon');
      setAppliedCoupon(null);
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponCode('');
    setAppliedCoupon(null);
    setCouponError('');
  };

  const handlePlaceOrder = async () => {
    if (checkoutItems.length === 0) return;
    const finalAddress = savedAddress || streetAddress;
    if (!finalAddress) {
      Alert.alert('Address Required', 'Please enter your address before booking.');
      return;
    }
    if (!selectedDate || !selectedTime) {
      Alert.alert('Required Field', 'Please select a date and time slot first.', [{
        text: 'OK',
        onPress: () => {
          setTimeout(() => {
            if (scrollViewRef.current) {
              scrollViewRef.current.scrollTo({ y: 220, animated: true });
            }
          }, 100);
        }
      }]);
      return;
    }
    if (isSlotInPast(selectedTime, selectedDate?.label === 'Today')) {
      Alert.alert('Slot Expired', 'The selected time slot has already passed. Please choose a future slot.', [{ text: 'OK' }]);
      return;
    }
    setShowPaymentModal(true);
  };

  const handleProceedToPay = async () => {
    setShowPaymentModal(false);
    if (paymentMethod === 'Wallet' && walletBalance < grandTotal) {
      Alert.alert('Insufficient Funds', `Your wallet balance (₹${walletBalance}) is insufficient for this payment of ₹${grandTotal}.`, [{ text: 'OK' }]);
      return;
    }
    const finalAddress = savedAddress || streetAddress;
    setIsPlaceOrderLoading(true);
    try {
      const createdBookings: any[] = [];
      for (const item of checkoutItems) {
        const resolvedSubcategoryId = getOriginalSubcategoryId(item.id, subcategories);
        const resolvedSubcat = subcategories.find(s => s.id === resolvedSubcategoryId);
        const categoryId = resolvedSubcat?.categoryId || 'house-workers';
        const categoryName = categories.find(c => c.id === categoryId)?.title || 'House Workers';
        const bookingData = {
          subcategoryId: resolvedSubcategoryId,
          serviceId: resolvedSubcategoryId,
          serviceName: item.name || item.title || 'Home Service',
          categoryId: categoryId,
          categoryName: categoryName,
          subcategoryName: item.name || item.title || 'Home Service',
          serviceType: item.name || item.title || 'Home Service',
          date: selectedDate ? selectedDate.formattedDate : new Date().toISOString().split('T')[0],
          time: selectedTime || '10:00 AM – 12:00 PM',
          address: finalAddress,
          duration: SUB_SERVICES_METADATA[resolvedSubcategoryId]?.duration || '1 - 2 Hours',
          paymentMethod: paymentMethod,
          priorityFee: 0,
          customFee: 0,
          couponCode: appliedCoupon?.code,
          discountAmount: appliedCoupon?.discountAmount,
          coinsUsed: useCoins ? coinsUsed : 0,
          totalAmount: item.price || 0,
          baseAmount: item.price || 0,
          finalAmount: item.price || 0
        };
        console.log("Placing booking payload:", JSON.stringify(bookingData, null, 2));
        const created = await addBooking(bookingData);
        if (created) {
          createdBookings.push(created);
        }
      }

      if (createdBookings.length === 0) {
        throw new Error('Failed to create booking on server');
      }

      // If online/UPI payment method, trigger Razorpay
      if (paymentMethod === 'UPI') {
        const activeKeyId = 'rzp_live_TO3EluKLEiEPVb';

        if (!activeKeyId) {
          if (Platform.OS === 'web') {
            alert('Payment service is temporarily unavailable. Please try again.');
          } else {
            Alert.alert('Error', 'Payment service is temporarily unavailable. Please try again.');
          }
          setIsPlaceOrderLoading(false);
          return;
        }

        const amountInPaise = Math.round(grandTotal * 100);
        console.log(`[Razorpay] Creating order for ₹${grandTotal} (${amountInPaise} paise)...`);
        
        // 1. Create order on backend
        const orderRes = await apiClient.post('/razorpay/create-order', {
          amount: amountInPaise,
          currency: 'INR',
          receipt: createdBookings[0].id
        });
        const order = orderRes.data;

        // 2. Open checkout
        if (Platform.OS === 'web') {
          // Dynamic script loading on web
          if (!(window as any).Razorpay) {
            await new Promise((resolve) => {
              const script = document.createElement('script');
              script.src = 'https://checkout.razorpay.com/v1/checkout.js';
              script.onload = () => resolve(true);
              script.onerror = () => resolve(false);
              document.body.appendChild(script);
            });
          }

          const options = {
            key: activeKeyId,
            amount: order.amount,
            currency: order.currency,
            name: 'Needs2U',
            description: 'Payment for Service',
            order_id: order.id,
            handler: async function (response: any) {
              try {
                setIsPlaceOrderLoading(true);
                // Verify signature for all bookings
                for (const cb of createdBookings) {
                  await apiClient.post('/razorpay/verify-payment', {
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_signature: response.razorpay_signature,
                    bookingId: cb.id,
                  });
                }
                await useStore.getState().checkAuth();
                if (mode === 'store') {
                  addB2BOrder(checkoutItems);
                }
                clearCart();
                clearServiceCart();
                const targetBookingId = createdBookings[0]?.id;
                if (targetBookingId) {
                  navigation.navigate('LiveTracking', { bookingId: targetBookingId });
                } else {
                  navigation.navigate('Main', { screen: 'BookingsTab' });
                }
              } catch (verifyErr: any) {
                Alert.alert('Payment Verification Failed', verifyErr.response?.data?.message || verifyErr.message);
              } finally {
                setIsPlaceOrderLoading(false);
              }
            },
            modal: {
              ondismiss: function() {
                Alert.alert('Payment Cancelled', 'You cancelled the checkout payment.');
              }
            },
            prefill: {
              name: user?.name || 'Customer',
              email: user?.email || 'customer@example.com',
              contact: user?.phone || '9999999999',
            },
            theme: { color: '#083281' }
          };
          const rzp = new (window as any).Razorpay(options);
          rzp.open();
        } else {
          // WebView flow on native
          const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
              <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
              <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
            </head>
            <body>
              <div style="display:flex;flex-direction:column;justify-content:center;align-items:center;height:100vh;font-family:sans-serif;color:#64748b;">
                <div style="border:4px solid #f3f3f3;border-top:4px solid #083281;border-radius:50%;width:40px;height:40px;animation:spin 1s linear infinite;"></div>
                <p style="margin-top:16px;font-size:16px;">Opening Razorpay Checkout...</p>
              </div>
              <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
              <script>
                const options = {
                  key: '${activeKeyId}',
                  amount: '${order.amount}',
                  currency: '${order.currency}',
                  name: 'Needs2U',
                  description: 'Payment for Service',
                  order_id: '${order.id}',
                  handler: function (response) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({
                      event: 'payment.success',
                      paymentId: response.razorpay_payment_id,
                      orderId: response.razorpay_order_id,
                      signature: response.razorpay_signature
                    }));
                  },
                  modal: {
                    ondismiss: function() {
                      window.ReactNativeWebView.postMessage(JSON.stringify({
                        event: 'payment.cancelled',
                        error: 'User cancelled payment'
                      }));
                    }
                  },
                  prefill: {
                    name: '${user?.name || 'Customer'}',
                    email: '${user?.email || 'customer@example.com'}',
                    contact: '${user?.phone || '9999999999'}'
                  },
                  theme: { color: '#083281' }
                };
                const rzp = new Razorpay(options);
                rzp.on('payment.failed', function(resp) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({
                    event: 'payment.failed',
                    error: resp.error.description
                  }));
                });
                rzp.open();
              </script>
            </body>
            </html>
          `;
          setPlacedBookingIds(createdBookings.map(cb => cb.id));
          setWebViewUrl(htmlContent);
          setShowWebViewPayment(true);
        }
      } else {
        // Cash / Wallet Flow
        await useStore.getState().checkAuth();
        if (mode === 'store') {
          addB2BOrder(checkoutItems);
        }
        clearCart();
        clearServiceCart();
        const targetBookingId = createdBookings[0]?.id;
        if (targetBookingId) {
          navigation.navigate('LiveTracking', { bookingId: targetBookingId });
        } else {
          navigation.navigate('Main', { screen: 'BookingsTab' });
        }
      }
    } catch (err: any) {
      console.error('Error placing bookings:', err);
      Alert.alert('Checkout Failed', err.response?.data?.message || err.message);
    } finally {
      setIsPlaceOrderLoading(false);
    }
  };

  const currentAddressText = savedAddress || streetAddress || '';

  if (showSuccessScreen) {
    const isService = mode === 'service';
    const orderOrBookingId = isService
      ? `SRV-${placedOrderId.substring(0, 5).toUpperCase()}`
      : `N2U${placedOrderId.substring(0, 5).toUpperCase()}`;

    if (!isService) {
      const isWideView = screenWidth >= 768;
      const slideWidth = isWideView ? 420 : (screenWidth - 40);
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }} edges={['top', 'left', 'right']}>
          <StatusBar style="dark" />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, alignItems: 'center' }}>
            <View style={{ width: '100%', maxWidth: 1000, flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#055b38' }}>Delivering happiness</Text>
              <Text style={{ fontSize: 13, marginLeft: 4 }}>💚</Text>
            </View>
            <View style={{ width: '100%', maxWidth: 1000, flexDirection: isWideView ? 'row' : 'column', gap: 24, alignItems: 'stretch', justifyContent: 'center' }}>
              {/* Arriving Tracking Panel */}
              <View style={{ flex: isWideView ? 1.2 : undefined, width: '100%', paddingVertical: 10, justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={{ backgroundColor: '#ecfdf5', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginBottom: 12 }}>
                      <LucideIcon name="Zap" size={10} color="#10b981" />
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#10b981', marginLeft: 4 }}>On time</Text>
                    </View>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: '#94a3b8' }}>Arriving in</Text>
                    <Text style={{ fontSize: 32, fontWeight: '800', color: '#0f172a', marginVertical: 2 }}>
                      <Text style={{ color: '#10b981' }}>25</Text> mins
                    </Text>
                    {/* 4 Segment Progress Bar */}
                    <View style={{ flexDirection: 'row', gap: 6, marginVertical: 12, width: 140 }}>
                      <View style={{ height: 4, flex: 1, backgroundColor: '#10b981', borderRadius: 2 }} />
                      <View style={{ height: 4, flex: 1, backgroundColor: '#10b981', borderRadius: 2 }} />
                      <View style={{ height: 4, flex: 1, backgroundColor: '#e2e8f0', borderRadius: 2 }} />
                      <View style={{ height: 4, flex: 1, backgroundColor: '#e2e8f0', borderRadius: 2 }} />
                    </View>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a', marginTop: 12 }}>Your order is on the way!</Text>
                    <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2, lineHeight: 16 }}>Our delivery partner is heading your way.</Text>
                  </View>
                  <View style={{ width: 140, height: 140, justifyContent: 'center', alignItems: 'center' }}>
                    <Image source={require('../../assets/n2pics/n2u_delivery_rider.png')} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                  </View>
                </View>
                {/* Bottom Order Items Bar */}
                <TouchableOpacity 
                  onPress={() => {
                    if (placedOrderId) {
                      navigation.navigate('LiveTracking', { bookingId: placedOrderId });
                    } else {
                      navigation.navigate('Main', { screen: 'BookingsTab' });
                    }
                  }}
                  activeOpacity={0.8}
                  style={{ backgroundColor: '#f8fafc', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ backgroundColor: '#e6f4ea', padding: 8, borderRadius: 10 }}>
                      <LucideIcon name="ShoppingBag" size={18} color="#10b981" />
                    </View>
                    <View>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b' }}>{totalItems} items  •  ₹{discountAmount || 75} saved  ❯</Text>
                      <Text style={{ fontSize: 10, fontWeight: '600', color: '#94a3b8', marginTop: 1 }}>Order #{orderOrBookingId} • Tap to view live tracking</Text>
                    </View>
                  </View>
                  <LucideIcon name="ChevronRight" size={16} color="#94a3b8" />
                </TouchableOpacity>
              </View>

              {/* Vertical Separator on Desktop */}
              {isWideView && (
                <View style={{ width: 1, backgroundColor: '#f1f5f9', marginHorizontal: 12 }} />
              )}

              {/* Interactive Sliding Carousel Panel */}
              <View style={{ flex: isWideView ? 1 : undefined, width: '100%', maxWidth: isWideView ? 420 : 400, alignSelf: 'center', borderRadius: 24, overflow: 'hidden', backgroundColor: '#ffffff', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, height: isWideView ? 340 : 160 }}>
                <ScrollView ref={carouselScrollRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onMomentumScrollEnd={(e) => { const contentOffset = e.nativeEvent.contentOffset.x; const viewSize = e.nativeEvent.layoutMeasurement.width; const slideIndex = Math.floor(contentOffset / viewSize); setActiveSlide(slideIndex); }}>
                  {CAROUSEL_ITEMS.map((slide) => (
                    <View key={slide.id} style={{ width: slideWidth, height: '100%' }}>
                      <LinearGradient colors={slide.gradient as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, height: '100%' }}>
                        <View style={{ flex: 1.2, gap: 12, justifyContent: 'center' }}>
                          <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' }}>
                            <Text style={{ fontSize: 9, fontWeight: '800', color: '#ffffff' }}>{slide.badge}</Text>
                          </View>
                          <View style={{ gap: 2 }}>
                            <Text style={{ fontSize: 18, fontWeight: '800', color: '#ffffff', lineHeight: 22 }}>{slide.title}</Text>
                            <Text style={{ fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.85)' }}>{slide.subtitle}</Text>
                          </View>
                          <TouchableOpacity style={{ backgroundColor: '#ffffff', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, alignSelf: 'flex-start', marginTop: 4 }} activeOpacity={0.9}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: slide.gradient[0] }}>{slide.action}  ❯</Text>
                          </TouchableOpacity>
                        </View>
                        <View style={{ flex: 0.8, height: '100%', justifyContent: 'center', alignItems: 'center' }}>
                          <Image source={slide.image} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                        </View>
                      </LinearGradient>
                    </View>
                  ))}
                </ScrollView>
                {/* Dot indicators — auto-generated from CAROUSEL_ITEMS */}
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, position: 'absolute', bottom: 16, left: 0, right: 0 }}>
                  {CAROUSEL_ITEMS.map((_, idx) => (
                    <View key={idx} style={{ width: activeSlide === idx ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: activeSlide === idx ? '#ffffff' : 'rgba(255,255,255,0.4)' }} />
                  ))}
                </View>
              </View>
            </View>

            {/* Continue Shopping Button */}
            <TouchableOpacity
              onPress={() => {
                navigation.navigate('Main', { screen: 'HomeTab' });
              }}
              style={{
                backgroundColor: '#10B981',
                borderRadius: 14,
                paddingVertical: 14,
                width: '100%',
                maxWidth: 400,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 32,
                shadowColor: '#10B981',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.15,
                shadowRadius: 8,
                elevation: 4,
              }}
              activeOpacity={0.8}
            >
              <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>
                Continue Shopping
              </Text>
            </TouchableOpacity>

          </ScrollView>
        </SafeAreaView>
      );
    }

    // Service booking success screen (Standard green tick card)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <StatusBar style="dark" />
        
        {/* Green Circle with White Tick */}
        <View style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: '#10B981',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 24,
        }}>
          <LucideIcon name="Check" size={44} color="#ffffff" />
        </View>

        <Text style={{ fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 12, textAlign: 'center' }}>
          Booking Confirmed
        </Text>

        <Text style={{ fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 24, lineHeight: 20 }}>
          Your service has been booked successfully.
        </Text>

        {/* Info card */}
        <View style={{
          width: '100%',
          maxWidth: 340,
          backgroundColor: '#f8fafc',
          borderRadius: 16,
          borderWidth: 1,
          borderColor: '#e2e8f0',
          padding: 16,
          marginBottom: 32,
          gap: 12,
        }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>
              Booking ID
            </Text>
            <Text style={{ fontSize: 13, color: '#0f172a', fontWeight: '700' }}>
              {orderOrBookingId}
            </Text>
          </View>

          {serviceItem && (
            <>
              <View style={{ height: 1, backgroundColor: '#e2e8f0' }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>Service</Text>
                <Text style={{ fontSize: 13, color: '#0f172a', fontWeight: '600' }} numberOfLines={1}>
                  {serviceItem.name}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>Date</Text>
                <Text style={{ fontSize: 13, color: '#0f172a', fontWeight: '600' }}>
                  {selectedDate?.formattedDate || selectedDate?.label || ''}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>Time</Text>
                <Text style={{ fontSize: 13, color: '#0f172a', fontWeight: '600' }}>
                  {selectedTime}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Primary Action Button */}
        <TouchableOpacity
          onPress={() => {
            navigation.navigate('Main', { screen: 'BookingsTab' });
          }}
          style={{
            backgroundColor: '#10B981',
            borderRadius: 12,
            paddingVertical: 14,
            paddingHorizontal: 32,
            width: '100%',
            maxWidth: 340,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          activeOpacity={0.8}
        >
          <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>
            View Booking
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* 1. Header Bar */}
      <View style={{ backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', zIndex: 20 }}>
        <View style={{ width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity 
              style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', padding: 8, borderRadius: 999, marginRight: 12 }}
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('Main', { screen: 'HomeTab' });
                }
              }}
              activeOpacity={0.7}
            >
              <LucideIcon name="ArrowLeft" size={16} color="#334155" />
            </TouchableOpacity>
            <Text style={{ fontSize: 18, fontWeight: '600', color: '#0f172a' }}>Checkout</Text>
          </View>
        </View>
      </View>

      {checkoutItems.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <View style={{ backgroundColor: '#eff6ff', padding: 24, borderRadius: 999, marginBottom: 20 }}>
            <LucideIcon name="ShoppingCart" size={40} color="#083281" />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '600', color: '#0f172a', textAlign: 'center' }}>
            {mode === 'service' ? 'Service details missing' : 'Your Cart is Empty'}
          </Text>
          <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 8, maxWidth: 320, lineHeight: 20 }}>
            {mode === 'service' ? 'No active service booking details found. Please go back to select a service.' : 'No items added to cart. Go back to browse and select products.'}
          </Text>
          <TouchableOpacity 
            onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })}
            style={{ marginTop: 24, backgroundColor: '#083281', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
            activeOpacity={0.8}
          >
            <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '600' }}>
              {mode === 'service' ? 'Go to Home' : 'Browse Products'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: isDesktop ? 20 : 120 }}>
          <View style={{ width: '100%', maxWidth: 1200, alignSelf: 'center', flexDirection: isDesktop ? 'row' : 'column', gap: 24 }}>
            
            {/* LEFT COLUMN: Booking Details */}
            <View style={{ flex: isDesktop ? 1.6 : undefined, gap: 16 }}>
              
              {/* 1. Phone details */}
              <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ backgroundColor: '#f1f5f9', padding: 10, borderRadius: 999 }}>
                  <LucideIcon name="Smartphone" size={18} color="#64748b" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#94a3b8' }}>Send booking details to</Text>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#1e293b', marginTop: 2 }}>
                    {user?.phone || '+91 9063090688'}
                  </Text>
                </View>
              </View>

              {/* 2. Address Select */}
              <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <View style={{ backgroundColor: '#f1f5f9', padding: 10, borderRadius: 999 }}>
                    <LucideIcon name="MapPin" size={18} color="#64748b" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#1e293b' }}>Address</Text>
                    {!!currentAddressText && (
                      <Text style={{ fontSize: 12, fontWeight: '500', color: '#64748b', marginTop: 2 }} numberOfLines={2}>
                        {currentAddressText}
                      </Text>
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setAddressModalVisible(true)}
                  style={{
                    backgroundColor: '#593cfb',
                    borderRadius: 12,
                    paddingVertical: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 4,
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#ffffff' }}>
                    {currentAddressText ? 'Change address' : 'Select address'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* 3. Slot Schedule */}
              {checkoutItems.length > 0 && (
                <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                    <View style={{ backgroundColor: '#f1f5f9', padding: 10, borderRadius: 999 }}>
                      <LucideIcon name="Clock" size={18} color="#64748b" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#1e293b' }}>Slot</Text>
                      {selectedDate && selectedTime ? (
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#593cfb', marginTop: 2 }}>
                          {selectedDate.label} • {selectedTime}
                        </Text>
                      ) : (
                        <Text style={{ fontSize: 12, fontWeight: '500', color: '#94a3b8', marginTop: 2 }}>
                          Select scheduling date and time
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Date Selection Chips */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4, marginBottom: 20 }}>
                    {next7Days.map((dateObj) => {
                      const isSelected = selectedDate?.id === dateObj.id;
                      return (
                        <TouchableOpacity
                          key={dateObj.id}
                          onPress={() => setSelectedDate(dateObj)}
                          style={{
                            width: 76,
                            height: 100,
                            borderRadius: 16,
                            backgroundColor: isSelected ? '#083281' : '#f8fafc',
                            borderWidth: 1,
                            borderColor: isSelected ? '#083281' : '#e2e8f0',
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingVertical: 10,
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '600', color: isSelected ? '#94a3b8' : '#94a3b8', textTransform: 'uppercase' }}>
                            {dateObj.month}
                          </Text>
                          <Text style={{ fontSize: 24, fontWeight: '600', color: isSelected ? '#ffffff' : '#0f172a', marginVertical: 4 }}>
                            {dateObj.dayNum}
                          </Text>
                          <Text style={{ fontSize: 11, fontWeight: '600', color: isSelected ? '#ffffff' : '#64748b' }}>
                            {dateObj.dayLabel}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {/* Section Title */}
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>
                    SELECT TIME SLOT
                  </Text>

                  {/* Time Selection Chips: 4 per row */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
                    {TIME_SLOTS.map((time) => {
                      const isSelected = selectedTime === time;
                      const isPast = isSlotInPast(time, selectedDate?.label === 'Today');
                      return (
                        <TouchableOpacity
                          key={time}
                          disabled={isPast}
                          onPress={() => { if (!isPast) setSelectedTime(time); }}
                          style={{
                            width: '23.5%',
                            paddingVertical: 10,
                            borderRadius: 999,
                            borderWidth: 1,
                            borderColor: isPast ? '#e2e8f0' : (isSelected ? '#083281' : '#cbd5e1'),
                            backgroundColor: isPast ? '#f1f5f9' : (isSelected ? '#083281' : '#ffffff'),
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: isPast ? 0.45 : 1,
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '500', color: isPast ? '#cbd5e1' : (isSelected ? '#ffffff' : '#475569'), textAlign: 'center' }}>
                            {time}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 4. Payment Method */}
              <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <View style={{ backgroundColor: '#f1f5f9', padding: 10, borderRadius: 999 }}>
                    <LucideIcon name="CreditCard" size={18} color="#64748b" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#1e293b' }}>Payment Method</Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => setPaymentMethod('UPI')}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderWidth: 1,
                      borderColor: paymentMethod === 'UPI' ? '#593cfb' : '#e2e8f0',
                      borderRadius: 12,
                      alignItems: 'center',
                      backgroundColor: paymentMethod === 'UPI' ? '#f5f3ff' : '#ffffff',
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: paymentMethod === 'UPI' ? '#593cfb' : '#475569' }}>
                      Online Pay / UPI
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setPaymentMethod('Cash')}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderWidth: 1,
                      borderColor: paymentMethod === 'Cash' ? '#593cfb' : '#e2e8f0',
                      borderRadius: 12,
                      alignItems: 'center',
                      backgroundColor: paymentMethod === 'Cash' ? '#f5f3ff' : '#ffffff',
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: paymentMethod === 'Cash' ? '#593cfb' : '#475569' }}>
                      Cash After Service
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Cancellation Policy */}
              <View style={{ paddingHorizontal: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1e293b', marginBottom: 4 }}>
                  Cancellation & reschedule policy
                </Text>
                <Text style={{ fontSize: 12, color: '#64748b', lineHeight: 18 }}>
                  A small fee may apply depending on the service if you cancel or reschedule after a certain time.
                </Text>
                <TouchableOpacity onPress={() => Alert.alert('Policy', 'Rescheduling is free up to 2 hours before the slot. Within 2 hours, a nominal cancellation fee of ₹99 may apply.')} style={{ marginTop: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#083281' }}>
                    Read full policy
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* RIGHT COLUMN: Summary & Payment */}
            <View style={{ flex: isDesktop ? 1 : undefined, gap: 16 }}>
              
              {/* Card 1: Added Services List */}
              <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#0f172a', marginBottom: 14 }}>
                  {mode === 'service' ? 'Selected Services' : 'Selected Products'}
                </Text>

                <View style={{ gap: 14 }}>
                  {checkoutItems.map((item) => {
                    const displayName = String(typeof item.name === 'string' ? item.name : (typeof item.title === 'string' ? item.title : (item.name?.name || item.name?.title || item.id || 'Product')));
                    const displayDesc = String(item.subtitle || item.description || item.brand || '');
                    const rawPrice = item.price || 0;
                    
                    const isNumeric = typeof rawPrice === 'number' || !isNaN(parseFloat(String(rawPrice).replace(/[^\d.]/g, '')));
                    const itemPriceNum = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice).replace(/[^\d.]/g, ''));
                    const safeItemPrice = isNaN(itemPriceNum) ? 0 : itemPriceNum;
                    const safeOrigPrice = item.originalPrice || (safeItemPrice + 50);

                    const resolvedImage = getCartItemImage(item);

                    return (
                      <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingBottom: 12, marginBottom: 12 }}>
                        
                        {/* Image */}
                        <View style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', marginRight: 12, overflow: 'hidden' }}>
                          <ExpoImage
                            source={resolvedImage}
                            style={{ width: '100%', height: '100%' }}
                            contentFit="cover"
                          />
                        </View>

                        {/* Name & Desc */}
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#1e293b' }} numberOfLines={1}>
                            {displayName}
                          </Text>
                          {displayDesc ? (
                            <Text style={{ fontSize: 11, color: '#64748b', marginTop: 1 }} numberOfLines={1}>
                              {displayDesc}
                            </Text>
                          ) : null}
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#063970', marginTop: 3 }}>
                            {isNumeric ? `₹${safeItemPrice.toLocaleString('en-IN')}` : String(rawPrice)}
                            {isNumeric && (
                              <Text style={{ textDecorationLine: 'line-through', color: '#94a3b8', fontWeight: '500', fontSize: 11 }}>
                                {' '}₹{safeOrigPrice.toLocaleString('en-IN')}
                              </Text>
                            )}
                          </Text>
                        </View>

                        {/* Qty controller stepper */}
                        {mode !== 'service' && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 3 }}>
                            <TouchableOpacity 
                              onPress={() => {
                                const qty = item.quantity || 1;
                                if (qty <= 1) {
                                  removeFromCart(item.id);
                                } else {
                                  updateCartQuantity(item.id, qty - 1);
                                }
                              }}
                              style={{ padding: 2 }}
                            >
                              <LucideIcon name="Minus" size={10} color="#64748b" />
                            </TouchableOpacity>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#1e293b', marginHorizontal: 6 }}>
                              {item.quantity || 1}
                            </Text>
                            <TouchableOpacity 
                              onPress={() => updateCartQuantity(item.id, (item.quantity || 1) + 1)}
                              style={{ padding: 2 }}
                            >
                              <LucideIcon name="Plus" size={10} color="#64748b" />
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>

                {/* Checkbox */}
                {mode === 'service' && (
                  <TouchableOpacity
                    onPress={() => setAvoidCalling(!avoidCalling)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 14, marginTop: 14 }}
                    activeOpacity={0.8}
                  >
                    <View style={{
                      width: 18,
                      height: 18,
                      borderRadius: 4,
                      borderWidth: 2,
                      borderColor: avoidCalling ? '#593cfb' : '#cbd5e1',
                      backgroundColor: avoidCalling ? '#593cfb' : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      {avoidCalling && <LucideIcon name="Check" size={12} color="#ffffff" />}
                    </View>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#475569' }}>
                      Avoid calling before reaching the location
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Card 2: Coupons */}
              <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <View style={{ backgroundColor: '#f1f5f9', padding: 8, borderRadius: 999 }}>
                    <LucideIcon name="Tag" size={16} color="#083281" />
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#1e293b', flex: 1 }}>
                    Coupons and offers
                  </Text>
                </View>

                {appliedCoupon ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', padding: 12, borderRadius: 12 }}>
                    <View>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: '#065f46' }}>
                        Coupon "{appliedCoupon.code}" Applied
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#047857', marginTop: 1 }}>
                        Saved ₹{appliedCoupon.discountAmount}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={handleRemoveCoupon} style={{ padding: 4 }}>
                      <LucideIcon name="X" size={14} color="#065f46" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ gap: 12 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput
                        placeholder="Enter promo code"
                        placeholderTextColor="#94a3b8"
                        value={couponCode}
                        onChangeText={setCouponCode}
                        autoCapitalize="characters"
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: '#cbd5e1',
                          borderRadius: 10,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          fontSize: 12,
                          fontWeight: '600',
                          color: '#334155',
                        }}
                      />
                      <TouchableOpacity
                        onPress={handleApplyCoupon}
                        disabled={isApplyingCoupon}
                        style={{
                          backgroundColor: '#083281',
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 10,
                          justifyContent: 'center',
                        }}
                        activeOpacity={0.8}
                      >
                        {isApplyingCoupon ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#ffffff' }}>Apply</Text>
                        )}
                      </TouchableOpacity>
                    </View>

                    {!!couponError && (
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#ef4444', marginTop: -4, marginLeft: 2 }}>
                        {couponError}
                      </Text>
                    )}

                    {/* Available Coupons */}
                    <View style={{ marginTop: 4 }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
                        Available Coupons
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setCouponCode('N2U_1');
                          if (totalAmount >= 200) {
                            setAppliedCoupon({ code: 'N2U_1', discountAmount: 22 });
                            setCouponError('');
                            Alert.alert('Success', 'Coupon Applied! You got ₹22 discount.');
                          } else {
                            setCouponError(`Coupon not available for this. Add ₹${200 - totalAmount} more to apply.`);
                            setAppliedCoupon(null);
                          }
                        }}
                        activeOpacity={0.9}
                        style={{
                          backgroundColor: '#0f172a',
                          borderRadius: 12,
                          padding: 12,
                          borderWidth: 1,
                          borderColor: '#1e293b'
                        }}
                      >
                        <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '900', letterSpacing: 0.5 }}>
                          ₹22 CASHBACK
                        </Text>
                        <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '700', marginTop: 3 }}>
                          On orders above ₹200
                        </Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, borderTopWidth: 1, borderTopColor: '#1e293b', paddingTop: 8 }}>
                          <View style={{ backgroundColor: '#1e293b', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                            <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '800' }}>N2U_1</Text>
                          </View>
                          <Text style={{ color: '#38bdf8', fontSize: 9, fontWeight: '800' }}>TAP TO APPLY</Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>

              {/* Card 3: Bill Summary */}
              <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#0f172a', marginBottom: 14 }}>
                  Bill summary
                </Text>

                <View style={{ gap: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingBottom: 14, marginBottom: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>Item Total</Text>
                    <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{totalAmount}</Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>Platform fee</Text>
                    <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{platformFee}</Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>GST (5%)</Text>
                    <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{gstAmount}</Text>
                  </View>

                  {appliedCoupon && (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 12, color: '#059669', fontWeight: '600' }}>Promo Discount</Text>
                      <Text style={{ fontSize: 12, color: '#059669', fontWeight: '600' }}>-₹{discountAmount}</Text>
                    </View>
                  )}
                </View>

                {/* Amount Display */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 20 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>Amount to pay</Text>
                  <Text style={{ fontSize: 24, fontWeight: '600', color: '#0f172a' }}>
                    ₹{grandTotal}
                  </Text>
                </View>

                {/* Confirm Action Button */}
                <TouchableOpacity
                  onPress={handlePlaceOrder}
                  disabled={isPlaceOrderLoading}
                  style={{
                    backgroundColor: '#593cfb',
                    borderRadius: 12,
                    paddingVertical: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isPlaceOrderLoading ? 0.7 : 1,
                  }}
                  activeOpacity={0.8}
                >
                  {isPlaceOrderLoading ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={{ fontSize: 15, fontWeight: '600', color: '#ffffff' }}>
                      Book Now
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

            </View>

          </View>
        </ScrollView>
      )}

      {/* Address Custom Modal */}
      <Modal
        visible={addressModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddressModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 440, backgroundColor: '#ffffff', borderRadius: 20, padding: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 10 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 16 }}>
              Add Address Details
            </Text>

            <View style={{ gap: 14, marginBottom: 20 }}>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', marginBottom: 6 }}>Flat / House No. / Building Name</Text>
                <TextInput
                  placeholder="e.g. Flat 301, Sunrise Apts"
                  placeholderTextColor="#94a3b8"
                  value={flatNo}
                  onChangeText={setFlatNo}
                  style={{
                    borderWidth: 1,
                    borderColor: '#cbd5e1',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 13,
                    color: '#334155',
                  }}
                />
              </View>

              <View>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', marginBottom: 6 }}>Street Address / Area</Text>
                <TextInput
                  placeholder="e.g. Madhapur Road"
                  placeholderTextColor="#94a3b8"
                  value={streetAddress}
                  onChangeText={setStreetAddress}
                  style={{
                    borderWidth: 1,
                    borderColor: '#cbd5e1',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 13,
                    color: '#334155',
                  }}
                />
              </View>

              <View>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', marginBottom: 6 }}>Landmark (Optional)</Text>
                <TextInput
                  placeholder="e.g. Near Metro Station"
                  placeholderTextColor="#94a3b8"
                  value={landmark}
                  onChangeText={setLandmark}
                  style={{
                    borderWidth: 1,
                    borderColor: '#cbd5e1',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 13,
                    color: '#334155',
                  }}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setAddressModalVisible(false)}
                style={{ flex: 1, paddingVertical: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  const combined = `${flatNo ? flatNo + ', ' : ''}${streetAddress}${landmark ? ' (Landmark: ' + landmark + ')' : ''}`;
                  setSavedAddress(combined);
                  setAddressModalVisible(false);
                }}
                style={{ flex: 1, paddingVertical: 12, backgroundColor: '#593cfb', borderRadius: 10, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#ffffff' }}>Save Address</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Payment Method Modal ── */}
      <Modal
        visible={showPaymentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaymentModal(false)}
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: '#1e293b', textAlign: 'center', marginBottom: 4 }}>
              Select Payment Method
            </Text>
            <Text style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center', marginBottom: 20 }}>
              Choose how you want to pay for this booking
            </Text>

            {/* UPI */}
            <TouchableOpacity
              onPress={() => setPaymentMethod('UPI')}
              style={{
                flexDirection: 'row', alignItems: 'center',
                borderWidth: 2, borderColor: paymentMethod === 'UPI' ? '#083281' : '#e2e8f0',
                borderRadius: 16, padding: 16, marginBottom: 12, backgroundColor: '#fff'
              }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                <LucideIcon name="QrCode" size={20} color="#083281" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#1e293b' }}>UPI / Online Pay</Text>
                <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>Google Pay, PhonePe, Cards</Text>
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: paymentMethod === 'UPI' ? '#083281' : '#cbd5e1', alignItems: 'center', justifyContent: 'center' }}>
                {paymentMethod === 'UPI' && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#083281' }} />}
              </View>
            </TouchableOpacity>

            {/* Wallet */}
            <TouchableOpacity
              onPress={() => setPaymentMethod('Wallet')}
              style={{
                flexDirection: 'row', alignItems: 'center',
                borderWidth: 2, borderColor: paymentMethod === 'Wallet' ? '#083281' : '#e2e8f0',
                borderRadius: 16, padding: 16, marginBottom: 12, backgroundColor: '#fff'
              }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#f0fdf4', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                <LucideIcon name="Wallet" size={20} color="#16a34a" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#1e293b' }}>Wallet Balance</Text>
                <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>Available: ₹{walletBalance}</Text>
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: paymentMethod === 'Wallet' ? '#083281' : '#cbd5e1', alignItems: 'center', justifyContent: 'center' }}>
                {paymentMethod === 'Wallet' && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#083281' }} />}
              </View>
            </TouchableOpacity>

            {/* Cash */}
            <TouchableOpacity
              onPress={() => setPaymentMethod('Cash')}
              style={{
                flexDirection: 'row', alignItems: 'center',
                borderWidth: 2, borderColor: paymentMethod === 'Cash' ? '#083281' : '#e2e8f0',
                borderRadius: 16, padding: 16, marginBottom: 20, backgroundColor: '#fff'
              }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#fefce8', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                <LucideIcon name="DollarSign" size={20} color="#ca8a04" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#1e293b' }}>Cash on Delivery</Text>
                <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>Pay worker after service completes</Text>
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: paymentMethod === 'Cash' ? '#083281' : '#cbd5e1', alignItems: 'center', justifyContent: 'center' }}>
                {paymentMethod === 'Cash' && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#083281' }} />}
              </View>
            </TouchableOpacity>

            {/* Total */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 14, color: '#64748b' }}>Total Amount:</Text>
              <Text style={{ fontSize: 20, fontWeight: '600', color: '#083281' }}>₹{grandTotal}</Text>
            </View>

            {/* Proceed to Pay */}
            <TouchableOpacity
              onPress={handleProceedToPay}
              style={{ backgroundColor: '#083281', borderRadius: 16, padding: 16, alignItems: 'center', marginBottom: 12 }}
            >
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>
                Proceed to Pay
              </Text>
            </TouchableOpacity>

            {/* Cancel */}
            <TouchableOpacity onPress={() => setShowPaymentModal(false)} style={{ alignItems: 'center', padding: 12 }}>
              <Text style={{ color: '#64748b', fontSize: 15, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Payment Success Popup ── */}
      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)' }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 28, padding: 36, alignItems: 'center', width: 280, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 30, elevation: 20 }}>
            <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#dcfce7', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
              <LucideIcon name="Check" size={40} color="#16a34a" />
            </View>
            <Text style={{ fontSize: 22, fontWeight: '800', color: '#1e293b', marginBottom: 8 }}>Payment Successful!</Text>
            <Text style={{ fontSize: 14, color: '#94a3b8', textAlign: 'center' }}>Your booking is being confirmed...</Text>
          </View>
        </View>
      </Modal>

      {/* WebView payment checkout modal */}
      {showWebViewPayment && (
        <Modal visible={showWebViewPayment} animationType="slide">
          <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }}>
            <View style={{ height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#1e293b' }}>Payment Checkout</Text>
              <TouchableOpacity onPress={() => setShowWebViewPayment(false)} style={{ padding: 6 }}>
                <LucideIcon name="X" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            {WebViewComponent && (
              <WebViewComponent
                source={{ html: webViewUrl }}
                style={{ flex: 1 }}
                onMessage={async (event: any) => {
                  try {
                    const data = JSON.parse(event.nativeEvent.data);
                    console.log('[WebView Event]', data);
                    if (data.event === 'payment.success') {
                      setShowWebViewPayment(false);
                      setIsPlaceOrderLoading(true);
                      // Verify signature for all bookings
                      try {
                        for (const bId of placedBookingIds) {
                          await apiClient.post('/razorpay/verify-payment', {
                            razorpay_payment_id: data.paymentId,
                            razorpay_order_id: data.orderId,
                            razorpay_signature: data.signature,
                            bookingId: bId,
                          });
                        }
                        await useStore.getState().checkAuth();
                        if (mode === 'store') {
                          addB2BOrder(checkoutItems);
                        }
                        clearCart();
                        clearServiceCart();
                        setShowWebViewPayment(false);
                        const targetBookingId = placedBookingIds[0];
                        if (targetBookingId) {
                          navigation.navigate('LiveTracking', { bookingId: targetBookingId });
                        } else {
                          navigation.navigate('Main', { screen: 'BookingsTab' });
                        }
                      } catch (err: any) {
                        Alert.alert('Verification Failed', err.response?.data?.message || err.message);
                      } finally {
                        setIsPlaceOrderLoading(false);
                      }
                    } else if (data.event === 'payment.failed' || data.event === 'payment.cancelled') {
                      setShowWebViewPayment(false);
                      Alert.alert('Payment Status', data.error || 'Payment failed or cancelled.');
                    }
                  } catch (err) {
                    console.warn('Error parsing WebView message:', err);
                  }
                }}
              />
            )}
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  gradientButton: {
    backgroundColor: '#083281',
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
});

export default CartScreen;
