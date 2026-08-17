import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Modal, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { SERVICE_IMAGES } from '../constants/mockData';
import { useResponsive } from '../lib/useResponsive';

interface CustomFilterOption {
  title: string;
  subtitle: string;
  options: string[];
}

const SUB_SERVICE_FILTERS: Record<string, CustomFilterOption> = {
  // Skilled Professionals sub-services (source: docs/payment method.xlsx)
  'electrician': {
    title: 'Electrician Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Fan Installation', 'Fan Repair', 'Exhaust Fan Installation', 'Exhaust Fan Repair', 'Switch Board Repair', 'Switch Replacement', 'Socket Installation', 'Socket Repair', 'Wiring Repair', 'New Wiring Installation', 'Concealed Wiring', 'Light Installation', 'LED Light Installation', 'Tube Light Installation', 'Chandelier Installation', 'Decorative Lighting Installation', 'Inverter Installation', 'Inverter Repair', 'UPS Repair', 'Battery Connection', 'MCB/Fuse Repair', 'Distribution Board (DB) Repair', 'Distribution Board Installation', 'Power Failure Check', 'Short Circuit Repair', 'Earthing Installation', 'Earthing Repair', 'Door Bell Installation', 'Meter Repair Support', 'EV Charger Installation', 'Electrical Safety Inspection', 'Emergency Electrician Visit']
  },
  'plumber': {
    title: 'Plumbing Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Tap Repair', 'Tap Installation', 'Pipe Leakage Repair', 'Pipe Installation', 'Pipe Replacement', 'Bathroom Plumbing', 'Kitchen Plumbing', 'Kitchen Sink Installation', 'Kitchen Sink Repair', 'Water Tank Cleaning', 'Water Tank Installation', 'Drainage Cleaning', 'Sewage Block Removal', 'Toilet Installation', 'Flush Tank Installation', 'Flush Tank Repair', 'Wash Basin Installation', 'Shower Installation', 'Water Heater Plumbing', 'Motor Repair', 'Water Motor Installation', 'Water Motor Wiring', 'Water Pressure Fix', 'Borewell Plumbing', 'Rainwater Pipe Repair', 'Water Meter Connection', 'Commercial Plumbing Maintenance']
  },
  'carpenter': {
    title: 'Carpenter Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Furniture Assembly', 'Bed Assembly', 'Sofa Assembly', 'Dining Table Assembly', 'Office Desk Assembly', 'TV Unit Assembly', 'Modular Furniture Setup', 'Office Furniture Setup', 'Furniture Modification', 'Furniture Repair', 'Sofa Repair', 'Bed Repair', 'Dining Table Repair', 'Chair Repair', 'Table Repair', 'Wooden Shelf Installation', 'Wall Shelf Installation', 'TV Unit Installation', 'Wardrobe Installation', 'Wardrobe Repair', 'Kitchen Cabinet Work', 'Kitchen Cabinet Repair', 'Wooden Partition', 'Plywood Partition', 'Door Repair', 'Door Installation', 'Door Replacement', 'Door Lock Installation', 'Door Lock Repair', 'Door Closer Installation', 'Window Repair', 'Window Installation', 'Curtain Rod Installation', 'Wooden Flooring Repair', 'Wooden Flooring Installation', 'Wooden Polishing', 'Furniture Polishing', 'Wooden Wall Panel Installation', 'Loft Installation', 'Staircase Wooden Repair', 'Custom Wooden Furniture', 'Wooden Cupboard Installation', 'Drawer Channel Replacement', 'Cabinet Hinge Replacement']
  },
  'ac-cooling': {
    title: 'AC & Cooling Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'AC General Service', 'AC Deep Cleaning', 'Jet Service', 'Annual Maintenance (AMC)', 'AC Annual Inspection', 'AC Installation', 'Split AC Installation', 'Window AC Installation', 'Cassette AC Installation', 'AC Uninstallation', 'Split AC Uninstallation', 'Window AC Uninstallation', 'AC Shifting (Uninstall + Install)', 'AC Repair', 'Cooling Issue Repair', 'Compressor Repair', 'Fan Motor Repair', 'PCB Repair', 'Thermostat Repair', 'Capacitor Replacement', 'Sensor Repair', 'AC Gas Filling', 'Refrigerant Leak Detection', 'Refrigerant Leak Repair', 'Water Leakage Fix', 'Drain Pipe Replacement', 'Copper Pipe Replacement', 'Indoor Unit Cleaning', 'Outdoor Unit Cleaning', 'Evaporator Coil Cleaning', 'Condenser Coil Cleaning', 'Electrical Wiring Check', 'Voltage Protection Check', 'Stabilizer Installation', 'AC Remote Setup', 'AC Performance Check', 'Emergency AC Service', 'Central AC Service', 'Cassette AC Service']
  },
  'chimney-repair': {
    title: 'Chimney Repair Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Chimney Installation', 'Chimney Uninstallation', 'Chimney General Service', 'Chimney Deep Cleaning', 'Filter Cleaning', 'Filter Replacement', 'Baffle Filter Cleaning', 'Mesh Filter Cleaning', 'Carbon Filter Replacement', 'Motor Repair', 'Motor Replacement Support', 'PCB Repair', 'Switch Repair', 'Push Button Repair', 'Touch Panel Repair', 'Suction Issue Repair', 'Noise Issue Repair', 'Oil Leakage Inspection', 'Duct Cleaning', 'Duct Replacement Support', 'Exhaust Pipe Cleaning', 'Electrical Wiring Check', 'Voltage Inspection', 'Performance Check', 'Emergency Repair Visit']
  },
  'painting': {
    title: 'Painting Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Interior Painting', 'Exterior Painting', 'Interior Wall Painting', 'Exterior Wall Painting', 'Full Home Painting', 'Single Room Painting', 'Apartment Painting', 'Office Painting', 'Ceiling Painting', 'Wall Putty', 'Primer Coating', 'Crack Filling', 'Texture Painting', 'Texture Repair', 'Waterproof Painting', 'Waterproof Coating', 'Wood Painting', 'Metal Painting', 'Grill Painting', 'Fence Painting', 'Door Polishing', 'Window Polishing', 'Furniture Polishing', 'Repainting', 'Paint Touch-Up', 'Stencil Painting', 'Decorative Wall Design', 'Exterior Weather Protection', 'Commercial Building Painting']
  },
  'welding-fabrication': {
    title: 'Welding & Fabrication Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Gate Welding', 'Gate Repair', 'Grill Installation', 'Window Grill Repair', 'Balcony Grill Fabrication', 'Balcony Railing Fabrication', 'Stair Railing Fabrication', 'Iron Fabrication', 'Steel Work', 'Steel Door Fabrication', 'Steel Window Fabrication', 'Staircase Fabrication', 'Roofing Structure', 'Shed Fabrication', 'Industrial Welding', 'Metal Cutting', 'Sheet Work', 'Rolling Shutter Repair', 'Rolling Shutter Installation', 'MS Gate Fabrication', 'SS Gate Fabrication', 'Compound Gate Installation', 'Handrail Installation', 'Welding Joint Repair', 'Structural Welding', 'Custom Metal Fabrication', 'Emergency Welding Service']
  },
  'cctv-security': {
    title: 'CCTV & Security Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'CCTV Installation', 'CCTV Repair', 'CCTV Maintenance', 'CCTV Health Check', 'Camera Replacement', 'Camera Cleaning', 'Security Camera Wiring', 'DVR Setup', 'DVR Repair', 'NVR Installation', 'NVR Repair', 'IP Camera Setup', 'Analog Camera Setup', 'Remote Mobile Setup', 'Cloud Recording Setup', 'Storage Upgrade', 'Biometric Setup', 'Biometric Repair', 'Smart Lock Installation', 'Smart Lock Repair', 'Video Door Phone Setup', 'Video Door Phone Repair', 'Office Surveillance Setup', 'Apartment Security Setup', 'Home Security Setup', 'Intercom Installation', 'Motion Sensor Installation', 'Alarm System Installation', 'Access Control System Setup', 'Network Configuration for CCTV', 'Emergency Security Service Visit']
  },
  'internet-network': {
    title: 'Internet & Network Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Wi-Fi Installation', 'Router Setup', 'Router Configuration', 'Router Firmware Upgrade', 'LAN Cable Setup', 'Network Cable Repair', 'Office Network Setup', 'Office Network Audit', 'Home Network Setup', 'Internet Troubleshooting', 'Fiber Connection Support', 'Fiber Cable Testing', 'Network Maintenance', 'Smart Device Setup', 'Wi-Fi Troubleshooting', 'Wi-Fi Speed Optimization', 'Wi-Fi Extender Installation', 'Mesh Wi-Fi Setup', 'Internet Speed Test', 'Network Switch Installation', 'Access Point Installation', 'Access Point Configuration', 'Network Printer Setup', 'NAS Storage Setup', 'VPN Setup', 'Firewall Configuration', 'IoT Device Network Setup', 'Network Security Check', 'Cable Management', 'Emergency Network Support']
  },
  'home-automation': {
    title: 'Home Automation Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Smart Light Setup', 'Smart Switch Installation', 'Alexa Setup', 'Google Home Setup', 'Smart Door Lock Setup', 'Smart Curtain Setup', 'Smart Camera Setup', 'Smart Sensor Installation', 'Smart Plug Installation', 'Complete Home Automation', 'Smart Thermostat Installation', 'Smart Door Bell Installation', 'Smart Garage Door Setup', 'Smart IR Blaster Setup', 'Smart Speaker Installation', 'Smart TV Integration', 'Home Automation Hub Setup', 'Scene & Automation Configuration', 'Voice Assistant Integration', 'Smart Appliance Integration', 'Wi-Fi Smart Device Configuration', 'Zigbee/Z-Wave Device Pairing', 'Smart Home Health Check', 'Home Automation Maintenance', 'Smart Device Troubleshooting', 'Home Automation Upgrade', 'Emergency Home Automation Support']
  },
  'mobile-computer': {
    title: 'Mobile & Computer Repair Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Mobile Screen Repair', 'Laptop Repair', 'Desktop Repair', 'Software Installation', 'OS Installation', 'Driver Installation', 'Printer Setup', 'Printer Repair', 'PC Assembly', 'Virus Removal', 'Data Recovery', 'Hardware Upgrade', 'SSD Upgrade', 'RAM Upgrade', 'Laptop Cleaning', 'Keyboard Replacement', 'Mouse Setup', 'Monitor Installation', 'CCTV Computer Setup', 'Laptop Battery Replacement', 'Mobile Battery Replacement', 'Motherboard Repair', 'Charging Port Repair', 'Laptop Screen Replacement', 'Mobile Software Flashing', 'BIOS Update', 'Email Configuration', 'Wi-Fi Printer Configuration', 'Network PC Setup', 'System Performance Optimization', 'Annual Computer Maintenance (AMC)', 'Emergency Computer Support']
  },
  'mason-tile': {
    title: 'Mason & Tile Work Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Tile Installation', 'Tile Repair', 'Tile Replacement', 'Marble Work', 'Granite Work', 'Brick Work', 'Cement Repair', 'Crack Repair', 'Wall Construction', 'Wall Demolition', 'Flooring Work', 'Tile Grouting', 'Bathroom Renovation', 'Kitchen Renovation', 'Kitchen Platform Installation', 'Granite Kitchen Counter', 'Marble Polishing', 'Granite Polishing', 'Tile Cutting', 'Waterproofing Work', 'Terrace Waterproofing', 'Staircase Tile Installation', 'Paver Block Installation', 'Compound Wall Construction', 'Plastering Work', 'PCC Work', 'RCC Minor Repair', 'Stone Cladding Installation', 'Mosaic Flooring', 'Floor Level Correction', 'Masonry Inspection', 'Emergency Mason Service']
  },
  'false-ceiling': {
    title: 'False Ceiling & Interior Work Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'POP Ceiling', 'Gypsum Ceiling', 'Wooden False Ceiling', 'Metal False Ceiling', 'PVC Ceiling Installation', 'Grid Ceiling Installation', 'Ceiling Repair', 'Ceiling Modification', 'Wall Panels', 'Decorative Wall Panels', 'PVC Wall Panels', 'Interior Partition', 'Glass Partition', 'Aluminium Partition', 'Modular Interior Setup', 'Home Interior Setup', 'Office Interior Work', 'Reception Area Interior', 'TV Unit Interior Work', 'Bedroom Interior Setup', 'Kitchen Interior Setup', 'Living Room Interior Setup', 'Office Cabin Partition', 'Acoustic Ceiling Installation', 'Acoustic Wall Panels', 'Wooden Wall Cladding', 'Wallpaper Installation', 'Ceiling Lighting Integration', 'Interior Design Consultation', 'Site Measurement & Layout', 'Interior Renovation', 'Ceiling Maintenance', 'Emergency Ceiling Repair']
  },
  'glass-aluminium': {
    title: 'Glass & Aluminium Work Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Glass Installation', 'Glass Door Repair', 'Aluminium Partition', 'Sliding Window Setup', 'Office Glass Work', 'Balcony Glass Setup', 'Glass Replacement', 'Mirror Installation', 'Bathroom Glass Partition', 'Shower Cubicle Installation', 'Aluminium Door Installation', 'Aluminium Window Installation', 'Aluminium Door Repair', 'Aluminium Window Repair', 'Sliding Door Installation', 'Sliding Door Repair', 'Sliding Window Repair', 'Glass Film Installation', 'Frosted Glass Installation', 'Toughened Glass Installation', 'Office Glass Cabin Installation', 'Glass Shelf Installation', 'Glass Table Top Installation', 'Glass Railing Installation', 'Aluminium Frame Fabrication', 'Aluminium Frame Repair', 'Door Closer Installation', 'Door Handle Replacement', 'Silicone Sealing', 'Glass Polishing', 'Emergency Glass Repair']
  },
  'refrigerator': {
    title: 'Refrigerator Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Deep Cleaning', 'Installation', 'Uninstallation', 'Cooling Issue Repair', 'Compressor Repair', 'Gas Refilling', 'Thermostat Repair', 'PCB Repair', 'Defrost Issue Repair', 'Door Gasket Replacement', 'Water Leakage Repair', 'Door Alignment', 'Door Hinge Repair', 'Door Handle Replacement', 'Interior Light Repair', 'Ice Maker Repair', 'Freezer Cooling Repair', 'Fan Motor Repair', 'Condenser Coil Cleaning', 'Evaporator Coil Cleaning', 'Drain Pipe Cleaning', 'Temperature Calibration', 'Noise Issue Diagnosis', 'Refrigerator Health Check', 'Annual Maintenance (AMC) Inspection', 'Emergency Repair Visit']
  },
  'washing-machine': {
    title: 'Washing Machine Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Deep Cleaning', 'Drum Cleaning', 'Front Load Installation', 'Top Load Installation', 'Uninstallation', 'Door Lock Repair', 'Drainage Issue Repair', 'Water Leakage Repair', 'Spin Issue Repair', 'Motor Repair', 'PCB Repair', 'Drain Pump Repair', 'Inlet Valve Repair', 'Water Inlet Pipe Replacement', 'Outlet Hose Replacement', 'Belt Replacement', 'Bearing Replacement', 'Shock Absorber Replacement', 'Door Seal (Gasket) Replacement', 'Detergent Tray Cleaning', 'Filter Cleaning', 'Dryer Heating Issue Repair', 'Noise & Vibration Diagnosis', 'Child Lock Issue Repair', 'Annual Maintenance (AMC) Inspection', 'Washing Machine Health Check', 'Emergency Repair Visit']
  },
  'television': {
    title: 'Television Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Smart TV Installation', 'Wall Mount Installation', 'Uninstallation', 'Display Issue Diagnosis', 'Screen Repair', 'Motherboard Repair', 'Power Supply Board Repair', 'LED Backlight Repair', 'Speaker Repair', 'Remote Setup', 'Remote Pairing', 'Wi-Fi Setup', 'Smart TV Configuration', 'OTT App Installation', 'Firmware Update', 'Software Update', 'HDMI Port Repair', 'USB Port Repair', 'Audio Issue Repair', 'No Display Issue Repair', 'No Power Issue Repair', 'Signal Issue Diagnosis', 'Antenna Installation', 'Set-Top Box Setup', 'Home Theatre Connection', 'TV Health Check', 'Annual Maintenance Inspection', 'Emergency Repair Visit']
  },
  'microwave-oven': {
    title: 'Microwave Oven Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Cleaning Service', 'Deep Cleaning', 'Installation', 'Uninstallation', 'Heating Issue Repair', 'Magnetron Replacement', 'PCB Repair', 'Touch Panel Repair', 'Door Repair', 'Door Switch Replacement', 'Door Handle Replacement', 'Glass Tray Replacement', 'Roller Ring Replacement', 'Turntable Motor Repair', 'Cooling Fan Repair', 'Fuse Replacement', 'Capacitor Replacement', 'High Voltage Transformer Repair', 'Control Board Repair', 'Timer & Display Repair', 'Interior Light Repair', 'Grill Mode Repair', 'Convection Fan Repair', 'Temperature Sensor Repair', 'Microwave Health Check', 'Annual Maintenance Inspection', 'Emergency Repair Visit']
  },
  'water-purifier': {
    title: 'Water Purifier (RO) Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'AMC Inspection', 'Installation', 'Uninstallation', 'Filter Replacement', 'Membrane Replacement', 'Pump Repair', 'Water Leakage Repair', 'Water Quality Check', 'UV Lamp Replacement', 'Sediment Filter Replacement', 'Carbon Filter Replacement', 'Pre-Filter Installation', 'Pre-Filter Replacement', 'SMPS Repair', 'Solenoid Valve Replacement', 'Float Valve Repair', 'Booster Pump Installation', 'Booster Pump Replacement', 'Pipe Replacement', 'Faucet Installation', 'Storage Tank Cleaning', 'RO Deep Cleaning', 'TDS Adjustment', 'RO Health Check', 'Annual Preventive Maintenance', 'Emergency Repair Visit']
  },
  'geyser': {
    title: 'Geyser Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Installation', 'Uninstallation', 'Heating Issue Repair', 'Heating Element Replacement', 'Thermostat Repair', 'Thermostat Replacement', 'Switch Repair', 'Switch Replacement', 'Water Leakage Repair', 'Safety Inspection', 'Pressure Relief Valve Replacement', 'Inlet/Outlet Pipe Repair', 'Tank Cleaning', 'Sediment Removal', 'Anode Rod Replacement', 'Temperature Sensor Repair', 'PCB Repair', 'Indicator Light Repair', 'Wiring Repair', 'Power Supply Repair', 'Geyser Health Check', 'Annual Maintenance Inspection', 'Emergency Repair Visit']
  },
  'kitchen-chimney': {
    title: 'Kitchen Chimney Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Deep Cleaning', 'Filter Cleaning', 'Filter Replacement', 'Installation', 'Uninstallation', 'Motor Repair', 'PCB Repair', 'Suction Issue Repair', 'Chimney Noise Repair', 'Blower Repair', 'Capacitor Replacement', 'Switch Repair', 'Touch Panel Repair', 'LED Light Replacement', 'Duct Cleaning', 'Duct Installation', 'Carbon Filter Replacement', 'Baffle Filter Replacement', 'Oil Collector Cleaning', 'Chimney Health Check', 'Annual Maintenance Inspection', 'Emergency Repair Visit']
  },
  'hob-gas-stove': {
    title: 'Hob / Gas Stove Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Burner Cleaning', 'Jet Cleaning', 'Gas Leakage Check', 'Installation', 'Uninstallation', 'Ignition Repair', 'Knob Replacement', 'Burner Replacement', 'Ignition Switch Replacement', 'Thermocouple Replacement', 'Gas Valve Repair', 'Gas Pipe Replacement', 'Glass Top Replacement', 'Auto Ignition Service', 'Flame Adjustment', 'Low Flame Issue Repair', 'High Flame Issue Repair', 'Gas Nozzle Replacement', 'Multi-Burner Balancing', 'Hob Health Check', 'Annual Maintenance Inspection', 'Emergency Repair Visit']
  },
  'dishwasher': {
    title: 'Dishwasher Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Deep Cleaning', 'Installation', 'Uninstallation', 'Drainage Issue Repair', 'Water Leakage Repair', 'Motor Repair', 'PCB Repair', 'Spray Arm Cleaning', 'Spray Arm Replacement', 'Filter Cleaning', 'Filter Replacement', 'Inlet Valve Repair', 'Drain Pump Repair', 'Heating Element Replacement', 'Door Lock Repair', 'Door Seal Replacement', 'Water Inlet Hose Replacement', 'Water Outlet Hose Replacement', 'Water Sensor Repair', 'Control Panel Repair', 'Dishwasher Health Check', 'Annual Maintenance Inspection', 'Emergency Repair Visit']
  },
  'ceiling-fan': {
    title: 'Ceiling Fan Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Installation', 'Uninstallation', 'Replacement', 'Balancing', 'Capacitor Replacement', 'Regulator Repair', 'Speed Issue Repair', 'Noise Issue Repair', 'Fan Blade Replacement', 'Bearing Replacement', 'Motor Coil Repair', 'Motor Replacement', 'Downrod Replacement', 'Wiring Repair', 'Switch Repair', 'Fan Cleaning', 'Electrical Safety Inspection', 'Emergency Fan Repair Visit']
  },
  'air-cooler': {
    title: 'Air Cooler Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Installation', 'General Service', 'Deep Cleaning', 'Cooling Pad Replacement', 'Pump Repair', 'Motor Repair', 'Water Leakage Repair']
  },
  'inverter-ups': {
    title: 'Inverter & UPS Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Installation', 'General Service', 'AMC', 'Backup Issue', 'Battery Replacement', 'Battery Water Filling', 'PCB Repair', 'Wiring Inspection']
  },
  'vacuum-cleaner': {
    title: 'Vacuum Cleaner Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Deep Cleaning', 'Filter Replacement', 'Hose Replacement', 'Motor Repair', 'Suction Issue']
  },
  'mixer-grinder': {
    title: 'Mixer Grinder Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Service', 'Blade Replacement', 'Jar Replacement', 'Motor Repair', 'Switch Repair', 'Wiring Repair']
  },
  'induction-cooktop': {
    title: 'Induction Cooktop Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'General Repair', 'Heating Issue', 'Display Repair', 'PCB Repair', 'Power Supply Repair']
  },
  'coffee-machine': {
    title: 'Coffee Machine Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Installation', 'General Service', 'Cleaning', 'Descaling', 'Pump Repair', 'Boiler Repair', 'Uninstallation']
  },
  'generator': {
    title: 'Generator Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Installation', 'General Service', 'AMC', 'Oil Change', 'Battery Replacement', 'Starting Issue Repair']
  },
  'solar-system': {
    title: 'Solar System Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Installation', 'Uninstallation', 'Annual Maintenance', 'Battery Service', 'Inverter Repair', 'Panel Installation', 'Performance Check', 'Wiring Inspection']
  },
  'appliance-repair': {
    title: 'Appliance Repair Sub-Service',
    subtitle: 'Select the appliance requiring repair services',
    options: ['Book An Advisor', 'Washing Machine Repair', 'Refrigerator Repair', 'Microwave Repair', 'TV Repair', 'RO Water Purifier Repair', 'Geyser Repair', 'Chimney Repair', 'Induction Stove Repair', 'Vacuum Cleaner Repair']
  },

  // Apartment & Community sub-services (same trade, apartment-scoped)
  'apt-electrician': {
    title: 'Electrician Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Fan Installation', 'Fan Repair', 'Switch Board Repair', 'Switch Replacement', 'Socket Installation', 'Socket Repair', 'Wiring Repair', 'Light Installation', 'LED Light Installation', 'Inverter Installation', 'Inverter Repair', 'UPS Repair', 'MCB/Fuse Repair', 'Distribution Board (DB) Repair', 'Power Failure Check', 'Short Circuit Repair', 'Door Bell Installation', 'Electrical Safety Inspection', 'Emergency Electrician Visit']
  },
  'apt-plumbing': {
    title: 'Plumbing Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'Tap Repair', 'Pipe Leakage Repair', 'Bathroom Plumbing', 'Kitchen Plumbing', 'Water Tank Cleaning', 'Drainage Cleaning', 'Sewage Block Removal', 'Toilet Installation', 'Wash Basin Installation', 'Motor Repair', 'Water Pressure Fix', 'Commercial Plumbing Maintenance']
  },
  'apt-ac': {
    title: 'AC Repair Sub-Service',
    subtitle: 'Select the specific service required',
    options: ['Book an Advisor', 'AC General Service', 'AC Deep Cleaning', 'AC Installation', 'AC Uninstallation', 'AC Repair', 'Cooling Issue Repair', 'Compressor Repair', 'PCB Repair', 'AC Gas Filling', 'Water Leakage Fix', 'AC Remote Setup', 'Emergency AC Service']
  },
};

const DEFAULT_FILTER: CustomFilterOption = {
  title: 'Service Speed Priority',
  subtitle: 'Select standard speed or express assignment',
  options: ['Standard Speed', 'Express Assignment (+₹40)']
};

export const SUB_SERVICE_IMAGES: Record<string, any> = {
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
  'Book An Advisor': require('../../assets/n2pics/hands.png'),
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
  'ac-cooling-Compressor Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'ac-cooling-Annual Maintenance (AMC)': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'ac-cooling-PCB Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'ac-cooling-Fan Motor Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'ac-cooling-Thermostat Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'ac-cooling-Remote Setup': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'ac-cooling-Jet Service': 'https://5.imimg.com/data5/SELLER/Default/2024/3/398728093/EJ/KO/UZ/23529113/ac-deep-clean-water-jet.jpg',

  // Raw fallbacks
  'Installation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'Uninstallation': 'https://phoenixacservice.in/wp-content/uploads/2018/12/ac-uninstallation-and-installation-charges-in-hyderabad.jpg',
  'Gas Refilling': 'https://ajmeracservice.com/wp-content/uploads/2023/07/ac-gas-filling-ajmer-city.jpg',
  'General Service': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'Deep Cleaning': 'https://5.imimg.com/data5/SELLER/Default/2024/3/398728093/EJ/KO/UZ/23529113/ac-deep-clean-water-jet.jpg',
  'Compressor Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'Annual Maintenance (AMC)': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'PCB Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'Fan Motor Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'Thermostat Repair': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'Remote Setup': 'https://eliteairinnovations.com/wp-content/uploads/2025/07/General-Repair-page-1024x1024.jpg',
  'Jet Service': 'https://5.imimg.com/data5/SELLER/Default/2024/3/398728093/EJ/KO/UZ/23529113/ac-deep-clean-water-jet.jpg',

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
    trolley_preferred: 'టాటా ఏస్ సిఫార్సు చేయబడింది (బరువు 100 కేజీల కంటే ఎక్కువ)',
    trolley_recommendation: 'భారీ మరియు వాణిజ్య రవాణాకు పరిపూర్ణమైనది.',
    vehicle_mismatch: 'రవాణా వాహన వైరుధ్యం గుర్తించబడింది',
    bike_warning: 'బైక్ గరిష్టంగా 20 కేజీల బరువును మాత్రమే మోయగలదు. దయచేసి పెద్ద వాహనాన్ని ఎంచుకోండి.',
    auto_warning: 'ఆటో గరిష్టంగా 100 కేజీల బరువును మాత్రమే మోయగలదు. దయచేసి టాటా ఏస్ ఎంచుకోండి.',
    trolley_warning: 'తక్కువ బరువు గల వస్తువుల కోసం టాటా ఏస్ రవాణా ఖర్చుతో కూడుకున్నది కాదు. దయచేసి బైక్ ఎంచుకోండి.'
  },
  hi: {
    // Titles & Subtitles
    'Sanitization Level': 'स्वच्छता स्तर',
    'Choose deep scrubbing or general wipe': 'डीप स्क्रबिंग या सामान्य सफाई चुनें',
    'Odor Treatment': 'गंध उपचार',
    'Deep odor treatment with active charcoal': 'एक्टिव चारकोल के साथ गहरी गंध नियंत्रण',
    'Fragile Handling': 'नाजुक वस्तुओं की देखरेख',
    'Specify if premium bubble wrapping is required': 'निर्दिष्ट करें कि क्या प्रीमियम बबल रैपिंग की आवश्यकता है',
    'Load Volume': 'लोड मात्रा',
    'Estimate quantity of utensils to wash': 'धोने के लिए बर्तनों की मात्रा का अनुमान लगाएं',
    'Ingredient Selection': 'सामग्री का चयन',
    'Specify kitchen preparation food choices': 'रसोई की तैयारी के खाद्य विकल्प निर्दिष्ट करें',
    'Surface Detail': 'सतह विवरण',
    'Choose deep dusting or surface clean': 'गहरी डस्टिंग या सतह की सफाई चुनें',
    'Floor Treatment': 'फर्श उपचार',
    'Choose floor shining or dry vacuuming': 'फर्श की चमक या ड्राई वैक्यूमिंग चुनें',
    'Fabric Separation': 'कपड़ों का पृथक्करण',
    'Specify special laundry treatment': 'विशेष लॉन्ड्री उपचार निर्दिष्ट करें',
    'Crease Removal Style': 'इस्त्री की शैली',
    'Choose ironing press detail': 'इस्त्री प्रेस विवरण चुनें',
    'Degreasing Service': 'डीग्रीज़िंग सेवा',
    'Specify chimney slab degreasing priority': 'चिमनी स्लैब डीग्रीज़िंग प्राथमिकता निर्दिष्ट करें',
    'Focus Task Area': 'मुख्य कार्य क्षेत्र',
    'Select main priority task for hourly booking': 'प्रति घंटा बुकिंग के लिए मुख्य प्राथमिकता कार्य चुनें',
    'Service Speed Priority': 'सेवा गति प्राथमिकता',
    'Select standard speed or express assignment': 'मानक गति या एक्सप्रेस असाइनमेंट चुनें',

    // Skilled Titles
    'Electrician Sub-Service': 'इलेक्ट्रीशियन उप-सेवा',
    'Select the specific electrical help required': 'आवश्यक विशिष्ट विद्युत सहायता का चयन करें',
    'Plumbing Sub-Service': 'प्लंबिंग उप-सेवा',
    'Select the specific plumbing help required': 'आवश्यक विशिष्ट प्लंबिंग सहायता का चयन करें',
    'Carpenter Sub-Service': 'बढ़ईगीरी उप-सेवा',
    'Select the specific carpentry help required': 'आवश्यक विशिष्ट बढ़ईगीरी सहायता का चयन करें',
    'AC & Cooling Sub-Service': 'एसी और कूलिंग उप-सेवा',
    'Select the specific cooling service required': 'आवश्यक विशिष्ट कूलिंग सेवा का चयन करें',
    'Appliance Repair Sub-Service': 'उपकरण मरम्मत उप-सेवा',
    'Select the appliance requiring repair services': 'मरम्मत की आवश्यकता वाले उपकरण का चयन करें',
    'Painting Sub-Service': 'पेंटिंग उप-सेवा',
    'Select the painting service required': 'आवश्यक पेंटिंग सेवा का चयन करें',
    'Welding & Fabrication Sub-Service': 'वेल्डिंग और फैब्रिकेशन उप-सेवा',
    'Select the welding or fabrication service': 'वेल्डिंग या फैब्रिकेशन सेवा का चयन करें',
    'CCTV & Security Sub-Service': 'सीसीटीवी और सुरक्षा उप-सेवा',
    'Select the security system service required': 'आवश्यक सुरक्षा प्रणाली सेवा का चयन करें',
    'Internet & Network Sub-Service': 'इंटरनेट और नेटवर्क उप-सेवा',
    'Select the networking service required': 'आवश्यक नेटवर्किंग सेवा का चयन करें',
    'Home Automation Sub-Service': 'होम ऑटोमेशन उप-सेवा',
    'Select the automation setup required': 'आवश्यक ऑटोमेशन सेटअप का चयन करें',
    'Mobile & Computer Repair': 'मोबाइल और कंप्यूटर मरम्मत',
    'Select the hardware/software repair service': 'हार्डवेयर/सॉफ्टवेयर मरम्मत सेवा का चयन करें',
    'Mason & Tile Sub-Service': 'राजमिस्त्री और टाइल उप-सेवा',
    'Select the tile or masonry service required': 'आवश्यक टाइल या राजमिस्त्री सेवा का चयन करें',
    'False Ceiling Sub-Service': 'फॉल्स सीलिंग उप-सेवा',
    'Select the interior partition or ceiling work': 'आंतरिक विभाजन या सीलिंग कार्य का चयन करें',
    'Glass & Aluminium Sub-Service': 'ग्लास और एल्युमिनियम उप-सेवा',
    'Select the glass or partition work required': 'आवश्यक ग्लास या विभाजन कार्य का चयन करें',

    // Options
    'Standard Wipe': 'मानक सफाई',
    'Deep Scrubbing & Sanitization (+₹50)': 'डीप स्क्रबिंग और सैनिटाइजेशन (+₹50)',
    'Shelves clean only': 'केवल अलमारियों की सफाई',
    'Odor Removal & Sanitization': 'गंध हटाना और सैनिटाइजेशन',
    'General Items': 'सामान्य वस्तुएं',
    'Fragile & Glassware (+₹100)': 'नाजुक और कांच के बर्तन (+₹100)',
    'Standard Daily Load': 'मानक दैनिक भार',
    'Heavy Party/Festival Load': 'भारी पार्टी/त्योहार लोड',
    'Vegetarian Prep Only': 'केवल शाकाहारी भोजन की तैयारी',
    'Veg & Non-Veg Allowed': 'शाकाहारी और मांसाहारी दोनों स्वीकृत',
    'High Surface Wiping': 'ऊंची सतहों की सफाई',
    'Full House Deep Dusting': 'पूरे घर की गहरी डस्टिंग',
    'Standard Mopping': 'मानक पोछा',
    'Disinfectant Floor Scrubbing': 'कीटाणुनाशक फर्श स्क्रबिंग',
    'Daily Wear Only': 'केवल दैनिक पहनने के कपड़े',
    'Delicate Silks & Wool separator': 'नाजुक रेशम और ऊनी कपड़े अलग',
    'Standard Neat Fold': 'मानक साफ मोड़',
    'Steam Ironing Press (+₹30)': 'स्टीम आयरन प्रेस (+₹30)',
    'Platform Slab Polish': 'प्लेटफ़ॉर्म स्लैब पॉलिश',
    'Heavy Chimney Degreasing': 'भारी चिमनी डीग्रीज़िंग',
    'General Cleaning': 'सामान्य सफाई',
    'Errands & Outdoor Help': 'बाहरी काम और मदद',
    'Standard Speed': 'मानक गति',
    'Express Assignment (+₹40)': 'एक्सप्रेस असाइनमेंट (+₹40)',

    // Skilled Options
    'Fan Installation': 'पंखे की स्थापना',
    'Switch Board Repair': 'स्विच बोर्ड मरम्मत',
    'Wiring Repair': 'वायरिंग मरम्मत',
    'Light Installation': 'लाइट स्थापना',
    'Inverter Installation': 'इन्वर्टर स्थापना',
    'UPS Repair': 'यूपीएस मरम्मत',
    'MCB/Fuse Repair': 'एमसीबी/फ्यूज मरम्मत',
    'Power Failure Check': 'बिजली गुल होने की जांच',
    'Door Bell Installation': 'डोर बेल स्थापना',
    'CCTV Wiring': 'सीसीटीवी वायरिंग',
    'Smart Home Setup': 'स्मार्ट होम सेटअप',
    'Electrical Safety Inspection': 'विद्युत सुरक्षा निरीक्षण',
    'Generator Connection': 'जेनरेटर कनेक्शन',
    'Meter Repair Support': 'मीटर मरम्मत सहायता',
    'Tap Repair': 'नल की मरम्मत',
    'Pipe Leakage Repair': 'पाइप लीकेज मरम्मत',
    'Bathroom Plumbing': 'बाथरूम प्लंबिंग',
    'Kitchen Plumbing': 'रसोई प्लंबिंग',
    'Water Tank Cleaning': 'पानी की टंकी की सफाई',
    'Drainage Cleaning': 'जल निकासी की सफाई',
    'Toilet Installation': 'शौचालय स्थापना',
    'Wash Basin Installation': 'वॉश बेसिन स्थापना',
    'Shower Installation': 'शावर स्थापना',
    'Motor Repair': 'मोटर मरम्मत',
    'Water Heater Connection': 'वाटर हीटर कनेक्शन',
    'Borewell Plumbing': 'बोरवेल प्लंबिंग',
    'Water Pressure Fix': 'पानी के दबाव का समाधान',
    'Emergency Plumbing': 'आपातकालीन प्लंबिंग',
    'Furniture Assembly': 'फर्नीचर असेंबली',
    'Door Repair': 'दरवाजे की मरम्मत',
    'Window Repair': 'खिड़की की मरम्मत',
    'Modular Furniture Setup': 'मॉड्यूलर फर्नीचर सेटअप',
    'Wardrobe Installation': 'अलमारी स्थापना',
    'Bed Installation': 'बिस्तर स्थापना',
    'Table Repair': 'मेज की मरम्मत',
    'Chair Repair': 'कुर्सी की मरम्मत',
    'Wooden Partition': 'लकड़ी का विभाजन',
    'TV Unit Installation': 'टीवी यूनिट स्थापना',
    'Kitchen Cabinet Work': 'रसोई कैबिनेट कार्य',
    'Office Furniture Setup': 'कार्यालय फर्नीचर सेटअप',
    'Shelf Installation': 'शेल्फ स्थापना',
    'Wooden Polishing': 'लकड़ी की पॉलिशिंग',
    'AC Installation': 'एसी स्थापना',
    'AC Uninstallation': 'एसी अनइंस्टालेशन',
    'AC Gas Filling': 'एसी गैस भरना',
    'AC Repair': 'एसी मरम्मत',
    'AC General Service': 'एसी सामान्य सेवा',
    'AC Deep Cleaning': 'एसी गहरी सफाई',
    'Water Leakage Fix': 'पानी के रिसाव का समाधान',
    'Cooling Issue Repair': 'कूलिंग समस्या की मरम्मत',
    'Split AC Service': 'स्प्लिट एसी सेवा',
    'Window AC Service': 'विंडो एसी सेवा',
    'Duct AC Service': 'डक्ट एसी सेवा',
    'Commercial AC Maintenance': 'व्यावसायिक एसी रखरखाव',
    'Washing Machine Repair': 'वाशिंग मशीन मरम्मत',
    'Refrigerator Repair': 'रेफ्रिजरेटर मरम्मत',
    'Microwave Repair': 'माइक्रोवेव मरम्मत',
    'TV Repair': 'टीवी मरम्मत',
    'RO Water Purifier Repair': 'आरओ वाटर प्यूरीफायर मरम्मत',
    'Geyser Repair': 'गीजर मरम्मत',
    'Chimney Repair': 'चिमनी मरम्मत',
    'Induction Stove Repair': 'इंडक्शन स्टोव मरम्मत',
    'Mixer Grinder Repair': 'मिक्सर ग्राइंडर मरम्मत',
    'Dishwasher Repair': 'डिशवॉशर मरम्मत',
    'Vacuum Cleaner Repair': 'वैक्यूम क्लीनर मरम्मत',
    'Interior Painting': 'आंतरिक पेंटिंग',
    'Exterior Painting': 'बाहरी पेंटिंग',
    'Wall Putty': 'वॉल पुट्टी',
    'Texture Painting': 'टेक्सचर पेंटिंग',
    'Waterproof Painting': 'वाटरप्रूफ पेंटिंग',
    'Office Painting': 'कार्यालय पेंटिंग',
    'Apartment Painting': 'अपार्टमेंट पेंटिंग',
    'Wood Painting': 'लकड़ी की पेंटिंग',
    'Metal Painting': 'धातु की पेंटिंग',
    'Door Polishing': 'दरवाजे की पॉलिशिंग',
    'Wall Crack Repair': 'दीवार की दरार की मरम्मत',
    'Gate Welding': 'गेट वेल्डिंग',
    'Grill Installation': 'ग्रिल स्थापना',
    'Iron Fabrication': 'लोहा फैब्रिकेशन',
    'Steel Work': 'स्टील का काम',
    'Window Grill Repair': 'खिड़की ग्रिल मरम्मत',
    'Staircase Fabrication': 'सीढ़ी फैब्रिकेशन',
    'Roofing Structure': 'छत की संरचना',
    'Industrial Welding': 'औद्योगिक वेल्डिंग',
    'Metal Coding': 'धातु काटना',
    'Sheet Work': 'शीट का काम',
    'CCTV Installation': 'सीसीटीवी स्थापना',
    'CCTV Repair': 'सीसीटीवी मरम्मत',
    'DVR Setup': 'डीवीआर सेटअप',
    'Security Camera Wiring': 'सुरक्षा कैमरा वायरिंग',
    'Biometric Setup': 'बायोमेट्रिक सेटअप',
    'Smart Lock Installation': 'स्मार्ट लॉक स्थापना',
    'Video Door Phone Setup': 'वीडियो डोर फोन सेटअप',
    'Office Surveillance Setup': 'कार्यालय निगरानी सेटअप',
    'Apartment Security Setup': 'अपार्टमेंट सुरक्षा सेटअप',
    'WiFi Installation': 'वाईफाई स्थापना',
    'Router Setup': 'राउटर सेटअप',
    'LAN Cable Setup': 'लैन केबल सेटअप',
    'Office Network Setup': 'कार्यालय नेटवर्क सेटअप',
    'Internet Troubleshooting': 'इंटरनेट समस्या निवारण',
    'Fiber Connection Support': 'ファイバー接続サポート',
    'Network Maintenance': 'नेटवर्क रखरखाव',
    'Smart Device Setup': 'स्मार्ट डिवाइस सेटअप',
    'Smart Light Setup': 'स्मार्ट लाइट सेटअप',
    'Smart Switch Installation': 'स्मार्ट स्विच स्थापना',
    'Alexa Setup': 'एलेक्सा सेटअप',
    'Google Home Setup': 'गूगल होम सेटअप',
    'Smart Door Lock Setup': 'स्मार्ट डोर लॉक सेटअप',
    'Smart Camera Setup': 'स्मार्ट कैमरा सेटअप',
    'Home Automation Consultation': 'गृह स्वचालन परामर्श',
    'Mobile Screen Repair': 'मोबाइल स्क्रीन मरम्मत',
    'Laptop Repair': 'लैपटॉप मरम्मत',
    'Software Installation': 'सॉफ्टवेयर स्थापना',
    'Printer Setup': 'प्रिंटर सेटअप',
    'PC Assembly': 'पीसी असेंबली',
    'Virus Removal': 'वायरस हटाना',
    'Data Recovery': 'डेटा रिकवरी',
    'OS Installation': 'ओएस स्थापना',
    'Hardware Upgrade': 'हार्डवेयर अपग्रेड',
    'CCTV Monitor Setup': 'सीसीटीवी मॉनिटर सेटअप',
    'Tile Installation': 'टाइल स्थापना',
    'Marble Work': 'संगमरमर का काम',
    'Granite Work': 'ग्रेनाइट का काम',
    'Brick Work': 'ईंट का काम',
    'Cement Repair': 'सीमेंट मरम्मत',
    'Wall Construction': 'दीवार निर्माण',
    'Flooring Work': 'फर्श का काम',
    'Bathroom Renovation': 'बाथरूम नवीनीकरण',
    'Kitchen Renovation': 'रसोई नवीनीकरण',
    'POP Ceiling': 'पीओपी सीलिंग',
    'Gypsum Ceiling': 'जिप्सम सीलिंग',
    'Wall Panels': 'दीवार के पैनल',
    'Decorative Lighting': 'सजावटी प्रकाश व्यवस्था',
    'Interior Partition': 'आंतरिक विभाजन',
    'Modular Interior Setup': 'मॉड्यूलर इंटीरियर सेटअप',
    'Office Interior Work': 'कार्यालय आंतरिक कार्य',
    'Glass Installation': 'कांच स्थापना',
    'Glass Door Repair': 'कांच के दरवाजे की मरम्मत',
    'Aluminium Partition': 'एल्युमिनियम विभाजन',
    'Sliding Window Setup': 'स्लाइडिंग विंडो सेटअप',
    'Office Glass Work': 'कार्यालय ग्लास कार्य',
    'Balcony Glass Setup': 'बालकनी ग्लास सेटअप',

    // Form Fields
    booking_duration: 'बुकिंग की अवधि',
    duration_desc: 'कर्मचारी अनुबंध के लिए दिन, सप्ताह या महीने चुनें',
    specify_duration: 'समय की मात्रा निर्दिष्ट करें',
    number_of: 'कुल ',
    days: 'दिन',
    weeks: 'सप्ताह',
    months: 'महीने',
    flat_type: 'फ्लैट का प्रकार / संपत्ति का आकार',
    number_rooms: 'कमरों की संख्या',
    rooms_attention: 'तकनीकी/सेवा ध्यान देने वाले कमरों की संख्या निर्दिष्ट करें',
    total_bedrooms: 'झाडू/पोछा लगाने के लिए कुल बेडरूम और रसोई क्षेत्र',
    bathrooms: 'बाथरूम',
    bathrooms_support: 'सफाई की आवश्यकता वाले बाथरूमों की संख्या निर्दिष्ट करें',
    family_members: 'परिवार के सदस्य',
    total_household: 'कुल घर के निवासियों की संख्या',
    pets_at_home: 'घर पर पालतू जानवर',
    find_pet_friendly: 'हमें पालतू-अनुकूल सहायक नियुक्त करने में मदद करता है',
    None: 'कोई नहीं',
    'Dog(s)': 'कुत्ता (कुत्ते)',
    'Cat(s)': 'बिल्ली (बिल्लियाँ)',
    Other: 'अन्य',
    '1 BHK': '1 BHK',
    '2 BHK': '2 BHK',
    '3 BHK': '3 BHK',
    '4 BHK': '4 BHK',
    Villa: 'विला',
    Penthouse: 'पेंटहाउस',
    find_available_workers: 'उपलब्ध कर्मचारियों को खोजें',

    // Vehicle Recommendations
    bike_preferred: 'बाइक उपयुक्त (20 किलोग्राम से कम वजन)',
    highly_recommended: 'अत्यधिक अनुशंसित और बेहद किफायती!',
    auto_preferred: 'ऑटो उपयुक्त (70 किलोग्राम से अधिक वजन)',
    excellent_capacity: 'मध्यम वजन के रसद के लिए उत्कृष्ट क्षमता।',
    trolley_preferred: 'टाटा एस उपयुक्त (100 किलोग्राम से अधिक वजन)',
    trolley_recommendation: 'भारी और व्यावसायिक माल ढुलाई के लिए बिल्कुल सही।',
    vehicle_mismatch: 'वाहन बेमेल होने की चेतावनी',
    bike_warning: 'बाइक अधिकतम 20 किलोग्राम वजन ले जा सकती है। कृपया बड़ा वाहन चुनें।',
    auto_warning: 'ऑटो अधिकतम 100 किलोग्राम वजन ले जा सकती है। कृपया टाटा एस चुनें।',
    trolley_warning: 'हल्के वजन के लिए टाटा एस महंगा हो सकता है। कृपया बाइक चुनें।'
  },
  ta: {
    // Add similar mappings for Tamil
    'Sanitization Level': 'சுத்திகரிப்பு நிலை',
    'Choose deep scrubbing or general wipe': 'ஆழமான சுத்தம் அல்லது சாதாரண துடைப்பைத் தேர்வுசெய்க',
    'Odor Treatment': 'துர்நாற்ற சிகிச்சை',
    'Deep odor treatment with active charcoal': 'செயலில் உள்ள கரி கொண்டு ஆழமான துர்நாற்ற சிகிச்சை',
    'Fragile Handling': 'உடையக்கூடியவை கையாளுதல்',
    'Specify if premium bubble wrapping is required': 'பப்பில் ரேப்பிங் தேவையா என்று குறிப்பிடவும்',
    'Load Volume': 'சுமை அளவு',
    'Estimate quantity of utensils to wash': 'கழுவ வேண்டிய பாத்திரங்களின் அளவை மதிப்பிடவும்',
    'Ingredient Selection': 'பொருட்கள் தேர்வு',
    'Specify kitchen preparation food choices': 'சமையலறை தயாரிப்பு உணவு விருப்பங்களைக் குறிப்பிடவும்',
    'Surface Detail': 'மேற்பரப்பு விவரம்',
    'Choose deep dusting or surface clean': 'ஆழமான தூசி தட்டுதல் அல்லது மேற்பரப்பு சுத்தம் தேர்வு',
    'Floor Treatment': 'தரை சிகிச்சை',
    'Choose floor shining or dry vacuuming': 'தரை பிரகாசம் அல்லது உலர் வெற்றிடமாக்கல் தேர்வு',
    'Fabric Separation': 'துணி பிரிப்பு',
    'Specify special laundry treatment': 'சிறப்பு சலவை சிகிச்சையைக் குறிப்பிடவும்',
    'Crease Removal Style': 'இஸ்திரி முறை',
    'Choose ironing press detail': 'இஸ்திரி பிரஸ் விவரங்களைத் தேர்வுசெய்யவும்',
    'Degreasing Service': 'கொழுப்பு நீக்கும் சேவை',
    'Specify chimney slab degreasing priority': 'புகைபோக்கி அடுக்கு கொழுப்பு நீக்கத்தைக் குறிப்பிடவும்',
    'Focus Task Area': 'முக்கிய பணி பகுதி',
    'Select main priority task for hourly booking': 'மணிநேர முன்பதிவுக்கான முக்கிய முன்னுரிமை பணியைத் தேர்ந்தெடுக்கவும்',
    'Service Speed Priority': 'சேவை வேக முன்னுரிமை',
    'Select standard speed or express assignment': 'சாதாரண வேகம் அல்லது விரைவு ஒதுக்கீட்டைத் தேர்ந்தெடுக்கவும்',
    'Standard Wipe': 'சாதாரண துடைப்பு',
    'Deep Scrubbing & Sanitization (+₹50)': 'ஆழமான சுத்தம் & சுத்திகരിப்பு (+₹50)',
    'Shelves clean only': 'அலமாரிகள் மட்டும் சுத்தம்',
    'Odor Removal & Sanitization': 'துர்நாற்றம் நீக்கம் & சுத்திகриப்பு',
    'General Items': 'பொதுவான பொருட்கள்',
    'Fragile & Glassware (+₹100)': 'உடையக்கூடியவை & கண்ணாடி பொருட்கள் (+₹100)',
    'Standard Daily Load': 'சாதாரண தினசரி சுமை',
    'Heavy Party/Festival Load': 'கனமான விருந்து/பண்டிகை சுமை',
    'Vegetarian Prep Only': 'சைவ உணவு தயாரிப்பு மட்டும்',
    'Veg & Non-Veg Allowed': 'சைவம் மற்றும் அசைவம் அனுமதி',
    'High Surface Wiping': 'உயரமான மேற்பரப்பு துடைப்பு',
    'Full House Deep Dusting': 'முழு வீடு ஆழமான தூசி தட்டுதல்',
    'Standard Mopping': 'சாதாரண துடைப்பம்',
    'Disinfectant Floor Scrubbing': 'கிருமிநாசினி தரை ஸ்க்ரப்பிங்',
    'Daily Wear Only': 'தினசரி உடைகள் மட்டும்',
    'Delicate Silks & Wool separator': 'மென்மையான பட்டு & கம்பளி பிரிப்பான்',
    'Standard Neat Fold': 'சாதாரண சுத்தமான மடிப்பு',
    'Steam Ironing Press (+₹30)': 'நீராவி இஸ்திரி பிரஸ் (+₹30)',
    'Platform Slab Polish': 'மேடை அடுக்கு பாலிஷ்',
    'Heavy Chimney Degreasing': 'கனமான புகைபோக்கி கொழுப்பு நீக்கம்',
    'General Cleaning': 'பொதுவான சுத்தம்',
    'Errands & Outdoor Help': 'வெளிப்புற வேலைகள் & உதவி',
    'Standard Speed': 'சாதாரண வேகம்',
    'Express Assignment (+₹40)': 'விரைவு ஒதுக்கீடு (+₹40)',

    // Skilled subservices
    'Electrician Sub-Service': 'மின்சார உப-சேவை',
    'Select the specific electrical help required': 'தேவையான குறிப்பிட்ட மின்சார உதவியைத் தேர்ந்தெடுக்கவும்',
    'Plumbing Sub-Service': 'பிளம்பிங் உப-சேவை',
    'Select the specific plumbing help required': 'தேவையான குறிப்பிட்ட பிளம்பிங் உதவியைத் தேர்ந்தெடுக்கவும்',
    'Carpenter Sub-Service': 'தச்சு உப-சேவை',
    'Select the specific carpentry help required': 'தேவையான குறிப்பிட்ட தச்சு உதவியைத் தேர்ந்தெடுக்கவும்',
    'AC & Cooling Sub-Service': 'ஏசி & குளிரூட்டல் உப-சேவை',
    'Select the specific cooling service required': 'தேவையான குறிப்பிட்ட குளிரூட்டும் சேவையைத் தேர்ந்தெடுக்கவும்',
    'Appliance Repair Sub-Service': 'சாதன பழுதுபார்ப்பு உப-சேவை',
    'Select the appliance requiring repair services': 'பழுதுபார்க்க வேண்டிய சாதனத்தைத் தேர்ந்தெடுக்கவும்',
    'Painting Sub-Service': 'பெயிண்டிங் உப-சேவை',
    'Select the painting service required': 'தேவையான பெயிண்டிங் சேவையைத் தேர்ந்தெடுக்கவும்',
    'Fan Installation': 'மின்விசிறி பொருத்துதல்',
    'Switch Board Repair': 'சுவிட்ச் போர்டு பழுதுபார்ப்பு',
    'Wiring Repair': 'ஒயரிங் பழுதுபார்ப்பு',
    'Light Installation': 'விளக்கு பொருத்துதல்',
    'Tap Repair': 'டாப் பழுதுபார்ப்பு',
    'Pipe Leakage Repair': 'குழாய் கసిவு பழுதுபார்ப்பு',
    'Furniture Assembly': 'தளபாடங்கள் அசெம்பிளி',
    'Door Repair': 'கதவு பழுதுபார்ப்பு',
    'AC General Service': 'ஏசி பொதுவான சேவை',
    'AC Repair': 'ஏசி பழுதுபார்ப்பு',
    'Washing Machine Repair': 'சலவை இயந்திரம் பழுதுபார்ப்பு',
    'Refrigerator Repair': 'குளிர்சாதன பெட்டி பழுதுபார்ப்பு',

    // Form Fields
    booking_duration: 'முன்பதிவு காலம்',
    duration_desc: 'பணியாளர் ஒப்பந்தத்திற்கு நாட்கள், வாரங்கள் அல்லது மாதங்களைத் தேர்வுசெய்யவும்',
    specify_duration: 'நேரத்தின் அளவைக் குறிப்பிடவும்',
    number_of: 'மொத்த ',
    days: 'நாட்கள்',
    weeks: 'வாரங்கள்',
    months: 'மாதங்கள்',
    flat_type: 'பிளாட் வகை / சொத்து அளவு',
    number_rooms: 'அறைகளின் எண்ணிக்கை',
    rooms_attention: 'தொழில்நுட்ப/சேவை தேவைப்படும் அறைகளின் எண்ணிக்கையைக் குறிப்பிடவும்',
    total_bedrooms: 'துடைக்க வேண்டிய படுக்கையறைகள் & சமையலறைப் பகுதி',
    bathrooms: 'குளியலறைகள்',
    bathrooms_support: 'கழுவ வேண்டிய குளியலறைகளின் எண்ணிக்கையைக் குறிப்பிடவும்',
    family_members: 'குடும்ப உறுப்பினர்கள்',
    total_household: 'வீட்டு குடியிருப்பாளர்களின் மொத்த எண்ணிக்கை',
    pets_at_home: 'வீட்டில் செல்லப்பிராணிகள்',
    find_pet_friendly: 'செல்லப்பிராணிகளுக்கு உகந்த உதவியாளரை ஒதுக்க உதவுகிறது',
    None: 'எதுவுமில்லை',
    'Dog(s)': 'நாய்(கள்)',
    'Cat(s)': 'பூனை(கள்)',
    Other: 'மற்றவை',
    '1 BHK': '1 BHK',
    '2 BHK': '2 BHK',
    '3 BHK': '3 BHK',
    '4 BHK': '4 BHK',
    Villa: 'வில்லா',
    Penthouse: 'பென்ட்ஹவுஸ்',
    find_available_workers: 'கிடைக்கக்கூடிய பணியாளர்களைக் கண்டறியவும்',

    // Vehicle Recommendations
    bike_preferred: 'இருசக்கர வாகனம் உகந்தது (20 கிலோவுக்கும் குறைவான எடை)',
    highly_recommended: 'மிகவும் பரிந்துரைக்கப்படுகிறது மற்றும் மிகவும் சிக்கனமானது!',
    auto_preferred: 'ஆட்டோ உகந்தது (70 கிலோவுக்கும் அதிகமான எடை)',
    excellent_capacity: 'நடுத்தர எடை கொண்ட பொருட்களுக்கு சிறந்த கொள்ளளவு.',
    trolley_preferred: 'டாடா ஏஸ் உகந்தது (100 கிலோவுக்கும் அதிகமான எடை)',
    trolley_recommendation: 'கனரக மற்றும் வணிகப் போக்குவரத்து தேவைகளுக்கு ஏற்றது.',
    vehicle_mismatch: 'வாகனப் பொருத்தமின்மை கண்டறியப்பட்டது',
    bike_warning: 'இருசக்கர வாகனத்தில் அதிகபட்சம் 20 கிலோ மட்டுமே கொண்டு செல்ல முடியும். பெரிய வாகனத்தைத் தேர்வுசெய்யவும்.',
    auto_warning: 'ஆட்டோவில் அதிகபட்சம் 100 கிலோ மட்டுமே கொண்டு செல்ல முடியும். டாடா ஏஸைத் தேர்வுசெய்யவும்.',
    trolley_warning: 'குறைந்த எடைக்கு டாடா ஏஸ் கூடுதல் செலவை ஏற்படுத்தலாம். இருசக்கர வாகனத்தைத் தேர்வுசெய்யவும்.'
  },
  ml: {
    // Add similar mappings for Malayalam
    'Sanitization Level': 'ശുചീകരണ നിലവാരം',
    'Choose deep scrubbing or general wipe': 'ആഴത്തിലുള്ള സ്‌ക്രബ്ബിംഗ് അല്ലെങ്കിൽസാധാരണ തുടയ്ക്കൽ തിരഞ്ഞെടുക്കുക',
    'Odor Treatment': 'ദുർഗന്ധ നിവാരണം',
    'Deep odor treatment with active charcoal': 'ആക്റ്റീവ് ചാർക്കോൾ ഉപയോഗിച്ച് ആഴത്തിലുള്ള ദുർഗന്ധ നിവാരണം',
    'Fragile Handling': 'സൂക്ഷ്മതയോടെയുള്ള കൈകാര്യം ചെയ്യൽ',
    'Specify if premium bubble wrapping is required': 'പ്രീമിയം ബബിൾ റാപ്പിംഗ് ആവശ്യമാണോ എന്ന് വ്യക്തമാക്കുക',
    'Load Volume': 'ലോഡ് വ്യാപ്തി',
    'Estimate quantity of utensils to wash': 'കഴുകേണ്ട പാത്രങ്ങളുടെ എണ്ണം കണക്കാക്കുക',
    'Ingredient Selection': 'ഭക്ഷണ ചേരുവകളുടെ തിരഞ്ഞെടുപ്പ്',
    'Specify kitchen preparation food choices': 'അടുക്കള തയ്യാറെടുപ്പ് ഭക്ഷണ തിരഞ്ഞെടുപ്പുകൾ വ്യക്തമാക്കുക',
    'Surface Detail': 'ഉപരിതല വിശദാംശം',
    'Choose deep dusting or surface clean': 'ആഴത്തിലുള്ള ഡസ്റ്റിംഗ് അല്ലെങ്കിൽ ഉപരിതല ക്ലീനിംഗ് തിരഞ്ഞെടുക്കുക',
    'Floor Treatment': 'തറ വൃത്തിയാക്കൽ',
    'Choose floor shining or dry vacuuming': 'ഫ്ലോർ ഷൈനിംഗ് അല്ലെങ്കിൽ ഡ്രൈ വാക്യൂമിംഗ് തിരഞ്ഞെടുക്കുക',
    'Fabric Separation': 'തുണിത്തരങ്ങൾ വേർതിരിക്കൽ',
    'Specify special laundry treatment': 'പ്രത്യേക അലക്കു ചികിത്സ വ്യക്തമാക്കുക',
    'Crease Removal Style': 'ഇസ്തിരി ശൈലി',
    'Choose ironing press detail': 'ഇസ്തിരി പ്രസ്സ് വിശദാംശങ്ങൾ തിരഞ്ഞെടുക്കുക',
    'Degreasing Service': 'എണ്ണമയം നീക്കൽ സേവനം',
    'Specify chimney slab degreasing priority': 'ചിമ്മിനി സ്ലാബ് എണ്ണമയം നീക്കൽ മുൻഗണന വ്യക്തമാക്കുക',
    'Focus Task Area': 'പ്രധാന ജോലി മേഖല',
    'Select main priority task for hourly booking': 'മണിക്കൂർ ബുക്കിംഗിനായുള്ള പ്രധാന മുൻഗണനാ ജോലി തിരഞ്ഞെടുക്കുക',
    'Service Speed Priority': 'സേവന വേഗത മുൻഗണന',
    'Select standard speed or express assignment': 'സാധാരണ വേഗത അല്ലെങ്കിൽ എക്സ്പ്രസ് അസൈൻമെന്റ് തിരഞ്ഞെടുക്കുക',
    'Standard Wipe': 'സാധാരണ തുടയ്ക്കൽ',
    'Deep Scrubbing & Sanitization (+₹50)': 'ഡീപ് സ്ക്രബ്ബിംഗ് & സാനിറ്റൈസേഷൻ (+₹50)',
    'Shelves clean only': 'അലമാരകൾ മാത്രം വൃത്തിയാക്കുക',
    'Odor Removal & Sanitization': 'ദുർഗന്ധം നീക്കലും സാനിറ്റൈസേഷനും',
    'General Items': 'സാധാരണ ഇനങ്ങൾ',
    'Fragile & Glassware (+₹100)': 'വിലപിടിപ്പുള്ളവയും ഗ്ലാസ്സ് പാത്രങ്ങളും (+₹100)',
    'Standard Daily Load': 'സാധാരണ ദിവസേനയുള്ള ലോഡ്',
    'Heavy Party/Festival Load': 'പാർട്ടി/ഉത്സവ ലോഡ്',
    'Vegetarian Prep Only': 'വെജിറ്റേറിയൻ തയ്യാറെടുപ്പ് മാത്രം',
    'Veg & Non-Veg Allowed': 'വെജ് & നോൺ-വെജ് അനുവദനീയം',
    'High Surface Wiping': 'ഉയർന്ന ഉപരിതലങ്ങൾ തുടയ്ക്കൽ',
    'Full House Deep Dusting': 'മുഴുവൻ വീടും ഡീപ് ഡസ്റ്റിംഗ്',
    'Standard Mopping': 'സാധാരണ തുടയ്ക്കൽ',
    'Disinfectant Floor Scrubbing': 'കീടനാശിനി ഉപയോഗിച്ച് തറ കഴുകൽ',
    'Daily Wear Only': 'ദിവസേനയുള്ള വസ്ത്രങ്ങൾ മാത്രം',
    'Delicate Silks & Wool separator': 'പട്ടുനൂൽ, കമ്പിളി വസ്ത്രങ്ങൾ വേർതിരിക്കൽ',
    'Standard Neat Fold': 'സാധാരണ വൃത്തിയുള്ള മടക്കൽ',
    'Steam Ironing Press (+₹30)': 'സ്റ്റീം ഇസ്തിരി പ്രസ്സ് (+₹30)',
    'Platform Slab Polish': 'പ്ലാറ്റ്ഫോം സ്ലാബ് പോളിഷിംഗ്',
    'Heavy Chimney Degreasing': 'ചിമ്മിനി എണ്ണമയം നീക്കൽ',
    'General Cleaning': 'സാധാരണ ക്ലീനിംഗ്',
    'Errands & Outdoor Help': 'പുറത്തുനിന്നുള്ള സഹായങ്ങൾ',
    'Standard Speed': 'സാധാരണ വേഗത',
    'Express Assignment (+₹40)': 'എക്സ്പ്രസ്സ് അസൈൻമെന്റ് (+₹40)',

    // Skilled Titles & Options
    'Electrician Sub-Service': 'ഇലക്ട്രീഷ്യൻ ഉപ-സേവനം',
    'Select the specific electrical help required': 'ആവശ്യമായ പ്രത്യേക വൈദ്യുത സഹായം തിരഞ്ഞെടുക്കുക',
    'Plumbing Sub-Service': 'പ്ലംബിംഗ് ഉപ-സേവനം',
    'Select the specific plumbing help required': 'ആവശ്യമായ പ്രത്യേക പ്ലംബിംഗ് സഹായം തിരഞ്ഞെടുക്കുക',
    'Carpenter Sub-Service': 'കാർപെന്ററി ഉപ-സേവനം',
    'Select the specific carpentry help required': 'ആവശ്യമായ പ്രത്യേക തടിപ്പണി സഹായം തിരഞ്ഞെടുക്കുക',
    'AC & Cooling Sub-Service': 'എസി & കൂളിംഗ് ഉപ-സേവനം',
    'Select the specific cooling service required': 'ആവശ്യമായ പ്രത്യേക തണുപ്പിക്കൽ സേവനം തിരഞ്ഞെടുക്കുക',
    'Appliance Repair Sub-Service': 'ഉപകരണ റിപ്പയർ ഉപ-സേവനം',
    'Select the appliance requiring repair services': 'റിപ്പയർ ചെയ്യേണ്ട ഉപകരണം തിരഞ്ഞെടുക്കുക',
    'Painting Sub-Service': 'പെയിന്റിംഗ് ഉപ-സേവനം',
    'Select the painting service required': 'ആവശ്യമായ പെയിന്റിംഗ് സേവനം തിരഞ്ഞെടുക്കുക',
    'Fan Installation': 'ഫാൻ സ്ഥാപിക്കൽ',
    'Switch Board Repair': 'സ്വിച്ച് ബോർഡ് റിപ്പയർ',
    'Wiring Repair': 'വയറിംഗ് റിപ്പയർ',
    'Light Installation': 'ലൈറ്റ് സ്ഥാപിക്കൽ',
    'Tap Repair': 'ടാപ്പ് റിപ്പയർ',
    'Pipe Leakage Repair': 'പൈപ്പ് ചോർച്ച റിപ്പയർ',
    'Furniture Assembly': 'ഫർണിച്ചർ അസംബ്ലി',
    'Door Repair': 'വാതിൽ റിപ്പയർ',
    'AC General Service': 'എസി ജനറൽ സർവീസ്',
    'AC Repair': 'എസി റിപ്പയർ',
    'Washing Machine Repair': 'വാഷിംഗ് മെഷീൻ റിപ്പയർ',
    'Refrigerator Repair': 'റഫ്രിജറേറ്റർ റിപ്പയർ',

    // Form Fields
    booking_duration: 'ബുക്കിംഗ് കാലാവധി',
    duration_desc: 'തൊഴിലാളി കരാറിനായി ദിവസങ്ങൾ, ആഴ്ചകൾ അല്ലെങ്കിൽ മാസങ്ങൾ തിരഞ്ഞെടുക്കുക',
    specify_duration: 'സമയ പരിധി വ്യക്തമാക്കുക',
    number_of: 'മൊത്തം ',
    days: 'ദിവസങ്ങൾ',
    weeks: 'ആഴ്ചകൾ',
    months: 'മാസങ്ങൾ',
    flat_type: 'ഫ്ലാറ്റ് തരം / വസ്തുവിന്റെ വലിപ്പം',
    number_rooms: 'മുറികളുടെ എണ്ണം',
    rooms_attention: 'സേവനം ആവശ്യമായ മുറികളുടെ എണ്ണം വ്യക്തമാക്കുക',
    total_bedrooms: 'അടിക്കി തുടക്കേണ്ട ബെഡ്‌റൂമുകളും അടുക്കളയും',
    bathrooms: 'ബാത്ത്റൂമുകൾ',
    bathrooms_support: 'കഴുകേണ്ട ബാത്ത്റൂമുകളുടെ എണ്ണം വ്യക്തമാക്കുക',
    family_members: 'കുടുംബാംഗങ്ങൾ',
    total_household: 'മൊത്തം വീട്ടിലെ താമസക്കാരുടെ എണ്ണം',
    pets_at_home: 'വീട്ടിലെ വളർത്തുമൃഗങ്ങൾ',
    find_pet_friendly: 'വളർത്തുമൃഗങ്ങൾക്ക് അനുയോജ്യനായ സഹായിയെ കണ്ടെത്താൻ സഹായിക്കുന്നു',
    None: 'ഒന്നുമില്ല',
    'Dog(s)': 'നായ(കൾ)',
    'Cat(s)': 'പൂച്ച(കൾ)',
    Other: 'മറ്റുള്ളവ',
    '1 BHK': '1 BHK',
    '2 BHK': '2 BHK',
    '3 BHK': '3 BHK',
    '4 BHK': '4 BHK',
    Villa: 'വില്ല',
    Penthouse: 'പെന്റ്ഹൗസ്',
    find_available_workers: 'ലഭ്യമായ സഹായികളെ കണ്ടെത്തുക',

    // Vehicle Recommendations
    bike_preferred: 'ബൈക്ക് അനുയോജ്യം (20 കിലോഗ്രാമിൽ താഴെ ഭാരം)',
    highly_recommended: 'ഏറ്റവും മികച്ചതും കുറഞ്ഞ ചിലവിലുള്ളതും!',
    auto_preferred: 'ഓട്ടോ അനുയോജ്യം (70 കിലോഗ്രാമിൽ കൂടുതൽ ഭാരം)',
    excellent_capacity: 'ഇടത്തരം ഭാരമുള്ള സാധനങ്ങൾക്ക് മികച്ച കപ്പാസിറ്റി.',
    trolley_preferred: 'ടാറ്റാ ഏസ് അനുയോജ്യം (100 കിലോഗ്രാമിൽ കൂടുതൽ ഭാരം)',
    trolley_recommendation: 'ഭാരമേറിയതും വാണിജ്യപരവുമായ സാധനങ്ങൾ മാറ്റാൻ അനുയോജ്യം.',
    vehicle_mismatch: 'വാഹന അനുയോജ്യതയിൽ വ്യത്യാസമുണ്ട്',
    bike_warning: 'ബൈക്കിൽ പരമാവധി 20 കിലോഗ്രാം ഭാരം മാത്രമേ കൊണ്ടുപോകാൻ കഴിയൂ. ദയവായി വലിയ വാഹനം തിരഞ്ഞെടുക്കുക.',
    auto_warning: 'ഓട്ടോയിൽ പരമാവധി 100 കിലോഗ്രാം ഭാരം മാത്രമേ കൊണ്ടുപോകാൻ കഴിയൂ. ദയവായി ടാറ്റാ ഏസ് തിരഞ്ഞെടുക്കുക.',
    trolley_warning: 'കുറഞ്ഞ ഭാരമുള്ള സാധനങ്ങൾ കൊണ്ടുപോകാൻ ടാറ്റാ ഏസ് ചിലവേറിയതാണ്. ദയവായി ബൈക്ക് തിരഞ്ഞെടുക്കുക.'
  },
  kn: {
    // Sanitization and options
    'Sanitization Level': 'ಸ್ವಚ್ಛತೆಯ ಮಟ್ಟ',
    'Choose deep scrubbing or general wipe': 'ಡೀಪ್ ಸ್ಕ್ರಬ್ಬಿಂಗ್ ಅಥವಾ ಸಾಮಾನ್ಯ ಒರೆಸುವಿಕೆಯನ್ನು ಆರಿಸಿ',
    'Odor Treatment': 'ದುರ್ವಾಸನೆ ನಿವಾರಣೆ',
    'Deep odor treatment with active charcoal': 'ಆಕ್ಟಿವ್ ಚಾರ್ಕೋಲ್ ಬಳಸಿ ತೀವ್ರ ದುರ್ವಾಸನೆ ನಿವಾರಣೆ',
    'Fragile Handling': 'ಸುಲಭವಾಗಿ ಒಡೆಯುವ ವಸ್ತುಗಳ ನಿರ್ವಹಣೆ',
    'Specify if premium bubble wrapping is required': 'ಪ್ರೀಮಿಯಂ ಬಬಲ್ ರಾಪಿಂಗ್ ಅಗತ್ಯವಿದೆಯೇ ಎಂದು ತಿಳಿಸಿ',
    'Load Volume': 'ಪಾತ್ರೆಗಳ ಪ್ರಮಾಣ',
    'Estimate quantity of utensils to wash': 'ತೊಳೆಯಬೇಕಾದ ಪಾತ್ರೆಗಳ ಪ್ರಮಾಣವನ್ನು ಅಂದಾಜು ಮಾಡಿ',
    'Ingredient Selection': 'ಅಡುಗೆ ಪದಾರ್ಥಗಳ ಆಯ್ಕೆ',
    'Specify kitchen preparation food choices': 'ಅಡುಗೆ ಪೂರ್ವ ತಯಾರಿಯ ಆಹಾರದ ಆಯ್ಕೆಗಳನ್ನು ತಿಳಿಸಿ',
    'Surface Detail': 'ಮೇಲ್ಮೈ ಸ್ವಚ್ಛತೆಯ ವಿವರ',
    'Choose deep dusting or surface clean': 'ಡೀಪ್ ಡಸ್ಟಿಂಗ್ ಅಥವಾ ಕೇವಲ ಮೇಲ್ಮೈ ಸ್ವಚ್ಛತೆಯನ್ನು ಆರಿಸಿ',
    'Floor Treatment': 'ನೆಲದ ಆರೈಕೆ',
    'Choose floor shining or dry vacuuming': 'ನೆಲದ ಶೈನಿಂಗ್ ಅಥವಾ ಡ್ರೈ ವ್ಯಾಕ್ಯೂಮಿಂಗ್ ಅನ್ನು ಆರಿಸಿ',
    'Fabric Separation': 'ಬಟ್ಟೆಗಳ ವಿಂಗಡಣೆ',
    'Specify special laundry treatment': 'ವಿಶೇಷ ಲಾಂಡ್ರಿ ಆರೈಕೆಯನ್ನು ತಿಳಿಸಿ',
    'Crease Removal Style': 'ಇಸ್ತ್ರಿ ಶೈಲಿ',
    'Choose ironing press detail': 'ಐರನ್ ಪ್ರೆಸ್ ವಿವರಗಳನ್ನು ಆರಿಸಿ',
    'Degreasing Service': 'ಜಿಡ್ಡು ನಿವಾರಣೆ ಸೇವೆ',
    'Specify chimney slab degreasing priority': 'ಚಿಮಣಿ ಮತ್ತು ಸ್ಲ್ಯಾಬ್ ಜಿಡ್ಡು ನಿವಾರಣೆ ಆದ್ಯತೆಯನ್ನು ತಿಳಿಸಿ',
    'Focus Task Area': 'ಮುಖ್ಯ ಆದ್ಯತೆಯ ಕೆಲಸದ ಕ್ಷೇತ್ರ',
    'Select main priority task for hourly booking': 'ಗಂಟೆಯ ಬುಕಿಂಗ್‌ಗಾಗಿ ಮುಖ್ಯ ಆದ್ಯತೆಯ ಕೆಲಸವನ್ನು ಆರಿಸಿ',
    'Service Speed Priority': 'ಸೇವೆಯ ವೇಗದ ಆದ್ಯತೆ',
    'Select standard speed or express assignment': 'ಸಾಮಾನ್ಯ ವೇಗ ಅಥವಾ ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಹಂಚಿಕೆಯನ್ನು ಆರಿಸಿ',
    'Standard Wipe': 'ಸಾಮಾನ್ಯ ಒರೆಸುವಿಕೆ',
    'Deep Scrubbing & Sanitization (+₹50)': 'ಡೀಪ್ ಸ್ಕ್ರಬ್ಬಿಂಗ್ ಮತ್ತು ಸ್ಯಾನಿಟೈಸೇಶನ್ (+₹50)',
    'Shelves clean only': 'ಶೆಲ್ಫ್ ಕ್ಲೀನಿಂಗ್ ಮಾತ್ರ',
    'Odor Removal & Sanitization': 'ದುರ್ವಾಸನೆ ನಿವಾರಣೆ ಮತ್ತು ಸ್ಯಾನಿಟೈಸೇಶನ್',
    'General Items': 'ಸಾಮಾನ್ಯ ವಸ್ತುಗಳು',
    'Fragile & Glassware (+₹100)': 'ಸೂಕ್ಷ್ಮ ಮತ್ತು ಗಾಜಿನ ವಸ್ತುಗಳು (+₹100)',
    'Standard Daily Load': 'ಸಾಮಾನ್ಯ ದೈನಂದಿನ ಪ್ರಮಾಣ',
    'Heavy Party/Festival Load': 'ಭಾರಿ ಪಾರ್ಟಿ/ಹಬ್ಬದ ದಿನದ ಪ್ರಮಾಣ',
    'Vegetarian Prep Only': 'ಕೇವಲ ಸಸ್ಯಾಹಾರಿ ತಯಾರಿ',
    'Veg & Non-Veg Allowed': 'ವೆಜ್ ಮತ್ತು ನಾನ್-ವೆಜ್ ಎರಡೂ ಲಭ್ಯ',
    'High Surface Wiping': 'ಎತ್ತರದ ಮೇಲ್ಮೈಗಳನ್ನು ಒರೆಸುವುದು',
    'Full House Deep Dusting': 'ಸಂಪೂರ್ಣ ಮನೆಯ ಡೀಪ್ ಡಸ್ಟಿಂಗ್',
    'Standard Mopping': 'ಸಾಮಾನ್ಯ ನೆಲ ಒರೆಸುವಿಕೆ',
    'Disinfectant Floor Scrubbing': 'ಸೋಂಕು ನಿವಾರಕ ಬಳಸಿ ನೆಲ ತೊಳೆಯುವುದು',
    'Daily Wear Only': 'ದೈನಂದಿನ ಉಡುಪುಗಳು ಮಾತ್ರ',
    'Delicate Silks & Wool separator': 'ರೇಷ್ಮೆ ಮತ್ತು ಉಣ್ಣೆ ಬಟ್ಟೆಗಳ ವಿಂಗಡಣೆ',
    'Standard Neat Fold': 'ಸಾಮಾನ್ಯ ಮತ್ತು ನೀಟಾದ ಮಡಚುವಿಕೆ',
    'Steam Ironing Press (+₹30)': 'ಸ್ಟೀಮ್ ಐರನ್ ಪ್ರೆಸ್ (+₹30)',
    'Platform Slab Polish': 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಸ್ಲ್ಯಾಬ್ ಪಾಲಿಶ್',
    'Heavy Chimney Degreasing': 'ಭಾರೀ ಚಿಮಣಿ ಜಿಡ್ಡು ನಿವಾರಣೆ',
    'General Cleaning': 'ಸಾಮಾನ್ಯ ಸ್ವಚ್ಛತೆ',
    'Errands & Outdoor Help': 'ಹೊರಗಿನ ಕೆಲಸಗಳು ಮತ್ತು ಸಹಾಯ',
    'Standard Speed': 'ಸಾಮಾನ್ಯ ವೇಗ',
    'Express Assignment (+₹40)': 'ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಹಂಚಿಕೆ (+₹40)',

    // Skilled Titles & Options
    'Electrician Sub-Service': 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಉಪ-ಸೇವೆ',
    'Select the specific electrical help required': 'ನಿಮಗೆ ಅಗತ್ಯವಿರುವ ನಿರ್ದಿಷ್ಟ ಎಲೆಕ್ಟ್ರಿಕಲ್ ಸಹಾಯವನ್ನು ಆರಿಸಿ',
    'Plumbing Sub-Service': 'ಪ್ಲಂಬರ್ ಉಪ-ಸೇವೆ',
    'Select the specific plumbing help required': 'ನಿಮಗೆ ಅಗತ್ಯವಿರುವ ನಿರ್ದಿಷ್ಟ ಪ್ಲಂಬಿಂಗ್ ಸಹಾಯವನ್ನು ಆರಿಸಿ',
    'Carpenter Sub-Service': 'ಕಾರ್ಪೆಂಟರ್ ಉಪ-ಸೇವೆ',
    'Select the specific carpentry help required': 'ನಿಮಗೆ ಅಗತ್ಯವಿರುವ ನಿರ್ದಿಷ್ಟ ಕಾರ್ಪೆಂಟರಿ ಸಹಾಯವನ್ನು ಆರಿಸಿ',
    'AC & Cooling Sub-Service': 'ಎಸಿ ಮತ್ತು ಕೂಲಿಂಗ್ ಉಪ-ಸೇವೆ',
    'Select the specific cooling service required': 'ನಿಮಗೆ ಅಗತ್ಯವಿರುವ ನಿರ್ದಿಷ್ಟ ಕೂಲಿಂಗ್ ಸೇವೆಯನ್ನು ಆರಿಸಿ',
    'Appliance Repair Sub-Service': 'ಉಪಕರಣ ರಿಪೇರಿ ಉಪ-ಸೇವೆ',
    'Select the appliance requiring repair services': 'ರಿಪೇರಿ ಮಾಡಬೇಕಾದ ಉಪಕರಣವನ್ನು ಆರಿಸಿ',
    'Painting Sub-Service': 'ಪೇಂಟಿಂಗ್ ಉಪ-ಸೇವೆ',
    'Select the painting service required': 'ಅಗತ್ಯವಿರುವ ಪೇಂಟಿಂಗ್ ಸೇವೆಯನ್ನು ಆರಿಸಿ',
    'Fan Installation': 'ಫ್ಯಾನ್ ಅಳವಡಿಕೆ',
    'Switch Board Repair': 'ಸ್ವಿಚ್ ಬೋರ್ಡ್ ರಿಪೇರಿ',
    'Wiring Repair': 'ವೈರಿಂಗ್ ರಿಪೇರಿ',
    'Light Installation': 'ಲೈಟ್ ಅಳವಡಿಕೆ',
    'Tap Repair': 'ನಳ್ಳಿ (ಟ್ಯಾಪ್) ರಿಪೇರಿ',
    'Pipe Leakage Repair': 'ಪೈಪ್ ಸೋರಿಕೆ ರಿಪೇರಿ',
    'Furniture Assembly': 'ಪೀಠೋಪಕರಣಗಳ ಜೋಡಣೆ',
    'Door Repair': 'ಬಾಗಿಲು ರಿಪೇರಿ',
    'AC General Service': 'ಎಸಿ ಜನರಲ್ ಸರ್ವೀಸ್',
    'AC Repair': 'ಎಸಿ ರಿಪೇರಿ',
    'Washing Machine Repair': 'ವಾಷಿಂಗ್ ಮೆಷಿನ್ ರಿಪೇರಿ',
    'Refrigerator Repair': 'ರೆಫ್ರಿಜರೇಟರ್ ರಿಪೇರಿ',

    // Form Fields
    booking_duration: 'ಬುಕಿಂಗ್ ಅವಧಿ',
    duration_desc: 'ದಿನಗಳು, ವಾರಗಳು ಅಥವಾ ತಿಂಗಳುಗಳನ್ನು ಆರಿಸಿ',
    specify_duration: 'ಕೆಳಗೆ ಅವಧಿಯ ವಿವರಗಳನ್ನು ತಿಳಿಸಿ',
    number_of: 'ಒಟ್ಟು ',
    days: 'ದಿನಗಳು',
    weeks: 'ವಾರಗಳು',
    months: 'ತಿಂಗಳುಗಳು',
    flat_type: 'ಫ್ಲಾಟ್ ವಿಧ / ಆಸ್ತಿಯ ಗಾತ್ರ',
    number_rooms: 'ಕೊಠಡಿಗಳ ಸಂಖ್ಯೆ',
    rooms_attention: 'ಗಮನ ಹರಿಸಬೇಕಾದ ಕೊಠಡಿಗಳ ಸಂಖ್ಯೆ ತಿಳಿಸಿ',
    total_bedrooms: 'ಒಟ್ಟು ಸಕ್ರಿಯ ಬೆಡ್‌ರೂಮ್‌ಗಳು/ಲಿವಿಂಗ್ ಏರಿಯಾ',
    bathrooms: 'ಬಾತ್‌ರೂಮ್‌ಗಳು',
    bathrooms_support: 'ಸ್ವಚ್ಛಗೊಳಿಸಬೇಕಾದ ಬಾತ್‌ರೂಮ್‌ಗಳ ಸಂಖ್ಯೆ ತಿಳಿಸಿ',
    family_members: 'ಕುಟುಂಬದ ಸದಸ್ಯರು',
    total_household: 'ಮನೆಯಲ್ಲಿರುವ ಒಟ್ಟು ಜನರ ಸಂಖ್ಯೆ',
    pets_at_home: 'ಮನೆಯಲ್ಲಿ ಸಾಕುಪ್ರಾಣಿಗಳು',
    find_pet_friendly: 'ಸಾಕುಪ್ರಾಣಿ ಸ್ನೇಹಿ ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ',
    None: 'ಯಾವುದೂ ಇಲ್ಲ',
    'Dog(s)': 'ನಾಯಿ(ಗಳು)',
    'Cat(s)': 'ಬೆಕ್ಕು(ಗಳು)',
    Other: 'ಇತರ',
    '1 BHK': '1 BHK',
    '2 BHK': '2 BHK',
    '3 BHK': '3 BHK',
    '4 BHK': '4 BHK',
    Villa: 'ವಿಲ್ಲಾ',
    Penthouse: 'ಪೆಂಟ್ ಹೌಸ್',
    find_available_workers: 'ಲಭ್ಯವಿರುವ ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಿ',

    // Vehicle Recommendations
    bike_preferred: 'ಬೈಕ್ ಸೂಕ್ತವಾಗಿದೆ (20 ಕೆಜಿಗಿಂತ ಕಡಿಮೆ ತೂಕ)',
    highly_recommended: 'ಹೆಚ್ಚು ಶಿಫಾರಸು ಮಾಡಲಾಗಿದೆ ಮತ್ತು ಅತ್ಯಂತ ಕೈಗೆಟುಕುವ ಬೆಲೆಯಲ್ಲಿದೆ!',
    auto_preferred: 'ಆಟೋ ಸೂಕ್ತವಾಗಿದೆ (70 ಕೆಜಿಗಿಂತ ಹೆಚ್ಚು ತೂಕ)',
    excellent_capacity: 'ಮಧ್ಯಮ ತೂಕದ ಸಾಗಣೆಗೆ ಅತ್ಯುತ್ತಮ ಸಾಮರ್ಥ್ಯ.',
    trolley_preferred: 'ಮಿನಿ ಟ್ರಾಲಿ ಸೂಕ್ತವಾಗಿದೆ (100 ಕೆಜಿಗಿಂತ ಹೆಚ್ಚು ತೂಕ)',
    trolley_recommendation: 'ಭಾರೀ ವಸ್ತುಗಳ ಸಾಗಣೆಗೆ ಅತ್ಯಂತ ಸುರಕ್ಷಿತ ಆಯ್ಕೆ.',
    vehicle_mismatch: 'ವಾಹನ ಹೊಂದಾಣಿಕೆ ಎಚ್ಚರಿಕೆ',
    bike_warning: 'ಬೈಕ್ ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ, ಆದರೆ ವಸ್ತುಗಳ ತೂಕ 20 ಕೆಜಿಗಿಂತ ಹೆಚ್ಚಿದೆ. ಬೈಕ್ ಸೂಕ್ತವಲ್ಲ.',
    auto_warning: 'ಆಟೋ ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ, ಆದರೆ ತೂಕ 100 ಕೆಜಿಗಿಂತ ಹೆಚ್ಚಿದೆ. ಮಿನಿ ಟ್ರಾಲಿ ಅಗತ್ಯವಿದೆ.',
    trolley_warning: 'ಮಿನಿ ಟ್ರಾಲಿ ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ, ಆದರೆ ತೂಕ 20 ಕೆಜಿಗಿಂತ ಕಡಿಮೆಯಿದೆ. ಬೈಕ್ ಸೂಕ್ತವಾಗಿದೆ.'
  }
};

export const ServiceFormScreen: React.FC<RootStackScreenProps<'ServiceForm'>> = ({ route, navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const { subcategoryId } = route.params;
  const { subcategories, cart, addToCart, removeFromCart, updateCartQuantity, setSelectedSubcategory } = useStore();
  const { t, language } = useTranslation();

  const translateFormText = (text: string): string => {
    if (language && FORM_TRANSLATIONS[language] && FORM_TRANSLATIONS[language][text]) {
      return FORM_TRANSLATIONS[language][text];
    }
    return t(text) || text;
  };

  const subcat = subcategories.find((s) => s.id === subcategoryId);

  const getEffectiveSubcategoryId = (id: string): string => {
    if (id === 'apt-electrician') return 'electrician';
    if (id === 'apt-plumbing') return 'plumber';
    if (id === 'apt-ac') return 'ac-cooling';
    if (id === 'apt-laundry') return 'laundry';
    return id;
  };
  const effectiveSubcatId = getEffectiveSubcategoryId(subcategoryId);
  const activeFilter = SUB_SERVICE_FILTERS[effectiveSubcatId] || DEFAULT_FILTER;
  const isSkilled = subcat?.categoryId === 'skilled-professionals' || 
                    (subcat?.categoryId === 'apartment-community' && 
                     ['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcat.id));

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

  // Fan Installation Multi-Step Modal States
  const [fanModalVisible, setFanModalVisible] = useState(false);
  const [fanStep, setFanStep] = useState<1 | 2 | 3>(1);
  const [selectedFanType, setSelectedFanType] = useState<string>('');
  const [selectedAction, setSelectedAction] = useState<string>('');
  const [selectedIssue, setSelectedIssue] = useState<string>('');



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

  const isHouseWorkersDefault = subcat?.categoryId === 'house-workers' || 
                                (subcat?.categoryId === 'apartment-community' && 
                                 !['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcat?.id || ''));

  const handleSubmit = () => {
    if (subcat) {
      navigation.navigate('Booking', {
        workerId: 'broadcast',
        formRequirements: {
          subServicePreference: subcat.name
        }
      });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <StatusBar style="dark" />

      {/* Header */}
      <View className="bg-white px-6 py-4 border-b border-slate-100/60 flex-row items-center justify-between shadow-sm shadow-slate-100/40">
        <View className="flex-row items-center flex-1">
          <TouchableOpacity
            className="bg-slate-50 border border-slate-100 p-2.5 rounded-full mr-4 active:scale-95"
            onPress={() => navigation.goBack()}
          >
            <LucideIcon name="ArrowLeft" size={18} color="#334155" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-slate-800 font-extrabold text-lg">
              {t(subcat?.id || '') || subcat?.name || 'Service'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('Cart')}
          className="p-2.5 bg-slate-50 border border-slate-100 rounded-full relative active:scale-95 ml-2"
        >
          <LucideIcon name="ShoppingCart" size={18} color="#334155" />
          {cart.length > 0 && (
            <View className="absolute -top-1 -right-1 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
              <Text className="text-white text-[9px] font-black">{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1 px-5 pt-5">

        {isDelivery ? (
          <View className="flex-1">
            {/* Delivery Section 1: Selected Vehicle Info */}
            <View className="bg-white rounded-[28px] p-5.5 mb-5 border border-slate-100/80 shadow-md shadow-slate-100/30">
              <Text className="text-slate-800 font-black text-sm uppercase tracking-wider mb-1">{t('selected_transport')}</Text>
              <Text className="text-slate-400 text-xs font-bold mb-4">{t('selected_vehicle_desc')}</Text>
              <View className="bg-primary-50/50 border -[#083281]/50 rounded-[20px] p-4 flex-row items-center">
                <View className="-[#083281] p-3 rounded-[18px] mr-4 border -[#083281]/10">
                  <LucideIcon name={subcat?.icon || 'Truck'} size={28} color="#083281" />
                </View>
                <View className="flex-1">
                  <Text className="text-slate-800 font-extrabold text-base">
                    {t(subcat?.id || '') || subcat?.name}
                  </Text>
                  <Text className="text-slate-500 text-xs font-semibold mt-0.5">
                    {t((subcat?.id || '') + '_desc') || subcat?.description}
                  </Text>
                </View>
              </View>
            </View>

            <View style={isTablet ? { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' } : {}}>
              {/* Delivery Section 2: Number of Packages */}
              <View style={isTablet ? { width: '48%' } : {}} className="bg-white rounded-[28px] p-5.5 mb-5 border border-slate-100/80 shadow-md shadow-slate-100/30">
                <Text className="text-slate-800 font-black text-sm uppercase tracking-wider mb-1">{t('number_packages')}</Text>
                <Text className="text-slate-400 text-xs font-bold mb-4">{t('packages_desc')}</Text>

                <View className="flex-row justify-between items-center bg-slate-50 rounded-[20px] p-4 border border-slate-100/80">
                  <View className="flex-1 pr-2">
                    <Text className="text-slate-800 font-extrabold text-sm">{t('total_packages')}</Text>
                    <Text className="text-slate-400 text-[10px] font-bold mt-0.5">{t('click_adjust')}</Text>
                  </View>
                  <View className="flex-row items-center bg-white rounded-2xl p-1.5 border border-slate-200/80">
                    <TouchableOpacity
                      onPress={() => setPackages(Math.max(1, packages - 1))}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Minus" size={12} color="#475569" />
                    </TouchableOpacity>
                    <Text className="text-slate-800 font-extrabold text-base mx-4 min-w-[24px] text-center">
                      {packages}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setPackages(packages + 1)}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Plus" size={12} color="#475569" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Delivery Section 3: Cargo Total Weight */}
              <View style={isTablet ? { width: '48%' } : {}} className="bg-white rounded-[28px] p-5.5 mb-8 border border-slate-100/80 shadow-md shadow-slate-100/30">
                <Text className="text-slate-800 font-black text-sm uppercase tracking-wider mb-1">{t('cargo_weight')}</Text>
                <Text className="text-slate-400 text-xs font-bold mb-4">{t('set_cargo_weight')}</Text>

                <View className="flex-row justify-between items-center bg-slate-50 rounded-[20px] p-4 border border-slate-100/80 mb-4">
                  <View className="flex-1 pr-2">
                    <Text className="text-slate-800 font-extrabold text-sm">{t('estimated_total_weight')}</Text>
                    <Text className="text-slate-400 text-[10px] font-bold mt-0.5">{t('adjust_weight_kg')}</Text>
                  </View>
                  <View className="flex-row items-center bg-white rounded-2xl p-1.5 border border-slate-200/80">
                    <TouchableOpacity
                      onPress={() => setWeight(Math.max(1, weight - 5))}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Minus" size={12} color="#475569" />
                    </TouchableOpacity>
                    <Text className="text-slate-800 font-extrabold text-base mx-4 min-w-[50px] text-center">
                      {weight} kg
                    </Text>
                    <TouchableOpacity
                      onPress={() => setWeight(weight + 5)}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Plus" size={12} color="#475569" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Dynamic Recommendation Panel */}
                <View className="bg-slate-50 rounded-3xl p-4.5 border border-slate-100/80">
                  <Text className="text-slate-500 font-extrabold text-[10px] mb-3.5 uppercase tracking-widest">
                    {translateFormText('smart_recommendation')}
                  </Text>

                  {/* Bike Recommendation */}
                  <View className={`flex-row items-center mb-2.5 p-3 rounded-[20px] border ${weight <= 20
                    ? 'bg-[#eaf5e8]/70 -[#2CA01C]'
                    : 'bg-white border-slate-100 opacity-60'
                    }`}>
                    <View className={`p-1.5 rounded-xl mr-3 ${weight <= 20 ? '-[#2CA01C]/80' : 'bg-slate-100'}`}>
                      <LucideIcon name="Bike" size={14} color={weight <= 20 ? '#059669' : '#64748b'} />
                    </View>
                    <View className="flex-1">
                      <Text className={`font-extrabold text-xs ${weight <= 20 ? '-[#2CA01C]' : 'text-slate-600'}`}>
                        {translateFormText('bike_preferred')}
                      </Text>
                      {weight <= 20 && (
                        <Text className="-[#2CA01C] text-[10px] font-bold mt-0.5">
                          {translateFormText('highly_recommended')}
                        </Text>
                      )}
                    </View>
                    {weight <= 20 && <LucideIcon name="CheckCircle2" size={16} color="#059669" />}
                  </View>

                  {/* Auto Recommendation */}
                  <View className={`flex-row items-center mb-2.5 p-3 rounded-[20px] border ${weight > 70 && weight <= 100
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-white border-slate-100 opacity-60'
                    }`}>
                    <View className={`p-1.5 rounded-xl mr-3 ${weight > 70 && weight <= 100 ? 'bg-amber-100/80' : 'bg-slate-100'}`}>
                      <LucideIcon name="Car" size={14} color={weight > 70 && weight <= 100 ? '#d97706' : '#64748b'} />
                    </View>
                    <View className="flex-1">
                      <Text className={`font-extrabold text-xs ${weight > 70 && weight <= 100 ? 'text-amber-800' : 'text-slate-600'}`}>
                        {translateFormText('auto_preferred')}
                      </Text>
                      {weight > 70 && weight <= 100 && (
                        <Text className="text-amber-600 text-[10px] font-bold mt-0.5">
                          {translateFormText('excellent_capacity')}
                        </Text>
                      )}
                    </View>
                    {weight > 70 && weight <= 100 && <LucideIcon name="CheckCircle2" size={16} color="#d97706" />}
                  </View>

                  {/* Mini Trolley Recommendation */}
                  <View className={`flex-row items-center p-3 rounded-[20px] border ${weight > 100
                    ? 'bg-primary-50/70 -[#083281]'
                    : 'bg-white border-slate-100 opacity-60'
                    }`}>
                    <View className={`p-1.5 rounded-xl mr-3 ${weight > 100 ? '-[#083281]/80' : 'bg-slate-100'}`}>
                      <LucideIcon name="Truck" size={14} color={weight > 100 ? '#083281' : '#64748b'} />
                    </View>
                    <View className="flex-1">
                      <Text className={`font-extrabold text-xs ${weight > 100 ? '-[#083281]' : 'text-slate-600'}`}>
                        {translateFormText('trolley_preferred')}
                      </Text>
                      {weight > 100 && (
                        <Text className="-[#083281] text-[10px] font-bold mt-0.5">
                          {translateFormText('trolley_recommendation')}
                        </Text>
                      )}
                    </View>
                    {weight > 100 && <LucideIcon name="CheckCircle2" size={16} color="#083281" />}
                  </View>

                  {/* Mismatched vehicle Warning Box */}
                  {((subcategoryId === 'delivery-bike' && weight > 20) ||
                    (subcategoryId === 'delivery-auto' && weight > 100) ||
                    (subcategoryId === 'delivery-trolley' && weight <= 20)) && (
                      <View className="bg-rose-50 border border-rose-100 rounded-[20px] p-4.5 mt-3.5 flex-row items-start">
                        <LucideIcon name="AlertTriangle" size={16} color="#e11d48" className="mr-2 mt-0.5" />
                        <View className="flex-1 ml-2.5">
                          <Text className="text-rose-800 font-black text-xs uppercase tracking-wider">{translateFormText('vehicle_mismatch')}</Text>
                          <Text className="text-rose-600 text-[10px] font-bold mt-1">
                            {subcategoryId === 'delivery-bike' && translateFormText('bike_warning')}
                            {subcategoryId === 'delivery-auto' && weight > 100 && translateFormText('auto_warning')}
                            {subcategoryId === 'delivery-trolley' && weight <= 20 && translateFormText('trolley_warning')}
                          </Text>
                        </View>
                      </View>
                    )}
                </View>
              </View>
            </View>
          </View>
        ) : (
          <View className="flex-1">
            {/* 1. Booking Duration Selection */}
            {false && (
              <View className="bg-white rounded-[28px] p-5.5 mb-5 border border-slate-100/80 shadow-md shadow-slate-100/30">
                <Text className="text-slate-800 font-black text-sm uppercase tracking-wider mb-1">{translateFormText('booking_duration')}</Text>
                <Text className="text-slate-400 text-xs font-bold mb-4">{translateFormText('duration_desc')}</Text>

                {/* Tabs for Days, Weeks, Months */}
                <View className="flex-row bg-slate-100 p-1.5 rounded-[20px] border border-slate-200/80 mb-4">
                  {(['days', 'weeks', 'months'] as const).map((type) => {
                    const isSelected = durationType === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        onPress={() => {
                          setDurationType(type);
                          setDurationValue(1);
                        }}
                        className={`flex-1 py-2.5 rounded-xl items-center justify-center active:scale-[0.98] ${isSelected ? '-[#083281] shadow-md shadow-indigo-200/50' : ''
                          }`}
                      >
                        <Text className={`font-extrabold text-xs capitalize ${isSelected ? 'text-white' : 'text-slate-500'
                          }`}>
                          {translateFormText(type)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Quantity Counter for the selected type */}
                <View className="flex-row justify-between items-center bg-slate-50 rounded-[20px] p-4 border border-slate-100/80">
                  <View className="flex-1 pr-2">
                    <Text className="text-slate-800 font-extrabold text-sm capitalize">
                      {translateFormText('number_of') + translateFormText(durationType)}
                    </Text>
                    <Text className="text-slate-400 text-[10px] font-bold mt-0.5">
                      {translateFormText('specify_duration')}
                    </Text>
                  </View>
                  <View className="flex-row items-center bg-white rounded-2xl p-1.5 border border-slate-200/80">
                    <TouchableOpacity
                      onPress={() => setDurationValue(Math.max(1, durationValue - 1))}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Minus" size={12} color="#475569" />
                    </TouchableOpacity>
                    <Text className="text-slate-800 font-extrabold text-base mx-4 min-w-[24px] text-center">
                      {durationValue}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setDurationValue(durationValue + 1)}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Plus" size={12} color="#475569" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}

            {/* 2. Sub-Service Dynamic Preference Customization */}
            {!isHouseWorkersDefault && (
              <View className="mb-5">
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {[...activeFilter.options]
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
                    const getSubcatImage = () => {
                      if (subcat) {
                        const specificKey = `${subcat.id}-${opt}`;
                        const img = SUB_SERVICE_IMAGES[specificKey] || SUB_SERVICE_IMAGES[opt];
                        if (img) {
                          if (typeof img === 'string' && (img.startsWith('http') || img.startsWith('https'))) {
                            return { uri: img };
                          }
                          return img;
                        }
                        const specificKeyFallback = subcat.id.replace(/-/g, '_');
                        if (SERVICE_IMAGES[specificKeyFallback]) return SERVICE_IMAGES[specificKeyFallback];
                        const key = subcat.imageKey || specificKeyFallback;
                        if (SERVICE_IMAGES[key]) return SERVICE_IMAGES[key];
                      }
                      return require('../../assets/n2pics/help.png');
                    };
                    const subcatImage = getSubcatImage();

                    // Generate custom ID/name for cart tracking
                    const customId = `${subcat?.id || 'service'}-${opt.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
                    const isInCart = cart.some(x => x.id === customId);

                    const metadata = {
                      rating: '4.8',
                      reviews: '1.2K',
                      duration: subcat?.estimatedTime || '1 - 2 Hours',
                      price: `₹${subcat?.price || 299}`,
                      iconName: 'Grid',
                      iconColor: '#083281',
                      iconBg: '#EEF2FF',
                      image: subcatImage
                    };

                    const handleBookOption = () => {
                      if (!isInCart) {
                        addToCart({
                          id: customId,
                          categoryId: subcat?.categoryId || '',
                          name: `${subcat?.name || 'Service'} - ${translateFormText(opt)}`,
                          description: subcat?.description || '',
                          icon: subcat?.icon || 'Settings',
                          price: subcat?.price || 299,
                          estimatedTime: metadata.duration,
                        });
                      }
                    };

                    const cardWidth = isTablet ? (screenWidth - spacing.lg * 2 - spacing.md * 2 - spacing.md) / 2 : '100__pct__';

                    const subcatSub = 'Professional • Reliable • Quick Service';

                    return (
                      <TouchableOpacity
                        key={opt}
                        activeOpacity={0.8}
                        onPress={() => {
                          if (subcat) {
                            navigation.navigate('HouseWorkerDetails', {
                              subcategoryId: subcat.id,
                              selectedOption: opt
                            });
                          }
                        }}
                        style={{ width: cardWidth === '100__pct__' ? '100%' : (cardWidth as any), marginBottom: spacing.md }}
                        className="bg-white rounded-[24px] border border-slate-100/80 flex-row items-stretch shadow-sm shadow-slate-100/20 overflow-hidden"
                      >
                        {/* Left side Service Cover Image (Stretched dynamically with NO padding) */}
                        <Image
                          source={metadata.image}
                          style={{ width: 120, height: '100%', minHeight: 130 }}
                          resizeMode="cover"
                        />

                        {/* Right side Details layout with Arrow */}
                        <View className="flex-1 flex-row items-center p-3.5 pr-4">
                          <View className="flex-1 justify-between pr-2">
                            <View>
                              {/* Title */}
                              <Text className="text-slate-800 font-extrabold text-[15px] leading-5" numberOfLines={1}>
                                {translateFormText(opt)}
                              </Text>

                              {/* Subtitle */}
                              <Text className="text-slate-400 font-semibold text-[10px] mt-0.5" numberOfLines={1}>
                                {subcatSub}
                              </Text>

                              {/* Rating & reviews + duration info row */}
                              <View className="flex-row items-center mt-2 space-x-3">
                                <View className="flex-row items-center">
                                  <LucideIcon name="Star" size={10} color="#F59E0B" className="mr-0.5 fill-amber-400" />
                                  <Text className="text-slate-800 font-extrabold text-[10px]">
                                    {metadata.rating} <Text className="text-slate-400 font-semibold">({metadata.reviews})</Text>
                                  </Text>
                                </View>
                                <View className="flex-row items-center">
                                  <LucideIcon name="Clock" size={10} color="#94a3b8" className="mr-0.5" />
                                  <Text className="text-slate-500 font-bold text-[10px]">
                                    {metadata.duration}
                                  </Text>
                                </View>
                              </View>

                              {/* 30-Day Warranty Badge */}
                              <View className="flex-row items-center mt-2">
                                <View className="bg-primary-50/50 rounded-md px-1.5 py-0.5 flex-row items-center border -[#083281]/30">
                                  <LucideIcon name="ShieldCheck" size={11} color="#083281" className="mr-1" />
                                  <Text className="text-slate-600 font-extrabold text-[9px]">30-Day Warranty</Text>
                                </View>
                              </View>
                            </View>

                            {/* Starting Price and Strikeout Cost Row */}
                            <View className="flex-row justify-between items-center mt-2 pt-2 border-t border-slate-100/60">
                              <View className="flex-row items-baseline">
                                <Text className="text-[#083281] font-black text-[17px] leading-5 mr-2">
                                  ₹{subcat?.price || 299}
                                </Text>
                                <Text style={{ textDecorationLine: 'line-through' }} className="text-slate-400 text-xs font-bold">
                                  ₹{Math.round((subcat?.price || 299) * 1.8)}
                                </Text>
                              </View>
                            </View>
                          </View>

                          {/* Right Chevron arrow */}
                          <View className="justify-center items-center">
                            <LucideIcon name="ChevronRight" size={16} color="#94a3b8" />
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 3. Flat Type */}
            {false && (
              <View className="bg-white rounded-[28px] p-5.5 mb-5 border border-slate-100/80 shadow-md shadow-slate-100/30">
                <Text className="text-slate-800 font-black text-sm uppercase tracking-wider mb-3">{translateFormText('flat_type')}</Text>
                <View className="flex-row flex-wrap justify-between">
                  {flatTypes.map((type) => {
                    const isSelected = flatType === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        onPress={() => setFlatType(type)}
                        style={{ width: '48%' }}
                        className={`py-3.5 px-4 rounded-[20px] mb-3 border items-center justify-center active:scale-[0.97] ${isSelected
                          ? 'bg-primary-50 -[#083281] shadow-sm shadow-indigo-50/50'
                          : 'bg-slate-50 border-slate-100'
                          }`}
                      >
                        <Text className={`font-extrabold text-sm ${isSelected ? '-[#083281]' : 'text-slate-600'}`}>
                          {translateFormText(type)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 4. Counters Grid for Rooms, Bathrooms, and Family */}
            {false && (
              <View className="bg-white rounded-[28px] p-5.5 border border-slate-100/80 shadow-md shadow-slate-100/30 space-y-5 mb-5">
                {/* Rooms */}
                <View className="flex-row justify-between items-center py-1">
                  <View className="flex-1 pr-2">
                    <Text className="text-slate-800 font-extrabold text-base">{translateFormText('number_rooms')}</Text>
                    <Text className="text-slate-400 text-xs font-bold mt-0.5">
                      {translateFormText('total_bedrooms')}
                    </Text>
                  </View>
                  <View className="flex-row items-center bg-slate-50 rounded-2xl p-1 border border-slate-100/85">
                    <TouchableOpacity
                      onPress={() => setRooms(Math.max(1, rooms - 1))}
                      className="bg-white p-2.5 rounded-xl border border-slate-200/80 active:scale-90 shadow-sm"
                    >
                      <LucideIcon name="Minus" size={14} color="#475569" />
                    </TouchableOpacity>
                    <Text className="text-slate-800 font-extrabold text-base mx-4 min-w-[20px] text-center">
                      {rooms}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setRooms(rooms + 1)}
                      className="bg-white p-2.5 rounded-xl border border-slate-200/80 active:scale-90 shadow-sm"
                    >
                      <LucideIcon name="Plus" size={14} color="#475569" />
                    </TouchableOpacity>
                  </View>
                </View>

                <View className="h-[1px] bg-slate-100" />

                {/* Bathrooms */}
                <View className="flex-row justify-between items-center py-1">
                  <View className="flex-1 pr-2">
                    <Text className="text-slate-800 font-extrabold text-base">{translateFormText('bathrooms')}</Text>
                    <Text className="text-slate-400 text-xs font-bold mt-0.5">{translateFormText('bathrooms_support')}</Text>
                  </View>
                  <View className="flex-row items-center bg-slate-50 rounded-2xl p-1 border border-slate-100/85">
                    <TouchableOpacity
                      onPress={() => setBathrooms(Math.max(1, bathrooms - 1))}
                      className="bg-white p-2.5 rounded-xl border border-slate-200/80 active:scale-90 shadow-sm"
                    >
                      <LucideIcon name="Minus" size={14} color="#475569" />
                    </TouchableOpacity>
                    <Text className="text-slate-800 font-extrabold text-base mx-4 min-w-[20px] text-center">
                      {bathrooms}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setBathrooms(bathrooms + 1)}
                      className="bg-white p-2.5 rounded-xl border border-slate-200/80 active:scale-90 shadow-sm"
                    >
                      <LucideIcon name="Plus" size={14} color="#475569" />
                    </TouchableOpacity>
                  </View>
                </View>

                <View className="h-[1px] bg-slate-100" />

                {/* Family Members */}
                <View className="flex-row justify-between items-center py-1">
                  <View className="flex-1 pr-2">
                    <Text className="text-slate-800 font-extrabold text-base">{translateFormText('family_members')}</Text>
                    <Text className="text-slate-400 text-xs font-bold mt-0.5">{translateFormText('total_household')}</Text>
                  </View>
                  <View className="flex-row items-center bg-slate-50 rounded-2xl p-1 border border-slate-100/85">
                    <TouchableOpacity
                      onPress={() => setFamilyMembers(Math.max(1, familyMembers - 1))}
                      className="bg-white p-2.5 rounded-xl border border-slate-200/80 active:scale-90 shadow-sm"
                    >
                      <LucideIcon name="Minus" size={14} color="#475569" />
                    </TouchableOpacity>
                    <Text className="text-slate-800 font-extrabold text-base mx-4 min-w-[20px] text-center">
                      {familyMembers}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setFamilyMembers(familyMembers + 1)}
                      className="bg-white p-2.5 rounded-xl border border-slate-200/80 active:scale-90 shadow-sm"
                    >
                      <LucideIcon name="Plus" size={14} color="#475569" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}

            {false && (
              /* 7. Pets Selector */
              <View className="bg-white rounded-[28px] p-5.5 mb-8 border border-slate-100/80 shadow-md shadow-slate-100/30">
                <Text className="text-slate-800 font-black text-sm uppercase tracking-wider mb-1">{translateFormText('pets_at_home')}</Text>
                <Text className="text-slate-400 text-xs font-bold mb-4">{translateFormText('find_pet_friendly')}</Text>
                <View className="flex-row flex-wrap justify-between">
                  {petOptions.map((opt) => {
                    const isSelected = pets === opt;
                    return (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => setPets(opt)}
                        style={{ width: '48%' }}
                        className={`py-3.5 px-4 rounded-[20px] mb-3 border items-center justify-center active:scale-[0.97] ${isSelected
                          ? 'bg-primary-50 -[#083281] shadow-sm shadow-indigo-50/50'
                          : 'bg-slate-50 border-slate-100'
                          }`}
                      >
                        <Text className={`font-extrabold text-sm ${isSelected ? '-[#083281]' : 'text-slate-600'}`}>
                          {translateFormText(opt)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 5. Number of Workers Selector (For Apartment & Community Services) */}
            {false && (
              <View className="bg-white rounded-[28px] p-5.5 mb-8 border border-slate-100/80 shadow-md shadow-slate-100/30">
                <Text className="text-slate-800 font-black text-sm uppercase tracking-wider mb-1">
                  {translateFormText('number_of_workers') || 'Number of Workers'}
                </Text>
                <Text className="text-slate-400 text-xs font-bold mb-4">
                  {translateFormText('select_workers_desc') || 'Select how many workers are needed for the service'}
                </Text>

                <View className="flex-row justify-between items-center bg-slate-50 rounded-[20px] p-4 border border-slate-100/80">
                  <View className="flex-1 pr-2">
                    <Text className="text-slate-800 font-extrabold text-sm">
                      {translateFormText('total_workers') || 'Total Workers'}
                    </Text>
                    <Text className="text-slate-400 text-[10px] font-bold mt-0.5">
                      {translateFormText('worker_charge_info') || 'Scale labor count (1 to 10 workers)'}
                    </Text>
                  </View>
                  <View className="flex-row items-center bg-white rounded-2xl p-1.5 border border-slate-200/80">
                    <TouchableOpacity
                      onPress={() => setNumWorkers(Math.max(1, numWorkers - 1))}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Minus" size={12} color="#475569" />
                    </TouchableOpacity>
                    <Text className="text-slate-800 font-extrabold text-base mx-4 min-w-[24px] text-center">
                      {numWorkers}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setNumWorkers(Math.min(10, numWorkers + 1))}
                      className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 active:scale-90"
                    >
                      <LucideIcon name="Plus" size={12} color="#475569" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Submit Action */}
        {isHouseWorkersDefault && (
          <TouchableOpacity
            onPress={handleSubmit}
            className="bg-[#083281] rounded-2xl py-4 items-center justify-center mb-10 shadow-md shadow-blue-900/15 active:scale-[0.98]"
          >
            <Text className="text-white font-extrabold text-base uppercase tracking-wider">
              {translateFormText('find_available_workers') || 'Book Now'}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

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
                              name: `Electrician (Fan Installation - ${selectedFanType} (${item.name}))`
                            };
                            addToCart(itemToAdd);
                            Alert.alert('Success', `${itemToAdd.name} added to cart!`);
                            navigation.goBack();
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
                            name: `Electrician (Fan Installation - ${selectedFanType} (Repair: ${item.label}))`
                          };
                          addToCart(itemToAdd);
                          Alert.alert('Success', `${itemToAdd.name} added to cart!`);
                          navigation.goBack();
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
