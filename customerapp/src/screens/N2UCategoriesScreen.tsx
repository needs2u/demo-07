import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../components/LucideIcon';
import { ElectronicsCategoryView } from '../components/ElectronicsCategoryView';
import { MiniCartDrawer } from '../components/MiniCartDrawer';
import { SavedItemsDrawer } from '../components/SavedItemsDrawer';
import { BuyAgainDrawer } from '../components/BuyAgainDrawer';
import { useStore } from '../store/useStore';

type Props = NativeStackScreenProps<RootStackParamList, 'N2UCategories'>;

// Category List with professional vector Lucide icons

const CATEGORY_STICKERS: Record<string, string> = {
  'all': 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=200&auto=format&fit=crop&q=80',
  'b2b-electronics': 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=200&auto=format&fit=crop&q=80',
  'b2b-groceries': 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&auto=format&fit=crop&q=80',
  'b2b-textiles': 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=200&auto=format&fit=crop&q=80',
  'b2b-agriculture': 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=200&auto=format&fit=crop&q=80',
  'b2b-machinery': 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=200&auto=format&fit=crop&q=80',
  'b2b-furniture': 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200&auto=format&fit=crop&q=80',
  'b2b-solar-renewable': 'https://images.unsplash.com/photo-1509391366360-2e959784a276?w=200&auto=format&fit=crop&q=80',
  'b2b-medical-equipment': 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=200&auto=format&fit=crop&q=80',
  'b2b-jewellery': 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=200&auto=format&fit=crop&q=80',
  'b2b-pharmaceuticals': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200&auto=format&fit=crop&q=80',
  'b2b-toys': 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=200&auto=format&fit=crop&q=80',
  'b2b-packaging': 'https://images.unsplash.com/photo-1530545692682-b0b8e30c6f1f?w=200&auto=format&fit=crop&q=80',
  'b2b-food-processing': 'https://images.unsplash.com/photo-1556909172-54557c7e4fb7?w=200&auto=format&fit=crop&q=80',
};

const b2bCategories = [
  { id: 'all', name: 'All', icon: 'LayoutGrid' },
  { id: 'b2b-electronics', name: 'Electronics', icon: 'Monitor' },
  { id: 'b2b-groceries', name: 'Groceries', icon: 'ShoppingBasket' },
  { id: 'b2b-textiles', name: 'Textiles', icon: 'Shirt' },
  { id: 'b2b-agriculture', name: 'Agriculture', icon: 'Sprout' },
  { id: 'b2b-machinery', name: 'Machinery', icon: 'Cog' },
  { id: 'b2b-furniture', name: 'Furniture', icon: 'Armchair' },
  { id: 'b2b-solar-renewable', name: 'Solar & Renewable', icon: 'Sun' },
  { id: 'b2b-medical-equipment', name: 'Medical Equipment', icon: 'Briefcase' },
  { id: 'b2b-jewellery', name: 'Jewellery', icon: 'Gem' },
  { id: 'b2b-pharmaceuticals', name: 'Pharmaceuticals', icon: 'Pill' },
  { id: 'b2b-toys', name: 'Toys', icon: 'Gamepad2' },
  { id: 'b2b-packaging', name: 'Packaging', icon: 'Box' },
  { id: 'b2b-food-processing', name: 'Food Processing', icon: 'Utensils' },
];

// Per-Category Theme Colors
const CATEGORY_THEMES: Record<string, { topBg: string; activeColor: string; badgeBg: string; border: string }> = {
  'all':                    { topBg: '#e0f2fe', activeColor: '#0284c7', badgeBg: '#f0f9ff', border: '#bae6fd' },
  'b2b-electronics':        { topBg: '#EAF8EF', activeColor: '#16a34a', badgeBg: '#f0fdf4', border: '#bbf7d0' },
  'b2b-groceries':          { topBg: '#F5F3FF', activeColor: '#7C3AED', badgeBg: '#FAF5FF', border: '#E9D5FF' },
  'b2b-textiles':           { topBg: '#FCE7F3', activeColor: '#db2777', badgeBg: '#fdf2f8', border: '#fbcfe8' },
  'b2b-agriculture':        { topBg: '#ecfccb', activeColor: '#65a30d', badgeBg: '#f7fee7', border: '#d9f99d' },
  'b2b-machinery':          { topBg: '#f1f5f9', activeColor: '#334155', badgeBg: '#f8fafc', border: '#cbd5e1' },
  'b2b-furniture':          { topBg: '#ffedd5', activeColor: '#ea580c', badgeBg: '#fff7ed', border: '#fed7aa' },
  'b2b-solar-renewable':    { topBg: '#fef3c7', activeColor: '#d97706', badgeBg: '#fffbeb', border: '#fde68a' },
  'b2b-medical-equipment':  { topBg: '#dbeafe', activeColor: '#1d4ed8', badgeBg: '#eff6ff', border: '#bfdbfe' },
  'b2b-jewellery':          { topBg: '#ffe4e6', activeColor: '#e11d48', badgeBg: '#fff1f2', border: '#fecdd3' },
  'b2b-pharmaceuticals':    { topBg: '#ede9fe', activeColor: '#6d28d9', badgeBg: '#f5f3ff', border: '#ddd6fe' },
  'b2b-toys':               { topBg: '#fef9c3', activeColor: '#ca8a04', badgeBg: '#fefce8', border: '#fef08a' },
  'b2b-packaging':          { topBg: '#fce7f3', activeColor: '#be185d', badgeBg: '#fdf2f8', border: '#fbcfe8' },
  'b2b-food-processing':    { topBg: '#ccfbf1', activeColor: '#0f766e', badgeBg: '#f0fdfa', border: '#99f6e4' },
};

export interface SubCategoryItem {
  id: string;
  name: string;
  image: string;
  offer: string;
}

const CATEGORY_SUBCATEGORIES: Record<string, SubCategoryItem[]> = {
  'b2b-electronics': [
    { id: 'elec-1',  name: 'Audio Essentials',       image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹99' },
    { id: 'elec-2',  name: 'Home Appliances',         image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 50% OFF' },
    { id: 'elec-3',  name: 'Grooming & Wellness',     image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 65% OFF' },
    { id: 'elec-4',  name: 'Kitchen Appliances',      image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹299' },
    { id: 'elec-5',  name: 'Computer Accessories',    image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹49' },
    { id: 'elec-6',  name: 'Smart Wearables',         image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 45% OFF' },
    { id: 'elec-7',  name: 'Laptops & Tablets',       image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 35% OFF' },
    { id: 'elec-8',  name: 'Smartphones',             image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 40% OFF' },
    { id: 'elec-9',  name: 'Gaming Tech',             image: 'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 80% OFF' },
    { id: 'elec-10', name: 'Security & CCTV',         image: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹799' },
    { id: 'elec-11', name: 'Power & Batteries',       image: 'https://images.unsplash.com/photo-1609592424109-dd895697b973?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹199' },
    { id: 'elec-12', name: 'Televisions',             image: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 30% OFF' },
    { id: 'elec-13', name: 'Printers & Scanners',     image: 'https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹2,999' },
    { id: 'elec-14', name: 'Networking Devices',      image: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹499' },
    { id: 'elec-15', name: 'Smart Home Devices',      image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 55% OFF' },
  ],
  'b2b-groceries': [
    { id: 'groc-1',  name: 'Fruits & Vegetables',     image: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500&auto=format&fit=crop&q=80', offer: 'FRESH DAILY' },
    { id: 'groc-2',  name: 'Dairy, Bread & Eggs',     image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹25' },
    { id: 'groc-3',  name: 'Staples & Pulses',        image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=80', offer: 'BEST PRICES' },
    { id: 'groc-4',  name: 'Snacks & Beverages',      image: 'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 40% OFF' },
    { id: 'groc-5',  name: 'Cooking Oils & Ghee',     image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹89' },
    { id: 'groc-6',  name: 'Spices & Masalas',        image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹29' },
    { id: 'groc-7',  name: 'Packaged & Frozen Foods', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=500&auto=format&fit=crop&q=80', offer: 'QUICK DELIVERY' },
    { id: 'groc-8',  name: 'Organic & Natural',       image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=500&auto=format&fit=crop&q=80', offer: '100% ORGANIC' },
    { id: 'groc-9',  name: 'Personal Care',           image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹39' },
    { id: 'groc-10', name: 'Household Essentials',    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹49' },
    { id: 'groc-11', name: 'Baby & Kids Food',        image: 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 20% OFF' },
    { id: 'groc-12', name: 'Tea, Coffee & Drinks',    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹99' },
  ],
  'b2b-textiles': [
    { id: 'text-1',  name: "Men's Wear",              image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹299' },
    { id: 'text-2',  name: "Women's Wear",            image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 50% OFF' },
    { id: 'text-3',  name: "Kids' Wear",              image: 'https://images.unsplash.com/photo-1533483595632-c5f0e57a1936?w=500&auto=format&fit=crop&q=80', offer: 'FLAT 30% OFF' },
    { id: 'text-4',  name: 'Home Furnishing',         image: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 60% OFF' },
    { id: 'text-5',  name: 'Fabrics & Materials',     image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&auto=format&fit=crop&q=80', offer: 'WHOLESALE RATES' },
    { id: 'text-6',  name: 'Footwear & Accessories',  image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹199' },
    { id: 'text-7',  name: 'Ethnic & Festive Wear',   image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 55% OFF' },
    { id: 'text-8',  name: 'Sportswear & Activewear', image: 'https://images.unsplash.com/photo-1620188467120-5042ed1eb5da?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹349' },
    { id: 'text-9',  name: 'Winter Wear',             image: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 70% OFF' },
    { id: 'text-10', name: 'Innerwear & Sleepwear',   image: 'https://images.unsplash.com/photo-1524638431109-93d95c968f03?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹99' },
  ],
  'b2b-agriculture': [
    { id: 'agri-1',  name: 'Seeds & Fertilizers',     image: 'https://images.unsplash.com/photo-1592417817098-8f3d6ef23a28?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹149' },
    { id: 'agri-2',  name: 'Agri Implements',         image: 'https://images.unsplash.com/photo-1530267981608-89e9f64a59d9?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 30% OFF' },
    { id: 'agri-3',  name: 'Organic Produce',         image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=500&auto=format&fit=crop&q=80', offer: 'BEST PRICE' },
    { id: 'agri-4',  name: 'Irrigation & Drip',       image: 'https://images.unsplash.com/photo-1563514227147-6d2ff665a6a0?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 45% OFF' },
    { id: 'agri-5',  name: 'Pesticides & Herbicides', image: 'https://images.unsplash.com/photo-1444858291040-58f756a3bdd6?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹299' },
    { id: 'agri-6',  name: 'Greenhouse Equipment',    image: 'https://images.unsplash.com/photo-1500651230702-0e2d8a49d4ad?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 25% OFF' },
    { id: 'agri-7',  name: 'Animal Husbandry',        image: 'https://images.unsplash.com/photo-1527153818091-1a9638521e2a?w=500&auto=format&fit=crop&q=80', offer: 'BULK DEALS' },
    { id: 'agri-8',  name: 'Crop Protection Nets',    image: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹499' },
  ],
  'b2b-machinery': [
    { id: 'mach-1',  name: 'Industrial Lathes',       image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500&auto=format&fit=crop&q=80', offer: 'HEAVY OFFERS' },
    { id: 'mach-2',  name: 'Industrial Tools',        image: 'https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 25% OFF' },
    { id: 'mach-3',  name: 'Hydraulic Pumps',         image: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹4,999' },
    { id: 'mach-4',  name: 'Compressors',             image: 'https://images.unsplash.com/photo-1565689478045-f1e1ca12ccee?w=500&auto=format&fit=crop&q=80', offer: 'TOP DEALS' },
    { id: 'mach-5',  name: 'Generators',              image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹9,999' },
    { id: 'mach-6',  name: 'Welding Equipment',       image: 'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹1,499' },
    { id: 'mach-7',  name: 'CNC Machines',            image: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=500&auto=format&fit=crop&q=80', offer: 'BULK QUOTES' },
  ],
  'b2b-furniture': [
    { id: 'furn-1',  name: 'Office Workstations',     image: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 40% OFF' },
    { id: 'furn-2',  name: 'Living Room Sofas',       image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹4,999' },
    { id: 'furn-3',  name: 'Modular Kitchens',        image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=500&auto=format&fit=crop&q=80', offer: 'CUSTOM DESIGNS' },
    { id: 'furn-4',  name: 'Bedroom Furniture',       image: 'https://images.unsplash.com/photo-1540518614846-7eded433c457?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 35% OFF' },
    { id: 'furn-5',  name: 'Study & Kids Furniture',  image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹1,999' },
    { id: 'furn-6',  name: 'Outdoor & Garden',        image: 'https://images.unsplash.com/photo-1506439773649-6e0eb8cfb237?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 50% OFF' },
    { id: 'furn-7',  name: 'Storage & Shelving',      image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹799' },
    { id: 'furn-8',  name: 'Restaurant Furniture',    image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=500&auto=format&fit=crop&q=80', offer: 'BULK DISCOUNTS' },
  ],
  'b2b-solar-renewable': [
    { id: 'sol-1',   name: 'Solar PV Panels',         image: 'https://images.unsplash.com/photo-1508873696983-2df515122519?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 50% OFF' },
    { id: 'sol-2',   name: 'Solar Inverters',         image: 'https://images.unsplash.com/photo-1613665813446-82a78c468a1d?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹2,499' },
    { id: 'sol-3',   name: 'Lithium Batteries',       image: 'https://images.unsplash.com/photo-1558441719-aa3496474271?w=500&auto=format&fit=crop&q=80', offer: 'TOP RATED' },
    { id: 'sol-4',   name: 'Wind Turbines',           image: 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹49,999' },
    { id: 'sol-5',   name: 'EV Chargers',             image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹3,999' },
    { id: 'sol-6',   name: 'Solar Water Heaters',     image: 'https://images.unsplash.com/photo-1548337138-e87d889cc369?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 40% OFF' },
  ],
  'b2b-medical-equipment': [
    { id: 'med-1',   name: 'Surgical Tools',          image: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=500&auto=format&fit=crop&q=80', offer: 'VERIFIED SUPPLIERS' },
    { id: 'med-2',   name: 'Diagnostic Devices',      image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 35% OFF' },
    { id: 'med-3',   name: 'Hospital Beds',           image: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=500&auto=format&fit=crop&q=80', offer: 'BULK DISCOUNTS' },
    { id: 'med-4',   name: 'Patient Monitoring',      image: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹5,999' },
    { id: 'med-5',   name: 'Mobility Aids',           image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹999' },
    { id: 'med-6',   name: 'Lab Equipment',           image: 'https://images.unsplash.com/photo-1532094349884-543559cca840?w=500&auto=format&fit=crop&q=80', offer: 'CERTIFIED' },
    { id: 'med-7',   name: 'PPE & Safety Kits',       image: 'https://images.unsplash.com/photo-1584036561566-baf8f5f1b144?w=500&auto=format&fit=crop&q=80', offer: 'BULK ORDERS' },
  ],
  'b2b-jewellery': [
    { id: 'jew-1',   name: 'Gold Ornaments',          image: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=500&auto=format&fit=crop&q=80', offer: 'CERTIFIED GOLD' },
    { id: 'jew-2',   name: 'Diamond Jewelry',         image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=500&auto=format&fit=crop&q=80', offer: 'TOP DEALS' },
    { id: 'jew-3',   name: 'Silverware & Coins',      image: 'https://images.unsplash.com/photo-1611591475143-4f8a77a9446d?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹499' },
    { id: 'jew-4',   name: 'Imitation Jewelry',       image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹99' },
    { id: 'jew-5',   name: 'Gemstones',               image: 'https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?w=500&auto=format&fit=crop&q=80', offer: 'CERTIFIED' },
    { id: 'jew-6',   name: 'Bangles & Bracelets',     image: 'https://images.unsplash.com/photo-1573408301185-9519f94f6a43?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 40% OFF' },
    { id: 'jew-7',   name: 'Necklaces & Chains',      image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹299' },
  ],
  'b2b-pharmaceuticals': [
    { id: 'pharm-1', name: 'Bulk APIs',               image: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=500&auto=format&fit=crop&q=80', offer: 'WHO-GMP CERTIFIED' },
    { id: 'pharm-2', name: 'Formulations',            image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=80', offer: 'BULK DEALS' },
    { id: 'pharm-3', name: 'Ayurvedic Extracts',      image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 40% OFF' },
    { id: 'pharm-4', name: 'Nutraceuticals',          image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹249' },
    { id: 'pharm-5', name: 'OTC Medicines',           image: 'https://images.unsplash.com/photo-1559757175-0eb30cd8c063?w=500&auto=format&fit=crop&q=80', offer: 'VERIFIED' },
    { id: 'pharm-6', name: 'Medical Devices',         image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=500&auto=format&fit=crop&q=80', offer: 'CE CERTIFIED' },
    { id: 'pharm-7', name: 'Surgical Consumables',    image: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=500&auto=format&fit=crop&q=80', offer: 'BULK ORDERS' },
  ],
  'b2b-toys': [
    { id: 'toy-1',   name: 'STEM Educational',        image: 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹199' },
    { id: 'toy-2',   name: 'Plush & Stuffed Toys',    image: 'https://images.unsplash.com/photo-1559454403-b8fb88521f11?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 60% OFF' },
    { id: 'toy-3',   name: 'Action Figures',          image: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹99' },
    { id: 'toy-4',   name: 'Board Games & Puzzles',   image: 'https://images.unsplash.com/photo-1611996575749-79a3a250f948?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 45% OFF' },
    { id: 'toy-5',   name: 'Outdoor & Sports Toys',   image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹149' },
    { id: 'toy-6',   name: 'Baby Toys & Rattles',     image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=500&auto=format&fit=crop&q=80', offer: 'SAFE & BPA-FREE' },
    { id: 'toy-7',   name: 'RC Cars & Drones',        image: 'https://images.unsplash.com/photo-1527977966376-1c8408f9f108?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 35% OFF' },
  ],
  'b2b-packaging': [
    { id: 'pack-1',  name: 'Corrugated Cartons',      image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹12/PC' },
    { id: 'pack-2',  name: 'Pouches & Films',         image: 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?w=500&auto=format&fit=crop&q=80', offer: 'BULK DISCOUNTS' },
    { id: 'pack-3',  name: 'Eco-Friendly Packaging',  image: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=500&auto=format&fit=crop&q=80', offer: '100% ECO' },
    { id: 'pack-4',  name: 'Rigid Boxes & Gifting',   image: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=500&auto=format&fit=crop&q=80', offer: 'CUSTOM PRINTS' },
    { id: 'pack-5',  name: 'Bubble Wrap & Foam',      image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹5/MTR' },
    { id: 'pack-6',  name: 'Tapes & Adhesives',       image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹29' },
    { id: 'pack-7',  name: 'Labels & Stickers',       image: 'https://images.unsplash.com/photo-1547496502-affa22ef6c43?w=500&auto=format&fit=crop&q=80', offer: 'CUSTOM DESIGNS' },
  ],
  'b2b-food-processing': [
    { id: 'food-1',  name: 'Commercial Mixers',       image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=500&auto=format&fit=crop&q=80', offer: 'HEAVY DUTY' },
    { id: 'food-2',  name: 'Dairy Processing',        image: 'https://images.unsplash.com/photo-1528750997573-59b89d56f4f7?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 30% OFF' },
    { id: 'food-3',  name: 'Bakery Ovens',            image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&auto=format&fit=crop&q=80', offer: 'TOP RATED' },
    { id: 'food-4',  name: 'Food Dehydrators',        image: 'https://images.unsplash.com/photo-1466637574441-749b8f19452f?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹3,499' },
    { id: 'food-5',  name: 'Oil Expellers',           image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=80', offer: 'BULK ORDERS' },
    { id: 'food-6',  name: 'Packaging Machines',      image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&auto=format&fit=crop&q=80', offer: 'FROM ₹14,999' },
    { id: 'food-7',  name: 'Cold Storage Equipment',  image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=500&auto=format&fit=crop&q=80', offer: 'UP TO 20% OFF' },
  ],
};

export default function N2UCategoriesScreen({ route, navigation }: Props) {
  const { width } = useWindowDimensions();
  const { categoryId } = route.params || {};

  const [selectedCatId, setSelectedCatId] = useState(categoryId || 'b2b-electronics');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedElectronicsParent, setSelectedElectronicsParent] = useState<string | null>(null);

  const { setB2bSelectedTab } = useStore();

  React.useEffect(() => {
    if (categoryId) {
      setSelectedCatId(categoryId);
    }
  }, [categoryId]);

  React.useEffect(() => {
    setB2bSelectedTab(selectedCatId);
  }, [selectedCatId]);

  // If user clicked a specific Electronics category card, route to 2nd page specific view!
  if (selectedElectronicsParent !== null) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }} edges={['top', 'left', 'right']}>
        <ElectronicsCategoryView
          selectedGrandparent={selectedCatId}
          onSelectGrandparent={(id) => {
            setSelectedCatId(id);
          }}
          initialParentId={selectedElectronicsParent}
          onBack={() => setSelectedElectronicsParent(null)}
          navigation={navigation}
        />
      </SafeAreaView>
    );
  }

  const currentTheme = CATEGORY_THEMES[selectedCatId] || CATEGORY_THEMES['b2b-electronics'];

  let subcategoryList: SubCategoryItem[] = [];
  if (selectedCatId === 'all') {
    subcategoryList = Object.values(CATEGORY_SUBCATEGORIES).flat();
  } else {
    subcategoryList = CATEGORY_SUBCATEGORIES[selectedCatId] || CATEGORY_SUBCATEGORIES['b2b-electronics'];
  }

  const filteredSubcategories = subcategoryList.filter(sub =>
    searchQuery.trim() === '' || sub.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Responsive grid calculation
  const containerPadding = 16;
  let cols = 2;
  if (width >= 1200) cols = 5;
  else if (width >= 900) cols = 4;
  else if (width >= 640) cols = 3;
  else if (width >= 400) cols = 2;

  const cardGap = 16;
  const availableWidth = width - (containerPadding * 2);
  const cardWidth = Math.floor((availableWidth - (cardGap * (cols - 1))) / cols);
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: currentTheme.topBg }]} edges={['top', 'left', 'right']}>
      {/* ── Top Dynamic Header Bar ── */}
      <View style={[styles.topHeaderBar, { backgroundColor: currentTheme.topBg, borderBottomColor: currentTheme.border }]}>
        <View style={styles.topHeaderContent}>
          <TouchableOpacity 
            style={styles.backBtn}
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main', { screen: 'N2UTab' } as any);
              }
            }}
            activeOpacity={0.7}
          >
            <LucideIcon name="ArrowLeft" size={20} color="#0f172a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Browse Categories</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Horizontal Category Tabs */}
        <View style={styles.tabsWrapper}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.tabsContainer}
          >
            {b2bCategories.map((tab) => {
              const isActive = selectedCatId === tab.id;
              const tabTheme = CATEGORY_THEMES[tab.id] || CATEGORY_THEMES['all'];

              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.tabButton, isActive && styles.tabButtonActive]}
                  onPress={() => setSelectedCatId(tab.id)}
                  activeOpacity={0.8}
                >
                                    {CATEGORY_STICKERS[tab.id] ? (
                    <Image
                      source={{ uri: CATEGORY_STICKERS[tab.id] }}
                      style={{ width: 28, height: 28, borderRadius: 4 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <LucideIcon 
                      name={tab.icon} 
                      size={22} 
                      color={isActive ? tabTheme.activeColor : '#64748b'} 
                    />
                  )}
                  <Text 
                    style={[
                      styles.tabText, 
                      isActive && { color: tabTheme.activeColor, fontWeight: '800' }
                    ]}
                    numberOfLines={1}
                  >
                    {tab.name}
                  </Text>
                  {isActive && <View style={[styles.activeIndicator, { backgroundColor: tabTheme.activeColor }]} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* ── Main Subcategories Content Area (Rich product cards matching 2nd image) ── */}
      <View style={styles.mainContentArea}>
        <View style={[styles.searchWrapper, { paddingHorizontal: containerPadding }]}>
          <View style={styles.searchBox}>
            <LucideIcon name="Search" size={18} color="#94a3b8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search category or item..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <LucideIcon name="X" size={16} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView 
          style={{ flex: 1 }} 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: containerPadding }]}
        >
          <View style={[styles.grid, { gap: cardGap }]}>
            {filteredSubcategories.map((subcat) => (
              <TouchableOpacity 
                key={subcat.id} 
                style={[styles.productCard, { width: cardWidth }]}
                onPress={() => {
                  if (['b2b-electronics', 'b2b-groceries', 'b2b-textiles'].includes(selectedCatId)) {
                    const parentIdMap: Record<string, string> = {
                      'Audio essentials': 'audio-essentials',
                      'Home appliances': 'home-appliances',
                      'Grooming & wellness': 'grooming-wellness',
                      'Kitchen appliances': 'kitchen-appliances',
                      'Electric accessories': 'computer-accessories',
                      'Apple': 'computer-accessories',
                      'Laptops': 'computer-accessories',
                      'Android devices': 'smart-wearables',
                      'Gaming tech': 'computer-accessories',
                      'Personal styling': 'grooming-wellness',
                      
                      // Groceries mappings
                      'Fruits & Vegetables': 'fruits-vegetables',
                      'Dairy, Bread & Eggs': 'dairy-bread-eggs',
                      'Staples & Pulses': 'staples-pulses',
                      'Snacks & Beverages': 'snacks-beverages',
                      'Personal Care': 'personal-care',
                      
                      // Textiles mappings
                      "Men's Wear": 'mens-wear',
                      "Women's Wear": 'womens-wear',
                      "Kids' Wear": 'kids-wear',
                      'Home Furnishing': 'home-furnishing',
                    };
                    const parentId = parentIdMap[subcat.name] || (selectedCatId === 'b2b-groceries' ? 'fruits-vegetables' : (selectedCatId === 'b2b-textiles' ? 'mens-wear' : 'audio-essentials'));
                    setSelectedElectronicsParent(parentId);
                  } else {
                    navigation.navigate('B2BTabs', { screen: 'B2BSearch', params: { category: subcat.name } });
                  }
                }}
                activeOpacity={0.88}
              >
                {/* Top Title */}
                <Text style={styles.productTitle} numberOfLines={2}>
                  {(() => { const s = subcat as any; return String(typeof s.name === 'string' ? s.name : (typeof s.name === 'object' && s.name !== null ? (s.name.name || s.name.title || s.id || '') : (s.title || s.id || ''))); })()}
                </Text>

                {/* Center Image Showcase */}
                <View style={styles.imageContainer}>
                  <Image 
                    source={{ uri: subcat.image }} 
                    style={styles.productImage} 
                    resizeMode="contain" 
                  />
                </View>

                {/* Bottom Solid Offer Banner Pill */}
                <View style={styles.offerBanner}>
                  <Text style={styles.offerText}>{subcat.offer}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>
      <MiniCartDrawer navigation={navigation} />
      <SavedItemsDrawer navigation={navigation} />
      <BuyAgainDrawer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeaderBar: {
    paddingTop: 14,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  topHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 14,
    maxWidth: 1400,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  tabsWrapper: {
    height: 72,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    alignItems: 'flex-end',
  },
  tabButton: {
    paddingHorizontal: 16,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
    borderRadius: 16,
    position: 'relative',
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 5,
    textAlign: 'center',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 24,
    height: 3,
    borderRadius: 2,
  },
  mainContentArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  searchWrapper: {
    paddingTop: 16,
    paddingBottom: 8,
    maxWidth: 1400,
    width: '100%',
    alignSelf: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 100,
    maxWidth: 1400,
    width: '100%',
    alignSelf: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  productCard: {
    backgroundColor: '#edf4ff', // Light ice blue card background matching screenshot 2
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#dbeafe',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 200,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  productTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    paddingTop: 12,
    paddingHorizontal: 8,
    lineHeight: 17,
  },
  imageContainer: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  productImage: {
    width: '85%',
    height: '100%',
    maxHeight: 100,
  },
  offerBanner: {
    width: '100%',
    backgroundColor: '#0066FF',
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offerText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
});


