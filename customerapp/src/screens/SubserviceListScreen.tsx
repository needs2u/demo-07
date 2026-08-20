import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { Image as ExpoImage } from 'expo-image';
import { useResponsive } from '../lib/useResponsive';

const SUB_SERVICE_IMAGES: Record<string, any> = {
  'book an advisor': require('../../assets/n2pics/hands.png'),
  'electrician-Fan Installation': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Uninstallation': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Capacitor Replacement': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Regulator Repair': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Speed Issue': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Noise Issue': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Balancing': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan General Service': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'Switch Board Repair': 'https://thumbs.dreamstime.com/b/modular-switchboard-electrical-outlet-interchangeable-white-wall-d-render-283816629.jpg',
  'Wiring Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQGIZIosctkqU6a-fYaA3lYBjTSOE3Oo_isMG3eDaJ8CXB0yJ7QRJiRkOQ&s=10',
  'Light': 'https://www.wgcomunicaciones.com/wp-content/uploads/2024/09/17131012086921.jpg',
  'Inverter': require('../../assets/n2pics/inverter.png'),
  'UPS Repair': require('../../assets/n2pics/ups.png'),
  'MCB/Fuse Repair': 'https://img.clevup.in/361734/SKU-0173_2-1711633696342.JPG?width=600&format=webp',
  'Door Bell Installation': 'https://thumbs.dreamstime.com/b/closeup-door-bell-switch-isolated-white-background-showing-featuring-simple-design-positioned-wall-home-button-372468906.jpg',
  'Smart Home Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSTyF_mcdfW129krAGCNqKNGF-goF6-sXHzZyA4QMfsww&s=10',
  
  // Plumber
  'Tap Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRlabOMX07bSTGyxN2FCAUUiA414UW27Dg6jZiavTMcEA&s=10',
  'Pipe Leakage Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT6zVL12nexxiBA_jsEEvz06ZF7EW6hftGBXedZqUJ0XQ&s=10',
  'Bathroom Plumbing': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQfBjjKOsKlUeE-cfNfUoinfQtttEFy6f3rWd0CtJ34Xw&s=10',
  'Kitchen Plumbing': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSQ9XypGwJp_nIv7SwsO2bc40QS-o-TI4mkmt8loBRTYw&s=10',
  'Water Tank Cleaning': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT5Oh9NAXX5VCBpmDbtUWWW31jeKemWeOCXSnHSMZkiZw&s=10',
  'Toilet Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRxyO4JwcTcoG5AnuCH06c7FwgulSVl2hCpyZP2-ptWBQ&s=10',
  'Wash Basin Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_fK8iSwPN4ykwOW3zsJi8n8T94sBvF-D9BvymAynjBg&s=10',
  'Shower Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSVJR7nMp7_-yOL0gclee16TtXr1BdT9YzcwwYr-T1t8g&s=10',
  'Motor Repair': 'https://tiimg.tistatic.com/fp/1/008/121/three-phase-submersible-water-pump-motor-repair-service-743.jpg',
  'Water Heater Connection': 'https://thumbs.dreamstime.com/b/laundry-ironing-board-close-up-view-domestic-water-heater-installation-focus-pipes-connections-under-447981762.jpg',

  // AC & Cooling
  'ac-cooling-Installation': require('../../assets/n2pics/ac.png'),
  'ac-cooling-Uninstallation': require('../../assets/n2pics/ac.png'),
  'ac-cooling-General Service': require('../../assets/n2pics/ac.png'),
  'ac-cooling-Deep Cleaning': require('../../assets/n2pics/ac.png'),
  'ac-cooling-Jet Service': require('../../assets/n2pics/ac.png'),
  'ac-cooling-Gas Refilling': require('../../assets/n2pics/ac.png'),
  'ac-cooling-Cooling Issue Repair': require('../../assets/n2pics/ac.png'),

  // Carpenter
  'Furniture Assembly': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',
  'Door Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',
  'Window Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',
  'Modular Furniture Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',

  // Coffee Machine
  'coffee-machine-Installation': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-General Service': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-Cleaning': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-Pump Repair': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-Boiler Repair': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-Descaling': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-Grinder Repair': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-Steam Wand Repair': require('../../assets/withnobg/coffie.png'),
  'coffee-machine-Water Leakage Repair': require('../../assets/withnobg/coffie.png'),

  // Refrigerator
  'refrigerator-Installation': require('../../assets/withnobg/fridgeclean.png'),
  'refrigerator-General Service': require('../../assets/withnobg/fridgeclean.png'),
  'refrigerator-Deep Cleaning': require('../../assets/withnobg/fridgeclean.png'),

  // Washing Machine
  'washing-machine-General Service': require('../../assets/withnobg/washmachine.png'),
  'washing-machine-Deep Cleaning': require('../../assets/withnobg/washmachine.png'),

  // Geyser
  'geyser-Installation': require('../../assets/withnobg/geyser.png'),
  'geyser-General Service': require('../../assets/withnobg/geyser.png'),

  // Ceiling Fan
  'ceiling-fan-Installation': require('../../assets/withnobg/fan.png'),
  'ceiling-fan-General Service': require('../../assets/withnobg/fan.png'),

  // Generator
  'generator-Installation': require('../../assets/withnobg/generator.png'),
  'generator-General Service': require('../../assets/withnobg/generator.png'),
  'generator-Oil Change': require('../../assets/withnobg/generator.png'),

  // Solar System
  'solar-system-Panel Installation': require('../../assets/withnobg/solar.png'),
  'solar-system-Panel Cleaning': require('../../assets/withnobg/solar.png'),
  'solar-system-Performance Check': require('../../assets/withnobg/solar.png'),

  // Induction Cooktop
  'induction-cooktop-General Service': require('../../assets/withnobg/induction.png'),
  'induction-cooktop-Heating Issue': require('../../assets/withnobg/induction.png'),

  // Mixer Grinder
  'mixer-grinder-General Service': require('../../assets/withnobg/mixer.png'),
  'mixer-grinder-Motor Repair': require('../../assets/withnobg/mixer.png'),

  // Inverter & UPS
  'inverter-ups-Installation': require('../../assets/withnobg/ups.png'),
  'inverter-ups-Battery Replacement': require('../../assets/withnobg/ups.png'),

  // Vacuum Cleaner
  'vacuum-cleaner-General Service': require('../../assets/withnobg/vaccum.png'),

  // Kitchen Chimney
  'kitchen-chimney-Deep Cleaning': require('../../assets/withnobg/kitchenchimney.png'),
  'kitchen-chimney-Filter Replacement': require('../../assets/withnobg/kitchenchimney.png'),
};

const SUB_SERVICE_FILTERS: Record<string, string[]> = {
  'electrician': ['book an advisor', 'Fan Installation', 'Fan Uninstallation', 'Fan Capacitor Replacement', 'Fan Regulator Repair', 'Fan Speed Issue', 'Fan Noise Issue', 'Fan Balancing', 'Fan General Service', 'Switch Board Repair', 'Wiring Repair', 'Light', 'Inverter', 'UPS Repair', 'MCB/Fuse Repair', 'Door Bell Installation', 'Smart Home Setup'],
  'plumber': ['book an advisor', 'Tap Repair', 'Pipe Leakage Repair', 'Bathroom Plumbing', 'Kitchen Plumbing', 'Water Tank Cleaning', 'Toilet Installation', 'Wash Basin Installation', 'Shower Installation', 'Motor Repair', 'Water Heater Connection'],
  'carpenter': ['book an advisor', 'Furniture Assembly', 'Door Repair', 'Window Repair', 'Modular Furniture Setup', 'Wardrobe Installation', 'Bed Installation', 'Table Repair', 'Chair Repair', 'Wooden Partition', 'TV Unit Installation', 'Kitchen Cabinet Work', 'Office Furniture Setup', 'Shelf Installation', 'Wooden Polishing'],
  'ac-cooling': ['book an advisor', 'Installation', 'Uninstallation', 'General Service', 'Deep Cleaning', 'Jet Service', 'Gas Refilling', 'Cooling Issue Repair', 'Water Leakage Repair', 'Compressor Repair', 'PCB Repair', 'Fan Motor Repair', 'Thermostat Repair', 'Remote Setup', 'Annual Maintenance (AMC)'],
  'appliance-repair': ['book an advisor', 'Washing Machine Repair', 'Refrigerator Repair', 'Microwave Repair', 'TV Repair', 'RO Water Purifier Repair', 'Geyser Repair', 'Chimney Repair', 'Induction Stove Repair', 'Vacuum Cleaner Repair'],
  'chimney-repair': ['book an advisor', 'Chimney Cleaning', 'Chimney Installation', 'Chimney Uninstallation', 'Chimney Repair', 'Filter Cleaning', 'Filter Replacement', 'Motor Repair'],
  'painting': ['book an advisor', 'Interior Painting', 'Exterior Painting', 'Wall Putty', 'Texture Painting', 'Waterproof Painting', 'Office Painting', 'Apartment Painting', 'Wood Painting', 'Metal Painting', 'Door Polishing', 'Wall Crack Repair'],
  'welding-fabrication': ['book an advisor', 'Gate Welding', 'Grill Installation', 'Iron Fabrication', 'Steel Work', 'Window Grill Repair', 'Staircase Fabrication', 'Roofing Structure', 'Industrial Welding', 'Metal Cutting', 'Sheet Work'],
  'cctv-security': ['book an advisor', 'CCTV Installation', 'CCTV Repair', 'DVR Setup', 'Security Camera Wiring', 'Biometric Setup', 'Smart Lock Installation', 'Video Door Phone Setup', 'Office Surveillance Setup', 'Apartment Security Setup'],
  'internet-network': ['book an advisor', 'WiFi Installation', 'Router Setup', 'LAN Cable Setup', 'Office Network Setup', 'Internet Troubleshooting', 'Fiber Connection Support', 'Network Maintenance', 'Smart Device Setup'],
  'home-automation': ['book an advisor', 'Smart Light Setup', 'Smart Switch Installation', 'Alexa Setup', 'Google Home Setup', 'Smart Door Lock Setup', 'Smart Camera Setup'],
  'mobile-computer': ['book an advisor', 'Mobile Screen Repair', 'Laptop Repair', 'Software Installation', 'Printer Setup', 'PC Assembly', 'Virus Removal', 'Data Recovery', 'OS Installation', 'Hardware Upgrade', 'CCTV Monitor Setup'],
  'mason-tile': ['book an advisor', 'Tile Installation', 'Marble Work', 'Granite Work', 'Brick Work', 'Cement Repair', 'Wall Construction', 'Flooring Work', 'Bathroom Renovation', 'Kitchen Renovation'],
  'false-ceiling': ['book an advisor', 'POP Ceiling', 'Gypsum Ceiling', 'Wall Panels', 'Decorative Lighting', 'Interior Partition', 'Modular Interior Setup', 'Office Interior Work'],
  'glass-aluminium': ['book an advisor', 'Glass Installation', 'Glass Door Repair', 'Aluminium Partition', 'Sliding Window Setup', 'Office Glass Work', 'Balcony Glass Setup'],
  'refrigerator': ['book an advisor', 'Installation', 'General Service', 'Cooling Issue Repair', 'Gas Refilling', 'Compressor Repair', 'PCB Repair', 'Door Gasket Replacement', 'Water Leakage Repair', 'Thermostat Repair', 'Defrost Issue Repair', 'Deep Cleaning'],
  'washing-machine': ['book an advisor', 'Top Load Installation', 'Front Load Installation', 'General Service', 'Drum Cleaning', 'Water Leakage Repair', 'Drainage Issue', 'Spin Issue', 'Motor Repair', 'PCB Repair', 'Door Lock Repair', 'Deep Cleaning'],
  'television': ['book an advisor', 'Wall Mount Installation', 'Uninstallation', 'Screen Repair', 'Display Issue', 'Speaker Repair', 'Motherboard Repair', 'Remote Setup', 'Smart TV Installation', 'HDMI Port Repair', 'Sound Issue'],
  'microwave-oven': ['book an advisor', 'Installation', 'General Service', 'Heating Issue', 'Magnetron Replacement', 'Door Repair', 'PCB Repair', 'Touch Panel Repair', 'Cleaning Service', 'Timer Repair'],
  'water-purifier': ['book an advisor', 'Installation', 'Uninstallation', 'General Service', 'Filter Replacement', 'Membrane Replacement', 'Water Leakage Repair', 'Water Quality Check', 'Pump Repair', 'AMC'],
  'geyser': ['book an advisor', 'Installation', 'General Service', 'Heating Issue', 'Thermostat Repair', 'Heating Element Replacement', 'Water Leakage Repair', 'Switch Repair', 'Safety Inspection'],
  'kitchen-chimney': ['book an advisor', 'Installation', 'Uninstallation', 'Deep Cleaning', 'Filter Cleaning', 'Filter Replacement', 'Motor Repair', 'Suction Issue Repair', 'PCB Repair', 'General Service'],
  'hob-gas-stove': ['book an advisor', 'Installation', 'Burner Cleaning', 'Ignition Repair', 'Gas Leakage Check', 'Jet Cleaning', 'Knob Replacement', 'General Service'],
  'dishwasher': ['book an advisor', 'Installation', 'General Service', 'Water Leakage Repair', 'Drainage Issue', 'Motor Repair', 'Spray Arm Cleaning', 'PCB Repair', 'Deep Cleaning'],
  'ceiling-fan': ['book an advisor', 'Installation', 'Uninstallation', 'Capacitor Replacement', 'Regulator Repair', 'Speed Issue', 'Noise Issue', 'Balancing', 'General Service'],
  'air-cooler': ['book an advisor', 'Installation', 'General Service', 'Pump Repair', 'Motor Repair', 'Cooling Pad Replacement', 'Water Leakage Repair', 'Deep Cleaning'],
  'inverter-ups': ['book an advisor', 'Installation', 'General Service', 'Battery Replacement', 'Backup Issue Repair', 'Wiring Inspection', 'PCB Repair', 'Battery Water Filling', 'AMC'],
  'vacuum-cleaner': ['book an advisor', 'General Service', 'Motor Repair', 'Filter Replacement', 'Suction Issue Repair', 'Hose Replacement', 'Deep Cleaning'],
  'mixer-grinder': ['book an advisor', 'General Service', 'Motor Repair', 'Blade Replacement', 'Jar Replacement', 'Switch Repair', 'Wiring Repair'],
  'induction-cooktop': ['book an advisor', 'General Service', 'Heating Issue', 'PCB Repair', 'Display Repair', 'Power Supply Repair'],
  'coffee-machine': ['book an advisor', 'Installation', 'General Service', 'Cleaning', 'Pump Repair', 'Boiler Repair', 'Descaling', 'Grinder Repair', 'Steam Wand Repair', 'Water Leakage Repair'],
  'generator': ['book an advisor', 'Installation', 'General Service', 'Oil Change', 'Battery Replacement', 'Starting Issue Repair', 'Fuel System Repair', 'Alternator Repair', 'AMC'],
  'solar-system': ['book an advisor', 'Panel Installation', 'Panel Cleaning', 'Inverter Repair', 'Battery Service', 'Wiring Inspection', 'Performance Check', 'Annual Maintenance', 'Fault Diagnosis'],
};

export const SubserviceListScreen: React.FC<RootStackScreenProps<'SubserviceList'>> = ({ route, navigation }) => {
  const { subcategoryId } = route.params;
  const { subcategories, cart } = useStore();
  const { t, getDisplayName } = useTranslation();
  const { spacing } = useResponsive();
  const [searchQuery, setSearchQuery] = useState('');

  const subcat = subcategories.find(s => s.id === subcategoryId);
  if (!subcat) {
    return (
      <SafeAreaView className="flex-1 justify-center items-center bg-white">
        <Text className="text-slate-800 font-bold">Category not found.</Text>
      </SafeAreaView>
    );
  }

  // Load sub-service options
  const options = SUB_SERVICE_FILTERS[subcat.id] || ['book an advisor'];

  const getSubcatDisplayName = () => {
    return getDisplayName(subcat, t);
  };

  const getOptionDisplayName = (opt: string) => {
    if (opt.toLowerCase() === 'book an advisor') return 'Book an Advisor';
    // Capitalize option name nicely
    return opt.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  const filteredOptions = options.filter(opt => 
    getOptionDisplayName(opt).toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8fafc' }} edges={['top']}>
      <StatusBar style="dark" />

      {/* Header Bar */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 14,
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9'
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main', { screen: 'HomeTab' } as any);
              }
            }}
            style={{
              padding: 8,
              borderRadius: 999,
              backgroundColor: '#f1f5f9'
            }}
          >
            <LucideIcon name="ArrowLeft" size={16} color="#0f172a" />
          </TouchableOpacity>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>
            {getSubcatDisplayName()}
          </Text>
        </View>

        <TouchableOpacity 
          onPress={() => navigation.navigate('Cart')}
          style={{
            padding: 8,
            borderRadius: 999,
            backgroundColor: '#f1f5f9',
            position: 'relative'
          }}
        >
          <LucideIcon name="ShoppingCart" size={18} color="#0f172a" />
          {cart.length > 0 && (
            <View style={{
              position: 'absolute',
              top: -4,
              right: -4,
              backgroundColor: '#ef4444',
              width: 16,
              height: 16,
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: '#ffffff'
            }}>
              <Text style={{ color: '#ffffff', fontSize: 8, fontWeight: '900' }}>{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Search Input Section */}
      <View style={{ paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#ffffff' }}>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f1f5f9',
          borderRadius: 28,
          paddingHorizontal: 16,
          height: 48,
          borderWidth: 1,
          borderColor: '#e2e8f0'
        }}>
           <View style={{ marginRight: 8 }}>
             <LucideIcon name="Search" size={16} color="#94a3b8" />
           </View>
          <TextInput
            placeholder="Search services..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={{
              flex: 1,
              fontSize: 14,
              color: '#0f172a',
              paddingVertical: 8,
              fontWeight: '500'
            }}
          />
          <TouchableOpacity onPress={() => Alert.alert('Voice Search', 'Voice search features are coming soon.')}>
            <LucideIcon name="Mic" size={16} color="#64748b" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Subservices Scroll List */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 14 }} showsVerticalScrollIndicator={false}>
        {filteredOptions.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Text style={{ fontSize: 14, color: '#94a3b8', fontWeight: '500' }}>No matching subservices found.</Text>
          </View>
        ) : (
          filteredOptions.map((opt) => {
            const isAdvisor = opt.toLowerCase() === 'book an advisor';
            const optDisplayName = getOptionDisplayName(opt);
            
            // Resolve image
            const optImage = SUB_SERVICE_IMAGES[`${subcat.id}-${opt}`]
              || SUB_SERVICE_IMAGES[opt]
              || SUB_SERVICE_IMAGES[optDisplayName]
              || subcat.image
              || require('../../assets/n2pics/help.png');

            const priceNum = isAdvisor ? 1 : (subcat.price || 500);

            return (
              <TouchableOpacity
                key={opt}
                onPress={() => navigation.navigate('ServiceDetail', { subcategoryId: subcat.id, optionName: optDisplayName, image: optImage })}
                style={{
                  flexDirection: 'row',
                  backgroundColor: '#ffffff',
                  borderRadius: 16,
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: '#e2e8f0',
                  padding: 12,
                  gap: 12
                }}
                activeOpacity={0.8}
              >
                {/* Image */}
                <View style={{ width: 100, height: 100, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f1f5f9' }}>
                  <ExpoImage
                    source={typeof optImage === 'string' ? { uri: optImage } : optImage}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                  />
                </View>

                {/* Info Column */}
                <View style={{ flex: 1, justifyContent: 'space-between' }}>
                  <View>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>
                      {optDisplayName}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }} numberOfLines={1}>
                      {isAdvisor ? 'General help, advice & diagnostics' : `${subcat.name} • Professional • Reliable`}
                    </Text>

                    {/* Rating and Duration */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                        <LucideIcon name="Star" size={10} color="#f59e0b" className="fill-amber-400" />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#b45309' }}>4.8</Text>
                      </View>
                      <Text style={{ fontSize: 11, color: '#94a3b8' }}>(1.2K)</Text>
                      <View style={{ width: 3, height: 3, borderRadius: 999, backgroundColor: '#cbd5e1' }} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                        <LucideIcon name="Clock" size={10} color="#64748b" />
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b' }}>2 hrs</Text>
                      </View>
                    </View>

                    {/* Warranty Tag */}
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: '#f0fdf4',
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 4,
                      marginTop: 6,
                      alignSelf: 'flex-start',
                      borderWidth: 0.5,
                      borderColor: '#bbf7d0'
                    }}>
                      <LucideIcon name="ShieldCheck" size={10} color="#16a34a" />
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#15803d' }}>30-Day Warranty</Text>
                    </View>
                  </View>

                  {/* Price Tag Row */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <View>
                      <Text style={{ fontSize: 10, color: '#94a3b8', fontWeight: '500' }}>Starts</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                        <Text style={{ fontSize: 15, fontWeight: '900', color: '#0f172a' }}>
                          ₹{priceNum}
                        </Text>
                        <Text style={{ fontSize: 10, color: '#cbd5e1', textDecorationLine: 'line-through' }}>
                          ₹{priceNum * 2}
                        </Text>
                      </View>
                    </View>

                    {/* Right Caret Icon Button */}
                    <View style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: '#f1f5f9',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <LucideIcon name="ChevronRight" size={14} color="#0f172a" />
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default SubserviceListScreen;
