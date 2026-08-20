import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Modal, Image, Alert, Platform, Dimensions } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { SERVICE_IMAGES, SUB_SERVICES_METADATA, MOCK_CATEGORIES, MOCK_SUBCATEGORIES } from '../constants/mockData';
import { useResponsive } from '../lib/useResponsive';
// @ts-ignore
import RentalsHomeScreen from './rentals/RentalsHomeScreen';
import DeliveryFlowScreen from './DeliveryFlowScreen';
// @ts-ignore
import B2BHomeScreen from './b2b/B2BHomeScreen';
// @ts-ignore
import B2BSearchScreen from './b2b/B2BSearchScreen';
// @ts-ignore
import B2BDashboardScreen from './b2b/B2BDashboardScreen';

const B2BWrapperView = ({ navigation, route }: any) => {
  const [b2bTab, setB2bTab] = useState<'home' | 'search' | 'dashboard'>('home');

  // Reset to Home tab every time this component is shown via B2B navigation
  useEffect(() => {
    setB2bTab('home');
  }, [route?.params?.categoryId, route?.params?.subcategoryId]);

  return (
    <View style={{ flex: 1, minWidth: 0, backgroundColor: '#f8fafc' }}>
      <View style={{ flex: 1 }}>
        {b2bTab === 'home' && <B2BHomeScreen navigation={navigation} route={{ ...route, params: { ...route?.params, embedded: true } }} />}
        {b2bTab === 'search' && <B2BSearchScreen navigation={navigation} route={{ ...route, params: { ...route?.params, embedded: true } }} />}
        {b2bTab === 'dashboard' && <B2BDashboardScreen navigation={navigation} route={{ ...route, params: { ...route?.params, embedded: true } }} />}
      </View>

      {/* B2B Bottom Navigation Bar (Image 1 style) */}
      <View style={{
        flexDirection: 'row',
        height: 58,
        backgroundColor: '#ffffff',
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingBottom: 4,
      }}>
        <TouchableOpacity
          onPress={() => setB2bTab('home')}
          style={{ alignItems: 'center', justifyContent: 'center', flex: 1, height: '100%' }}
          activeOpacity={0.7}
        >
          <LucideIcon name="Home" size={20} color={b2bTab === 'home' ? '#2ea01b' : '#64748b'} />
          <Text style={{ fontSize: 11, fontWeight: b2bTab === 'home' ? '700' : '500', color: b2bTab === 'home' ? '#2ea01b' : '#64748b', marginTop: 3 }}>
            Home
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setB2bTab('search')}
          style={{ alignItems: 'center', justifyContent: 'center', flex: 1, height: '100%' }}
          activeOpacity={0.7}
        >
          <LucideIcon name="Search" size={20} color={b2bTab === 'search' ? '#2ea01b' : '#64748b'} />
          <Text style={{ fontSize: 11, fontWeight: b2bTab === 'search' ? '700' : '500', color: b2bTab === 'search' ? '#2ea01b' : '#64748b', marginTop: 3 }}>
            Search
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setB2bTab('dashboard')}
          style={{ alignItems: 'center', justifyContent: 'center', flex: 1, height: '100%' }}
          activeOpacity={0.7}
        >
          <LucideIcon name="Briefcase" size={20} color={b2bTab === 'dashboard' ? '#2ea01b' : '#64748b'} />
          <Text style={{ fontSize: 11, fontWeight: b2bTab === 'dashboard' ? '700' : '500', color: b2bTab === 'dashboard' ? '#2ea01b' : '#64748b', marginTop: 3 }}>
            Dashboard
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

interface CustomFilterOption {
  title: string;
  subtitle: string;
  options: string[];
}

const SUB_SERVICE_FILTERS: Record<string, CustomFilterOption> = {
  // House Workers subcategories
  'bathroom-cleaning': {
    title: 'Sanitization Level',
    subtitle: 'Choose deep scrubbing or general wipe',
    options: ['Standard Wipe', 'Deep Scrubbing & Sanitization (+₹50)']
  },
  'fridge-cleaning': {
    title: 'Odor Treatment',
    subtitle: 'Deep odor treatment with active charcoal',
    options: ['Shelves clean only', 'Odor Removal & Sanitization']
  },
  'packing-unpacking': {
    title: 'Fragile Handling',
    subtitle: 'Specify if premium bubble wrapping is required',
    options: ['General Items', 'Fragile & Glassware (+₹100)']
  },
  'utensils': {
    title: 'Load Volume',
    subtitle: 'Estimate quantity of utensils to wash',
    options: ['Standard Daily Load', 'Heavy Party/Festival Load']
  },
  'kitchen-prep': {
    title: 'Ingredient Selection',
    subtitle: 'Specify kitchen preparation food choices',
    options: ['Vegetarian Prep Only', 'Veg & Non-Veg Allowed']
  },
  'dusting-wiping': {
    title: 'Surface Detail',
    subtitle: 'Choose deep dusting or surface clean',
    options: ['High Surface Wiping', 'Full House Deep Dusting']
  },
  'sweeping-mopping': {
    title: 'Floor Treatment',
    subtitle: 'Choose floor shining or dry vacuuming',
    options: ['Standard Mopping', 'Disinfectant Floor Scrubbing']
  },
  'laundry': {
    title: 'Fabric Separation',
    subtitle: 'Specify special laundry treatment',
    options: ['Daily Wear Only', 'Delicate Silks & Wool separator']
  },
  'ironing-folding': {
    title: 'Crease Removal Style',
    subtitle: 'Choose ironing press detail',
    options: ['Standard Neat Fold', 'Steam Ironing Press (+₹30)']
  },
  'kitchen-cleaning': {
    title: 'Degreasing Service',
    subtitle: 'Specify chimney slab degreasing priority',
    options: ['Platform Slab Polish', 'Heavy Chimney Degreasing']
  },
  'balcony-cleaning': {
    title: 'Cleaning Focus',
    subtitle: 'Select balcony area tasks or full cleaning options',
    options: ['Floor scrubbing', 'Railing dusting & Plant area clean']
  },
  'hourly-bookings': {
    title: 'Focus Task Area',
    subtitle: 'Select main priority task for hourly booking',
    options: ['General Cleaning', 'Errands & Outdoor Help']
  },

  // 34 Skilled Professionals categories & sub-services
  'electrician': {
    title: 'Electrician Sub-Service',
    subtitle: 'Select the specific electrical help required',
    options: ['book an advisor', 'Fan Installation', 'Fan Uninstallation', 'Fan Capacitor Replacement', 'Fan Regulator Repair', 'Fan Speed Issue', 'Fan Noise Issue', 'Fan Balancing', 'Fan General Service', 'Switch Board Repair', 'Wiring Repair', 'Light', 'Inverter', 'UPS Repair', 'MCB/Fuse Repair', 'Door Bell Installation', 'Smart Home Setup']
  },
  'plumber': {
    title: 'Plumbing Sub-Service',
    subtitle: 'Select the specific plumbing help required',
    options: ['book an advisor', 'Tap Repair', 'Pipe Leakage Repair', 'Bathroom Plumbing', 'Kitchen Plumbing', 'Water Tank Cleaning', 'Toilet Installation', 'Wash Basin Installation', 'Shower Installation', 'Motor Repair', 'Water Heater Connection']
  },
  'carpenter': {
    title: 'Carpenter Sub-Service',
    subtitle: 'Select the specific carpentry help required',
    options: ['book an advisor', 'Furniture Assembly', 'Door Repair', 'Window Repair', 'Modular Furniture Setup', 'Wardrobe Installation', 'Bed Installation', 'Table Repair', 'Chair Repair', 'Wooden Partition', 'TV Unit Installation', 'Kitchen Cabinet Work', 'Office Furniture Setup', 'Shelf Installation', 'Wooden Polishing']
  },
  'ac-cooling': {
    title: 'AC & Cooling Sub-Service',
    subtitle: 'Select the specific cooling service required',
    options: ['book an advisor', 'Installation', 'Uninstallation', 'General Service', 'Deep Cleaning', 'Jet Service', 'Gas Refilling', 'Cooling Issue Repair', 'Water Leakage Repair', 'Compressor Repair', 'PCB Repair', 'Fan Motor Repair', 'Thermostat Repair', 'Remote Setup', 'Annual Maintenance (AMC)']
  },
  'appliance-repair': {
    title: 'Appliance Repair Sub-Service',
    subtitle: 'Select the appliance requiring repair services',
    options: ['book an advisor', 'Washing Machine Repair', 'Refrigerator Repair', 'Microwave Repair', 'TV Repair', 'RO Water Purifier Repair', 'Geyser Repair', 'Chimney Repair', 'Induction Stove Repair', 'Vacuum Cleaner Repair']
  },
  'chimney-repair': {
    title: 'Chimney Repair Sub-Service',
    subtitle: 'Select the specific chimney help required',
    options: ['book an advisor', 'Chimney Cleaning', 'Chimney Installation', 'Chimney Uninstallation', 'Chimney Repair', 'Filter Cleaning', 'Filter Replacement', 'Motor Repair']
  },
  'painting': {
    title: 'Painting Sub-Service',
    subtitle: 'Select the painting service required',
    options: ['book an advisor', 'Interior Painting', 'Exterior Painting', 'Wall Putty', 'Texture Painting', 'Waterproof Painting', 'Office Painting', 'Apartment Painting', 'Wood Painting', 'Metal Painting', 'Door Polishing', 'Wall Crack Repair']
  },
  'welding-fabrication': {
    title: 'Welding & Fabrication Sub-Service',
    subtitle: 'Select the welding or fabrication service',
    options: ['book an advisor', 'Gate Welding', 'Grill Installation', 'Iron Fabrication', 'Steel Work', 'Window Grill Repair', 'Staircase Fabrication', 'Roofing Structure', 'Industrial Welding', 'Metal Cutting', 'Sheet Work']
  },
  'cctv-security': {
    title: 'CCTV & Security Sub-Service',
    subtitle: 'Select the security system service required',
    options: ['book an advisor', 'CCTV Installation', 'CCTV Repair', 'DVR Setup', 'Security Camera Wiring', 'Biometric Setup', 'Smart Lock Installation', 'Video Door Phone Setup', 'Office Surveillance Setup', 'Apartment Security Setup']
  },
  'internet-network': {
    title: 'Internet & Network Sub-Service',
    subtitle: 'Select the networking service required',
    options: ['book an advisor', 'WiFi Installation', 'Router Setup', 'LAN Cable Setup', 'Office Network Setup', 'Internet Troubleshooting', 'Fiber Connection Support', 'Network Maintenance', 'Smart Device Setup']
  },
  'home-automation': {
    title: 'Home Automation Sub-Service',
    subtitle: 'Select the automation setup required',
    options: ['book an advisor', 'Smart Light Setup', 'Smart Switch Installation', 'Alexa Setup', 'Google Home Setup', 'Smart Door Lock Setup', 'Smart Camera Setup']
  },
  'mobile-computer': {
    title: 'Mobile & Computer Repair',
    subtitle: 'Select the hardware/software repair service',
    options: ['book an advisor', 'Mobile Screen Repair', 'Laptop Repair', 'Software Installation', 'Printer Setup', 'PC Assembly', 'Virus Removal', 'Data Recovery', 'OS Installation', 'Hardware Upgrade', 'CCTV Monitor Setup']
  },
  'mason-tile': {
    title: 'Mason & Tile Sub-Service',
    subtitle: 'Select the tile or masonry service required',
    options: ['book an advisor', 'Tile Installation', 'Marble Work', 'Granite Work', 'Brick Work', 'Cement Repair', 'Wall Construction', 'Flooring Work', 'Bathroom Renovation', 'Kitchen Renovation']
  },
  'false-ceiling': {
    title: 'False Ceiling Sub-Service',
    subtitle: 'Select the interior partition or ceiling work',
    options: ['book an advisor', 'POP Ceiling', 'Gypsum Ceiling', 'Wall Panels', 'Decorative Lighting', 'Interior Partition', 'Modular Interior Setup', 'Office Interior Work']
  },
  'glass-aluminium': {
    title: 'Glass & Aluminium Sub-Service',
    subtitle: 'Select the glass or partition work required',
    options: ['book an advisor', 'Glass Installation', 'Glass Door Repair', 'Aluminium Partition', 'Sliding Window Setup', 'Office Glass Work', 'Balcony Glass Setup']
  },
  'refrigerator': {
    title: 'Refrigerator Sub-Service',
    subtitle: 'Select the specific refrigerator help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Cooling Issue Repair', 'Gas Refilling', 'Compressor Repair', 'PCB Repair', 'Door Gasket Replacement', 'Water Leakage Repair', 'Thermostat Repair', 'Defrost Issue Repair', 'Deep Cleaning']
  },
  'washing-machine': {
    title: 'Washing Machine Sub-Service',
    subtitle: 'Select the specific washing machine help required',
    options: ['book an advisor', 'Top Load Installation', 'Front Load Installation', 'General Service', 'Drum Cleaning', 'Water Leakage Repair', 'Drainage Issue', 'Spin Issue', 'Motor Repair', 'PCB Repair', 'Door Lock Repair', 'Deep Cleaning']
  },
  'television': {
    title: 'Television Sub-Service',
    subtitle: 'Select the specific television help required',
    options: ['book an advisor', 'Wall Mount Installation', 'Uninstallation', 'Screen Repair', 'Display Issue', 'Speaker Repair', 'Motherboard Repair', 'Remote Setup', 'Smart TV Installation']
  },
  'microwave-oven': {
    title: 'Microwave Oven Sub-Service',
    subtitle: 'Select the specific microwave help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Heating Issue', 'Magnetron Replacement', 'Door Repair', 'PCB Repair', 'Touch Panel Repair', 'Cleaning Service']
  },
  'water-purifier': {
    title: 'Water Purifier Sub-Service',
    subtitle: 'Select the specific water purifier help required',
    options: ['book an advisor', 'Installation', 'Uninstallation', 'General Service', 'Filter Replacement', 'Membrane Replacement', 'Water Leakage Repair', 'Water Quality Check', 'Pump Repair', 'AMC']
  },
  'geyser': {
    title: 'Geyser Sub-Service',
    subtitle: 'Select the specific geyser help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Heating Issue', 'Thermostat Repair', 'Heating Element Replacement', 'Water Leakage Repair', 'Switch Repair', 'Safety Inspection']
  },
  'kitchen-chimney': {
    title: 'Kitchen Chimney Sub-Service',
    subtitle: 'Select the specific chimney help required',
    options: ['book an advisor', 'Installation', 'Uninstallation', 'Deep Cleaning', 'Filter Cleaning', 'Filter Replacement', 'Motor Repair', 'Suction Issue Repair', 'PCB Repair', 'General Service']
  },
  'hob-gas-stove': {
    title: 'Hob / Gas Stove Sub-Service',
    subtitle: 'Select the specific stove help required',
    options: ['book an advisor', 'Installation', 'Burner Cleaning', 'Ignition Repair', 'Gas Leakage Check', 'Jet Cleaning', 'Knob Replacement', 'General Service']
  },
  'dishwasher': {
    title: 'Dishwasher Sub-Service',
    subtitle: 'Select the specific dishwasher help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Water Leakage Repair', 'Drainage Issue', 'Motor Repair', 'Spray Arm Cleaning', 'PCB Repair', 'Deep Cleaning']
  },
  'ceiling-fan': {
    title: 'Ceiling Fan Sub-Service',
    subtitle: 'Select the specific ceiling fan help required',
    options: ['book an advisor', 'Installation', 'Uninstallation', 'Capacitor Replacement', 'Regulator Repair', 'Speed Issue', 'Noise Issue', 'Balancing', 'General Service']
  },
  'air-cooler': {
    title: 'Air Cooler Sub-Service',
    subtitle: 'Select the specific cooler help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Pump Repair', 'Motor Repair', 'Cooling Pad Replacement', 'Water Leakage Repair', 'Deep Cleaning']
  },
  'inverter-ups': {
    title: 'Inverter & UPS Sub-Service',
    subtitle: 'Select the specific inverter help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Battery Replacement', 'Backup Issue Repair', 'Wiring Inspection', 'PCB Repair', 'Battery Water Filling', 'AMC']
  },
  'vacuum-cleaner': {
    title: 'Vacuum Cleaner Sub-Service',
    subtitle: 'Select the specific vacuum cleaner help required',
    options: ['book an advisor', 'General Service', 'Motor Repair', 'Filter Replacement', 'Suction Issue Repair', 'Hose Replacement', 'Deep Cleaning']
  },
  'mixer-grinder': {
    title: 'Mixer Grinder Sub-Service',
    subtitle: 'Select the specific grinder help required',
    options: ['book an advisor', 'General Service', 'Motor Repair', 'Blade Replacement', 'Jar Replacement', 'Switch Repair', 'Wiring Repair']
  },
  'induction-cooktop': {
    title: 'Induction Cooktop Sub-Service',
    subtitle: 'Select the specific cooktop help required',
    options: ['book an advisor', 'General Service', 'Heating Issue', 'PCB Repair', 'Display Repair', 'Power Supply Repair']
  },
  'coffee-machine': {
    title: 'Coffee Machine Sub-Service',
    subtitle: 'Select the specific coffee machine help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Cleaning', 'Pump Repair', 'Boiler Repair', 'Descaling']
  },
  'generator': {
    title: 'Generator Sub-Service',
    subtitle: 'Select the specific generator help required',
    options: ['book an advisor', 'Installation', 'General Service', 'Oil Change', 'Battery Replacement', 'Starting Issue Repair', 'AMC']
  },
  'solar-system': {
    title: 'Solar System Sub-Service',
    subtitle: 'Select the specific solar system help required',
    options: ['book an advisor', 'Panel Installation', 'Panel Cleaning', 'Inverter Repair', 'Battery Service', 'Wiring Inspection', 'Performance Check', 'Annual Maintenance']
  }
};

const DEFAULT_FILTER: CustomFilterOption = {
  title: 'Service Speed Priority',
  subtitle: 'Select standard speed or express assignment',
  options: ['Standard Speed', 'Express Assignment (+₹40)']
};

const SUB_SERVICE_IMAGES: Record<string, any> = {

  // Local withnobg Image Assets Overrides
  'geyser': require('../../assets/withnobg/geyser.png'),
  'Geyser': require('../../assets/withnobg/geyser.png'),
  'kitchen-chimney': require('../../assets/withnobg/kitchenchimney.png'),
  'Kitchen Chimney': require('../../assets/withnobg/kitchenchimney.png'),
  'dishwasher': require('../../assets/withnobg/dishwasher.png'),
  'Dishwasher': require('../../assets/withnobg/dishwasher.png'),
  'dishwasher-repair': require('../../assets/withnobg/dishwasher.png'),
  'Dishwasher Repair': require('../../assets/withnobg/dishwasher.png'),
  'ceiling-fan': require('../../assets/withnobg/fan.png'),
  'Ceiling Fan': require('../../assets/withnobg/fan.png'),
  'air-cooler': require('../../assets/withnobg/fanclean.png'),
  'Air Cooler': require('../../assets/withnobg/fanclean.png'),
  'inverter-ups': require('../../assets/withnobg/ups.png'),
  'Inverter & UPS': require('../../assets/withnobg/ups.png'),
  'vacuum-cleaner': require('../../assets/withnobg/vaccum.png'),
  'Vacuum Cleaner': require('../../assets/withnobg/vaccum.png'),
  'mixer-grinder': require('../../assets/withnobg/mixer.png'),
  'Mixer Grinder': require('../../assets/withnobg/mixer.png'),
  'induction-cooktop': require('../../assets/withnobg/induction.png'),
  'Induction Cooktop': require('../../assets/withnobg/induction.png'),
  'coffee-machine': require('../../assets/withnobg/coffie.png'),
  'Coffee Machine': require('../../assets/withnobg/coffie.png'),
  'generator': require('../../assets/withnobg/generator.png'),
  'Generator': require('../../assets/withnobg/generator.png'),
  'solar-system': require('../../assets/withnobg/solar.png'),
  'Solar System': require('../../assets/withnobg/solar.png'),
  'refrigerator': require('../../assets/withnobg/fridgeclean.png'),
  'Refrigerator': require('../../assets/withnobg/fridgeclean.png'),
  'washing-machine': require('../../assets/withnobg/washmachine.png'),
  'Washing Machine': require('../../assets/withnobg/washmachine.png'),
  'television': require('../../assets/withnobg/tv.png'),
  'Television': require('../../assets/withnobg/tv.png'),
  'microwave-oven': require('../../assets/withnobg/oven.png'),
  'Microwave Oven': require('../../assets/withnobg/oven.png'),
  'water-purifier': require('../../assets/withnobg/waterpurifier.png'),
  'Water Purifier (RO)': require('../../assets/withnobg/waterpurifier.png'),
  'hob-gas-stove': require('../../assets/withnobg/stove.png'),
  'Hob / Gas Stove': require('../../assets/withnobg/stove.png'),

  // House Workers
  'Standard Wipe': require('../../assets/services/bathroom_cleaning.png'),
  'Deep Scrubbing & Sanitization (+₹50)': require('../../assets/services/bathroom_cleaning.png'),
  'Shelves clean only': require('../../assets/services/fridge_cleaning.png'),
  'Odor Removal & Sanitization': require('../../assets/services/fridge_cleaning.png'),
  'General Items': require('../../assets/services/packing_unpacking.png'),
  'Fragile & Glassware (+₹100)': require('../../assets/services/packing_unpacking.png'),
  'Standard Daily Load': require('../../assets/services/utensils.png'),
  'Heavy Party/Festival Load': require('../../assets/services/utensils.png'),
  'Vegetarian Prep Only': require('../../assets/services/kitchen_prep.png'),
  'Veg & Non-Veg Allowed': require('../../assets/services/kitchen_prep.png'),
  'High Surface Wiping': require('../../assets/services/dusting_wiping.png'),
  'Full House Deep Dusting': require('../../assets/services/dusting_wiping.png'),
  'Standard Mopping': require('../../assets/services/sweeping_mopping.png'),
  'Disinfectant Floor Scrubbing': require('../../assets/services/sweeping_mopping.png'),
  'Daily Wear Only': require('../../assets/services/laundry.png'),
  'Delicate Silks & Wool separator': require('../../assets/services/laundry.png'),
  'Standard Neat Fold': require('../../assets/services/ironing_folding.png'),
  'Steam Ironing Press (+₹30)': require('../../assets/services/ironing_folding.png'),
  'Platform Slab Polish': require('../../assets/services/kitchen_cleaning.png'),
  'Heavy Chimney Degreasing': require('../../assets/services/kitchen_cleaning.png'),
  'Floor scrubbing': require('../../assets/services/balcony_cleaning.png'),
  'Railing dusting & Plant area clean': require('../../assets/services/balcony_cleaning.png'),
  'General Cleaning': require('../../assets/services/hourly_bookings.png'),
  'Errands & Outdoor Help': require('../../assets/services/hourly_bookings.png'),
  'Standard Speed': require('../../assets/services/hourly_bookings.png'),
  'Express Assignment (+₹40)': require('../../assets/services/hourly_bookings.png'),



  // Electrician
  'book an advisor': require('../../assets/n2pics/hands.png'),
  'Fan': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Installation': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Uninstallation': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Capacitor Replacement': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Regulator Repair': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Speed Issue': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Noise Issue': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Balancing': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan General Service': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  // 'Switch Board Repair': 'https://chatgpt.com/backend-api/estuary/content?id=file_00000000199c722f829bad82dfb139f0&ts=495054&p=fs&cid=1&sig=23c5182a5e25651ec77d1846fc8b62ed564a080ab4ed7b7b4fd3778eb817effc&v=0',
  'Switch Board Repair': 'https://thumbs.dreamstime.com/b/modular-switchboard-electrical-outlet-interchangeable-white-wall-d-render-283816629.jpg',
  'Wiring Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQGIZIosctkqU6a-fYaA3lYBjTSOE3Oo_isMG3eDaJ8CXB0yJ7QRJiRkOQ&s=10',
  'Light': 'https://www.wgcomunicaciones.com/wp-content/uploads/2024/09/17131012086921.jpg',
  // 'Light Installation': require('../../assets/n2pics/electrian.png'),
  'Inverter': require('../../assets/n2pics/inverter.png'),
  // 'Inverter Installation': require('../../assets/n2pics/electrian.png'),
  'UPS Repair': require('../../assets/n2pics/ups.png'),
  'MCB/Fuse Repair': 'https://img.clevup.in/361734/SKU-0173_2-1711633696342.JPG?width=600&format=webp',
  'Power Failure Check': require('../../assets/n2pics/electrian.png'),
  'Door Bell Installation': 'https://thumbs.dreamstime.com/b/closeup-door-bell-switch-isolated-white-background-showing-featuring-simple-design-positioned-wall-home-button-372468906.jpg',
  // 'CCTV Wiring': require('../../assets/n2pics/electrian.png'),
  'Smart Home Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSTyF_mcdfW129krAGCNqKNGF-goF6-sXHzZyA4QMfsww&s=10',
  'Electrical Safety Inspection': require('../../assets/n2pics/electrian.png'),
  'Generator Connection': require('../../assets/n2pics/electrian.png'),
  'Meter Repair Support': require('../../assets/n2pics/electrian.png'),

  // Plumber
  'Tap Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRlabOMX07bSTGyxN2FCAUUiA414UW27Dg6jZiavTMcEA&s=10',
  'Pipe Leakage Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT6zVL12nexxiBA_jsEEvz06ZF7EW6hftGBXedZqUJ0XQ&s=10',
  'Bathroom Plumbing': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQfBjjKOsKlUeE-cfNfUoinfQtttEFy6f3rWd0CtJ34Xw&s=10',
  'Kitchen Plumbing': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSQ9XypGwJp_nIv7SwsO2bc40QS-o-TI4mkmt8loBRTYw&s=10',
  'Water Tank Cleaning': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT5Oh9NAXX5VCBpmDbtUWWW31jeKemWeOCXSnHSMZkiZw&s=10',
  // 'Drainage Cleaning': require('../../assets/n2pics/plumber.png'),
  'Toilet Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRxyO4JwcTcoG5AnuCH06c7FwgulSVl2hCpyZP2-ptWBQ&s=10',
  'Wash Basin Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_fK8iSwPN4ykwOW3zsJi8n8T94sBvF-D9BvymAynjBg&s=10',
  'Shower Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSVJR7nMp7_-yOL0gclee16TtXr1BdT9YzcwwYr-T1t8g&s=10',
  'Motor Repair': 'https://tiimg.tistatic.com/fp/1/008/121/three-phase-submersible-water-pump-motor-repair-service-743.jpg',
  'Water Heater Connection': 'https://thumbs.dreamstime.com/b/laundry-ironing-board-close-up-view-domestic-water-heater-installation-focus-pipes-connections-under-447981762.jpg',
  // 'Borewell Plumbing': require('../../assets/n2pics/plumber.png'),
  // 'Water Pressure Fix': require('../../assets/n2pics/plumber.png'),
  // 'Emergency Plumbing': require('../../assets/n2pics/plumber.png'),

  // Carpenter
  'Furniture Assembly': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT7bpC4bueoPdjoAiYvdGCN0MHCIY2pCy_S3pJ4EIeaHQ&s=10',
  'Door Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQAxqDsfl5Br6qB9spKgq-1d4EksHB4YHGQtOaW8zD2pA&s=10',
  'Window Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS_Z_nZrkFjUR_TQa2s5IMxLoWWE96QkohAQPeynkQijQ&s=10',
  'Modular Furniture Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQvwfmME0DDcoIwxTKk1CqQDUrxbRWq1uC0lznoziLZxA&s=10',
  'Wardrobe Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS2dhBsd38_AJPh0hmGZba64ZsuzfYKpoyMY5iHycj3UA&s',
  'Bed Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQpXSt9fawcBKdVW0rc65d33wmSrDPBUrPcP3bCykKMwg&s=10',
  'Table Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR4Hg5pdsnL_0D3x7L5-3JYFgcna7EvEefic4nPYNWQHw&s=10',
  'Chair Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQP5qskS31lqNlfC5LiIjX9np7cvk_4zvXxKHSb6duv7Q&s=10',
  'Wooden Partition': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQQmlPKym1tQxRla7iFkmtLs0ESZ5u2RR2_JZieqlahLg&s=10',
  'TV Unit Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ8xMWR2uBm65lD83SbvqWeIG_-VZV3QYwzRkg5Uqvv1Q&s=10',
  'Kitchen Cabinet Work': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRaYYD7jDGzTaurK9219WiuJj3wvTLkIjcvV9N9KI2o0Q&s=10',
  'Office Furniture Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT1FUb8EBc7HcVw6jrK9uNUViUi6JyYv546G8KV9BSjfg&s=10',
  'Shelf Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR-VZRclMwDHpQ_vey1YmYvbQPKGeNi9gbUi0EQesCfVA&s=10',
  'Wooden Polishing': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSs7nre4uT2m6OI0Sv-drXTcQgeQhqzhNIq3d4ERYpsTw&s=10',

  // AC & Cooling
  'AC Installation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'AC Uninstallation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'AC Gas Filling': 'https://ajmeracservice.com/wp-content/uploads/2023/07/ac-gas-filling-ajmer-city.jpg',
  // 'AC Repair': '',
  'AC General Service': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'AC Deep Cleaning': 'https://5.imimg.com/data5/SELLER/Default/2024/3/398728093/EJ/KO/UZ/23529113/ac-deep-clean-water-jet.jpg',
  'air-conditioner-Installation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'air-conditioner-Uninstallation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'air-conditioner-Gas Refilling': 'https://ajmeracservice.com/wp-content/uploads/2023/07/ac-gas-filling-ajmer-city.jpg',
  'air-conditioner-General Service': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'air-conditioner-Deep Cleaning': 'https://5.imimg.com/data5/SELLER/Default/2024/3/398728093/EJ/KO/UZ/23529113/ac-deep-clean-water-jet.jpg',
  'air-conditioner-Cooling Issue Repair': 'https://www.macoolcomforts.com/wp-content/uploads/2025/01/ma-blog-1-banner.png',
  'air-conditioner-Water Leakage Repair': 'https://www.bluefrosthvac.com/wp-content/uploads/2024/11/Air-Conditioning-Dripping-Water.jpg',
  'ac-cooling-Installation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'ac-cooling-Uninstallation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'ac-cooling-Gas Refilling': 'https://ajmeracservice.com/wp-content/uploads/2023/07/ac-gas-filling-ajmer-city.jpg',
  'ac-cooling-General Service': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'ac-cooling-Deep Cleaning': 'https://5.imimg.com/data5/SELLER/Default/2024/3/398728093/EJ/KO/UZ/23529113/ac-deep-clean-water-jet.jpg',
  'ac-cooling-Cooling Issue Repair': 'https://www.macoolcomforts.com/wp-content/uploads/2025/01/ma-blog-1-banner.png',
  'ac-cooling-Water Leakage Repair': 'https://www.bluefrosthvac.com/wp-content/uploads/2024/11/Air-Conditioning-Dripping-Water.jpg',

  // Refrigerator specific
  'refrigerator-General Service': 'https://www.cyborgservices.in/wp-content/uploads/2019/05/fridge-repair-500x500.jpeg',
  'refrigerator-Cooling Issue Repair': 'https://www.cyborgservices.in/wp-content/uploads/2019/05/fridge-repair-500x500.jpeg',
  'refrigerator-Installation': 'https://www.cyborgservices.in/wp-content/uploads/2019/05/fridge-repair-500x500.jpeg',
  'refrigerator-Gas Refilling': 'https://ajmeracservice.com/wp-content/uploads/2023/07/ac-gas-filling-ajmer-city.jpg',

  // Washing Machine specific
  'washing-machine-General Service': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTEK3ptlDvyMvGw9ap5sAVrTtWqPs2E5ImPP3Xydgwx3_is3QB1CqjoogM&s=10',
  'washing-machine-Top Load Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTEK3ptlDvyMvGw9ap5sAVrTtWqPs2E5ImPP3Xydgwx3_is3QB1CqjoogM&s=10',
  'washing-machine-Front Load Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTEK3ptlDvyMvGw9ap5sAVrTtWqPs2E5ImPP3Xydgwx3_is3QB1CqjoogM&s=10',

  // Television specific
  'television-Wall Mount Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSqZDFyBAJVQKmi_Gi4naD3fcyslGqVY1_IWqMTWFIQKQ&s=10',
  'television-Display Issue': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSqZDFyBAJVQKmi_Gi4naD3fcyslGqVY1_IWqMTWFIQKQ&s=10',
  'television-Screen Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSqZDFyBAJVQKmi_Gi4naD3fcyslGqVY1_IWqMTWFIQKQ&s=10',

  // Microwave Oven specific
  'microwave-oven-General Service': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTEp0kf2hNCTBb8oHb04rM3OLkwOEvxth5zZ-ekdh2VLA&s=10',
  'microwave-oven-Heating Issue': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTEp0kf2hNCTBb8oHb04rM3OLkwOEvxth5zZ-ekdh2VLA&s=10',

  // Water Purifier specific
  'water-purifier-General Service': 'https://kavyarosolutions.com/wp-content/uploads/2024/05/ro-water-purifier-repair-500x500-1.jpg',
  'water-purifier-Installation': 'https://kavyarosolutions.com/wp-content/uploads/2024/05/ro-water-purifier-repair-500x500-1.jpg',

  // Geyser specific
  'geyser-General Service': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQtjU9yaPca87A01DXP0sh0CKBAcKgUdGUUBs8M7TjSdbJVTvVsFOOStYI&s=10',
  'geyser-Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQtjU9yaPca87A01DXP0sh0CKBAcKgUdGUUBs8M7TjSdbJVTvVsFOOStYI&s=10',

  // Kitchen Chimney specific
  'kitchen-chimney-General Service': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRlBaTjgJJt_waS_q7lyHnrwJ_B9OjJPZXeLGFAlWEEwbECkMq7EE8fVVg&s=10',
  'kitchen-chimney-Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRlBaTjgJJt_waS_q7lyHnrwJ_B9OjJPZXeLGFAlWEEwbECkMq7EE8fVVg&s=10',

  // Hob / Gas Stove specific
  'hob-gas-stove-General Service': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT9hCELB7nvHK6gv7frGT8uZEQYYyJVbCuPbRmfsSUbLX3K7gbEw_ZOZkc3&s=10',
  'hob-gas-stove-Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT9hCELB7nvHK6gv7frGT8uZEQYYyJVbCuPbRmfsSUbLX3K7gbEw_ZOZkc3&s=10',

  // Vacuum Cleaner specific
  'vacuum-cleaner-General Service': 'https://5.imimg.com/data5/SELLER/Default/2022/1/WJ/MH/EU/31695978/15ltr-wet-and-dry-vacuum-cleaner-repair-and-service.jpg',
  'Water Leakage Fix': 'https://www.bluefrosthvac.com/wp-content/uploads/2024/11/Air-Conditioning-Dripping-Water.jpg',
  'Cooling Issue Repair': 'https://www.macoolcomforts.com/wp-content/uploads/2025/01/ma-blog-1-banner.png',
  'Split AC Service': 'https://uttamhomeservices.com/wp-content/uploads/2023/06/44c946669c5d9918156238607df73cbe.jpg',
  'Window AC Service': 'https://cpimg.tistatic.com/03764953/b/4/Window-AC-Installation-Service.jpg',
  'Duct AC Service': 'https://www.trade4asia.com/products-img-24/ductable-ac.jpg',
  // 'Commercial AC Maintenance': require('../../assets/n2pics/ac.png'),

  // Appliance Repair
  'Washing Machine Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTEK3ptlDvyMvGw9ap5sAVrTtWqPs2E5ImPP3Xydgwx3_is3QB1CqjoogM&s=10',
  'Refrigerator Repair': 'https://www.cyborgservices.in/wp-content/uploads/2019/05/fridge-repair-500x500.jpeg',
  'Microwave Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTEp0kf2hNCTBb8oHb04rM3OLkwOEvxth5zZ-ekdh2VLA&s=10',
  'TV Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSqZDFyBAJVQKmi_Gi4naD3fcyslGqVY1_IWqMTWFIQKQ&s=10',
  'RO Water Purifier Repair': 'https://kavyarosolutions.com/wp-content/uploads/2024/05/ro-water-purifier-repair-500x500-1.jpg',
  'Geyser Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQtjU9yaPca87A01DXP0sh0CKBAcKgUdGUUBs8M7TjSdbJVTvVsFOOStYI&s=10',
  'Chimney Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRlBaTjgJJt_waS_q7lyHnrwJ_B9OjJPZXeLGFAlWEEwbECkMq7EE8fVVg&s=10',
  'Induction Stove Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT9hCELB7nvHK6gv7frGT8uZEQYYyJVbCuPbRmfsSUbLX3K7gbEw_ZOZkc3&s=10',
  // 'Mixer Grinder Repair': require('../../assets/n2pics/homeappliances.png'),
  // 'Dishwasher Repair': require('../../assets/n2pics/homeappliances.png'),
  'Vacuum Cleaner Repair': 'https://5.imimg.com/data5/SELLER/Default/2022/1/WJ/MH/EU/31695978/15ltr-wet-and-dry-vacuum-cleaner-repair-and-service.jpg',

  // Painting
  'Interior Painting': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRrLD-OCS_ka9MQnCFfUWWMtXCvbSJhEICbmuRjWU6loQ&s=10',
  'Exterior Painting': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQTMKJxBwRSVjQN1eKppAZO_pjF5NAV1mtPYm5Q33GGNQ&s=10',
  'Wall Putty': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQXFKCRgv8hCh050SOmcZyVU1a860Mkp54plcyIsL1Nvg&s=10',
  'Texture Painting': 'https://5.imimg.com/data5/RU/IX/MY-39970589/interior-desgn-texture-painting-500x500.jpg',
  'Waterproof Painting': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR-QVKUUxxIcg_EKcGhebc7Tr5rjl5tDPjC_4dhcXOw8IxbIC75QBJS54ln&s=10',
  'Office Painting': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQWSwXLvdYMPXbMbjLTo-z0Ul2AdPANZoAkZCOWj7FQm5IYvctFra59q30J&s=10',
  'Apartment Painting': 'https://paintmywalls.in/wp-content/uploads/2023/05/Apartment-painting-Dark-Turquoise-colour-1024x1024.jpg',
  'Wood Painting': 'https://islandpaints.com/wp-content/uploads/2025/05/weekend-wood-paint-project-ideas-768x402-1.webp',
  'Metal Painting': 'https://media.istockphoto.com/id/2012671247/photo/a-man-spray-paints-metal-selective-focus.jpg?s=612x612&w=0&k=20&c=cptMt7IAgsSFLWAPJ8AyrmznvcONSgioKV5zh1tVzPk=',
  'Door Polishing': 'https://5.imimg.com/data5/SELLER/Default/2024/3/401422522/CY/MG/CJ/81362660/wooden-door-polishing-services.jpg',
  'Wall Crack Repair': 'https://www.americanprecastfences.com/wp-content/uploads/How-to-Repair-Cracks-in-Your-Precast-Concrete-Fence.jpeg',

  // Welding & Fabrication
  'Gate Welding': require('../../assets/n2pics/welding.png'),
  'Grill Installation': require('../../assets/n2pics/welding.png'),
  'Iron Fabrication': require('../../assets/n2pics/welding.png'),
  'Steel Work': require('../../assets/n2pics/welding.png'),
  'Window Grill Repair': require('../../assets/n2pics/welding.png'),
  'Staircase Fabrication': require('../../assets/n2pics/welding.png'),
  'Roofing Structure': require('../../assets/n2pics/welding.png'),
  'Industrial Welding': require('../../assets/n2pics/welding.png'),
  'Metal Cutting': require('../../assets/n2pics/welding.png'),
  'Sheet Work': require('../../assets/n2pics/welding.png'),

  // CCTV & Security
  'CCTV Installation': require('../../assets/n2pics/cc.png'),
  'CCTV Repair': require('../../assets/n2pics/cc.png'),
  'DVR Setup': require('../../assets/n2pics/cc.png'),
  'Security Camera Wiring': require('../../assets/n2pics/cc.png'),
  'Biometric Setup': require('../../assets/n2pics/cc.png'),
  'Smart Lock Installation': require('../../assets/n2pics/cc.png'),
  'Video Door Phone Setup': require('../../assets/n2pics/cc.png'),
  'Office Surveillance Setup': require('../../assets/n2pics/cc.png'),
  'Apartment Security Setup': require('../../assets/n2pics/cc.png'),

  // Internet & Network
  'WiFi Installation': require('../../assets/n2pics/internetrepair.png'),
  'Router Setup': require('../../assets/n2pics/internetrepair.png'),
  'LAN Cable Setup': require('../../assets/n2pics/internetrepair.png'),
  'Office Network Setup': require('../../assets/n2pics/internetrepair.png'),
  'Internet Troubleshooting': require('../../assets/n2pics/internetrepair.png'),
  'Fiber Connection Support': require('../../assets/n2pics/internetrepair.png'),
  'Network Maintenance': require('../../assets/n2pics/internetrepair.png'),
  'Smart Device Setup': require('../../assets/n2pics/internetrepair.png'),

  // Home Automation
  'Smart Light Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQpAKX_EFMBykVLiQpDq02LC4CQVv2V2x7wMoxMOzA1Xg&s',
  'Smart Switch Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRukUVQZmTw82kaRfvj9wpk0jX4idgR64RX0q4cpNNPzsvlg0rCwtPir7TS&s=10',
  'Alexa Setup': 'https://m.media-amazon.com/images/G/01/AlexaSkills/2023/LandingPages/AH_SetUp/Alexa_Setup_EchoDevices_600x450.jpg',
  'Google Home Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQbphqOhdSoQf8lauHkqRYVwgdIrzkzjZLYfyu8E9Oj19qNFInIzPD7COI&s=10',
  'Smart Door Lock Setup': 'https://img.magnific.com/free-vector/door-knobs-handles-realistic-composition-with-human-hand-holding-smartphone-unlock-app-front-door_1284-58896.jpg?semt=ais_hybrid&w=740&q=80',
  'Smart Camera Setup': 'https://m.media-amazon.com/images/I/61DtZdM6doL._AC_UF1000,1000_QL80_.jpg',
  // 'Home Automation Consultation': require('../../assets/n2pics/proff.png'),

  // Mobile & Computer
  'Mobile Screen Repair': require('../../assets/n2pics/mobilerepair.png'),
  'Laptop Repair': require('../../assets/n2pics/mobilerepair.png'),
  'Software Installation': require('../../assets/n2pics/mobilerepair.png'),
  'Printer Setup': require('../../assets/n2pics/mobilerepair.png'),
  'PC Assembly': require('../../assets/n2pics/mobilerepair.png'),
  'Virus Removal': require('../../assets/n2pics/mobilerepair.png'),
  'Data Recovery': require('../../assets/n2pics/mobilerepair.png'),
  'OS Installation': require('../../assets/n2pics/mobilerepair.png'),
  'Hardware Upgrade': require('../../assets/n2pics/mobilerepair.png'),
  'CCTV Monitor Setup': require('../../assets/n2pics/mobilerepair.png'),

  // Mason & Tile
  'Tile Installation': 'https://i0.wp.com/simcreteindia.com/wp-content/uploads/2020/04/Floor-Tile-adhesive-Blog-Image.jpg?resize=1024%2C681&ssl=1',
  'Marble Work': 'https://images.jdmagicbox.com/quickquotes/images_main/italian-floor-inlay-work-2189310254-jq9bugvt.jpg',
  'Granite Work': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ16goCTT_YJ2hBtH0b0Lf8OtT1qfOU1wGHvV0ENoWYcrdhhChqIN8Fp7w2&s=10',
  'Brick Work': 'https://media.istockphoto.com/id/622800884/photo/close-up-of-industrial-bricklayer-installing-bricks-on-construction-site.jpg?s=612x612&w=0&k=20&c=5h8_HF5wWNsBw7Pw9YoneA4KhtcPslH5iT1fiW_lJZs=',
  'Cement Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTUlV4s4f9Jvqq5c3V8MhCYluAe-QWyTLf-SaU6jEvx_p189si7Ej1fOHo&s=10',
  'Wall Construction': 'https://web-assets.utecbuild.com/cms/wall_construction_dbe19bdca8.webp',
  'Flooring Work': 'https://thumbs.dreamstime.com/b/worker-installing-new-vinyl-tile-floor-work-laying-flooring-worker-installing-new-vinyl-tile-floor-129391692.jpg',
  'Bathroom Renovation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSyq9a-SPLUeyqtJiD0GsD9jjcs0C6sLBaZalgWNE2xzd2Pe7fu21C26fI&s=10',
  'Kitchen Renovation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQm6CN4veqswZkp8nnWMWUdUo35cLW54OXP7X7Ny4bmVA&s=10',

  // False Ceiling
  'POP Ceiling': 'https://www.indextap.com/blog/wp-content/uploads/2025/01/image-32.jpeg',
  'Gypsum Ceiling': 'https://cpimg.tistatic.com/07223696/b/4/Gypsum-Ceiling-Tiles.jpg',
  'Wall Panels': 'https://www.thewoodveneerhub.com/cdn/shop/files/the-wood-veneer-hub-acoustic-wood-wall-panel-luxury-american-walnut-acoustic-slat-wood-wall-panels-original-slatpanel-46017779859734.jpg?v=1740079145&width=1024',
  'Decorative Lighting': 'https://tiimg.tistatic.com/fp/1/007/616/anchor-decorative-light-for-decoration-in-warm-white-lighting-color-10-15-feet-875.jpg',
  'Interior Partition': 'https://i.pinimg.com/736x/61/81/ba/6181ba89ea54bcd5878ff89969f2c6af.jpg',
  'Modular Interior Setup': 'https://static.wixstatic.com/media/13e327_d21b242500c04416bb279500a445fedb~mv2.jpg/v1/fill/w_476,h_343,al_c,lg_1,q_80/13e327_d21b242500c04416bb279500a445fedb~mv2.jpg',
  'Office Interior Work': 'https://5.imimg.com/data5/SELLER/Default/2023/11/361677133/TO/WX/NZ/51323449/corporate-office-interior-work.jpg',

  // Glass & Aluminium
  'Glass Installation': 'https://t3.ftcdn.net/jpg/02/36/60/40/360_F_236604082_aa6cnxQnGZ9tPxUMxLEDEEJEkf92KL1l.jpg',
  'Glass Door Repair': 'https://content.jdmagicbox.com/comp/def_content/glass-door-repair-and-services/blrlkbjsuv-glass-door-repair-and-services-1-vpfvo.jpg',
  'Aluminium Partition': 'https://d91ztqmtx7u1k.cloudfront.net/ClientContent/Images/ExtraLarge/aluminium-acoustic-aluminum-pa-20240526111412677.JPEG',
  'Sliding Window Setup': 'https://static.wixstatic.com/media/371706_dba9641b7c284216815b1478647f1702~mv2.jpg/v1/fill/w_588,h_416,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/371706_dba9641b7c284216815b1478647f1702~mv2.jpg',
  'Office Glass Work': 'https://5.imimg.com/data5/KR/IB/MY-32196640/office-glass-works-500x500.jpg',
  'Balcony Glass Setup': 'https://tprsglass.com/wp-content/uploads/2024/11/Pic-3-2-1024x683.jpg',

  // Direct Subcategory & Nested Option Images
  'Consultation': require('../../assets/n2pics/hands.png'),
  'Book an Advisor': require('../../assets/n2pics/hands.png'),
  'Others': require('../../assets/n2pics/proff.png'),
  'Pipes & Taps': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT6zVL12nexxiBA_jsEEvz06ZF7EW6hftGBXedZqUJ0XQ&s=10',
  'Switch & socket': 'https://thumbs.dreamstime.com/b/modular-switchboard-electrical-outlet-interchangeable-white-wall-d-render-283816629.jpg',
  'Wiring': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQGIZIosctkqU6a-fYaA3lYBjTSOE3Oo_isMG3eDaJ8CXB0yJ7QRJiRkOQ&s=10',
  'Doorbell & security': 'https://thumbs.dreamstime.com/b/closeup-door-bell-switch-isolated-white-background-showing-featuring-simple-design-positioned-wall-home-button-372468906.jpg',
  'MCB/fuse': 'https://img.clevup.in/361734/SKU-0173_2-1711633696342.JPG?width=600&format=webp',
  'Appliances': require('../../assets/n2pics/homeappliances.png')
};

const MAIN_CATEGORY_ASSET_IMAGES: Record<string, any> = {
  'house-workers': require('../../assets/n2pics/hou_hd.png'),
  'skilled-professionals': require('../../assets/n2pics/skill_hd.png'),
  'daily-workers': require('../../assets/n2pics/daily_hd.png'),
  'apartment-community': require('../../assets/n2pics/aprt_hd.png'),
  'rentals': require('../../assets/n2pics/rentals_hd.png'),
  'delivery-logistics': require('../../assets/n2pics/del_hd.png'),
  'b2b': require('../../assets/n2pics/b2b_hd.png'),
};

const FORM_TRANSLATIONS: Record<string, Record<string, string>> = {
  te: {
    // Titles & Subtitles
    'Sanitization Level': 'శుభ్రత స్థాయి',
    'Choose deep scrubbing or general wipe': 'డీప్ స్క్రబ్బింగ్ లేదా సాధారణ తుడవడాన్ని ఎంచుకోండి',
    'Odor Treatment': 'దుర్వాసన చికిత్స',
    'Deep odor treatment with active charcoal': 'యాక్టివ్ చార్‌కోల్‌తో లోతైన దుర్వాసన నివారణ',
    'Fragile Handling': 'సున్నితమైన వస్తువుల నిర్వహణ',
    'Specify if premium bubble wrapping is required': 'ప్రీమియం బబుల్ రాపింగ్ అవసరమా కాదా అని పేర్కొనండి',
    'Load Volume': 'లోడ్ పరిమాణం',
    'Estimate quantity of utensils to wash': 'కడగవలసిన పాత్రల పరిమాణాన్ని అంచనా వేయండి',
    'Ingredient Selection': 'కాయగూరల ఎంపిక',
    'Specify kitchen preparation food choices': 'వంట ప్రిపరేషన్ ఎంపికలను పేర్కొనండి',
    'Surface Detail': 'ఉపరితల వివరాలు',
    'Choose deep dusting or surface clean': 'డీప్ డస్టింగ్ లేదా ఉపరితల క్లీనింగ్ ఎంచుకోండి',
    'Floor Treatment': 'ఫ్లోర్ ట్రీట్‌మెంట్',
    'Choose floor shining or dry vacuuming': 'ఫ్లోర్ షైనింగ్ లేదా డ్రై వాక్యూమింగ్ ఎంచుకోండి',
    'Fabric Separation': 'ఫ్యాబ్రిక్ సెపరేషన్',
    'Specify special laundry treatment': 'ప్రత్యేక లాండ్రీ చికిత్సను పేర్కొనండి',
    'Crease Removal Style': 'ఇస్త్రీ శైలి',
    'Choose ironing press detail': 'ఐరన్ ప్రెస్ వివరాలను ఎంచుకోండి',
    'Degreasing Service': 'జిడ్డు తొలగింపు సేవ',
    'Specify chimney slab degreasing priority': 'చిమ్నీ స్లాబ్ జిడ్డు తొలగింపు ప్రాధాన్యతను పేర్కొనండి',
    'Focus Task Area': 'ప్రధాన పని ప్రాంతం',
    'Select main priority task for hourly booking': 'గంట బుకింగ్ కోసం ప్రధాన ప్రాధాన్యత పనిని ఎంచుకోండి',
    'Service Speed Priority': 'సేవా వేగ ప్రాధాన్యత',
    'Select standard speed or express assignment': 'సాధారణ వేగం లేదా ఎక్స్‌ప్రెస్ అసైన్‌మెంట్‌ను ఎంచుకోండి',

    // Skilled Titles
    'Electrician Sub-Service': 'ఎలక్ట్రీషియన్ సబ్-సర్వీస్',
    'Select the specific electrical help required': 'కావలసిన నిర్దిష్ట విద్యుత్ సహాయాన్ని ఎంచుకోండి',
    'Plumbing Sub-Service': 'ప్లంబింగ్ సబ్-సర్వీస్',
    'Select the specific plumbing help required': 'కావలసిన నిర్దిష్ట ప్లంబింగ్ సహాయాన్ని ఎంచుకోండి',
    'Carpenter Sub-Service': 'కార్పెంటర్ సబ్-సర్వీస్',
    'Select the specific carpentry help required': 'కావలసిన నిర్దిష్ట కార్పెంటరీ సహాయాన్ని ఎంచుకోండి',
    'AC & Cooling Sub-Service': 'AC & కూలింగ్ సబ్-సర్వీస్',
    'Select the specific cooling service required': 'కావలసిన నిర్దిష్ట కూలింగ్ సేవను ఎంచుకోండి',
    'Appliance Repair Sub-Service': 'గృహోపకరణాల మరమ్మతు సబ్-సర్వీస్',
    'Select the appliance requiring repair services': 'మరమ్మతు కావలసిన గృహోపకరణాన్ని ఎంచుకోండి',
    'Painting Sub-Service': 'పెయింటింగ్ సబ్-సర్వీస్',
    'Select the painting service required': 'కావలసిన పెయింటింగ్ సేవను ఎంచుకోండి',
    'Welding & Fabrication Sub-Service': 'వెల్డింగ్ & ఫ్యాబ్రికేషన్ సబ్-సర్వీస్',
    'Select the welding or fabrication service': 'వెల్డింగ్ లేదా ఫ్యాబ్రికేషన్ సేవను ఎంచుకోండి',
    'CCTV & Security Sub-Service': 'CCTV & సెక్యూరిటీ సబ్-సర్వీస్',
    'Select the security system service required': 'కావలసిన భద్రతా వ్యవస్థ సేవను ఎంచుకోండి',
    'Internet & Network Sub-Service': 'ఇంటర్నెట్ & నెట్‌వర్క్ సబ్-సర్వీస్',
    'Select the networking service required': 'కావలసిన నెట్‌వర్కింగ్ సేవను ఎంచుకోండి',
    'Home Automation Sub-Service': 'హోమ్ ఆటోమేషన్ సబ్-సర్వీస్',
    'Select the automation setup required': 'కావలసిన ఆటోమేషన్ సెటప్‌ను ఎంచుకోండి',
    'Mobile & Computer Repair': 'మొబైల్ & కంప్యూటర్ రిపేర్',
    'Select the hardware/software repair service': 'హార్డ్‌వేర్/సాఫ్ట్‌వేర్ రిపేర్ సేవను ఎంచుకోండి',
    'Mason & Tile Sub-Service': 'మేస్త్రీ & టైల్ సబ్-సర్వీస్',
    'Select the tile or masonry service required': 'కావలసిన టైల్ లేదా మేస్త్రీ సేవను ఎంచుకోండి',
    'False Ceiling Sub-Service': 'ఫాల్స్ సీలింగ్ సబ్-సర్వీస్',
    'Select the interior partition or ceiling work': 'ఇంటీరియర్ విభజన లేదా సీలింగ్ పనిని ఎంచుకోండి',
    'Glass & Aluminium Sub-Service': 'గ్లాస్ & అల్యూమినియం సబ్-సర్వీస్',
    'Select the glass or partition work required': 'కావలసిన గ్లాస్ లేదా విభజన పనిని ఎంచుకోండి',

    // Options
    'Standard Wipe': 'సాధారణ తుడవడం',
    'Deep Scrubbing & Sanitization (+₹50)': 'డీప్ స్క్రబ్బింగ్ & శానిటైజేషన్ (+₹50)',
    'Shelves clean only': 'షెల్ఫ్‌లు మాత్రమే క్లీనింగ్',
    'Odor Removal & Sanitization': 'దుర్వాసన తొలగింపు & శానిటైజేషన్',
    'General Items': 'సాధారణ వస్తువులు',
    'Fragile & Glassware (+₹100)': 'సున్నితమైనవి & గాజు వస్తువులు (+₹100)',
    'Standard Daily Load': 'సాధారణ రోజువారీ లోడ్',
    'Heavy Party/Festival Load': 'భారీ పార్టీ/పండుగ లోడ్',
    'Vegetarian Prep Only': 'శాకాహార ప్రిపరేషన్ మాత్రమే',
    'Veg & Non-Veg Allowed': 'వెజ్ & నాన్-వెజ్ అనుమతించబడుతుంది',
    'High Surface Wiping': 'ఎత్తైన ఉపరితలాల తుడవడం',
    'Full House Deep Dusting': 'ఇల్లంతా డీప్ డస్టింగ్',
    'Standard Mopping': 'సాధారణ తుడుపు',
    'Disinfectant Floor Scrubbing': 'క్రిమిసంహారక ఫ్లోర్ స్క్రబ్బింగ్',
    'Daily Wear Only': 'రోజువారీ దుస్తులు మాత్రమే',
    'Delicate Silks & Wool separator': 'సున్నితమైన పట్టు & ఉన్ని బట్టలు',
    'Standard Neat Fold': 'సాధారణ మడత',
    'Steam Ironing Press (+₹30)': 'స్టీమ్ ఐరన్ ప్రెస్ (+₹30)',
    'Platform Slab Polish': 'ప్లాట్‌ఫారమ్ స్లాబ్ పాలిష్',
    'Heavy Chimney Degreasing': 'భారీ చిమ్నీ జిడ్డు తొలగింపు',
    'General Cleaning': 'సాధారణ శుభ్రత',
    'Errands & Outdoor Help': 'బయటి పనులు & సహాయం',
    'Standard Speed': 'సాధారణ వేగం',
    'Express Assignment (+₹40)': 'ఎక్స్‌ప్రెస్ అసైన్‌మెంట్ (+₹40)',

    // Skilled Options
    'Fan Installation': 'ఫ్యాన్ ఇన్‌స్టాలేషన్',
    'Switch Board Repair': 'స్విచ్ బోర్డ్ రిపేర్',
    'Wiring Repair': 'వైరింగ్ రిపేర్',
    'Light Installation': 'లైట్ ఇన్‌స్టాలేషన్',
    'Inverter Installation': 'ఇన్వర్టర్ ఇన్‌స్టాలేషన్',
    'UPS Repair': 'UPS రిపేర్',
    'MCB/Fuse Repair': 'MCB/ఫ్యూజ్ రిపేర్',
    'Power Failure Check': 'పవర్ ఫెయిల్యూర్ చెక్',
    'Door Bell Installation': 'డోర్ బెల్ ఇన్‌స్టాలేషన్',
    'CCTV Wiring': 'CCTV వైరింగ్',
    'Smart Home Setup': 'స్మార్ట్ హోమ్ సెటప్',
    'Electrical Safety Inspection': 'విద్యుత్ భద్రతా తనిఖీ',
    'Generator Connection': 'జనరేటర్ కనెక్షన్',
    'Meter Repair Support': 'మీటర్ రిపేర్ సపోర్ట్',
    'Tap Repair': 'టాప్ రిపేర్',
    'Pipe Leakage Repair': 'పైప్ లీకేజ్ రిపేర్',
    'Bathroom Plumbing': 'బాత్‌రూమ్ ప్లంబింగ్',
    'Kitchen Plumbing': 'కిచెన్ ప్లంబింగ్',
    'Water Tank Cleaning': 'వాటర్ ట్యాంక్ క్లీనింగ్',
    'Drainage Cleaning': 'డ్రైనేజీ క్లీనింగ్',
    'Toilet Installation': 'టాయిలెట్ ఇన్‌స్టాలేషన్',
    'Wash Basin Installation': 'వాష్ బేసిన్ ఇన్‌స్టాలేషన్',
    'Shower Installation': 'షవర్ ఇన్‌స్టాలేషన్',
    'Motor Repair': 'మోటార్ రిపేర్',
    'Water Heater Connection': 'వాటర్ హీటర్ కనెక్షన్',
    'Borewell Plumbing': 'బోర్‌వెల్ ప్లంబింగ్',
    'Water Pressure Fix': 'నీటి ఒత్తిడి పరిష్కారం',
    'Emergency Plumbing': 'అత్యవసర ప్లంబింగ్',
    'Furniture Assembly': 'ఫర్నిచర్ అసెంబ్లీ',
    'Door Repair': 'డోర్ రిపేర్',
    'Window Repair': 'విండో రిపేర్',
    'Modular Furniture Setup': 'ಮಾಡ್ಯുലർ ಫർനിചർ ಸೆಟപ്',
    'Wardrobe Installation': 'వార్డ్‌రోబ్ ఇన్‌స్టాలేషన్',
    'Bed Installation': 'మంచం ఇన్‌స్టాలేషన్',
    'Table Repair': 'టేబుల్ రిపేర్',
    'Chair Repair': 'కుర్చీ రిపేర్',
    'Wooden Partition': 'చెక్క విభజన',
    'TV Unit Installation': 'TV యూనిట్ ఇన్‌స్టాలేషన్',
    'Kitchen Cabinet Work': 'కిచెన్ క్యాబినెట్ పని',
    'Office Furniture Setup': 'ఆఫీస్ ఫర్నిచర్ సెటప్',
    'Shelf Installation': 'షెల్ఫ్ ఇన్‌స్టాలేషన్',
    'Wooden Polishing': 'చెక్క పాలిషింగ్',
    'AC Installation': 'AC ఇన్‌స్టాలేషన్',
    'AC Uninstallation': 'AC అన్‌ఇన్‌స్టాలేషన్',
    'AC Gas Filling': 'AC గ్యాస్ ఫిల్లింగ్',
    'AC Repair': 'AC రిపేర్',
    'AC General Service': 'AC జనరల్ సర్వీస్',
    'AC Deep Cleaning': 'AC డీప్ క్లీనింగ్',
    'Water Leakage Fix': 'నీటి లీకేజ్ పరిష్కారం',
    'Cooling Issue Repair': 'కూలింగ్ సమస్య రిపేర్',
    'Split AC Service': 'స్ప్లిట్ AC సర్వీస్',
    'Window AC Service': 'విండో AC సర్వీస్',
    'Duct AC Service': 'డక్ట్ AC సర్వీస్',
    'Commercial AC Maintenance': 'కమర్షియల్ AC నిర్వహణ',
    'Washing Machine Repair': 'వాషింగ్ మెషిన్ రిపేర్',
    'Refrigerator Repair': 'రిఫ్రిజిరేటర్ రిపేర్',
    'Microwave Repair': 'మైక్రోవేవ్ రిపేర్',
    'TV Repair': 'TV రిపేర్',
    'RO Water Purifier Repair': 'RO వాటర్ ప్యూరిఫైయర్ రిపేర్',
    'Geyser Repair': 'గీజర్ రిపేర్',
    'Chimney Repair': 'చిమ్నీ రిపేర్',
    'Induction Stove Repair': 'ఇండక్షన్ స్టవ్ రిపేర్',
    'Mixer Grinder Repair': 'మిక్సర్ గ్రైండర్ రిపేర్',
    'Dishwasher Repair': 'డిష్‌వాషర్ రిపేర్',
    'Vacuum Cleaner Repair': 'వాక్యూమ్ క్లీనర్ రిపేర్',
    'Interior Painting': 'ఇంటీరియర్ పెయింటింగ్',
    'Exterior Painting': 'ఎక్స్‌టీరియర్ పెయింటింగ్',
    'Wall Putty': 'వాల్ పుట్టీ',
    'Texture Painting': 'టెక్స్చర్ పెయింటింగ్',
    'Waterproof Painting': 'వాటర్ప్రూఫ్ పెయింటింగ్',
    'Office Painting': 'ఆఫీస్ పెయింటింగ్',
    'Apartment Painting': 'అపార్ట్‌మెంట్ పెయింటింగ్',
    'Wood Painting': 'చెక్క పెయింటింగ్',
    'Metal Painting': 'మెటల్ పెయింటింగ్',
    'Door Polishing': 'డోర్ పాలిషింగ్',
    'Wall Crack Repair': 'గోడ పగుళ్ల మరమ్మతు',
    'Gate Welding': 'గేట్ వెల్డింగ్',
    'Grill Installation': 'గ్రిల్ ఇన్‌స్టాలేషన్',
    'Iron Fabrication': 'ఐరన్ ఫ్యాబ్రికేషన్',
    'Steel Work': 'స్టీల్ వర్క్',
    'Window Grill Repair': 'విండో గ్రిల్ రిపేర్',
    'Staircase Fabrication': 'మెట్ల ఫ్యాబ్రికేషన్',
    'Roofing Structure': 'రూఫింగ్ నిర్మాణం',
    'Industrial Welding': 'ఇండస్ట్రియల్ వెల్డింగ్',
    'Metal Coding': 'మెటల్ కటింగ్',
    'Sheet Work': 'షీట్ వర్క్',
    'CCTV Installation': 'CCTV ఇన్‌స్టాలేషన్',
    'CCTV Repair': 'CCTV రిపేర్',
    'DVR Setup': 'DVR సెటప్',
    'Security Camera Wiring': 'సెక్యూరిటీ కెమెరా వైరింగ్',
    'Biometric Setup': 'బయోమెట్రిక్ సెటప్',
    'Smart Lock Installation': 'స్మార్ట్ లాక్ ఇన్‌స్టాలేషన్',
    'Video Door Phone Setup': 'వీడియో డోర్ ఫోన్ సెటప్',
    'Office Surveillance Setup': 'ఆఫీస్ నిఘా సెటప్',
    'Apartment Security Setup': 'అపార్ట్‌మెంట్ భద్రతా సెటప్',
    'WiFi Installation': 'WiFi ఇన్‌స్టాలేషన్',
    'Router Setup': 'రూటర్ సెటప్',
    'LAN Cable Setup': 'LAN కేబుల్ సెటప్',
    'Office Network Setup': 'ఆఫీస్ నెట్‌వర్క్ సెటప్',
    'Internet Troubleshooting': 'ఇంటర్నెట్ ట్రబుల్‌షూటింగ్',
    'Fiber Connection Support': 'ఫైబర్ కనెక్షన్ సపోర్ట్',
    'Network Maintenance': 'నెట్‌వర్క్ నిర్వహణ',
    'Smart Device Setup': 'స్మార్ట్ పరికరాల సెటప్',
    'Smart Light Setup': 'స్మార్ట్ లైట్ సెటప్',
    'Smart Switch Installation': 'స్మార్ట్ స్విచ్ ఇన్‌స్టాలేషన్',
    'Alexa Setup': 'అలెక్సా సెటప్',
    'Google Home Setup': 'గూగుల్ హోమ్ సెటప్',
    'Smart Door Lock Setup': 'స్మార్ట్ డోర్ లాక్ సెటప్',
    'Smart Camera Setup': 'స్మార్ట్ కెమెరా సెటప్',
    'Home Automation Consultation': 'హోమ్ ఆటోమేషన్ సంప్రదింపులు',
    'Mobile Screen Repair': 'మొబైల్ స్క్రీన్ రిపేర్',
    'Laptop Repair': 'లాప్‌టాప్ రిపేర్',
    'Software Installation': 'సాఫ్ట్‌వేర్ ఇన్‌స్టాలేషన్',
    'Printer Setup': 'ప్రింటర్ సెటప్',
    'PC Assembly': 'PC అసెంబ్లీ',
    'Virus Removal': 'వైరస్ తొలగింపు',
    'Data Recovery': 'డేటా రికవరీ',
    'OS Installation': 'OS ఇన్‌స్టాలేషన్',
    'Hardware Upgrade': 'హార్డ్‌వేర్ అప్‌గ్రేడ్',
    'CCTV Monitor Setup': 'CCTV మానిటర్ సెటప్',
    'Tile Installation': 'టైల్స్ ఇన్‌స్టాలేషన్',
    'Marble Work': 'మార్బుల్ వర్క్',
    'Granite Work': 'గ్రానైట్ వర్క్',
    'Brick Work': 'ఇటుకల పని',
    'Cement Repair': 'సిమెంట్ మరమ్మతు',
    'Wall Construction': 'గోడ నిర్మాణం',
    'Flooring Work': 'ఫ్లోరింగ్ వర్క్',
    'Bathroom Renovation': 'బాత్‌రూమ్ పునరుద్ధరణ',
    'Kitchen Renovation': 'కిచెన్ పునరుద్ధరణ',
    'POP Ceiling': 'POP సీలింగ్',
    'Gypsum Ceiling': 'జిప్సం సీలింగ్',
    'Wall Panels': 'వాల్ ప్యానెల్స్',
    'Decorative Lighting': 'అలంకార దీపాలు',
    'Interior Partition': 'ఇంటీరియర్ విభజన',
    'Modular Interior Setup': 'ಮಾಡ്യുലർ ഇന്റീറിയർ സെറ്റപ്',
    'Office Interior Work': 'ఆఫీస్ ఇంటీరియర్ పని',
    'Glass Installation': 'గ్లాస్ ఇన్‌స్టాలేషన్',
    'Glass Door Repair': 'గాజు డోర్ రిపేర్',
    'Aluminium Partition': 'అల్యూమినియం విభజన',
    'Sliding Window Setup': 'స్లైడింగ్ విండో సెటప్',
    'Office Glass Work': 'ఆఫీస్ గ్లాస్ పని',
    'Balcony Glass Setup': 'బాల్కనీ గ్లాస్ సెటప్',

    // Form Fields
    booking_duration: 'బుకింగ్ వ్యవధి',
    duration_desc: 'కార్మికుని ఒప్పందం కోసం రోజులు, వారాలు లేదా నెలలను ఎంచుకోండి',
    specify_duration: 'సమయ పరిమాణాన్ని పేర్కొనండి',
    number_of: 'మొత్తం ',
    days: 'రోజులు',
    weeks: 'వారాలు',
    months: 'నెలలు',
    flat_type: 'ఫ్లాట్ రకం / ఆస్తి పరిమాణం',
    number_rooms: 'గదుల సంఖ్య',
    rooms_attention: 'సేవ అవసరమయ్యే గదుల సంఖ్యను పేర్కొనండి',
    total_bedrooms: 'తుడవవలసిన బెడ్‌రూమ్‌లు మరియు వంటగది ప్రాంతం',
    bathrooms: 'స్నానపు గదులు',
    bathrooms_support: 'కడగవలసిన స్నానపు గదుల సంఖ్యను పేర్కొనండి',
    family_members: 'కుటుంబ సభ్యులు',
    total_household: 'మొత్తం ఇంట్లో నివసించే వారి సంఖ్య',
    pets_at_home: 'ఇంట్లో పెంపుడు జంతువులు',
    find_pet_friendly: 'పెంపుడు జంతువులకు అనుకూలమైన సహాయకుడిని నియమించడానికి సహాయపడుతుంది',
    None: 'ఎవరూ లేరు',
    'Dog(s)': 'కుక్క(లు)',
    'Cat(s)': 'పిల్లి(లు)',
    Other: 'ఇతర',
    '1 BHK': '1 BHK',
    '2 BHK': '2 BHK',
    '3 BHK': '3 BHK',
    '4 BHK': '4 BHK',
    Villa: 'విల్లా',
    Penthouse: 'పెంట్‌హౌస్',
    find_available_workers: 'అందుబాటులో ఉన్న కార్మికులను కనుగొనండి',

    // Vehicle Recommendations
    bike_preferred: 'బైక్ సిఫార్సు చేయబడింది (బరువు 20 కేజీల కంటే తక్కువ)',
    highly_recommended: 'ఎంతో సిఫార్సు చేయబడింది మరియు అత్యంత తక్కువ ఖర్చుతో కూడినది!',
    auto_preferred: 'ఆటో సిఫార్సు చేయబడింది (బరువు 70 కేజీల కంటే ఎక్కువ)',
    excellent_capacity: 'మధ్యస్థ బరువు రవాణాకు అద్భుతమైన సామర్థ్యం.',
        trolley_preferred: 'Mini Trolley preferred (Above 100 kg capacity)'
  }
};

export const ServiceFormScreen: React.FC<RootStackScreenProps<'ServiceForm'>> = ({ route, navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const isDesktop = screenWidth >= 1024;
  const { subcategoryId } = route.params;
  const { 
    categories, 
    subcategories, 
    serviceCart, 
    addServiceToCart, 
    removeServiceFromCart, 
    updateServiceCartQuantity, 
    setSelectedSubcategory, 
    isAuthenticated 
  } = useStore();
  
  const cart = serviceCart;
  const addToCart = addServiceToCart;
  const removeFromCart = removeServiceFromCart;
  const updateCartQuantity = updateServiceCartQuantity;
  const { t, language } = useTranslation();

  const allCategories = categories.length > 0 ? categories : MOCK_CATEGORIES;
  const allSubcategories = subcategories.length > 0 ? subcategories : MOCK_SUBCATEGORIES;

  // New Navigation States
  const [activeCategoryId, setActiveCategoryId] = useState<string>(() => {
    if (route.params?.categoryId) return route.params.categoryId;
    if (subcategoryId === 'rentals' || subcategoryId === 'delivery-logistics' || subcategoryId === 'b2b') {
      return subcategoryId;
    }
    const parentSubcat = allSubcategories.find(s => s.id === subcategoryId);
    if (parentSubcat?.categoryId) return parentSubcat.categoryId;
    if (allCategories.some(c => c.id === subcategoryId)) return subcategoryId;
    return 'house-workers';
  });
  const [activeSubcategoryId, setActiveSubcategoryId] = useState<string>(subcategoryId);
  // Incremented every time B2B is activated — forces B2BWrapperView to remount and show Home tab
  const [b2bKey, setB2bKey] = useState<number>(0);

  useEffect(() => {
    const paramsSubcatId = route.params?.subcategoryId;
    const paramsCatId = route.params?.categoryId;

    if (paramsCatId === 'b2b' || paramsSubcatId === 'b2b' || paramsSubcatId?.startsWith('b2b-')) {
      if (Platform.OS === 'web' && Dimensions.get('window').width >= 768) {
        setActiveCategoryId('b2b');
      } else {
        navigation.navigate('B2BTabs');
      }
      return;
    }

    if (paramsCatId) {
      setActiveCategoryId(paramsCatId);
      // If a specific subcategoryId is also provided AND it belongs to this category, use it directly
      if (paramsSubcatId && paramsSubcatId !== paramsCatId) {
        const specificSubcat = allSubcategories.find(s => s.id === paramsSubcatId && s.categoryId === paramsCatId);
        if (specificSubcat) {
          setActiveSubcategoryId(specificSubcat.id);
        } else {
          // subcategoryId doesn't match — fall back to first subcategory in this category
          const firstSubcat = allSubcategories.find(s => s.categoryId === paramsCatId);
          if (firstSubcat) setActiveSubcategoryId(firstSubcat.id);
        }
      } else {
        // No subcategoryId given — use first subcategory in category
        const firstSubcat = allSubcategories.find(s => s.categoryId === paramsCatId);
        if (firstSubcat) setActiveSubcategoryId(firstSubcat.id);
      }
    } else if (paramsSubcatId) {
      if (paramsSubcatId === 'rentals' || paramsSubcatId === 'delivery-logistics' || paramsSubcatId === 'b2b') {
        setActiveCategoryId(paramsSubcatId);
      } else {
        const parentSubcat = allSubcategories.find(s => s.id === paramsSubcatId);
        if (parentSubcat?.categoryId) {
          setActiveCategoryId(parentSubcat.categoryId);
          setActiveSubcategoryId(paramsSubcatId);
        } else if (allCategories.some(c => c.id === paramsSubcatId)) {
          setActiveCategoryId(paramsSubcatId);
          const firstSub = allSubcategories.find(s => s.categoryId === paramsSubcatId);
          if (firstSub) setActiveSubcategoryId(firstSub.id);
        }
      }
    }
  }, [route.params?.subcategoryId, route.params?.categoryId]);

  // Sync URL with active category/subcategory whenever user clicks sidebar items
  // Guard: for special top-level categories (b2b, rentals, delivery), keep subcategoryId clean
  useEffect(() => {
    if (activeCategoryId) {
      const isTopLevel = ['b2b', 'rentals', 'delivery-logistics'].includes(activeCategoryId);
      navigation.setParams({
        categoryId: activeCategoryId,
        subcategoryId: isTopLevel ? activeCategoryId : (activeSubcategoryId || activeCategoryId),
      } as any);
    }
  }, [activeCategoryId, activeSubcategoryId]);

  const translateFormText = (text: string): string => {
    if (language && FORM_TRANSLATIONS[language] && FORM_TRANSLATIONS[language][text]) {
      return FORM_TRANSLATIONS[language][text];
    }
    return t(text) || text;
  };

  const subcat = allSubcategories.find((s) => s.id === activeSubcategoryId);

  // Synchronize global store's selectedSubcategory when activeSubcategoryId changes
  useEffect(() => {
    if (subcat) {
      setSelectedSubcategory(subcat);
    }
  }, [activeSubcategoryId, subcat, setSelectedSubcategory]);

  const activeFilter = SUB_SERVICE_FILTERS[activeSubcategoryId] || DEFAULT_FILTER;
  const isSkilled = subcat?.categoryId === 'skilled-professionals';

  // Form State
  const [flatType, setFlatType] = useState<string>('2 BHK');
  const [rooms, setRooms] = useState<number>(2);
  const [bathrooms, setBathrooms] = useState<number>(2);
  const [familyMembers, setFamilyMembers] = useState<number>(3);
  const [pets, setPets] = useState<string>('None');
  const [durationType, setDurationType] = useState<'days' | 'weeks' | 'months'>('days');
  const [durationValue, setDurationValue] = useState<number>(1);
  const [subServicePreferences, setSubServicePreferences] = useState<string[]>(() => {
    if (route.params?.preselectedOption) {
      return route.params.preselectedOption.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
    return activeFilter.options.length > 0 ? [activeFilter.options[0]] : [];
  });

  interface OptionGroup {
    name: string;
    options: string[];
  }

  const getOptionGroups = (subcatId: string, options: string[]): OptionGroup[] => {
    if (!options || options.length === 0) return [];

    const consultationOpts: string[] = [];
    const installationOpts: string[] = [];
    const repairOpts: string[] = [];
    const cleaningOpts: string[] = [];
    const pipesTapsOpts: string[] = [];
    const wiringSwitchOpts: string[] = [];
    const othersOpts: string[] = [];

    options.forEach(opt => {
      const lower = opt.toLowerCase();
      if (lower.includes('advisor') || lower.includes('consult')) {
        consultationOpts.push(opt);
      } else if (lower.includes('install') || lower.includes('setup') || lower.includes('mounting')) {
        installationOpts.push(opt);
      } else if (lower.includes('pipe') || lower.includes('tap') || lower.includes('drain')) {
        pipesTapsOpts.push(opt);
      } else if (lower.includes('switch') || lower.includes('wiring') || lower.includes('cable') || lower.includes('socket')) {
        wiringSwitchOpts.push(opt);
      } else if (lower.includes('clean') || lower.includes('service') || lower.includes('degreas') || lower.includes('dust') || lower.includes('scrub')) {
        cleaningOpts.push(opt);
      } else if (lower.includes('repair') || lower.includes('fix') || lower.includes('issue') || lower.includes('replacement') || lower.includes('mcb') || lower.includes('fuse') || lower.includes('leakage')) {
        repairOpts.push(opt);
      } else {
        othersOpts.push(opt);
      }
    });

    const groups: OptionGroup[] = [];
    if (consultationOpts.length > 0) groups.push({ name: 'Consultation', options: consultationOpts });
    if (installationOpts.length > 0) groups.push({ name: 'Installation', options: installationOpts });
    if (repairOpts.length > 0) groups.push({ name: 'Repair', options: repairOpts });
    if (cleaningOpts.length > 0) groups.push({ name: 'Cleaning & Servicing', options: cleaningOpts });
    if (pipesTapsOpts.length > 0) groups.push({ name: 'Pipes & Taps', options: pipesTapsOpts });
    if (wiringSwitchOpts.length > 0) groups.push({ name: 'Wiring & Switches', options: wiringSwitchOpts });
    if (othersOpts.length > 0) groups.push({ name: 'Others', options: othersOpts });

    if (groups.length <= 1) {
      if (options.length <= 6) {
        return [{ name: 'All Services', options }];
      }
      const mid = Math.ceil(options.length / 2);
      return [
        { name: 'Popular Services', options: options.slice(0, mid) },
        { name: 'Additional Options', options: options.slice(mid) }
      ];
    }

    return groups;
  };


  const optionGroups = useMemo(
    () => getOptionGroups(activeSubcategoryId, activeFilter.options),
    [activeSubcategoryId, activeFilter.options]
  );
  const [activeGroupName, setActiveGroupName] = useState<string>('All');
  const [showCartModal, setShowCartModal] = useState(false);
  const hasScrolledPreselectedRef = useRef<string | null>(null);

  useEffect(() => {
    const preselected = route.params?.preselectedOption;
    if (preselected && hasScrolledPreselectedRef.current !== preselected) {
      hasScrolledPreselectedRef.current = preselected;
      // Find which group contains this preselected option
      let targetGroupName = 'All';
      for (const group of optionGroups) {
        if (group.options.some(opt => opt.toLowerCase().trim() === preselected.toLowerCase().trim())) {
          targetGroupName = group.name;
          break;
        }
      }
      if (targetGroupName !== 'All') {
        setActiveGroupName(targetGroupName);
      }

      // Schedule the initial scroll once
      const timer = setTimeout(() => {
        if (typeof document !== 'undefined') {
          const customId = `${activeSubcategoryId}-${preselected.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
          const el = document.getElementById(customId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
        }
      }, 300);

      return () => clearTimeout(timer);
    }
  }, [route.params?.preselectedOption, activeSubcategoryId]);

  useEffect(() => {
    setActiveGroupName('All');
  }, [activeSubcategoryId]);

  const activeGroup = optionGroups.find(g => g.name === activeGroupName) || optionGroups[0];
  const filteredOptions = activeGroup ? activeGroup.options : [];

  const handleCategorySelect = (catId: string) => {
    if (catId === 'b2b') {
      if (Platform.OS === 'web' && Dimensions.get('window').width >= 768) {
        setActiveCategoryId('b2b');
        setActiveSubcategoryId('b2b'); // clear stale subcategoryId from previous category
        setB2bKey(k => k + 1); // force B2BWrapperView remount → always shows Home tab
      } else {
        navigation.navigate('B2BTabs');
      }
      return;
    }
    setActiveCategoryId(catId);
    const relatedSubcats = allSubcategories.filter(s => s.categoryId === catId);
    if (relatedSubcats.length > 0) {
      handleSubcategorySelect(relatedSubcats[0].id);
    }
  };

  const handleSubcategorySelect = (subcatId: string) => {
    setActiveSubcategoryId(subcatId);
    setActiveGroupName('All');
    if (middleScrollViewRef.current) {
      middleScrollViewRef.current.scrollTo({ y: 0, animated: false });
    }
  };

  const getGroupImage = (group: OptionGroup) => {
    if (group.options.length === 0) return require('../../assets/n2pics/help.png');
    const firstOpt = group.options[0];
    const key = firstOpt.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const gNameLower = group.name.toLowerCase();
    const gSlug = gNameLower.replace(/[^a-z0-9]+/g, '-');
    const gSnake = gNameLower.replace(/[^a-z0-9]+/g, '_');
    const subcatImage = SUB_SERVICE_IMAGES[group.name] ||
                       SUB_SERVICE_IMAGES[gNameLower] ||
                       SUB_SERVICE_IMAGES[gSlug] ||
                       SUB_SERVICE_IMAGES[gSnake] ||
                       SERVICE_IMAGES[gSlug] ||
                       SERVICE_IMAGES[gSnake] ||
                       SUB_SERVICE_IMAGES[`${subcat?.id || ''}-${firstOpt}`] ||
                       SUB_SERVICE_IMAGES[firstOpt] ||
                       (gNameLower.includes('geyser') ? require('../../assets/withnobg/geyser.png') : null) ||
                       (gNameLower.includes('chimney') ? require('../../assets/withnobg/kitchenchimney.png') : null) ||
                       (gNameLower.includes('dishwasher') ? require('../../assets/withnobg/dishwasher.png') : null) ||
                       (gNameLower.includes('ceiling fan') || (gNameLower.includes('fan') && !gNameLower.includes('cooler')) ? require('../../assets/withnobg/fan.png') : null) ||
                       (gNameLower.includes('cooler') ? require('../../assets/withnobg/fanclean.png') : null) ||
                       (gNameLower.includes('inverter') || gNameLower.includes('ups') ? require('../../assets/withnobg/ups.png') : null) ||
                       (gNameLower.includes('vacuum') ? require('../../assets/withnobg/vaccum.png') : null) ||
                       (gNameLower.includes('mixer') || gNameLower.includes('grinder') ? require('../../assets/withnobg/mixer.png') : null) ||
                       (gNameLower.includes('induction') ? require('../../assets/withnobg/induction.png') : null) ||
                       (gNameLower.includes('coffee') ? require('../../assets/withnobg/coffie.png') : null) ||
                       (gNameLower.includes('generator') ? require('../../assets/withnobg/generator.png') : null) ||
                       (gNameLower.includes('solar') ? require('../../assets/withnobg/solar.png') : null) ||
                       require('../../assets/n2pics/fanclean.png');
    return SUB_SERVICES_METADATA[key]?.image || subcatImage;
  };

  const handleProceedToCheckout = () => {
    if (!isAuthenticated) {
      navigation.navigate('Login', { redirectTo: 'Booking' });
    } else {
      navigation.navigate('Booking', {
        workerId: 'broadcast',
        price: cart.reduce((acc, curr) => acc + (curr.price || 0) * (curr.quantity || 1), 0),
        formRequirements: {
          subServicePreference: cart.map(x => `${x.name} (x${x.quantity || 1})`).join(', '),
          serviceCartItems: cart.map(x => ({ id: x.id, name: x.name, price: x.price, quantity: x.quantity || 1, image: x.image || x.imageUrl || null })),
          durationValue: 1,
          numWorkers: 1,
        }
      } as any);
    }
  };

  // Helper function to get neat, subservice-specific detailed structure
  // Excel Data Mapping for What's Included (Do's) & What's Not Included (Don'ts)
  const getSubserviceDetailData = (optionName: string, subcatName: string, duration: string, price: number, image: any) => {
    const normalizedKey = optionName.toLowerCase().trim();
    const rating = "4.8";
    const reviewsCount = "15K Reviews";

    const DOS_DONTS_MAP: Record<string, { includes: string[]; excludes: string[] }> = {
      // Daily Workers
      'book an advisor': {
        includes: ['Service consultation', 'Requirement assessment', 'Cost estimation guidance', 'Worker recommendations', 'Booking assistance'],
        excludes: ['Legal advice', 'Financial consultancy', 'Medical advice', 'Government approvals', 'Project execution']
      },
      'daily helper': {
        includes: ['Cleaning assistance', 'Lifting items', 'Household support', 'Basic errands', 'General labor'],
        excludes: ['Cooking', 'Electrical work', 'Plumbing repairs', 'Medical care', 'Childcare']
      },
      'construction labor': {
        includes: ['Brick carrying', 'Cement mixing', 'Material shifting', 'Site cleaning', 'Manual labor'],
        excludes: ['Masonry', 'Electrical installation', 'Plumbing', 'Engineering work', 'Structural design']
      },
      'material loading / unloading': {
        includes: ['Loading goods', 'Unloading trucks', 'Warehouse handling', 'Material stacking', 'Safe manual lifting'],
        excludes: ['Driving vehicles', 'Packing goods', 'Crane operation', 'Inventory management', 'Heavy machinery operation']
      },
      'factory helper': {
        includes: ['Material movement', 'Packing support', 'Machine cleaning', 'Assembly assistance', 'Warehouse support'],
        excludes: ['Machine operation', 'Quality inspection', 'Technical repairs', 'Supervisory work', 'Equipment maintenance']
      },
      'farm worker': {
        includes: ['Planting crops', 'Watering plants', 'Harvesting', 'Weeding', 'Fertilizer application'],
        excludes: ['Tractor driving', 'Veterinary services', 'Irrigation installation', 'Farm management', 'Pesticide consultation']
      },
      'event setup helper': {
        includes: ['Stage setup', 'Chair arrangement', 'Decoration support', 'Material shifting', 'Cleanup after event'],
        excludes: ['Event planning', 'DJ services', 'Photography', 'Catering', 'Security services']
      },
      'packing helper': {
        includes: ['Packing household goods', 'Wrapping items', 'Box labeling', 'Loading packed items', 'Unpacking assistance'],
        excludes: ['Transportation', 'Fragile item insurance', 'Furniture dismantling', 'Storage service', 'Packaging material supply']
      },
      'iron work helper': {
        includes: ['Material handling', 'Tool assistance', 'Welding support', 'Site cleaning', 'Equipment arrangement'],
        excludes: ['Certified welding', 'Fabrication design', 'Structural engineering', 'Electrical welding repairs', 'Metal fabrication supervision']
      },
      'house helper': {
        includes: ['Sweeping', 'Mopping', 'Dusting', 'Household assistance', 'Basic cleaning'],
        excludes: ['Cooking', 'Babysitting', 'Elder care', 'Medical support', 'Pet grooming']
      },
      'gardener': {
        includes: ['Watering plants', 'Lawn cleaning', 'Weeding', 'Plant maintenance', 'Leaf collection'],
        excludes: ['Landscape design', 'Tree cutting', 'Pest control', 'Irrigation installation', 'Garden construction']
      },
      'warehouse helper': {
        includes: ['Loading goods', 'Unloading', 'Stock movement', 'Shelf arrangement', 'Packing assistance'],
        excludes: ['Inventory software operation', 'Forklift driving', 'Warehouse management', 'Quality inspection', 'Delivery driving']
      },
      'furniture shifting helper': {
        includes: ['Lifting furniture', 'Moving furniture', 'Loading', 'Unloading', 'Placement assistance'],
        excludes: ['Transportation vehicle', 'Furniture assembly', 'Repairs', 'Insurance', 'Packing materials']
      },
      'office shifting helper': {
        includes: ['Office furniture moving', 'File shifting', 'Equipment loading', 'Packing assistance', 'Unloading'],
        excludes: ['IT setup', 'Network installation', 'Furniture repairs', 'Transportation', 'Office planning']
      },
      'parcel loading helper': {
        includes: ['Parcel loading', 'Parcel unloading', 'Sorting assistance', 'Stacking parcels', 'Manual handling'],
        excludes: ['Delivery', 'Inventory management', 'Driving', 'Packaging', 'Courier tracking']
      },
      'construction site cleaner': {
        includes: ['Debris removal', 'Dust cleaning', 'Waste collection', 'Floor sweeping', 'Site maintenance'],
        excludes: ['Hazardous waste disposal', 'Plumbing work', 'Electrical work', 'Painting', 'Masonry']
      },
      'demolition helper': {
        includes: ['Debris removal', 'Material shifting', 'Breaking assistance', 'Site cleanup', 'Manual labor'],
        excludes: ['Heavy machinery operation', 'Structural demolition planning', 'Engineering supervision', 'Hazardous material handling', 'Licensed demolition']
      },
      'tile carrying helper': {
        includes: ['Carrying tiles', 'Material shifting', 'Loading', 'Unloading', 'Site support'],
        excludes: ['Tile installation', 'Tile cutting', 'Tile polishing', 'Grouting', 'Design consultation']
      },
      'cement mixing helper': {
        includes: ['Mixing cement', 'Carrying cement', 'Water measurement assistance', 'Site cleaning', 'Material handling'],
        excludes: ['Masonry work', 'Structural construction', 'Engineering supervision', 'Concrete testing', 'Finishing work']
      },
      'sand & gravel loading': {
        includes: ['Loading sand', 'Loading gravel', 'Material shifting', 'Unloading', 'Manual transportation'],
        excludes: ['Vehicle driving', 'Excavation', 'Heavy equipment operation', 'Material supply', 'Construction work']
      },
      'brick carrying helper': {
        includes: ['Carrying bricks', 'Loading bricks', 'Unloading bricks', 'Material arrangement', 'Site support'],
        excludes: ['Brick laying', 'Masonry', 'Cement work', 'Structural construction', 'Engineering work']
      },
      'painting helper': {
        includes: ['Paint mixing', 'Surface cleaning', 'Masking support', 'Material handling', 'Cleanup'],
        excludes: ['Professional painting', 'Texture painting', 'Waterproofing', 'Color consultation', 'Wall repairs']
      },
      'mason helper': {
        includes: ['Cement preparation', 'Brick supply', 'Tool handling', 'Material movement', 'Site cleaning'],
        excludes: ['Masonry construction', 'Wall plastering', 'Tile installation', 'Structural work', 'Engineering supervision']
      },
      'plumbing helper': {
        includes: ['Pipe carrying', 'Tool assistance', 'Material arrangement', 'Site cleaning', 'Support to plumber'],
        excludes: ['Pipe installation', 'Leak repairs', 'Bathroom fitting installation', 'Drainage repair', 'Water connection work']
      },
      'electrical helper': {
        includes: ['Wire handling', 'Tool assistance', 'Material carrying', 'Site organization', 'Cleanup'],
        excludes: ['Electrical wiring', 'Switch installation', 'DB panel work', 'Electrical repairs', 'Live electrical work']
      },

      // House Workers
      'room disinfection': {
        includes: ['Disinfecting room surfaces', 'Door handles & switches sanitization', 'Floor disinfection', 'High-touch point cleaning', 'Odor reduction'],
        excludes: ['Pest control', 'Mold removal', 'Wall painting', 'Medical-grade sterilization', 'Furniture repair']
      },
      'home sanitization': {
        includes: ['Sanitizing all rooms', 'Kitchen sanitization', 'Bathroom sanitization', 'Floor disinfection', 'High-touch surface sanitization'],
        excludes: ['Pest control', 'Deep stain removal', 'Furniture polishing', 'AC servicing', 'Exterior cleaning']
      },
      'complete home sanitization': {
        includes: ['Sanitizing all rooms', 'Kitchen sanitization', 'Bathroom sanitization', 'Floor disinfection', 'High-touch surface sanitization'],
        excludes: ['Pest control', 'Deep stain removal', 'Furniture polishing', 'AC servicing', 'Exterior cleaning']
      },
      'office sanitization': {
        includes: ['Desk sanitization', 'Chair cleaning', 'Door handles cleaning', 'Floor sanitization', 'Common area disinfection'],
        excludes: ['Computer servicing', 'Document organization', 'Pest control', 'Carpet shampooing', 'Office equipment repair']
      },
      'kitchen sanitization': {
        includes: ['Countertop sanitization', 'Sink cleaning', 'Cabinet exterior cleaning', 'Floor sanitization', 'Appliance exterior wipe-down'],
        excludes: ['Chimney servicing', 'Appliance repair', 'Deep grease removal inside appliances', 'Plumbing work', 'Pest control']
      },
      'bathroom sanitization': {
        includes: ['Toilet sanitization', 'Wash basin cleaning', 'Floor sanitization', 'Tap cleaning', 'Mirror cleaning'],
        excludes: ['Plumbing repairs', 'Tile replacement', 'Drain unclogging', 'Mold treatment', 'Waterproofing']
      },
      'final property cleaning': {
        includes: ['Dust removal', 'Floor mopping', 'Bathroom cleaning', 'Kitchen cleaning', 'Window interior cleaning'],
        excludes: ['Painting', 'Renovation cleanup', 'Exterior cleaning', 'Pest control', 'Furniture arrangement']
      },
      'move-out cleaning': {
        includes: ['Deep room cleaning', 'Kitchen cleaning', 'Bathroom cleaning', 'Floor cleaning', 'Dust removal'],
        excludes: ['Wall painting', 'Damage repairs', 'Garbage disposal outside premises', 'Pest control', 'Appliance servicing']
      },
      'apartment deep cleaning': {
        includes: ['Bedroom cleaning', 'Living room cleaning', 'Kitchen cleaning', 'Bathroom cleaning', 'Floor scrubbing'],
        excludes: ['Terrace cleaning', 'Exterior wall cleaning', 'Pest control', 'Furniture repair', 'AC servicing']
      },
      'villa deep cleaning': {
        includes: ['Complete villa cleaning', 'Multiple room cleaning', 'Bathroom sanitization', 'Kitchen cleaning', 'Balcony cleaning'],
        excludes: ['Garden maintenance', 'Swimming pool cleaning', 'Exterior painting', 'Pest control', 'Security services']
      },
      'shelves clean only': {
        includes: ['Shelf cleaning', 'Tray cleaning', 'Interior wiping', 'Spill removal', 'Surface sanitization'],
        excludes: ['Compressor cleaning', 'Gas refilling', 'Electrical repair', 'Exterior polishing', 'Odor treatment']
      },
      'deep fridge cleaning': {
        includes: ['Interior deep cleaning', 'Shelf removal & cleaning', 'Stain removal', 'Door gasket cleaning', 'Interior sanitization'],
        excludes: ['Refrigerator repair', 'Gas charging', 'Compressor servicing', 'Electrical repairs', 'Food disposal']
      },
      'freezer cleaning': {
        includes: ['Ice removal', 'Freezer wiping', 'Shelf cleaning', 'Interior sanitization', 'Odor cleaning'],
        excludes: ['Defrost system repair', 'Cooling repair', 'Gas refill', 'Electrical work', 'Compressor servicing']
      },
      'odor removal & sanitization': {
        includes: ['Odor treatment', 'Interior sanitization', 'Shelf cleaning', 'Spill cleaning', 'Door seal cleaning'],
        excludes: ['Mold repair', 'Refrigerator repair', 'Cooling repair', 'Gas refill', 'Electrical servicing']
      },
      'drain tray cleaning': {
        includes: ['Drain tray cleaning', 'Water residue removal', 'Tray sanitization', 'Basic inspection', 'Reinstall tray'],
        excludes: ['Internal repairs', 'Drain pipe replacement', 'Electrical repair', 'Compressor servicing', 'Gas refill']
      },
      'general items': {
        includes: ['Packing clothes', 'Books packing', 'Household items packing', 'Labeling boxes', 'Unpacking assistance'],
        excludes: ['Transportation', 'Fragile item insurance', 'Furniture dismantling', 'Heavy lifting equipment', 'Storage services']
      },
      'kitchen items': {
        includes: ['Packing utensils', 'Crockery wrapping', 'Container packing', 'Labeling boxes', 'Unpacking kitchen items'],
        excludes: ['Appliance disconnection', 'Gas connection', 'Chimney removal', 'Refrigerator shifting', 'Transport service']
      },
      'fragile items': {
        includes: ['Bubble wrapping', 'Glass item packing', 'Decorative item packing', 'Safe labeling', 'Unpacking fragile items'],
        excludes: ['Insurance', 'Antique valuation', 'Transport', 'Custom wooden crates', 'Repair of broken items']
      },
      'office packing': {
        includes: ['File packing', 'Computer accessory packing', 'Office supplies packing', 'Labeling', 'Unpacking assistance'],
        excludes: ['IT setup', 'Data backup', 'Network installation', 'Transportation', 'Equipment repair']
      },
      'complete house packing': {
        includes: ['Entire home packing', 'Room-wise packing', 'Labeling boxes', 'Bubble wrapping', 'Packing assistance'],
        excludes: ['Transportation', 'Storage', 'Insurance', 'Furniture dismantling', 'Appliance servicing']
      },
      'complete house unpacking': {
        includes: ['Box opening', 'Item arrangement', 'Kitchen setup assistance', 'Room-wise unpacking', 'Packaging disposal (inside premises)'],
        excludes: ['Furniture assembly', 'Appliance installation', 'Interior decoration', 'Transport', 'Repairs']
      },
      'general service': {
        includes: ['General Wiping', 'Organizer Support', 'Laundry Folding', 'Errand Assistance', 'Trash Clearing'],
        excludes: ['Specialized appliance repair', 'High-value grocery shopping', 'Heavy construction labor', 'Professional pet grooming', 'Chemical industrial cleaning']
      },
      'general cleaning': {
        includes: ['Sweeping', 'Mopping', 'Dusting', 'Surface cleaning', 'Waste collection'],
        excludes: ['Deep stain removal', 'Pest control', 'Plumbing', 'Electrical work', 'Painting']
      },
      'deep home cleaning': {
        includes: ['Deep floor cleaning', 'Furniture exterior cleaning', 'Kitchen cleaning', 'Bathroom cleaning', 'Dust removal'],
        excludes: ['Pest control', 'Sofa shampooing', 'AC servicing', 'Wall painting', 'Waterproofing']
      },
      'dusting & mopping': {
        includes: ['Dusting furniture', 'Mopping floors', 'Surface wiping', 'Corner cleaning', 'Basic tidying'],
        excludes: ['Deep stain removal', 'Carpet shampooing', 'Furniture polishing', 'Window exterior cleaning', 'Pest control']
      },
      'floor cleaning': {
        includes: ['Sweeping', 'Mopping', 'Floor stain cleaning', 'Tile cleaning', 'Basic polishing'],
        excludes: ['Marble polishing', 'Tile replacement', 'Floor repairs', 'Chemical treatment', 'Waterproofing']
      },
      'ceiling cleaning': {
        includes: ['Ceiling dust removal', 'Cobweb removal', 'Surface wiping', 'Fan area cleaning', 'Basic cleaning'],
        excludes: ['Painting', 'False ceiling repair', 'Electrical work', 'Water leakage repair', 'Mold treatment']
      },
      'fan cleaning': {
        includes: ['Fan blade cleaning', 'Dust removal', 'Fan exterior wiping', 'Basic sanitization', 'Reassembly (if simple)'],
        excludes: ['Fan repair', 'Motor servicing', 'Electrical wiring', 'Installation', 'Replacement']
      },
      'cobweb removal': {
        includes: ['Ceiling cobweb removal', 'Corner cleaning', 'Wall edge cleaning', 'Balcony cobweb removal', 'Staircase cobweb cleaning'],
        excludes: ['Pest control', 'Bird nest removal', 'Wall painting', 'Ceiling repair', 'Exterior building cleaning']
      },
      'balcony cleaning': {
        includes: ['Sweeping', 'Mopping', 'Dust removal', 'Railing cleaning', 'Drain surface cleaning'],
        excludes: ['Glass replacement', 'Waterproofing', 'Exterior painting', 'Gardening', 'Pest control']
      },
      'terrace cleaning': {
        includes: ['Sweeping', 'Floor washing', 'Dust removal', 'Drain surface cleaning', 'Waste collection'],
        excludes: ['Waterproofing', 'Tank cleaning', 'Roof repair', 'Solar panel cleaning', 'Garden maintenance']
      },

      // Skilled Professionals - Electrician Services
      'fan installation': {
        includes: ['Ceiling fan installation', 'Mounting fan', 'Electrical connection', 'Function testing', 'Basic safety check'],
        excludes: ['Fan purchase', 'False ceiling modification', 'New wiring', 'Regulator replacement', 'Structural repairs']
      },
      'fan repair': {
        includes: ['Fan inspection', 'Motor troubleshooting', 'Loose connection fixing', 'Regulator check', 'Performance testing'],
        excludes: ['Fan replacement', 'Spare parts cost', 'Ceiling repair', 'New wiring installation', 'Decorative modifications']
      },
      'exhaust fan installation': {
        includes: ['Exhaust fan fitting', 'Electrical connection', 'Mounting', 'Function testing', 'Safety inspection'],
        excludes: ['Wall cutting', 'New ventilation opening', 'Fan purchase', 'Civil work', 'Wiring beyond installation point']
      },
      'exhaust fan repair': {
        includes: ['Fault inspection', 'Connection repair', 'Switch testing', 'Fan performance check', 'Minor electrical fixes'],
        excludes: ['Motor replacement', 'Wall repairs', 'Exhaust duct cleaning', 'New installation', 'Civil modifications']
      },
      'switch board repair': {
        includes: ['Loose connection repair', 'Switch board inspection', 'Fault diagnosis', 'Minor repairs', 'Safety testing'],
        excludes: ['Complete board replacement', 'Wall repair', 'New wiring', 'Decorative panels', 'Smart switch installation']
      },
      'switch replacement': {
        includes: ['Removing old switch', 'Installing new switch', 'Connection testing', 'Safety inspection', 'Basic fitting'],
        excludes: ['Switch purchase', 'New switchboard installation', 'Wall cutting', 'Smart home configuration', 'Wiring redesign']
      },
      'socket installation': {
        includes: ['Socket installation', 'Wiring connection', 'Mounting', 'Testing', 'Safety check'],
        excludes: ['Socket purchase', 'Wall cutting', 'Concealed wiring', 'Heavy industrial sockets', 'Civil work']
      },
      'socket repair': {
        includes: ['Socket inspection', 'Loose connection repair', 'Contact cleaning', 'Testing', 'Safety check'],
        excludes: ['Socket replacement cost', 'Wall repair', 'New wiring', 'Heavy-duty socket installation', 'Electrical redesign']
      },
      'wiring repair': {
        includes: ['Fault identification', 'Wire joint repair', 'Loose wire fixing', 'Insulation check', 'Testing'],
        excludes: ['Complete rewiring', 'Concealed wiring work', 'Wall cutting', 'Civil work', 'Electrical design']
      },
      'new wiring installation': {
        includes: ['Wire installation', 'Connection setup', 'Circuit testing', 'Safety inspection', 'Basic routing'],
        excludes: ['Wall plastering', 'Painting', 'Electrical material cost', 'Government approvals', 'Smart home wiring']
      },
      'concealed wiring': {
        includes: ['Concealed wire installation', 'Cable routing', 'Junction connections', 'Testing', 'Safety inspection'],
        excludes: ['Wall finishing', 'Painting', 'Civil work', 'Material supply', 'Electrical appliance installation']
      },

      // Skilled Professionals - Plumbing Services
      'tap repair': {
        includes: ['Leak inspection', 'Washer replacement', 'Minor leak fixing', 'Connection tightening', 'Functional testing'],
        excludes: ['Tap replacement', 'New pipeline installation', 'Wall breaking', 'Civil work', 'Water purifier repairs']
      },
      'tap installation': {
        includes: ['Tap fitting', 'Water connection', 'Leak testing', 'Alignment', 'Basic installation'],
        excludes: ['Tap purchase', 'New plumbing lines', 'Wall cutting', 'Sink installation', 'Civil modifications']
      },
      'pipe leakage repair': {
        includes: ['Leak detection', 'Joint sealing', 'Minor pipe repair', 'Water flow testing', 'Connection tightening'],
        excludes: ['Complete pipe replacement', 'Wall reconstruction', 'Civil work', 'Waterproofing', 'Drain cleaning']
      },
      'water tank cleaning': {
        includes: ['Tank draining', 'Internal cleaning', 'Sludge removal', 'Tank rinsing', 'Basic sanitization'],
        excludes: ['Tank repairs', 'Chemical treatment', 'Tank replacement', 'Plumbing repairs', 'Motor servicing']
      },
      'drainage cleaning': {
        includes: ['Drain blockage removal', 'Water flow restoration', 'Surface drain cleaning', 'Minor debris removal', 'Functional testing'],
        excludes: ['Sewer line replacement', 'Civil excavation', 'Septic tank cleaning', 'Chemical treatment', 'Pipe replacement']
      },

      // Skilled Professionals - Carpenter Services
      'furniture assembly': {
        includes: ['Assembly of customer-provided furniture', 'Hardware fitting', 'Alignment', 'Stability check', 'Basic cleanup'],
        excludes: ['Furniture purchase', 'Missing parts', 'Custom modifications', 'Electrical connections', 'Wall mounting']
      },
      'furniture repair': {
        includes: ['Loose joint repair', 'Screw replacement', 'Minor wood repair', 'Hardware tightening', 'Functional testing'],
        excludes: ['Complete replacement', 'Upholstery repair', 'Polishing', 'Pest treatment', 'Major reconstruction']
      },
      'door repair': {
        includes: ['Hinge repair', 'Door alignment', 'Minor wood repair', 'Lock adjustment', 'Inspection'],
        excludes: ['Door replacement', 'Painting', 'New frame installation', 'Structural wall repair', 'Door purchase']
      },

      // Skilled Professionals - AC & Cooling Services
      'ac general service': {
        includes: ['Filter cleaning', 'Indoor unit cleaning', 'Outdoor unit inspection', 'Cooling performance check', 'Basic electrical inspection'],
        excludes: ['Gas refilling', 'Spare parts replacement', 'PCB repair', 'Compressor replacement', 'Installation work']
      },
      'ac deep cleaning': {
        includes: ['Complete indoor cleaning', 'Evaporator coil cleaning', 'Blower cleaning', 'Drain tray cleaning', 'Performance testing'],
        excludes: ['Gas filling', 'Spare parts replacement', 'Chemical treatment for severe corrosion', 'Installation', 'Major repairs']
      },
      'ac installation': {
        includes: ['Unit mounting', 'Indoor & outdoor installation', 'Basic piping connection', 'Electrical connection', 'Performance testing'],
        excludes: ['AC unit supply', 'Extra copper piping', 'Wall core cutting', 'Stabilizer supply', 'Civil work']
      },
      'ac repair': {
        includes: ['Fault diagnosis', 'Minor repairs', 'Electrical inspection', 'Functional testing', 'Service report'],
        excludes: ['Spare parts cost', 'Gas refill', 'Installation', 'Replacement of complete unit', 'Civil work']
      }
    };

    const searchStr = `${optionName} ${subcatName}`.toLowerCase().trim();
    
    // 1. Direct exact or substring match
    let matchedEntry = Object.entries(DOS_DONTS_MAP).find(([k]) => {
      const key = k.toLowerCase().trim();
      return searchStr === key || searchStr.includes(key) || key.includes(searchStr) || normalizedKey.includes(key) || key.includes(normalizedKey);
    })?.[1];

    // 2. Tokenized word overlap search
    if (!matchedEntry) {
      const words = searchStr.split(/[\s,/-]+/).filter(w => w.length > 2);
      let bestScore = 0;
      Object.entries(DOS_DONTS_MAP).forEach(([k, entry]) => {
        const keyWords = k.toLowerCase().split(/[\s,/-]+/);
        let score = 0;
        words.forEach(w => {
          if (keyWords.includes(w)) score += 2;
          else if (keyWords.some(kw => kw.includes(w) || w.includes(kw))) score += 1;
        });
        if (score > bestScore) {
          bestScore = score;
          matchedEntry = entry;
        }
      });
    }

    // 3. Fallback to domain category items matching Excel table
    if (!matchedEntry) {
      if (searchStr.includes('clean') || searchStr.includes('wash') || searchStr.includes('dust') || searchStr.includes('mop') || searchStr.includes('sweep')) {
        matchedEntry = DOS_DONTS_MAP['general cleaning'];
      } else if (searchStr.includes('sanit') || searchStr.includes('disinfect')) {
        matchedEntry = DOS_DONTS_MAP['home sanitization'];
      } else if (searchStr.includes('pack') || searchStr.includes('unpack')) {
        matchedEntry = DOS_DONTS_MAP['general items'];
      } else if (searchStr.includes('plumb') || searchStr.includes('tap') || searchStr.includes('leak') || searchStr.includes('pipe')) {
        matchedEntry = DOS_DONTS_MAP['plumbing helper'];
      } else if (searchStr.includes('electric') || searchStr.includes('wire') || searchStr.includes('switch') || searchStr.includes('socket')) {
        matchedEntry = DOS_DONTS_MAP['electrical helper'];
      } else if (searchStr.includes('carpenter') || searchStr.includes('furniture') || searchStr.includes('wood') || searchStr.includes('door')) {
        matchedEntry = DOS_DONTS_MAP['furniture assembly'];
      } else if (searchStr.includes('ac') || searchStr.includes('cool') || searchStr.includes('jet')) {
        matchedEntry = DOS_DONTS_MAP['ac general service'];
      } else {
        matchedEntry = DOS_DONTS_MAP['daily helper'];
      }
    }

    const whatsIncluded = matchedEntry.includes.map(text => ({ text, icon: 'Check' }));
    const whatsNotIncluded = matchedEntry.excludes.map(text => ({ text, icon: 'X' }));

    // 2. Why Choose Needs2U
    const whyChoose = [
      { text: 'Trained & Verified Professionals', icon: 'Users' },
      { text: 'Safe & Eco-Friendly Cleaning Products', icon: 'Sparkles' },
      { text: '100% Satisfaction Guarantee', icon: 'ShieldCheck' },
      { text: 'On-time Arrival & Prompt Servicing', icon: 'Clock' },
    ];

    // 3. Trust & Safety
    const trustSafety = [
      { text: 'Background Verified Workers', icon: 'ShieldCheck' },
      { text: 'Damage Protection Assured', icon: 'AlertTriangle' },
      { text: 'Secure & encrypted Payments', icon: 'Lock' },
      { text: 'Satisfaction Guarantee', icon: 'ThumbsUp' },
    ];

    // 4. Top Reviews
    const reviews = [
      {
        name: 'Priya Sharma',
        rating: 5,
        date: '2 days ago',
        text: 'Excellent service! My home feels brand new. The team was professional, extremely thorough, and paid attention to every corner. Highly recommend for festive cleaning!',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150'
      },
      {
        name: 'Amit Patel',
        rating: 5,
        date: '1 week ago',
        text: 'On-time arrival, professional tools, and neat work. Outstanding experience overall!',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150'
      }
    ];

    const getTimelineSteps = (name: string) => {
      return [
        { title: 'Expert diagnostic', desc: 'We examine your subservice requirements and inspect the immediate setup' },
        { title: 'Quote validation', desc: 'Agree on details and estimated parts pricing before execution' },
        { title: 'High-quality setup', desc: 'Perform subservice operations using standard professional grade tools' },
        { title: 'Testing & cleaning', desc: 'Verify work quality and clear all workspace sawdust or debris' },
        { title: 'Coverage activated', desc: 'Activate 30-day warranty coverage in your Needs2U customer account' },
      ];
    };

    const getServiceExclusion = (name: string) => {
      return 'Sourcing of spare parts, materials, and structural renovations is not included.';
    };

    return {
      title: optionName,
      rating,
      reviewsCount,
      duration: duration || '1 Hour',
      image,
      whatsIncluded,
      whatsNotIncluded,
      whyChoose,
      trustSafety,
      reviews,
      price,
      timelineSteps: getTimelineSteps(optionName),
      exclusion: getServiceExclusion(optionName),
    };
  };

  // Custom Detail Modal States
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedDetailItem, setSelectedDetailItem] = useState<{
    id: string;
    title: string;
    description: string;
    duration: string;
    image: any;
    rating: string;
    reviewsCount: string;
    whatsIncluded: { text: string; icon: string }[];
    whatsNotIncluded: { text: string; icon: string }[];
    whyChoose: { text: string; icon: string }[];
    trustSafety: { text: string; icon: string }[];
    reviews: { name: string; rating: number; date: string; text: string; avatar: string }[];
    price: number;
    isInCart: boolean;
    onAdd: () => void;
    timelineSteps: { title: string; desc: string }[];
    exclusion: string;
  } | null>(null);

  // Fan Installation Multi-Step Modal States
  const [fanModalVisible, setFanModalVisible] = useState(false);
  const [fanStep, setFanStep] = useState<1 | 2 | 3>(1);
  const [selectedFanType, setSelectedFanType] = useState<string>('');
  const [selectedAction, setSelectedAction] = useState<string>('');
  const [selectedIssue, setSelectedIssue] = useState<string>('');

  // Scroll Ref & Y-position tracking for smooth section navigation
  const middleScrollViewRef = useRef<ScrollView>(null);
  const sectionYPositions = useRef<Record<string, number>>({});
  const cardRelativeYPositions = useRef<Record<string, number>>({});
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);

  const handleGroupClick = (groupName: string) => {
    setActiveGroupName(groupName);
    const cleanId = `section-${groupName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

    if (typeof document !== 'undefined') {
      const el = document.getElementById(cleanId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        return;
      }
    }

    const targetY = sectionYPositions.current[groupName];
    if (targetY !== undefined && middleScrollViewRef.current) {
      middleScrollViewRef.current.scrollTo({ y: Math.max(0, targetY - 10), animated: true });
    }
  };

  const getSelectedFanImage = () => {
    if (selectedFanType === 'Ceiling Fan') {
      return 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg';
    }
    if (selectedFanType === 'Exhaust Fan') {
      return 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRYkq_x1Hkis8XNCRqK6gKMQI-E_zrmxIdpQFq8GBsRzi7siMmPNwYZYCc&s=10';
    }
    if (selectedFanType === 'Pedestal Fan') {
      return 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ-U-QMZfICdWr0bLOsG8yY2_2742AxrUAo4mGPYmmEig&s=10';
    }
    if (selectedFanType === 'Tower Fan (Cooler)') {
      return 'https://5.imimg.com/data5/SELLER/Default/2021/3/HW/VJ/MQ/1707145/tower-fan.png';
    }
    return require('../../assets/n2pics/fanclean.png');
  };

  const handleOptionPress = (opt: string) => {
    if (opt === 'Fan Installation' || opt === 'Fan') {
      setSelectedFanType('');
      setSelectedAction('');
      setSelectedIssue('');
      setFanStep(1);
      setFanModalVisible(true);
    } else {
      setSubServicePreferences((prev) => {
        if (prev.includes(opt)) {
          return prev.filter((x) => x !== opt);
        } else {
          return [...prev, opt];
        }
      });
    }
  };

  // Delivery & Logistics states
  const isDelivery = subcat?.categoryId === 'delivery-logistics';
  const [packages, setPackages] = useState<number>(1);
  const [weight, setWeight] = useState<number>(
    subcategoryId === 'delivery-bike' ? 10 : subcategoryId === 'delivery-auto' ? 45 : 120
  );

  // Apartment states
  const isApartment = subcat?.categoryId === 'apartment-community';
  const [numWorkers, setNumWorkers] = useState<number>(1);

  useEffect(() => {
    if (route.params?.preselectedOption) {
      const parsed = route.params.preselectedOption.split(',').map((s: string) => s.trim()).filter(Boolean);
      setSubServicePreferences(parsed);
      if (parsed.includes('Fan Installation') || parsed.includes('Fan')) {
        setSelectedFanType('');
        setSelectedAction('');
        setSelectedIssue('');
        setFanStep(1);
        setFanModalVisible(true);
      }
    } else if (activeFilter && activeFilter.options.length > 0) {
      setSubServicePreferences([activeFilter.options[0]]);
    }
  }, [subcategoryId, route.params?.preselectedOption]);

  const flatTypes = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Villa', 'Penthouse'];
  const petOptions = ['None', 'Dog(s)', 'Cat(s)', 'Other'];

  const handleSubmit = () => {
    if (subcat) {
      const itemToAdd = {
        ...subcat,
        id: `${subcat.id}-${Date.now()}`,
        name: `${subcat.name} (${subServicePreferences.join(', ')})`,
        price: subcat.price || 1
      };
      navigation.navigate('Booking', {
        workerId: 'broadcast',
        price: itemToAdd.price,
        formRequirements: {
          subServicePreference: itemToAdd.name,
          durationValue: 1,
          numWorkers: 1,
        }
      } as any);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <StatusBar style="dark" />

      {!isDesktop && (
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: '#ffffff',
          borderBottomWidth: 1,
          borderBottomColor: '#f1f5f9',
          elevation: 2,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 2
        }}>
          <TouchableOpacity 
            onPress={() => navigation.goBack()}
            style={{
              padding: 8,
              borderRadius: 20,
              backgroundColor: '#f8fafc',
              borderWidth: 1,
              borderColor: '#e2e8f0'
            }}
          >
            <LucideIcon name="ArrowLeft" size={16} color="#0f172a" />
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '700', color: '#0f172a' }}>
            {(() => {
              const currentCat = allCategories.find(c => c.id === (activeCategoryId || subcat?.categoryId || 'house-workers'));
              if (!currentCat) return 'Book a Service';
              return t(currentCat.id) && t(currentCat.id) !== currentCat.id ? t(currentCat.id) : currentCat.title;
            })()}
          </Text>
          <TouchableOpacity
            onPress={() => setShowCartModal(true)}
            style={{ position: 'relative', padding: 6, borderRadius: 20, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' }}
            activeOpacity={0.8}
          >
            <LucideIcon name="ShoppingCart" size={16} color="#083281" />
            {cart.length > 0 && (
              <View style={{
                position: 'absolute', top: -4, right: -4,
                backgroundColor: '#083281', borderRadius: 10,
                minWidth: 18, height: 18,
                alignItems: 'center', justifyContent: 'center',
                paddingHorizontal: 3,
                borderWidth: 2, borderColor: '#ffffff'
              }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#ffffff', lineHeight: 12 }}>
                  {cart.reduce((s, i) => s + (i.quantity || 1), 0)}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      )}

        <View style={{ flex: 1, flexDirection: isDesktop ? 'row' : 'column', backgroundColor: '#f8fafc' }}>
          {/* 1. LEFT COLUMN (1st Place): All 7 Main Services (Categories - Ordered by 2nd Image) */}
          {isDesktop ? (
            <View style={{ width: 210, backgroundColor: '#ffffff', borderRightWidth: 1, borderRightColor: '#f1f5f9', paddingVertical: 16, paddingHorizontal: 8, height: '100%' }}>
              {(() => {
                const orderedCategoryIds = ['house-workers', 'skilled-professionals', 'daily-workers', 'apartment-community', 'rentals', 'delivery-logistics', 'b2b'];
                const sortedCategories = allCategories
                  .filter(c => orderedCategoryIds.includes(c.id))
                  .sort((a, b) => {
                    const indexA = orderedCategoryIds.indexOf(a.id);
                    const indexB = orderedCategoryIds.indexOf(b.id);
                    return indexA - indexB;
                  });

                return (
                  <View style={{ flex: 1, flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                    {sortedCategories.map((cat) => {
                      const isActive = (activeCategoryId || subcat?.categoryId || 'house-workers') === cat.id;
                      const catImg = MAIN_CATEGORY_ASSET_IMAGES[cat.id] || SERVICE_IMAGES[cat.id] || (typeof cat.image === 'string' ? { uri: cat.image } : cat.image);
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          onPress={() => handleCategorySelect(cat.id)}
                          style={{
                            flex: 1,
                            minHeight: 52,
                            maxHeight: 74,
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            borderRadius: 14,
                            backgroundColor: isActive ? '#EEF2FF' : '#ffffff',
                            borderWidth: isActive ? 1.5 : 1,
                            borderColor: isActive ? '#083281' : '#f1f5f9',
                          }}
                          activeOpacity={0.7}
                        >
                          <View style={{
                            width: 38,
                            height: 38,
                            borderRadius: 10,
                            backgroundColor: isActive ? '#ffffff' : '#f8fafc',
                            borderWidth: 1,
                            borderColor: isActive ? '#c7d2fe' : '#e2e8f0',
                            overflow: 'hidden',
                            justifyContent: 'center',
                            alignItems: 'center',
                            marginRight: 10
                          }}>
                            {catImg ? (
                              <ExpoImage
                                source={catImg}
                                style={{ width: '100%', height: '100%' }}
                                contentFit="cover"
                              />
                            ) : (
                              <LucideIcon name={cat.icon || 'Grid'} size={20} color={isActive ? '#083281' : '#64748b'} />
                            )}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{
                              fontSize: 12,
                              fontWeight: isActive ? '800' : '600',
                              color: isActive ? '#083281' : '#1e293b',
                              lineHeight: 16
                            }} numberOfLines={2}>
                              {t(cat.id) && t(cat.id) !== cat.id ? t(cat.id) : cat.title}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                );
              })()}
            </View>
          ) : (
            /* Mobile Horizontal Categories */
            <View style={{ backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingVertical: 10 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {(() => {
                  const orderedCategoryIds = ['house-workers', 'skilled-professionals', 'daily-workers', 'apartment-community', 'rentals', 'delivery-logistics', 'b2b'];
                  const sortedCategories = allCategories
                    .filter(c => orderedCategoryIds.includes(c.id))
                    .sort((a, b) => {
                      const indexA = orderedCategoryIds.indexOf(a.id);
                      const indexB = orderedCategoryIds.indexOf(b.id);
                      return indexA - indexB;
                    });
                  return sortedCategories.map((cat) => {
                    const isActive = (activeCategoryId || subcat?.categoryId || 'house-workers') === cat.id;
                    const catImg = MAIN_CATEGORY_ASSET_IMAGES[cat.id] || SERVICE_IMAGES[cat.id] || (typeof cat.image === 'string' ? { uri: cat.image } : cat.image);
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => handleCategorySelect(cat.id)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 20,
                          backgroundColor: isActive ? '#083281' : '#f1f5f9',
                          gap: 8,
                        }}
                        activeOpacity={0.7}
                      >
                        {catImg && (
                          <View style={{ width: 22, height: 22, borderRadius: 11, overflow: 'hidden' }}>
                            <ExpoImage source={catImg} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                          </View>
                        )}
                        <Text style={{ fontSize: 12, fontWeight: '700', color: isActive ? '#ffffff' : '#64748b' }}>
                          {t(cat.id) && t(cat.id) !== cat.id ? t(cat.id) : cat.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  });
                })()}
              </ScrollView>
            </View>
          )}

          {/* 2. MIDDLE & DETAILS COLUMNS (Desktop 4-View Layout vs Mobile 1-View Layout) */}
          {(activeCategoryId || subcat?.categoryId) === 'rentals' ? (
            <View style={{ flex: 1, minWidth: 0 }}>
              {/* @ts-ignore */}
              <RentalsHomeScreen navigation={navigation} route={route} />
            </View>
          ) : ((activeCategoryId || subcat?.categoryId) === 'delivery-logistics' || isDelivery) ? (
            <View style={{ flex: 1, minWidth: 0 }}>
              {/* @ts-ignore */}
              <DeliveryFlowScreen navigation={navigation} route={{ ...route, params: { ...route?.params, embedded: true } }} />
            </View>
          ) : (activeCategoryId || subcat?.categoryId) === 'b2b' ? (
            <B2BWrapperView key={b2bKey} navigation={navigation} route={route} />
          ) : isDesktop ? (
            /* DESKTOP 4-VIEW LAYOUT: COLUMN 2 (Sub Services Grid) + COLUMN 3 (Service Details / Options) */
            <View style={{ flex: 1, flexDirection: 'row', minWidth: 0 }}>
              {/* COLUMN 2: SUB SERVICES GRID (Width: 370px) */}
              <View style={{ width: 370, backgroundColor: '#ffffff', borderRightWidth: 1, borderRightColor: '#f1f5f9', padding: 16 }}>
                {(() => {
                  const catSubcategories = allSubcategories.filter(s => s.categoryId === (activeCategoryId || subcat?.categoryId || 'house-workers') && s.id !== 'roadside-helper');
                  if (catSubcategories.length === 0) return null;
                  return (
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 14 }}>
                        SUB SERVICES
                      </Text>
                      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, rowGap: 14 }}>
                          {catSubcategories.map((s) => {
                            const isActiveSub = (activeSubcategoryId || subcategoryId) === s.id;
                            const sNameLower = s.name.toLowerCase();
                            const sSlug = s.id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                            const sSnake = s.id.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                            const subcatImg = SUB_SERVICE_IMAGES[s.name] ||
                                              SUB_SERVICE_IMAGES[s.id] ||
                                              SUB_SERVICE_IMAGES[sNameLower] ||
                                              SUB_SERVICE_IMAGES[sSlug] ||
                                              SUB_SERVICE_IMAGES[sSnake] ||
                                              SERVICE_IMAGES[sSnake] ||
                                              SERVICE_IMAGES[sSlug] ||
                                              SERVICE_IMAGES[s.id] ||
                                              SERVICE_IMAGES[s.imageKey || ''] ||
                                              (sNameLower.includes('geyser') ? require('../../assets/withnobg/geyser.png') : null) ||
                                              (sNameLower.includes('chimney') ? require('../../assets/withnobg/kitchenchimney.png') : null) ||
                                              (sNameLower.includes('dishwasher') ? require('../../assets/withnobg/dishwasher.png') : null) ||
                                              (sNameLower.includes('ceiling fan') || (sNameLower.includes('fan') && !sNameLower.includes('cooler')) ? require('../../assets/withnobg/fan.png') : null) ||
                                              (sNameLower.includes('cooler') ? require('../../assets/withnobg/fanclean.png') : null) ||
                                              (sNameLower.includes('inverter') || sNameLower.includes('ups') ? require('../../assets/withnobg/ups.png') : null) ||
                                              (sNameLower.includes('vacuum') ? require('../../assets/withnobg/vaccum.png') : null) ||
                                              (sNameLower.includes('mixer') || sNameLower.includes('grinder') ? require('../../assets/withnobg/mixer.png') : null) ||
                                              (sNameLower.includes('induction') ? require('../../assets/withnobg/induction.png') : null) ||
                                              (sNameLower.includes('coffee') ? require('../../assets/withnobg/coffie.png') : null) ||
                                              (sNameLower.includes('generator') ? require('../../assets/withnobg/generator.png') : null) ||
                                              (sNameLower.includes('solar') ? require('../../assets/withnobg/solar.png') : null) ||
                                              (sNameLower.includes('washing') ? require('../../assets/withnobg/washmachine.png') : null) ||
                                              (sNameLower.includes('fridge') || sNameLower.includes('refrigerator') ? require('../../assets/withnobg/fridgeclean.png') : null) ||
                                              (sNameLower.includes('tv') || sNameLower.includes('television') ? require('../../assets/withnobg/tv.png') : null) ||
                                              (sNameLower.includes('microwave') || sNameLower.includes('oven') ? require('../../assets/withnobg/oven.png') : null) ||
                                              (sNameLower.includes('purifier') || sNameLower.includes('ro') ? require('../../assets/withnobg/waterpurifier.png') : null) ||
                                              (sNameLower.includes('stove') || sNameLower.includes('hob') ? require('../../assets/withnobg/stove.png') : null) ||
                                              (typeof s.image === 'string' ? { uri: s.image } : s.image) ||
                                              require('../../assets/n2pics/fanclean.png');

                            return (
                              <TouchableOpacity
                                key={s.id}
                                onPress={() => handleSubcategorySelect(s.id)}
                                style={{ width: 104, alignItems: 'center' }}
                                activeOpacity={0.8}
                              >
                                <View style={{
                                  width: 100,
                                  height: 78,
                                  borderRadius: 14,
                                  backgroundColor: 'transparent',
                                  borderWidth: isActiveSub ? 2.5 : 0,
                                  borderColor: isActiveSub ? '#083281' : 'transparent',
                                  padding: isActiveSub ? 2 : 0,
                                  justifyContent: 'center',
                                  alignItems: 'center',
                                  overflow: 'hidden',
                                }}>
                                  {subcatImg ? (
                                    <ExpoImage
                                      source={typeof subcatImg === 'string' ? { uri: subcatImg } : subcatImg}
                                      style={{ width: '100%', height: '100%', borderRadius: 12 }}
                                      contentFit="cover"
                                      contentPosition="top center"
                                    />
                                  ) : (
                                    <LucideIcon name={s.icon || 'Sparkles'} size={24} color={isActiveSub ? '#083281' : '#64748b'} />
                                  )}
                                </View>
                                <Text style={{
                                  fontSize: 11,
                                  fontWeight: isActiveSub ? '700' : '600',
                                  color: isActiveSub ? '#083281' : '#334155',
                                  marginTop: 6,
                                  textAlign: 'center',
                                  lineHeight: 14
                                }} numberOfLines={2}>
                                  {s.name}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </ScrollView>
                    </View>
                  );
                })()}
              </View>

              {/* COLUMN 3: SELECTED SERVICE DETAILS / REPAIR OPTIONS */}
              <View style={{ flex: 1, minWidth: 0, backgroundColor: '#f8fafc' }}>
                <ScrollView ref={middleScrollViewRef} style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20 }}>
                  {/* TOP OPTION GROUP FILTER CHIPS (ONLY in Skilled Professionals category when option groups exist) */}
                  {(activeCategoryId || subcat?.categoryId) === 'skilled-professionals' && optionGroups.length > 0 && !(optionGroups.length === 1 && optionGroups[0].name === 'All Services') && (
                    <View style={{ marginBottom: 20 }}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', gap: 10, paddingVertical: 4 }}>
                        {/* 'All' Pill Button */}
                        <TouchableOpacity
                          onPress={() => setActiveGroupName('All')}
                          style={{
                            paddingHorizontal: 20,
                            paddingVertical: 9,
                            borderRadius: 24,
                            backgroundColor: (activeGroupName === 'All' || activeGroupName === 'All Services') ? '#083281' : '#ffffff',
                            borderWidth: (activeGroupName === 'All' || activeGroupName === 'All Services') ? 0 : 1,
                            borderColor: '#e2e8f0',
                            shadowColor: (activeGroupName === 'All' || activeGroupName === 'All Services') ? '#083281' : '#000',
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: (activeGroupName === 'All' || activeGroupName === 'All Services') ? 0.2 : 0.04,
                            shadowRadius: 4,
                            elevation: (activeGroupName === 'All' || activeGroupName === 'All Services') ? 3 : 1,
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={{
                            fontSize: 13,
                            fontWeight: '700',
                            color: (activeGroupName === 'All' || activeGroupName === 'All Services') ? '#ffffff' : '#334155',
                          }}>
                            All
                          </Text>
                        </TouchableOpacity>

                        {/* Dynamic Group Filter Pills */}
                        {optionGroups.map((group) => {
                          const isActive = activeGroupName === group.name;
                          return (
                            <TouchableOpacity
                              key={group.name}
                              onPress={() => setActiveGroupName(group.name)}
                              style={{
                                paddingHorizontal: 20,
                                paddingVertical: 9,
                                borderRadius: 24,
                                backgroundColor: isActive ? '#083281' : '#ffffff',
                                borderWidth: isActive ? 0 : 1,
                                borderColor: '#e2e8f0',
                                shadowColor: isActive ? '#083281' : '#000',
                                shadowOffset: { width: 0, height: 2 },
                                shadowOpacity: isActive ? 0.2 : 0.04,
                                shadowRadius: 4,
                                elevation: isActive ? 3 : 1,
                              }}
                              activeOpacity={0.8}
                            >
                              <Text style={{
                                fontSize: 13,
                                fontWeight: isActive ? '700' : '600',
                                color: isActive ? '#ffffff' : '#334155',
                              }}>
                                {translateFormText(group.name)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}

                  {(() => {
                    let groupsToRender = optionGroups;
                    if (activeGroupName !== 'All' && activeGroupName !== 'All Services') {
                      const matched = optionGroups.filter(g => g.name === activeGroupName);
                      if (matched.length > 0) {
                        groupsToRender = matched;
                      }
                    }

                    if (groupsToRender.length === 0) {
                      groupsToRender = [{ name: subcat?.name || 'All Services', options: activeFilter.options }];
                    }

                    return (
                      <View style={{ paddingBottom: 100 }}>
                        {groupsToRender.map((group) => {
                          const displayOpts = group.options.filter(opt => opt !== 'Standard Speed' && !opt.startsWith('Express Assignment'));
                          const optsToRender = displayOpts.length > 0 ? displayOpts : (subcat ? [subcat.name] : []);

                          const cleanId = `section-${group.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
                          return (
                            <View
                              key={group.name}
                              nativeID={cleanId}
                              id={cleanId}
                              style={{ marginBottom: 20 }}
                            >
                              {group.name !== 'All Services' && group.name !== 'Service Speed Priority' && group.name !== 'All Options' && (
                                <Text style={{ fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 12 }}>
                                  {translateFormText(group.name)}
                                </Text>
                              )}

                              <View style={{ flexDirection: 'column' }}>
                                {optsToRender
                                  .sort((a, b) => {
                                    const isAFirst = a.toLowerCase().includes('advisor');
                                    const isBFirst = b.toLowerCase().includes('advisor');
                                    if (isAFirst && !isBFirst) return -1;
                                    if (!isAFirst && isBFirst) return 1;
                                    const nameA = translateFormText(a).toLowerCase();
                                    const nameB = translateFormText(b).toLowerCase();
                                    return nameA.localeCompare(nameB);
                                  })
                                  .map((opt) => {
                                    const optLower = opt.toLowerCase();
                                    const optSlug = optLower.replace(/[^a-z0-9]+/g, '-');
                                    const optSnake = optLower.replace(/[^a-z0-9]+/g, '_');
                                    const subcatImage = SUB_SERVICE_IMAGES[`${subcat?.id || ''}-${opt}`] ||
                                                        SUB_SERVICE_IMAGES[opt] ||
                                                        SUB_SERVICE_IMAGES[optLower] ||
                                                        SUB_SERVICE_IMAGES[optSlug] ||
                                                        SUB_SERVICE_IMAGES[optSnake] ||
                                                        SERVICE_IMAGES[optSlug] ||
                                                        SERVICE_IMAGES[optSnake] ||
                                                        require('../../assets/n2pics/fanclean.png');
                                    const customId = `${subcat?.id || 'service'}-${opt.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
                                    const isInCart = cart.some(x => x.id === customId);
                                    const cartItem = cart.find(x => x.id === customId);

                                    const key = opt.toLowerCase().replace(/[^a-z0-9]/g, '-');
                                    const baseMetadata = SUB_SERVICES_METADATA[key] || SUB_SERVICES_METADATA[subcat?.id || ''] || {
                                      rating: '4.8',
                                      reviews: '1.2K',
                                      duration: subcat?.estimatedTime || '1 - 2 Hours',
                                      price: `₹${subcat?.price || 1}`,
                                      image: subcatImage,
                                    };

                                    const metadata = {
                                      ...baseMetadata,
                                      image: SUB_SERVICES_METADATA[key]?.image || subcatImage
                                    };

                                    const handleBookOption = () => {
                                      const serviceItem = {
                                        id: customId,
                                        categoryId: subcat?.categoryId || '',
                                        name: `${subcat?.name || 'Service'} - ${translateFormText(opt)}`,
                                        description: subcat?.description || '',
                                        icon: subcat?.icon || 'Settings',
                                        price: subcat?.price || 1,
                                        estimatedTime: metadata.duration,
                                        image: metadata.image,
                                      };
                                      addToCart(serviceItem);
                                    };

                                    const subcatSub = 'Professional • Reliable • Quick Service';
                                    const isAdvisor = opt.toLowerCase().includes('advisor');
                                    const hasDetails = !isAdvisor;

                                    const isPreselected = route.params?.preselectedOption?.toLowerCase().trim() === opt.toLowerCase().trim();

                                    return (
                                      <View
                                        key={opt}
                                        id={customId}
                                        nativeID={customId}
                                        onLayout={(e) => {
                                          cardRelativeYPositions.current[opt] = e.nativeEvent.layout.y;
                                        }}
                                        // @ts-ignore
                                        onMouseEnter={() => setHoveredCardId(customId)}
                                        // @ts-ignore
                                        onMouseLeave={() => setHoveredCardId(null)}
                                        style={{
                                          width: '100%',
                                          flexDirection: 'row',
                                          alignItems: 'center',
                                          justifyContent: 'space-between',
                                          padding: 16,
                                          marginBottom: 14,
                                          borderRadius: 16,
                                          backgroundColor: isPreselected ? '#eff6ff' : (hoveredCardId === customId ? '#f8fafc' : '#ffffff'),
                                          borderWidth: isPreselected ? 2 : 1,
                                          borderColor: isPreselected ? '#3b82f6' : (hoveredCardId === customId ? '#cbd5e1' : '#e2e8f0'),
                                          minWidth: 0,
                                          shadowColor: '#000',
                                          shadowOffset: { width: 0, height: isPreselected || hoveredCardId === customId ? 4 : 1 },
                                          shadowOpacity: isPreselected || hoveredCardId === customId ? 0.08 : 0.02,
                                          shadowRadius: isPreselected || hoveredCardId === customId ? 8 : 2,
                                          elevation: isPreselected || hoveredCardId === customId ? 4 : 1,
                                          transform: hoveredCardId === customId ? [{ scale: 1.01 }] : [{ scale: 1 }],
                                        }}
                                      >
                                        {/* Left Info Column */}
                                        <View style={{ flex: 1, flexShrink: 1, minWidth: 0, paddingRight: 14 }}>
                                          {/* Title */}
                                          <Text style={{ fontSize: 15, fontWeight: '600', color: '#0f172a', marginBottom: 4 }} numberOfLines={0}>
                                            {translateFormText(opt)}
                                          </Text>

                                          {/* Rating & Reviews */}
                                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                                            <View style={{ marginRight: 4 }}>
                                              <LucideIcon name="Star" size={12} color="#083281" />
                                            </View>
                                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#083281' }}>
                                              {metadata.rating}{' '}
                                              <Text style={{ color: '#64748b', fontWeight: '500' }}>
                                                ({metadata.reviews} reviews)
                                              </Text>
                                            </Text>
                                          </View>

                                          {/* Price */}
                                          <Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a', marginBottom: 6 }}>
                                            Starts at ₹{subcat?.price || 1}
                                          </Text>

                                          {/* Bullet Points / Subtitle */}
                                          <View style={{ marginTop: 4 }}>
                                            <Text style={{ fontSize: 12, color: '#64748b', lineHeight: 18 }}>
                                              • {subcatSub}
                                            </Text>
                                            <Text style={{ fontSize: 12, color: '#64748b', lineHeight: 18 }}>
                                              • {metadata.duration} duration
                                            </Text>
                                          </View>

                                          {/* View Details Link */}
                                          {hasDetails && (
                                            <TouchableOpacity 
                                              onPress={() => {
                                                const detailData = getSubserviceDetailData(opt, subcatSub, metadata.duration, subcat?.price || 1, metadata.image || subcatImage);
                                                setSelectedDetailItem({
                                                  id: customId,
                                                  title: detailData.title,
                                                  description: subcatSub || 'Premium ' + translateFormText(opt) + ' service by verified experts.',
                                                  duration: detailData.duration,
                                                  image: detailData.image,
                                                  rating: detailData.rating,
                                                  reviewsCount: detailData.reviewsCount,
                                                  whatsIncluded: detailData.whatsIncluded,
                                                  whatsNotIncluded: detailData.whatsNotIncluded,
                                                  whyChoose: detailData.whyChoose,
                                                  trustSafety: detailData.trustSafety,
                                                  reviews: detailData.reviews,
                                                  price: detailData.price,
                                                  isInCart: isInCart,
                                                  timelineSteps: detailData.timelineSteps,
                                                  exclusion: detailData.exclusion,
                                                  onAdd: () => {
                                                    const serviceItem = {
                                                      id: customId,
                                                      categoryId: subcat?.categoryId || '',
                                                      name: `${subcat?.name || 'Service'} - ${translateFormText(opt)}`,
                                                      description: subcat?.description || '',
                                                      icon: subcat?.icon || 'Settings',
                                                      price: subcat?.price || 299,
                                                      estimatedTime: metadata.duration,
                                                      image: metadata.image,
                                                    };
                                                    addToCart(serviceItem);
                                                  }
                                                });
                                                setDetailModalVisible(true);
                                              }}
                                              style={{ marginTop: 12 }}
                                            >
                                              <Text style={{ fontSize: 12, fontWeight: '600', color: '#083281' }}>
                                                View details
                                              </Text>
                                            </TouchableOpacity>
                                          )}
                                        </View>

                                        {/* Right Image & Button Column */}
                                        <View style={{ width: 120, alignItems: 'center', position: 'relative', height: 130 }}>
                                          <View style={{
                                            width: 110,
                                            height: 110,
                                            borderRadius: 12,
                                            backgroundColor: 'transparent',
                                            overflow: 'hidden',
                                            justifyContent: 'center',
                                            alignItems: 'center',
                                          }}>
                                            <ExpoImage
                                              source={metadata.image}
                                              style={{ width: '100%', height: '100%' }}
                                              contentFit="contain"
                                            />
                                          </View>

                                          {isInCart ? (
                                            <View style={{
                                              position: 'absolute',
                                              bottom: 6,
                                              width: 84,
                                              height: 32,
                                              backgroundColor: '#ffffff',
                                              borderWidth: 1,
                                              borderColor: '#083281',
                                              borderRadius: 8,
                                              flexDirection: 'row',
                                              alignItems: 'center',
                                              justifyContent: 'space-between',
                                              paddingHorizontal: 8,
                                              shadowColor: '#000',
                                              shadowOffset: { width: 0, height: 2 },
                                              shadowOpacity: 0.08,
                                              shadowRadius: 3,
                                              elevation: 3,
                                            }}>
                                              <TouchableOpacity 
                                                onPress={() => {
                                                  const qty = cartItem?.quantity || 1;
                                                  if (qty <= 1) {
                                                    removeFromCart(customId);
                                                  } else {
                                                    updateCartQuantity(customId, qty - 1);
                                                  }
                                                }}
                                                style={{ padding: 2 }}
                                              >
                                                <LucideIcon name="Minus" size={10} color="#083281" />
                                              </TouchableOpacity>
                                              
                                              <Text style={{ fontSize: 12, fontWeight: '600', color: '#083281' }}>
                                                {cartItem?.quantity || 1}
                                              </Text>
                                              
                                              <TouchableOpacity 
                                                onPress={() => {
                                                  updateCartQuantity(customId, (cartItem?.quantity || 1) + 1);
                                                }}
                                                style={{ padding: 2 }}
                                              >
                                                <LucideIcon name="Plus" size={10} color="#083281" />
                                              </TouchableOpacity>
                                            </View>
                                          ) : (
                                            <TouchableOpacity
                                              onPress={handleBookOption}
                                              style={{
                                                position: 'absolute',
                                                bottom: 6,
                                                width: 84,
                                                height: 32,
                                                backgroundColor: '#ffffff',
                                                borderWidth: 1,
                                                borderColor: '#083281',
                                                borderRadius: 8,
                                                justifyContent: 'center',
                                                alignItems: 'center',
                                                shadowColor: '#000',
                                                shadowOffset: { width: 0, height: 2 },
                                                shadowOpacity: 0.08,
                                                shadowRadius: 3,
                                                elevation: 3,
                                              }}
                                              activeOpacity={0.8}
                                            >
                                              <Text style={{ fontSize: 12, fontWeight: '600', color: '#083281' }}>
                                                Add
                                              </Text>
                                            </TouchableOpacity>
                                          )}
                                        </View>
                                      </View>
                                    );
                                  })}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    );
                  })()}
                </ScrollView>
              </View>
            </View>
          ) : (
            /* MOBILE LAYOUT */
            <ScrollView ref={middleScrollViewRef} style={{ flex: 1, minWidth: 0 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20 }}>
              {/* Subcategories Grid (Mobile) */}
              {(() => {
                const catSubcategories = allSubcategories.filter(s => s.categoryId === (activeCategoryId || subcat?.categoryId || 'house-workers') && s.id !== 'roadside-helper');
                if (catSubcategories.length === 0) return null;
                return (
                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>
                      SUB SERVICES
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 }}>
                      {catSubcategories.map((s) => {
                        const isActiveSub = (activeSubcategoryId || subcategoryId) === s.id;
                        const sNameLower = s.name.toLowerCase();
                        const sSlug = s.id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                        const sSnake = s.id.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                        const subcatImg = SUB_SERVICE_IMAGES[s.name] ||
                                          SUB_SERVICE_IMAGES[s.id] ||
                                          SUB_SERVICE_IMAGES[sNameLower] ||
                                          SUB_SERVICE_IMAGES[sSlug] ||
                                          SUB_SERVICE_IMAGES[sSnake] ||
                                          SERVICE_IMAGES[sSnake] ||
                                          SERVICE_IMAGES[sSlug] ||
                                          SERVICE_IMAGES[s.id] ||
                                          SERVICE_IMAGES[s.imageKey || ''] ||
                                          require('../../assets/n2pics/fanclean.png');

                        return (
                          <TouchableOpacity
                            key={s.id}
                            onPress={() => {
                              if (!isDesktop) {
                                navigation.navigate('ServiceDetail', { subcategoryId: s.id });
                              } else {
                                handleSubcategorySelect(s.id);
                              }
                            }}
                            style={{ width: '31%', alignItems: 'center', marginBottom: 4 }}
                            activeOpacity={0.8}
                          >
                            <View style={{
                              width: '100%',
                              aspectRatio: 1,
                              maxWidth: 90,
                              borderRadius: 18,
                              backgroundColor: 'transparent',
                              borderWidth: isActiveSub ? 2.5 : 0,
                              borderColor: isActiveSub ? '#083281' : 'transparent',
                              padding: isActiveSub ? 2 : 0,
                              justifyContent: 'center',
                              alignItems: 'center',
                              overflow: 'hidden',
                            }}>
                              {subcatImg ? (
                                <ExpoImage
                                  source={typeof subcatImg === 'string' ? { uri: subcatImg } : subcatImg}
                                  style={{ width: '100%', height: '100%', borderRadius: 16 }}
                                  contentFit="cover"
                                  contentPosition="top center"
                                />
                              ) : (
                                <LucideIcon name={s.icon || 'Sparkles'} size={24} color={isActiveSub ? '#083281' : '#64748b'} />
                              )}
                            </View>
                            <Text style={{
                              fontSize: 11,
                              fontWeight: isActiveSub ? '700' : '600',
                              color: isActiveSub ? '#083281' : '#334155',
                              marginTop: 6,
                              textAlign: 'center',
                              lineHeight: 14
                            }} numberOfLines={2}>
                              {s.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })()}

              {/* Mobile Options List */}
              {(() => {
                const groupsToRender = optionGroups.length > 0
                  ? optionGroups
                  : [{ name: subcat?.name || 'All Services', options: filteredOptions }];

                return (
                  <View style={{ paddingBottom: 100 }}>
                    {groupsToRender.map((group) => {
                      const displayOpts = group.options.filter(opt => opt !== 'Standard Speed' && !opt.startsWith('Express Assignment'));
                      const optsToRender = displayOpts.length > 0 ? displayOpts : (subcat ? [subcat.name] : []);

                      const cleanId = `section-${group.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
                      return (
                        <View key={group.name} nativeID={cleanId} id={cleanId} style={{ marginBottom: 20 }}>
                          <View style={{ flexDirection: 'column' }}>
                            {optsToRender.map((opt) => {
                              const customId = `${subcat?.id || 'service'}-${opt.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
                              const isInCart = cart.some(x => x.id === customId);

                              const key = opt.toLowerCase().replace(/[^a-z0-9]/g, '-');
                              const baseMetadata = SUB_SERVICES_METADATA[key] || SUB_SERVICES_METADATA[subcat?.id || ''] || {
                                rating: '4.8',
                                reviews: '1.2K',
                                duration: subcat?.estimatedTime || '1 - 2 Hours',
                                price: `₹${subcat?.price || 1}`,
                                image: require('../../assets/n2pics/fanclean.png'),
                              };

                              const handleBookOption = () => {
                                const serviceItem = {
                                  id: customId,
                                  categoryId: subcat?.categoryId || '',
                                  name: `${subcat?.name || 'Service'} - ${translateFormText(opt)}`,
                                  description: subcat?.description || '',
                                  icon: subcat?.icon || 'Settings',
                                  price: subcat?.price || 1,
                                  estimatedTime: baseMetadata.duration,
                                  image: baseMetadata.image,
                                };
                                addToCart(serviceItem);
                              };

                              const isPreselected = route.params?.preselectedOption?.toLowerCase().trim() === opt.toLowerCase().trim();

                              return (
                                <View
                                  key={opt}
                                  id={customId}
                                  nativeID={customId}
                                  onLayout={(e) => {
                                    cardRelativeYPositions.current[opt] = e.nativeEvent.layout.y;
                                  }}
                                  // @ts-ignore
                                  onMouseEnter={() => setHoveredCardId(customId)}
                                  // @ts-ignore
                                  onMouseLeave={() => setHoveredCardId(null)}
                                  style={{
                                    width: '100%',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: 16,
                                    marginBottom: 14,
                                    borderRadius: 16,
                                    backgroundColor: isPreselected ? '#eff6ff' : (hoveredCardId === customId ? '#f8fafc' : '#ffffff'),
                                    borderWidth: isPreselected ? 2 : 1,
                                    borderColor: isPreselected ? '#3b82f6' : (hoveredCardId === customId ? '#cbd5e1' : '#e2e8f0'),
                                    shadowColor: '#000',
                                    shadowOffset: { width: 0, height: isPreselected || hoveredCardId === customId ? 4 : 1 },
                                    shadowOpacity: isPreselected || hoveredCardId === customId ? 0.08 : 0.02,
                                    shadowRadius: isPreselected || hoveredCardId === customId ? 8 : 2,
                                    elevation: isPreselected || hoveredCardId === customId ? 4 : 1,
                                    transform: hoveredCardId === customId ? [{ scale: 1.01 }] : [{ scale: 1 }],
                                  }}
                                >
                                  <View style={{ flex: 1, paddingRight: 14 }}>
                                    <Text style={{ fontSize: 15, fontWeight: '600', color: '#0f172a', marginBottom: 4 }}>
                                      {translateFormText(opt)}
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a', marginBottom: 6 }}>
                                      Starts at ₹{subcat?.price || 1}
                                    </Text>
                                  </View>
                                  <TouchableOpacity onPress={handleBookOption} style={{ width: 84, height: 32, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#083281', borderRadius: 8, justifyContent: 'center', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#083281' }}>{isInCart ? 'Added' : 'Add'}</Text>
                                  </TouchableOpacity>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })()}
            </ScrollView>
          )}

          {/* 3. RIGHT COLUMN: Cart Summary (Desktop only) */}
          {isDesktop && !['rentals', 'b2b', 'delivery-logistics'].includes(activeCategoryId || subcat?.categoryId || '') && (
            <View style={{ width: 320, backgroundColor: '#ffffff', borderLeftWidth: 1, borderLeftColor: '#f1f5f9', padding: 20 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 16 }}>
                {t('cart_summary') || 'Cart Summary'}
              </Text>

              {cart.length === 0 ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <View style={{ marginBottom: 12 }}>
                    <LucideIcon name="ShoppingCart" size={40} color="#cbd5e1" />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#94a3b8' }}>
                    {t('cart_empty') || 'No items in cart'}
                  </Text>
                </View>
              ) : (
                <View style={{ flex: 1 }}>
                  <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, marginBottom: 16 }}>
                    {cart.map((item) => (
                      <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, backgroundColor: '#f8fafc', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: '#f1f5f9' }}>
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e293b' }} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#063970', marginTop: 4 }}>
                            ₹{item.price}
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 4 }}>
                          <TouchableOpacity 
                            onPress={() => {
                              const qty = item.quantity || 1;
                              if (qty <= 1) {
                                removeFromCart(item.id);
                              } else {
                                updateCartQuantity(item.id, qty - 1);
                              }
                            }} 
                            style={{ padding: 4 }}
                          >
                            <LucideIcon name="Minus" size={10} color="#64748b" />
                          </TouchableOpacity>
                          <Text style={{ fontSize: 11, fontWeight: '600', color: '#1e293b', marginHorizontal: 6 }}>
                            {item.quantity || 1}
                          </Text>
                          <TouchableOpacity 
                            onPress={() => updateCartQuantity(item.id, (item.quantity || 1) + 1)} 
                            style={{ padding: 4 }}
                          >
                            <LucideIcon name="Plus" size={10} color="#64748b" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </ScrollView>

                  <View style={{ borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 16 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#64748b' }}>{t('subtotal') || 'Subtotal'}</Text>
                      <Text style={{ fontSize: 16, fontWeight: '600', color: '#0f172a' }}>
                        ₹{cart.reduce((acc, curr) => acc + (curr.price || 0) * (curr.quantity || 1), 0)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={handleProceedToCheckout}
                      style={{
                        backgroundColor: '#083281',
                        borderRadius: 16,
                        paddingVertical: 14,
                        alignItems: 'center',
                        justifyContent: 'center',
                        shadowColor: '#083281',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.15,
                        shadowRadius: 10,
                        elevation: 4,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#ffffff' }}>
                        {t('confirm_booking') || 'Confirm Booking'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

      {/* Mobile Sticky Bottom Bar removed as requested */}

      {/* Fan Installation Stepper Modal */}
      <Modal
        visible={fanModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFanModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View className="flex-row justify-between items-center w-full mb-6">
              {fanStep > 1 ? (
                <TouchableOpacity
                  onPress={() => setFanStep((prev) => (prev - 1) as any)}
                  className="bg-slate-100 p-2 rounded-full"
                >
                  <LucideIcon name="ArrowLeft" size={18} color="#334155" />
                </TouchableOpacity>
              ) : (
                <View className="w-9 h-9" />
              )}
              <Text className="text-slate-800 font-extrabold text-base text-center">
                {fanStep === 1
                  ? 'Select Fan Type'
                  : fanStep === 2
                    ? 'Select Service Type'
                    : 'Select Repair Issue'}
              </Text>
              <TouchableOpacity
                onPress={() => setFanModalVisible(false)}
                className="bg-slate-100 p-2 rounded-full"
              >
                <LucideIcon name="X" size={18} color="#334155" />
              </TouchableOpacity>
            </View>

            {/* Step Content */}
            {fanStep === 1 && (
              <View className="w-full">
                {/* <Text className="text-slate-400 text-xxs font-bold mb-4 uppercase tracking-wider text-center w-full">
                  Step 1: Choose the type of fan
                </Text> */}
                <View className="flex-row flex-wrap justify-between">
                  {[
                    // TODO: Replace 'fanclean.png' with your manual image for Ceiling Fan
                    { name: 'Ceiling Fan', image: 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg' },
                    // TODO: Replace 'fanclean.png' with your manual image for Exhaust Fan
                    { name: 'Exhaust Fan', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRYkq_x1Hkis8XNCRqK6gKMQI-E_zrmxIdpQFq8GBsRzi7siMmPNwYZYCc&s=10' },
                    // TODO: Replace 'fanclean.png' with your manual image for Pedestal Fan
                    { name: 'Pedestal Fan', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ-U-QMZfICdWr0bLOsG8yY2_2742AxrUAo4mGPYmmEig&s=10' },
                    // TODO: Replace 'fanclean.png' with your manual image for Tower Fan
                    { name: 'Tower Fan (Cooler)', image: 'https://5.imimg.com/data5/SELLER/Default/2021/3/HW/VJ/MQ/1707145/tower-fan.png' },
                  ].map((item) => (
                    <TouchableOpacity
                      key={item.name}
                      onPress={() => {
                        setSelectedFanType(item.name);
                        setFanStep(2);
                      }}
                      style={{ width: '48%', height: 150 }}
                      className="bg-white border border-slate-150 rounded-2xl overflow-hidden mb-4 shadow-sm active:bg-primary-50/50 active:-[#083281]"
                    >
                      <Image
                        source={typeof item.image === 'string' ? { uri: item.image } : item.image}
                        style={styles.cardImage}
                      />
                      <View className="flex-1 justify-center items-center px-2 py-1 bg-white">
                        <Text className="text-slate-800 font-extrabold text-xs text-center">
                          {item.name}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {fanStep === 2 && (
              <View className="w-full">
                {/* <Text className="text-slate-400 text-xxs font-bold mb-4 uppercase tracking-wider text-center w-full">
                  Step 2: Select service for {selectedFanType}
                </Text> */}
                <View className="flex-row flex-wrap justify-between">
                  {[
                    // TODO: Replace 'fanclean.png' with your manual image for Installation
                    { name: 'Installation', image: require('../../assets/n2pics/fanclean.png') },
                    // TODO: Replace 'fanclean.png' with your manual image for Uninstallation
                    { name: 'Uninstallation', image: require('../../assets/n2pics/fanclean.png') },
                    // TODO: Replace 'fanclean.png' with your manual image for Replacement
                    { name: 'Replacement', image: require('../../assets/n2pics/fanclean.png') },
                    // TODO: Replace 'fanclean.png' with your manual image for Repair
                    { name: 'Repair', image: require('../../assets/n2pics/fanclean.png') },
                  ].map((item) => (
                    <TouchableOpacity
                      key={item.name}
                      onPress={() => {
                        setSelectedAction(item.name);
                        if (item.name === 'Repair') {
                          setFanStep(3);
                        } else {
                          // Navigate directly to Booking page!
                          setFanModalVisible(false);
                          if (subcat) {
                            const itemToAdd = {
                              ...subcat,
                              id: `${subcat.id}-${Date.now()}`,
                              name: `Electrician (Fan Installation - ${selectedFanType} (${item.name}))`,
                              price: subcat.price || 299
                            };
                            setFanModalVisible(false);
                            addToCart(itemToAdd);
                          }
                        }
                      }}
                      style={{ width: '48%', height: 150 }}
                      className="bg-white border border-slate-150 rounded-2xl overflow-hidden mb-4 shadow-sm active:bg-primary-50/50 active:-[#083281]"
                    >
                      <Image
                        source={typeof getSelectedFanImage() === 'string' ? { uri: getSelectedFanImage() } : getSelectedFanImage()}
                        style={styles.cardImage}
                      />
                      <View className="flex-1 justify-center items-center px-2 py-1 bg-white">
                        <Text className="text-slate-800 font-extrabold text-xs text-center">
                          {item.name}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {fanStep === 3 && (
              <View className="w-full">
                {/* <Text className="text-slate-400 text-xxs font-bold mb-4 uppercase tracking-wider text-center w-full">
                  Step 3: What is the issue with your {selectedFanType}?
                </Text> */}
                <View className="flex-row flex-wrap justify-between">
                  {[
                    // TODO: Replace 'fanclean.png' with your manual image for Noise
                    { label: 'Noise', image: require('../../assets/n2pics/fanclean.png') },
                    // TODO: Replace 'fanclean.png' with your manual image for Slow Speed
                    { label: 'Slow Speed', image: require('../../assets/n2pics/fanclean.png') },
                    // TODO: Replace 'fanclean.png' with your manual image for Not Working
                    { label: 'Not Working', image: require('../../assets/n2pics/fanclean.png') },
                  ].map((item) => (
                    <TouchableOpacity
                      key={item.label}
                      onPress={() => {
                        setSelectedIssue(item.label);
                        setFanModalVisible(false);
                        if (subcat) {
                          const itemToAdd = {
                            ...subcat,
                            id: `${subcat.id}-${Date.now()}`,
                            name: `Electrician (Fan Installation - ${selectedFanType} (Repair: ${item.label}))`,
                            price: subcat.price || 299
                          };
                          setFanModalVisible(false);
                          addToCart(itemToAdd);
                        }
                      }}
                      style={{ width: '48%', height: 150 }}
                      className="bg-white border border-slate-150 rounded-2xl overflow-hidden mb-4 shadow-sm active:bg-primary-50/50 active:-[#083281]"
                    >
                      <Image
                        source={typeof getSelectedFanImage() === 'string' ? { uri: getSelectedFanImage() } : getSelectedFanImage()}
                        style={styles.cardImage}
                      />
                      <View className="flex-1 justify-center items-center px-2 py-1 bg-white">
                        <Text className="text-slate-800 font-extrabold text-xs text-center">
                          {item.label}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Custom Detail Modal (Overlay Centered Card matching reference image) */}
      <Modal
        visible={detailModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
          }}
        >
          {/* Card Container wrapper to enable floating close button */}
          <View style={{ width: '100%', maxWidth: 460, position: 'relative' }}>
            
            {/* Absolute close button floating at top-right exactly like reference screenshot */}
            <TouchableOpacity
              onPress={() => setDetailModalVisible(false)}
              style={{
                position: 'absolute',
                top: -46,
                right: 0,
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: '#ffffff',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.15,
                shadowRadius: 6,
                elevation: 5,
                zIndex: 999,
              }}
            >
              <LucideIcon name="X" size={18} color="#0f172a" />
            </TouchableOpacity>

            {/* Main Content Card (Medium height card centered in middle of screen) */}
            <View
              style={{
                backgroundColor: '#ffffff',
                borderRadius: 24,
                width: '100%',
                height: 520, // Medium card height
                overflow: 'hidden',
                shadowColor: '#0f172a',
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.15,
                shadowRadius: 24,
                elevation: 10,
              }}
            >
              {/* First, the banner image is displayed at the top of the card */}
              <View style={{ width: '100%', height: 200, backgroundColor: '#f8fafc', paddingVertical: 8, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' }}>
                <ExpoImage
                  source={
                    selectedDetailItem?.image
                      ? (typeof selectedDetailItem.image === 'string' ? { uri: selectedDetailItem.image } : selectedDetailItem.image)
                      : require('../../assets/n2pics/cook.png')
                  }
                  style={{ width: '100%', height: '100%' }}
                  contentFit="contain"
                  contentPosition="center"
                />
              </View>

              <ScrollView
                showsVerticalScrollIndicator={true} // Add visible scrolling bar
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingTop: 16,
                  paddingBottom: 20,
                }}
              >
                {/* Service Title */}
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#0f172a', lineHeight: 26, marginBottom: 8 }}>
                  {selectedDetailItem?.title}
                </Text>

                {/* Rating / Review Badge Row */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fef3c7', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 }}>
                    <LucideIcon name="Star" size={11} color="#f59e0b" className="fill-amber-400" />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#b45309' }}>
                      {selectedDetailItem?.rating || '4.8'}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '500', color: '#64748b' }}>
                    ({selectedDetailItem?.reviewsCount || '5K Reviews'})
                  </Text>
                  <View style={{ width: 1, height: 10, backgroundColor: '#cbd5e1', marginHorizontal: 3 }} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <LucideIcon name="Clock" size={12} color="#64748b" />
                    <Text style={{ fontSize: 11, fontWeight: '500', color: '#64748b' }}>
                      {selectedDetailItem?.duration}
                    </Text>
                  </View>
                </View>

                {/* Badges Row */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                    <LucideIcon name="ShieldCheck" size={11} color="#083281" />
                    <Text style={{ fontSize: 10, fontWeight: '600', color: '#475569' }}>Verified</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                    <LucideIcon name="UserCheck" size={11} color="#083281" />
                    <Text style={{ fontSize: 10, fontWeight: '600', color: '#475569' }}>Background Checked</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                    <LucideIcon name="Clock" size={11} color="#083281" />
                    <Text style={{ fontSize: 10, fontWeight: '600', color: '#475569' }}>On-time</Text>
                  </View>
                </View>

                {/* Section Divider */}
                <View style={{ height: 1, backgroundColor: '#f1f5f9', marginBottom: 12 }} />

                {/* 1. What's Included */}
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 12 }}>
                  What's Included
                </Text>
                <View style={{ gap: 10, marginBottom: 20 }}>
                  {selectedDetailItem?.whatsIncluded?.map((item, index) => (
                    <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#eaf5e8', justifyContent: 'center', alignItems: 'center' }}>
                        <LucideIcon name="Check" size={13} color="#2CA01C" />
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#334155' }}>
                        {typeof item === 'string' ? item : item.text}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Section Divider */}
                <View style={{ height: 1, backgroundColor: '#f1f5f9', marginVertical: 12 }} />

                {/* 2. What's Not Included */}
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 12 }}>
                  What's Not Included
                </Text>
                <View style={{ gap: 10, marginBottom: 20 }}>
                  {selectedDetailItem?.whatsNotIncluded?.map((item, index) => (
                    <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fef2f2', justifyContent: 'center', alignItems: 'center' }}>
                        <LucideIcon name="X" size={13} color="#ef4444" />
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '500', color: '#64748b' }}>
                        {typeof item === 'string' ? item : item.text}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Section Divider */}
                <View style={{ height: 1, backgroundColor: '#f1f5f9', marginVertical: 12 }} />

                {/* 2. Why Choose Needs2U */}
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 10 }}>
                  Why Choose Needs2U?
                </Text>
                <View style={{ gap: 10, marginBottom: 16 }}>
                  {selectedDetailItem?.whyChoose?.map((item, index) => (
                    <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <LucideIcon name={item.icon} size={15} color="#083281" />
                      <Text style={{ fontSize: 13, fontWeight: '500', color: '#334155' }}>
                        {item.text}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Section Divider */}
                <View style={{ height: 1, backgroundColor: '#f1f5f9', marginVertical: 12 }} />

                {/* 3. Trust & Safety */}
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 10 }}>
                  Trust & Safety
                </Text>
                <View style={{ gap: 10, marginBottom: 16 }}>
                  {selectedDetailItem?.trustSafety?.map((item, index) => (
                    <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <LucideIcon name={item.icon} size={15} color="#083281" />
                      <Text style={{ fontSize: 13, fontWeight: '500', color: '#334155' }}>
                        {item.text}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Section Divider */}
                <View style={{ height: 1, backgroundColor: '#f1f5f9', marginVertical: 12 }} />

                {/* 4. Top Reviews */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>
                    Top Reviews
                  </Text>
                  <TouchableOpacity onPress={() => Alert.alert('Reviews', 'Displaying top customer feedback.')}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#083281' }}>
                      View all
                    </Text>
                  </TouchableOpacity>
                </View>

                {selectedDetailItem?.reviews?.map((rev, index) => (
                  <View
                    key={index}
                    style={{
                      backgroundColor: '#ffffff',
                      borderWidth: 1,
                      borderColor: '#f1f5f9',
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 10,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                      <Image source={{ uri: rev.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} />
                      <View style={{ flex: 1, justifyContent: 'center' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>{rev.name}</Text>
                          <View style={{ backgroundColor: '#e8f5e9', padding: 1, borderRadius: 999 }}>
                            <LucideIcon name="Check" size={8} color="#2e7d32" />
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <LucideIcon key={i} name="Star" size={9} color="#f59e0b" className="fill-amber-400" />
                          ))}
                          <Text style={{ fontSize: 9, color: '#94a3b8', marginLeft: 2 }}>{rev.date}</Text>
                        </View>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12, color: '#475569', lineHeight: 16 }}>
                      {rev.text}
                    </Text>
                  </View>
                ))}
              </ScrollView>

              {/* Add service CTA footer directly inside the modal card */}
              <View
                style={{
                  borderTopWidth: 1,
                  borderTopColor: '#f1f5f9',
                  paddingVertical: 14,
                  paddingHorizontal: 24,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#ffffff',
                }}
              >
                <View>
                  <Text style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', fontWeight: '600' }}>Price Details</Text>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: '#0f172a', marginTop: 1 }}>
                    ₹{selectedDetailItem?.price}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    const inCart = selectedDetailItem ? cart.some(item => item.id === selectedDetailItem.id) : false;
                    if (inCart) {
                      if (selectedDetailItem) {
                        removeFromCart(selectedDetailItem.id);
                      }
                    } else {
                      if (selectedDetailItem?.onAdd) {
                        selectedDetailItem.onAdd();
                      }
                    }
                  }}
                  style={{
                    backgroundColor: (selectedDetailItem ? cart.some(item => item.id === selectedDetailItem.id) : false) ? '#fef2f2' : '#083281',
                    borderWidth: (selectedDetailItem ? cart.some(item => item.id === selectedDetailItem.id) : false) ? 1 : 0,
                    borderColor: '#ef4444',
                    paddingHorizontal: 24,
                    paddingVertical: 11,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: 110,
                  }}
                >
                  <Text style={{ 
                    fontSize: 13, 
                    fontWeight: '600', 
                    color: (selectedDetailItem ? cart.some(item => item.id === selectedDetailItem.id) : false) ? '#ef4444' : '#ffffff'
                  }}>
                    {(selectedDetailItem ? cart.some(item => item.id === selectedDetailItem.id) : false) ? 'Remove' : 'Add Service'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─────────── MOBILE CART BOTTOM-SHEET MODAL ─────────── */}
      <Modal
        visible={showCartModal && !isDesktop}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCartModal(false)}
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setShowCartModal(false)} />
          <View style={{
            backgroundColor: '#ffffff',
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: '88%',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -4 },
            shadowOpacity: 0.15,
            shadowRadius: 16,
            elevation: 24,
          }}>
            {/* Handle bar */}
            <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 4 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0' }} />
            </View>

            {/* Modal Header */}
            <View style={{
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
              paddingHorizontal: 20, paddingVertical: 14,
              borderBottomWidth: 1, borderBottomColor: '#f1f5f9'
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LucideIcon name="ShoppingCart" size={20} color="#083281" />
                <Text style={{ fontSize: 17, fontWeight: '700', color: '#0f172a' }}>Your Cart</Text>
                {cart.length > 0 && (
                  <View style={{ backgroundColor: '#083281', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>
                      {cart.reduce((s, i) => s + (i.quantity || 1), 0)} item{cart.reduce((s, i) => s + (i.quantity || 1), 0) !== 1 ? 's' : ''}
                    </Text>
                  </View>
                )}
              </View>
              <TouchableOpacity onPress={() => setShowCartModal(false)} style={{ padding: 6, borderRadius: 20, backgroundColor: '#f8fafc' }}>
                <LucideIcon name="X" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            {cart.length === 0 ? (
              /* Empty state */
              <View style={{ alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32 }}>
                <LucideIcon name="ShoppingCart" size={56} color="#e2e8f0" />
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#94a3b8', marginTop: 16, textAlign: 'center' }}>Your cart is empty</Text>
                <Text style={{ fontSize: 13, color: '#cbd5e1', marginTop: 6, textAlign: 'center' }}>Browse services and tap "Add" to get started</Text>
                <TouchableOpacity
                  onPress={() => setShowCartModal(false)}
                  style={{ marginTop: 24, backgroundColor: '#083281', borderRadius: 14, paddingHorizontal: 28, paddingVertical: 13 }}
                  activeOpacity={0.85}
                >
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Browse Services</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>

                {/* Cart items list */}
                <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
                  {cart.map((item, index) => {
                    const rawPrice = typeof item.price === 'number' ? item.price : parseFloat(String(item.price || '').replace(/[^\d.]/g, ''));
                    const itemPrice = isNaN(rawPrice) ? 299 : rawPrice;
                    const qty = item.quantity || 1;
                    return (
                      <View key={item.id || index} style={{
                        flexDirection: 'row', alignItems: 'center',
                        backgroundColor: '#f8fafc',
                        borderRadius: 14, padding: 12, marginBottom: 10,
                        borderWidth: 1, borderColor: '#f1f5f9',
                      }}>
                        {/* Name & Price */}
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', lineHeight: 18 }} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Text style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>₹{itemPrice} × {qty} = ₹{itemPrice * qty}</Text>
                        </View>

                        {/* Qty stepper */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, padding: 2 }}>
                          <TouchableOpacity
                            onPress={() => { if (qty <= 1) { removeFromCart(item.id); } else { updateCartQuantity(item.id, qty - 1); } }}
                            style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name={qty <= 1 ? 'Trash2' : 'Minus'} size={12} color={qty <= 1 ? '#ef4444' : '#334155'} />
                          </TouchableOpacity>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginHorizontal: 10 }}>{qty}</Text>
                          <TouchableOpacity
                            onPress={() => updateCartQuantity(item.id, qty + 1)}
                            style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#083281', alignItems: 'center', justifyContent: 'center' }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Plus" size={12} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>

                {/* Pricing Summary */}
                {(() => {
                  const subtotal = cart.reduce((acc, item) => {
                    const p = typeof item.price === 'number' ? item.price : parseFloat(String(item.price || '').replace(/[^\d.]/g, ''));
                    return acc + (isNaN(p) ? 299 : p) * (item.quantity || 1);
                  }, 0);
                  const gst = Math.round(subtotal * 0.05);
                  const platFee = 49;
                  const grand = subtotal + gst + platFee;
                  return (
                    <View style={{ marginHorizontal: 16, marginTop: 6, backgroundColor: '#f8fafc', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#f1f5f9' }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 }}>Price Breakdown</Text>
                      <View style={{ gap: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 13, color: '#64748b' }}>Subtotal</Text>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>₹{subtotal}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 13, color: '#64748b' }}>GST (5%)</Text>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>₹{gst}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 13, color: '#64748b' }}>Platform Fee</Text>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>₹{platFee}</Text>
                        </View>
                        <View style={{ height: 1, backgroundColor: '#e2e8f0', marginVertical: 4 }} />
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 15, fontWeight: '800', color: '#0f172a' }}>Total</Text>
                          <Text style={{ fontSize: 18, fontWeight: '800', color: '#083281' }}>₹{grand}</Text>
                        </View>
                      </View>
                    </View>
                  );
                })()}

                {/* Proceed to Book Button */}
                <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
                  <TouchableOpacity
                    onPress={() => { setShowCartModal(false); handleProceedToCheckout(); }}
                    style={{
                      backgroundColor: '#083281',
                      borderRadius: 16,
                      paddingVertical: 16,
                      alignItems: 'center',
                      shadowColor: '#083281',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.35,
                      shadowRadius: 10,
                      elevation: 6,
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#ffffff', letterSpacing: 0.3 }}>Proceed to Book</Text>
                  </TouchableOpacity>
                </View>

              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
  cardImage: {
    width: '100%',
    height: 115,
    resizeMode: 'cover',
  },
});

export default ServiceFormScreen;
