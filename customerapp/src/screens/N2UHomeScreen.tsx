import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions, Alert, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../components/LucideIcon';
import { MainTabScreenProps } from '../navigation/types';
import { ElectronicsCategoryView } from '../components/ElectronicsCategoryView';
import { MiniCartDrawer } from '../components/MiniCartDrawer';
import { SavedItemsDrawer } from '../components/SavedItemsDrawer';
import { BuyAgainDrawer } from '../components/BuyAgainDrawer';
import { useStore } from '../store/useStore';

// B2B Category List with professional Lucide icons
const b2bCategories = [
  { id: 'all', name: 'All', icon: 'LayoutGrid' },
  { id: 'b2b-electronics', name: 'Electronics', icon: 'Monitor' },
  { id: 'b2b-groceries', name: 'Groceries', icon: 'ShoppingBasket' },
  { id: 'b2b-textiles', name: 'Textiles', icon: 'Shirt' },
];

// Per-Category Theme Colors
const CATEGORY_THEMES: Record<string, { topBg: string; activeColor: string; badgeBg: string; border: string }> = {
  'all':                    { topBg: '#e0f2fe', activeColor: '#0284c7', badgeBg: '#f0f9ff', border: '#bae6fd' },
  'b2b-electronics':        { topBg: '#EAF8EF', activeColor: '#16a34a', badgeBg: '#eefbf3', border: '#dcfce7' },
  'b2b-groceries':          { topBg: '#F5F3FF', activeColor: '#7C3AED', badgeBg: '#FAF5FF', border: '#E9D5FF' },
  'b2b-textiles':           { topBg: '#FCE7F3', activeColor: '#db2777', badgeBg: '#fdf2f8', border: '#fbcfe8' },
};

export interface SubCategoryItem {
  id: string;
  name: string;
  image: string;
  offer: string;
}

// Rich Subcategory Lists with high quality images and discount offer pills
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

// B2B Landing Page Banner List
const BANNER_CATEGORIES = [
  {
    id: 'b2b-electronics',
    title: 'Electronics',
    subtitle: 'Smart choices for every home',
    bg: '#F3E8FF',
    btnBg: '#6B21A8',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'b2b-groceries',
    title: 'Groceries',
    subtitle: 'Daily essentials, delivered fast',
    bg: '#DCFCE7',
    btnBg: '#166534',
    image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'b2b-textiles',
    title: 'Textiles',
    subtitle: 'Style that fits every you',
    bg: '#FFE4E6',
    btnBg: '#9F1239',
    image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'b2b-home-kitchen',
    title: 'Home & Kitchen',
    subtitle: 'Everything for your home',
    bg: '#E0F2FE',
    btnBg: '#0369A1',
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'b2b-personal-care',
    title: 'Beauty & Personal Care',
    subtitle: 'Look good, feel good',
    bg: '#FEF3C7',
    btnBg: '#B45309',
    image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'b2b-baby-care',
    title: 'Baby Care',
    subtitle: 'Gentle care for your little one',
    bg: '#ECFEFF',
    btnBg: '#0891B2',
    image: 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'b2b-health-wellness',
    title: 'Health & Wellness',
    subtitle: 'Better health, better you',
    bg: '#FEE2E2',
    btnBg: '#991B1B',
    image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'b2b-stationery-office',
    title: 'Stationery & Office',
    subtitle: 'Everything for work & study',
    bg: '#EDE9FE',
    btnBg: '#5B21B6',
    image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&auto=format&fit=crop&q=80',
  }
];

// B2B Landing Page Trending Products List
export const TRENDING_PRODUCTS = [
  {
    id: 'trend-1',
    title: 'Nandini Curd',
    weight: '500 g',
    price: 28,
    originalPrice: 36,
    discount: '22% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'trend-2',
    title: 'Coriander Leaves',
    weight: '1 Bunch',
    price: 15,
    originalPrice: 19,
    discount: '22% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'trend-3',
    title: 'Sunfeast Dark Fantasy Swiss Roll',
    weight: '21.6 g',
    price: 20,
    originalPrice: 22,
    discount: '10% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'trend-4',
    title: 'Green Chilli (Hasiru Menasinakaayi)',
    weight: '100 g',
    price: 18,
    originalPrice: 23,
    discount: '21% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'trend-5',
    title: 'Robusta Banana (Baalehannu)',
    weight: '4 Pieces',
    price: 24,
    originalPrice: 30,
    discount: '20% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'trend-6',
    title: 'NOICE High Protein Eggs (Nut & Bean...)',
    weight: '10 Pieces',
    price: 68,
    originalPrice: 106,
    discount: '36% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'trend-7',
    title: 'Sunpure Refined Sunflower Oil',
    weight: '1 Ltr',
    price: 135,
    originalPrice: 169,
    discount: '20% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'trend-8',
    title: "Lady's Finger (Bendekai)",
    weight: '250 g',
    price: 25,
    originalPrice: 30,
    discount: '18% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1425543103986-22abb7d7e8d2?w=400&auto=format&fit=crop&q=80',
  }
];

// Mock Data for the 4 rows in the All tab
export const ELECTRONICS_PRODUCTS = [
  {
    id: 'elec-prod-1',
    title: 'Smart Watch Active 2',
    weight: '1 Unit',
    price: 1499,
    originalPrice: 2999,
    discount: '50% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-2',
    title: 'Wireless Earbuds Pro',
    weight: '1 Unit',
    price: 999,
    originalPrice: 1999,
    discount: '50% OFF',
    deliveryTime: '10 MINS',
    image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-3',
    title: 'Fast Charger Adapter 20W',
    weight: '1 Unit',
    price: 299,
    originalPrice: 599,
    discount: '50% OFF',
    deliveryTime: '12 MINS',
    image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-4',
    title: 'Premium Liquid Silicone Case',
    weight: '1 Unit',
    price: 199,
    originalPrice: 399,
    discount: '50% OFF',
    deliveryTime: '18 MINS',
    image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-5',
    title: 'Bluetooth Portable Speaker',
    weight: '1 Unit',
    price: 899,
    originalPrice: 1799,
    discount: '50% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-6',
    title: 'Gaming Mechanical Keyboard',
    weight: '1 Unit',
    price: 1899,
    originalPrice: 3999,
    discount: '52% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1601445638532-3c6f6c3aa1d6?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-7',
    title: 'Ergonomic Wireless Mouse',
    weight: '1 Unit',
    price: 499,
    originalPrice: 999,
    discount: '50% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-8',
    title: 'LED Touch Desk Lamp',
    weight: '1 Unit',
    price: 699,
    originalPrice: 1399,
    discount: '50% OFF',
    deliveryTime: '14 MINS',
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-9',
    title: 'Noise Cancelling Headphones',
    weight: '1 Unit',
    price: 2499,
    originalPrice: 4999,
    discount: '50% OFF',
    deliveryTime: '20 MINS',
    image: 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-10',
    title: 'USB-C Hub Multiport Adapter',
    weight: '1 Unit',
    price: 799,
    originalPrice: 1599,
    discount: '50% OFF',
    deliveryTime: '10 MINS',
    image: 'https://images.unsplash.com/photo-1546054454-aa26e2b734c7?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-11',
    title: 'Fitness Tracker Smart Band',
    weight: '1 Unit',
    price: 799,
    originalPrice: 1599,
    discount: '50% OFF',
    deliveryTime: '12 MINS',
    image: 'https://images.unsplash.com/photo-1575311373937-040b8e1fd5b6?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'elec-prod-12',
    title: 'Portable Power Bank 10k',
    weight: '1 Unit',
    price: 899,
    originalPrice: 1799,
    discount: '50% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1609592424109-dd895697b973?w=400&auto=format&fit=crop&q=80',
  }
];

export const FRUIT_VEG_PRODUCTS = [
  {
    id: 'fruit-prod-1',
    title: 'Shimla Apple (Red)',
    weight: '500 g',
    price: 120,
    originalPrice: 150,
    discount: '20% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-2',
    title: 'Coriander Leaves',
    weight: '1 Bunch',
    price: 15,
    originalPrice: 19,
    discount: '21% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-3',
    title: 'Robusta Banana (Baalehannu)',
    weight: '4 Pieces',
    price: 24,
    originalPrice: 30,
    discount: '20% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-4',
    title: 'Fresh Tomato (Hybrid)',
    weight: '500 g',
    price: 30,
    originalPrice: 45,
    discount: '33% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-5',
    title: 'Fresh Onion (Sourced Daily)',
    weight: '1 Kg',
    price: 40,
    originalPrice: 55,
    discount: '27% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1508747703725-719777637510?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-6',
    title: 'Crisp Capsicum (Green)',
    weight: '250 g',
    price: 25,
    originalPrice: 35,
    discount: '28% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1589244159943-460088ed5c92?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-7',
    title: 'Fresh Cauliflower',
    weight: '1 Piece',
    price: 35,
    originalPrice: 48,
    discount: '27% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1568584711271-6c929fb49b60?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-8',
    title: 'Sweet Golden Corn',
    weight: '2 Pieces',
    price: 28,
    originalPrice: 40,
    discount: '30% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1551754626-78724a734da7?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-9',
    title: 'Green Chilli (Spicy)',
    weight: '100 g',
    price: 18,
    originalPrice: 23,
    discount: '21% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-10',
    title: 'Fresh Potato (Jyoti)',
    weight: '1 Kg',
    price: 32,
    originalPrice: 45,
    discount: '28% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-11',
    title: 'Carrot (Ooty Orange)',
    weight: '500 g',
    price: 38,
    originalPrice: 50,
    discount: '24% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'fruit-prod-12',
    title: 'Fresh Spinach (Palak)',
    weight: '1 Bunch',
    price: 18,
    originalPrice: 25,
    discount: '28% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=400&auto=format&fit=crop&q=80',
  }
];

export const DRESSES_PRODUCTS = [
  {
    id: 'dress-prod-1',
    title: 'Casual Cotton Slim Shirt',
    weight: 'Size L',
    price: 499,
    originalPrice: 999,
    discount: '50% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-2',
    title: 'Designer Kanchipuram Silk Saree',
    weight: 'Free Size',
    price: 1299,
    originalPrice: 2499,
    discount: '48% OFF',
    deliveryTime: '20 MINS',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-3',
    title: 'Slim Fit Dark Denim Jeans',
    weight: 'Size 32',
    price: 799,
    originalPrice: 1599,
    discount: '50% OFF',
    deliveryTime: '12 MINS',
    image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-4',
    title: 'Printed Floral Summer Dress',
    weight: 'Size M',
    price: 649,
    originalPrice: 1299,
    discount: '50% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-5',
    title: 'Premium Organic Cotton Towel',
    weight: '1 Piece',
    price: 199,
    originalPrice: 399,
    discount: '50% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-6',
    title: "Men's Polo Neck T-Shirt",
    weight: 'Size L',
    price: 399,
    originalPrice: 799,
    discount: '50% OFF',
    deliveryTime: '12 MINS',
    image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-7',
    title: "Women's Cotton Ethnic Kurti",
    weight: 'Size M',
    price: 499,
    originalPrice: 999,
    discount: '50% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-8',
    title: 'Cozy Fleece Winter Hoodie',
    weight: 'Size L',
    price: 899,
    originalPrice: 1799,
    discount: '50% OFF',
    deliveryTime: '18 MINS',
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-9',
    title: 'Linen Summer Beach Shorts',
    weight: 'Size 34',
    price: 449,
    originalPrice: 899,
    discount: '50% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-10',
    title: 'Elegant Chiffon Scarf',
    weight: 'Free Size',
    price: 149,
    originalPrice: 299,
    discount: '50% OFF',
    deliveryTime: '10 MINS',
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-11',
    title: 'Formal Flat-Front Trouser',
    weight: 'Size 32',
    price: 699,
    originalPrice: 1399,
    discount: '50% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'dress-prod-12',
    title: 'Classic Checked Festive Kurta',
    weight: 'Size XL',
    price: 599,
    originalPrice: 1199,
    discount: '50% OFF',
    deliveryTime: '14 MINS',
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=400&auto=format&fit=crop&q=80',
  }
];

export const GROCERY_STAPLES_PRODUCTS = [
  {
    id: 'grocery-prod-1',
    title: 'Nandini Fresh Curd pouch',
    weight: '500 g',
    price: 28,
    originalPrice: 36,
    discount: '22% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-2',
    title: 'NOICE High Protein Farm Eggs',
    weight: '10 Pieces',
    price: 68,
    originalPrice: 106,
    discount: '36% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-3',
    title: 'Sunpure Refined Sunflower Oil',
    weight: '1 Ltr',
    price: 135,
    originalPrice: 169,
    discount: '20% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-4',
    title: 'Fortune Premium Chakki Atta',
    weight: '5 Kg',
    price: 220,
    originalPrice: 260,
    discount: '15% OFF',
    deliveryTime: '15 MINS',
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-5',
    title: 'Organic Whole Moong Dal',
    weight: '1 Kg',
    price: 110,
    originalPrice: 140,
    discount: '21% OFF',
    deliveryTime: '12 MINS',
    image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-6',
    title: 'Premium Dehradun Basmati Rice',
    weight: '1 Kg',
    price: 125,
    originalPrice: 160,
    discount: '21% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-7',
    title: 'Organic Turmeric Powder Spice',
    weight: '200 g',
    price: 45,
    originalPrice: 60,
    discount: '25% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-8',
    title: 'Tata Salt Lite (Low Sodium)',
    weight: '1 Kg',
    price: 22,
    originalPrice: 28,
    discount: '21% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-9',
    title: 'Direct Farm Pure Organic Honey',
    weight: '250 g',
    price: 98,
    originalPrice: 130,
    discount: '24% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-10',
    title: 'Nandini Pure Cow Ghee Jar',
    weight: '500 ml',
    price: 320,
    originalPrice: 350,
    discount: '8% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1589927986089-35812388d1f4?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-11',
    title: 'Britannia Marie Gold Biscuits',
    weight: '250 g',
    price: 28,
    originalPrice: 35,
    discount: '20% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'grocery-prod-12',
    title: 'Tata Tea Gold Leaf Premium Blend',
    weight: '250 g',
    price: 120,
    originalPrice: 140,
    discount: '14% OFF',
    deliveryTime: '11 MINS',
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&auto=format&fit=crop&q=80',
  }
];

interface VideoStoryCardProps {
  videoSource: any;
  title: string;
  icon: string;
  onPressShop: () => void;
  shopTextColor: string;
}

function N2UVideoStoryCard({ videoSource, title, icon, onPressShop, shopTextColor }: VideoStoryCardProps) {
  if (Platform.OS === 'web') {
    // Resolve required local asset to string URL on web
    const resolvedSrc = typeof videoSource === 'string' ? videoSource : (videoSource?.default || videoSource);

    return (
      <View style={styles.videoStoryCard}>
        <video
          src={resolvedSrc}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          loop
          muted
          autoPlay
          playsInline
        />
        {/* Title Overlay */}
        <View style={styles.videoTextOverlay}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
            <LucideIcon name={icon as any} size={13} color="#ffffff" />
            <Text style={styles.videoOverlayText} numberOfLines={1}>{title}</Text>
          </View>
          <TouchableOpacity 
            style={styles.shopNowBadgeBtn}
            onPress={onPressShop}
            activeOpacity={0.8}
          >
            <Text style={[styles.shopNowBadgeText, { color: shopTextColor }]}>Shop now</Text>
            <LucideIcon name="ChevronRight" size={9} color={shopTextColor} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // On Native (iOS/Android), render using expo-video player inside a sub-component
  return (
    <NativeVideoStoryCard 
      videoSource={videoSource}
      title={title}
      icon={icon}
      onPressShop={onPressShop}
      shopTextColor={shopTextColor}
    />
  );
}

function NativeVideoStoryCard({ videoSource, title, icon, onPressShop, shopTextColor }: VideoStoryCardProps) {
  const player = useVideoPlayer(videoSource, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  return (
    <View style={styles.videoStoryCard}>
      <VideoView 
        style={styles.storyVideoView} 
        player={player} 
        allowsFullscreen={false}
        allowsPictureInPicture={false}
        contentFit="cover"
        nativeControls={false}
      />
      {/* Title Overlay */}
      <View style={styles.videoTextOverlay}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
          <LucideIcon name={icon as any} size={13} color="#ffffff" />
          <Text style={styles.videoOverlayText} numberOfLines={1}>{title}</Text>
        </View>
        <TouchableOpacity 
          style={styles.shopNowBadgeBtn}
          onPress={onPressShop}
          activeOpacity={0.8}
        >
          <Text style={[styles.shopNowBadgeText, { color: shopTextColor }]}>Shop now</Text>
          <LucideIcon name="ChevronRight" size={9} color={shopTextColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function N2UHomeScreen({ navigation }: MainTabScreenProps<'N2UTab'>) {
  // Render a clean, premium "Coming Soon..." view directly on the page background (no card wrapper)
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center', padding: 24 }} edges={['top', 'left', 'right']}>
      <View style={{
        maxWidth: 400,
        width: '100%',
        alignItems: 'center',
      }}>
        {/* Soft slate circular icon container */}
        <View style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: '#f1f5f9',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 24,
        }}>
          <LucideIcon name="Package" size={34} color="#0f172a" />
        </View>

        <Text style={{ 
          fontSize: 26, 
          fontWeight: '800', 
          color: '#0f172a', 
          letterSpacing: -0.5, 
          marginBottom: 12, 
          textAlign: 'center',
          fontFamily: Platform.OS === 'web' ? 'Inter, system-ui, sans-serif' : undefined 
        }}>
          Coming Soon
        </Text>

        <Text style={{ 
          fontSize: 14, 
          color: '#475569', 
          textAlign: 'center', 
          lineHeight: 22, 
          marginBottom: 32,
          fontFamily: Platform.OS === 'web' ? 'Inter, system-ui, sans-serif' : undefined 
        }}>
          N2U delivery and retail service is currently under development. Stay tuned for premium shopping and door-to-door logistics!
        </Text>

        <TouchableOpacity
          onPress={() => navigation.navigate('HomeTab')}
          activeOpacity={0.85}
          style={{
            backgroundColor: '#0f172a',
            paddingVertical: 12,
            paddingHorizontal: 24,
            borderRadius: 30,
            alignItems: 'center',
          }}
        >
          <Text style={{ 
            color: '#ffffff', 
            fontSize: 13, 
            fontWeight: '600', 
            fontFamily: Platform.OS === 'web' ? 'Inter, system-ui, sans-serif' : undefined 
          }}>
            Back to Home
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );

  const { width } = useWindowDimensions();
  const { b2bSelectedTab, setB2bSelectedTab, cart, addToCart, updateCartQuantity } = useStore();
  const activeTab = b2bSelectedTab;
  const setActiveTab = setB2bSelectedTab;
  const [selectedElectronicsParent, setSelectedElectronicsParent] = useState<string | null>(null);

  // If user clicked a specific Electronics category card, route to 2nd page specific view!
  if (selectedElectronicsParent !== null) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }} edges={['top', 'left', 'right']}>
        <ElectronicsCategoryView
          selectedGrandparent={activeTab}
          onSelectGrandparent={(id) => {
            setActiveTab(id);
          }}
          initialParentId={selectedElectronicsParent}
          onBack={() => setSelectedElectronicsParent(null)}
          navigation={navigation}
        />
      </SafeAreaView>
    );
  }

  const currentTheme = CATEGORY_THEMES[activeTab] || CATEGORY_THEMES['all'];

  const handleCategoryPress = (subcat: SubCategoryItem) => {
    if (['b2b-electronics', 'b2b-groceries', 'b2b-textiles'].includes(activeTab)) {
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
        'Fresh Fruits & Vegetables': 'fruits-vegetables',
        'Fruits & Vegetables': 'fruits-vegetables',
        'Dairy & Eggs': 'dairy-bread-eggs',
        'Dairy, Bread & Eggs': 'dairy-bread-eggs',
        'Rice, Atta & Grains': 'staples-pulses',
        'Staples & Pulses': 'staples-pulses',
        'Snacks & Beverages': 'snacks-beverages',
        'Cooking Oils & Ghee': 'staples-pulses',
        'Spices & Masalas': 'staples-pulses',
        'Instant & Frozen Foods': 'packaged-foods',
        'Organic & Natural': 'fruits-vegetables',
        
        // Textiles mappings
        "Men's Wear": 'mens-wear',
        "Women's Wear": 'womens-wear',
        "Kids' Wear": 'kids-wear',
        'Home Furnishing': 'home-furnishing',
        'Premium Fabrics': 'fabrics-materials',
        'Wholesale Yarns': 'fabrics-materials',
        'Garment Manufacturing': 'fabrics-materials',
        'Sarees & Ethnic': 'womens-wear',
      };
      const parentId = parentIdMap[subcat.name] || (activeTab === 'b2b-groceries' ? 'fruits-vegetables' : (activeTab === 'b2b-textiles' ? 'mens-wear' : 'audio-essentials'));
      setSelectedElectronicsParent(parentId);
    } else {
      navigation.navigate('B2BTabs', { screen: 'B2BSearch', params: { category: subcat.name } });
    }
  };

  const handleViewAll = () => {
    navigation.navigate('N2UCategories', { categoryId: activeTab });
  };

  // Get active subcategories list
  let activeSubcategories: SubCategoryItem[] = [];
  if (activeTab === 'all') {
    activeSubcategories = Object.values(CATEGORY_SUBCATEGORIES).flat();
  } else {
    activeSubcategories = CATEGORY_SUBCATEGORIES[activeTab] || CATEGORY_SUBCATEGORIES['all'];
  }

  // Calculate card dimensions for 2nd image matching layout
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
    <SafeAreaView 
      style={[
        styles.container, 
        { backgroundColor: currentTheme.topBg },
        Platform.OS === 'web' && { paddingTop: 0, marginTop: 0 }
      ]} 
      edges={Platform.OS === 'web' ? ['left', 'right'] : ['top', 'left', 'right']}
    >
      {/* ── Top Dynamic Color Header Bar ── */}
      <View style={[styles.topHeaderBar, { backgroundColor: currentTheme.topBg, borderBottomColor: currentTheme.border }]}>


        {/* Horizontal Category Tabs */}
        <View style={styles.tabsWrapper}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.tabsContainer}
          >
            {b2bCategories.map((tab) => {
              const isActive = activeTab === tab.id;
              const tabTheme = CATEGORY_THEMES[tab.id] || CATEGORY_THEMES['all'];

              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.tabButton, isActive && styles.tabButtonActive]}
                  onPress={() => setActiveTab(tab.id)}
                  activeOpacity={0.8}
                >
                  <LucideIcon 
                    name={tab.icon} 
                    size={22} 
                    color={isActive ? tabTheme.activeColor : '#64748b'} 
                  />
                  <Text 
                    style={[
                      styles.tabText, 
                      isActive && { color: tabTheme.activeColor, fontWeight: 'normal' }
                    ]}
                    numberOfLines={1}
                  >
                    {tab.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* ── Main Subcategories Content Area (Rich product cards matching 2nd image) ── */}
      <View style={styles.mainContentArea}>
        {['b2b-electronics', 'b2b-groceries', 'b2b-textiles'].includes(activeTab) ? (
          <ScrollView 
            style={{ flex: 1 }} 
            showsVerticalScrollIndicator={false} 
            contentContainerStyle={[styles.scrollContent, { paddingHorizontal: containerPadding }]}
          >
            <View style={[styles.grid, { gap: cardGap }]}>
              {activeSubcategories.map((subcat) => (
                <TouchableOpacity 
                  key={subcat.id} 
                  style={[styles.productCard, { width: cardWidth }]}
                  onPress={() => handleCategoryPress(subcat)}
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
                      contentFit="contain" 
                    />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: 16 }}
          >
            {/* ── BANNERS SECTION ── */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.bannersScroll}
            >
              {BANNER_CATEGORIES.map((banner) => (
                <TouchableOpacity
                  key={banner.id}
                  style={[styles.bannerCard, { backgroundColor: banner.bg }]}
                  onPress={() => {
                    if (['b2b-electronics', 'b2b-groceries', 'b2b-textiles'].includes(banner.id)) {
                      setActiveTab(banner.id);
                    } else {
                      navigation.navigate('B2BTabs', { screen: 'B2BSearch', params: { category: banner.title } });
                    }
                  }}
                  activeOpacity={0.9}
                >
                  <View style={styles.bannerInfo}>
                    <View>
                      <Text style={styles.bannerTitle}>{banner.title}</Text>
                      <Text style={styles.bannerSubtitle}>{banner.subtitle}</Text>
                    </View>
                    <View style={[styles.shopNowBtn, { backgroundColor: banner.btnBg }]}>
                      <Text style={styles.shopNowText}>Shop now</Text>
                      <LucideIcon name="ChevronRight" size={12} color="#ffffff" />
                    </View>
                  </View>
                  <Image
                    source={{ uri: banner.image }}
                    style={styles.bannerImage}
                    contentFit="contain"
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* ── TRENDING NEAR YOU HEADER ── */}
            <View style={styles.trendingHeader}>
              <View style={styles.trendingHeaderLeft}>
                <Text style={styles.trendingTitleText}>Trending near you</Text>
                <View style={styles.discountBadge}>
                  <Text style={styles.discountBadgeText}>Upto 50% OFF</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch' })}>
                <Text style={styles.seeAllBtn}>See All</Text>
              </TouchableOpacity>
            </View>

            {/* ── TRENDING PRODUCTS ROW ── */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.trendingScroll}
            >
              {TRENDING_PRODUCTS.map((prod) => {
                const inCart = cart.some(x => x.id === prod.id);

                return (
                  <View key={prod.id} style={styles.trendingProductCard}>
                    {/* Delivery Time ETA Pill */}
                    <View style={styles.etaBadge}>
                      <Text style={styles.etaText}>{prod.deliveryTime}</Text>
                    </View>

                    {/* Image Container with Add Button Overlay */}
                    <View style={styles.productImageContainer}>
                      <Image
                        source={{ uri: prod.image }}
                        style={styles.trendingProdImage}
                        contentFit="contain"
                      />
                      {inCart ? (
                        <View style={{
                          position: 'absolute',
                          top: 0,
                          right: 0,
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: '#0284c7',
                          borderRadius: 8,
                          height: 28,
                          paddingHorizontal: 6,
                          gap: 8,
                          shadowColor: '#0284c7',
                          shadowOffset: { width: 0, height: 2 },
                          shadowOpacity: 0.1,
                          shadowRadius: 3,
                          elevation: 2,
                          zIndex: 10,
                        }}>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={() => {
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty - 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Minus" size={11} color="#ffffff" />
                          </TouchableOpacity>
                          <Text style={{
                            color: '#ffffff',
                            fontSize: 12,
                            fontWeight: 'bold',
                            fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
                            minWidth: 12,
                            textAlign: 'center',
                          }}>
                            {cart.find(x => x.id === prod.id)?.quantity || 1}
                          </Text>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={() => {
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty + 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Plus" size={11} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={styles.addButtonOverlay}
                          onPress={() => {
                            addToCart({
                              id: prod.id,
                              name: prod.title,
                              price: prod.price,
                              image: prod.image,
                              originalPrice: prod.originalPrice,
                              discount: prod.discount,
                              subtitle: prod.weight,
                              categoryId: 'b2b-groceries',
                            });
                            Alert.alert('Success', `${prod.title} added to cart!`);
                          }}
                          activeOpacity={0.7}
                        >
                          <LucideIcon name="Plus" size={16} color="#0284c7" />
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Title */}
                    <Text style={styles.trendingProductTitle} numberOfLines={2}>
                      {prod.title}
                    </Text>

                    {/* Weight */}
                    <Text style={styles.trendingProductWeight}>
                      {prod.weight}
                    </Text>

                    {/* Price Row */}
                    <View style={styles.trendingPriceRow}>
                      <Text style={styles.trendingPriceText}>₹{prod.price}</Text>
                      {prod.originalPrice > prod.price && (
                        <>
                          <Text style={styles.trendingOriginalPrice}>₹{prod.originalPrice}</Text>
                          <Text style={styles.trendingDiscountText}>{prod.discount}</Text>
                        </>
                      )}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            <View style={styles.videoStoriesRow}>
              {/* Video 1 Card: Fruits */}
              <N2UVideoStoryCard 
                videoSource={require('../../assets/n2u/Fresh_vegetables_in_wooden_crate_202608131202.mp4')}
                title="Fruits & Veg"
                icon="ShoppingBasket"
                onPressShop={() => setActiveTab('b2b-groceries')}
                shopTextColor="#854d0e"
              />

              {/* Right Card: Vegies Image */}
              <TouchableOpacity 
                style={[styles.videoStoryCard, { backgroundColor: 'transparent', borderWidth: 0, shadowColor: 'transparent', elevation: 0 }]}
                onPress={() => setActiveTab('b2b-groceries')}
                activeOpacity={0.95}
              >
                <Image 
                  source={require('../../assets/n2u/vegis.png')} 
                  style={StyleSheet.absoluteFillObject}
                  contentFit="cover"
                />
                
                {/* Left side text overlays in the transparent region of the image */}
                <View style={{ width: '55%', height: '100%', paddingLeft: 16, paddingRight: 4, justifyContent: 'center', zIndex: 2 }}>
                  <Text style={{ fontSize: 20, fontWeight: 'normal', color: '#0f172a', marginBottom: 6, letterSpacing: 0.5, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    FRESH VEGETABLES
                  </Text>
                  <Text style={{ fontSize: 13, color: '#475569', fontWeight: '600', lineHeight: 18, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    Direct from local farms.
                  </Text>
                  <Text style={{ fontSize: 13, color: '#475569', fontWeight: '600', lineHeight: 18, marginBottom: 14, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    Best wholesale rates.
                  </Text>
                  
                  <View style={{
                    backgroundColor: '#16a34a',
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: 16,
                    alignSelf: 'flex-start',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    shadowColor: '#16a34a',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.2,
                    shadowRadius: 4,
                    elevation: 1
                  }}>
                    <Text style={{ color: '#ffffff', fontSize: 10.5, fontWeight: 'normal', fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>Shop now</Text>
                    <LucideIcon name="ChevronRight" size={10} color="#ffffff" />
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            {/* ── ROW 1: FRUITS & VEGETABLES ── */}
            <View style={styles.trendingHeader}>
              <View style={styles.trendingHeaderLeft}>
                <Text style={styles.trendingTitleText}>Fresh Fruits & Vegetables</Text>
                <View style={[styles.discountBadge, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={[styles.discountBadgeText, { color: '#166534' }]}>Fresh Daily</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch' })}>
                <Text style={styles.seeAllBtn}>See All</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.trendingScroll}
            >
              {FRUIT_VEG_PRODUCTS.map((prod) => {
                const inCart = cart.some(x => x.id === prod.id);

                return (
                  <TouchableOpacity 
                    key={`fruit-veg-${prod.id}`} 
                    style={styles.essentialProductCard}
                    onPress={() => navigation.navigate('ProductDetail', { productId: prod.id })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.essentialCardTopRow}>
                      <View style={styles.etaBadge}>
                        <Text style={styles.etaText}>{prod.deliveryTime}</Text>
                      </View>
                      {inCart ? (
                        <View style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: '#0284c7',
                          borderRadius: 8,
                          height: 24,
                          paddingHorizontal: 4,
                          gap: 8,
                        }}>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty - 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Minus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                          <Text style={{
                            color: '#ffffff',
                            fontSize: 11,
                            fontWeight: 'bold',
                            fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
                            minWidth: 10,
                            textAlign: 'center',
                          }}>
                            {cart.find(x => x.id === prod.id)?.quantity || 1}
                          </Text>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty + 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Plus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={styles.essentialAddBtn}
                          onPress={(e) => {
                            e.stopPropagation();
                            addToCart({
                              id: prod.id,
                              name: prod.title,
                              price: prod.price,
                              image: prod.image,
                              originalPrice: prod.originalPrice,
                              discount: prod.discount,
                              subtitle: prod.weight,
                              categoryId: 'b2b-groceries',
                            });
                            Alert.alert('Success', `${prod.title} added to cart!`);
                          }}
                          activeOpacity={0.7}
                        >
                          <LucideIcon 
                            name="Plus" 
                            size={14} 
                            color="#0284c7" 
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                    <View style={styles.essentialImageContainer}>
                      <Image source={{ uri: prod.image }} style={styles.essentialProdImage} contentFit="contain" />
                    </View>
                    <Text style={styles.essentialProductTitle} numberOfLines={2}>{prod.title}</Text>
                    <Text style={styles.essentialProductWeight}>{prod.weight}</Text>
                    <View style={styles.essentialPriceRow}>
                      <Text style={styles.essentialPriceText}>₹{prod.price}</Text>
                      {prod.originalPrice > prod.price && (
                        <>
                          <Text style={styles.essentialOriginalPrice}>₹{prod.originalPrice}</Text>
                          <Text style={styles.essentialDiscountText}>{prod.discount}</Text>
                        </>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={[styles.videoStoriesRow, { marginTop: 24 }]}>
              {/* Video Card: Electronics */}
              <N2UVideoStoryCard 
                videoSource={require('../../assets/n2u/electronics.mp4')}
                title="Electronics"
                icon="Smartphone"
                onPressShop={() => setActiveTab('b2b-electronics')}
                shopTextColor="#6b21a8"
              />

              {/* Right Card: Electronics Image */}
              <TouchableOpacity 
                style={[styles.videoStoryCard, { backgroundColor: 'transparent', borderWidth: 0, shadowColor: 'transparent', elevation: 0 }]}
                onPress={() => setActiveTab('b2b-electronics')}
                activeOpacity={0.95}
              >
                <Image 
                  source={require('../../assets/n2u/electronics img.png')} 
                  style={StyleSheet.absoluteFillObject}
                  contentFit="cover"
                />
                
                {/* Left side text overlays in the transparent region of the image */}
                <View style={{ width: '55%', height: '100%', paddingLeft: 16, paddingRight: 4, justifyContent: 'center', zIndex: 2 }}>
                  <Text style={{ fontSize: 20, fontWeight: 'normal', color: '#0f172a', marginBottom: 6, letterSpacing: 0.5, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    TOP BRANDS
                  </Text>
                  <Text style={{ fontSize: 13, color: '#475569', fontWeight: '600', lineHeight: 18, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    Direct from makers.
                  </Text>
                  <Text style={{ fontSize: 13, color: '#475569', fontWeight: '600', lineHeight: 18, marginBottom: 14, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    Best wholesale rates.
                  </Text>
                  
                  <View style={{
                    backgroundColor: '#7c3aed',
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: 16,
                    alignSelf: 'flex-start',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    shadowColor: '#7c3aed',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.2,
                    shadowRadius: 4,
                    elevation: 1
                  }}>
                    <Text style={{ color: '#ffffff', fontSize: 10.5, fontWeight: 'normal', fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>Shop now</Text>
                    <LucideIcon name="ChevronRight" size={10} color="#ffffff" />
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            {/* ── ROW 2: ELECTRONICS BESTSELLERS ── */}
            <View style={[styles.trendingHeader, { marginTop: 24 }]}>
              <View style={styles.trendingHeaderLeft}>
                <Text style={styles.trendingTitleText}>Electronics Bestsellers</Text>
                <View style={[styles.discountBadge, { backgroundColor: '#F3E8FF' }]}>
                  <Text style={[styles.discountBadgeText, { color: '#6B21A8' }]}>Top Brands</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch' })}>
                <Text style={styles.seeAllBtn}>See All</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.trendingScroll}
            >
              {ELECTRONICS_PRODUCTS.map((prod) => {
                const inCart = cart.some(x => x.id === prod.id);

                return (
                  <TouchableOpacity 
                    key={`elec-${prod.id}`} 
                    style={styles.essentialProductCard}
                    onPress={() => navigation.navigate('ProductDetail', { productId: prod.id })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.essentialCardTopRow}>
                      <View style={styles.etaBadge}>
                        <Text style={styles.etaText}>{prod.deliveryTime}</Text>
                      </View>
                      {inCart ? (
                        <View style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: '#0284c7',
                          borderRadius: 8,
                          height: 24,
                          paddingHorizontal: 4,
                          gap: 8,
                        }}>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty - 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Minus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                          <Text style={{
                            color: '#ffffff',
                            fontSize: 11,
                            fontWeight: 'bold',
                            fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
                            minWidth: 10,
                            textAlign: 'center',
                          }}>
                            {cart.find(x => x.id === prod.id)?.quantity || 1}
                          </Text>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty + 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Plus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={styles.essentialAddBtn}
                          onPress={(e) => {
                            e.stopPropagation();
                            addToCart({
                              id: prod.id,
                              name: prod.title,
                              price: prod.price,
                              image: prod.image,
                              originalPrice: prod.originalPrice,
                              discount: prod.discount,
                              subtitle: prod.weight,
                              categoryId: 'b2b-electronics',
                            });
                            Alert.alert('Success', `${prod.title} added to cart!`);
                          }}
                          activeOpacity={0.7}
                        >
                          <LucideIcon 
                            name="Plus" 
                            size={14} 
                            color="#0284c7" 
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                    <View style={styles.essentialImageContainer}>
                      <Image source={{ uri: prod.image }} style={styles.essentialProdImage} contentFit="contain" />
                    </View>
                    <Text style={styles.essentialProductTitle} numberOfLines={2}>{prod.title}</Text>
                    <Text style={styles.essentialProductWeight}>{prod.weight}</Text>
                    <View style={styles.essentialPriceRow}>
                      <Text style={styles.essentialPriceText}>₹{prod.price}</Text>
                      {prod.originalPrice > prod.price && (
                        <>
                          <Text style={styles.essentialOriginalPrice}>₹{prod.originalPrice}</Text>
                          <Text style={styles.essentialDiscountText}>{prod.discount}</Text>
                        </>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={[styles.videoStoriesRow, { marginTop: 24 }]}>
              {/* Video Card: Clothes */}
              <N2UVideoStoryCard 
                videoSource={require('../../assets/n2u/clothes video.mp4')}
                title="Fashion"
                icon="Shirt"
                onPressShop={() => setActiveTab('b2b-textiles')}
                shopTextColor="#db2777"
              />

              {/* Right Card: Clothes Image */}
              <TouchableOpacity 
                style={[styles.videoStoryCard, { backgroundColor: 'transparent', borderWidth: 0, shadowColor: 'transparent', elevation: 0 }]}
                onPress={() => setActiveTab('b2b-textiles')}
                activeOpacity={0.95}
              >
                <Image 
                  source={require('../../assets/n2u/clothes.png')} 
                  style={StyleSheet.absoluteFillObject}
                  contentFit="cover"
                />
                
                {/* Left side text overlays in the transparent region of the image */}
                <View style={{ width: '55%', height: '100%', paddingLeft: 16, paddingRight: 4, justifyContent: 'center', zIndex: 2 }}>
                  <Text style={{ fontSize: 20, fontWeight: 'normal', color: '#0f172a', marginBottom: 6, letterSpacing: 0.5, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    PREMIUM WEAR
                  </Text>
                  <Text style={{ fontSize: 13, color: '#475569', fontWeight: '600', lineHeight: 18, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    Direct from weavers.
                  </Text>
                  <Text style={{ fontSize: 13, color: '#475569', fontWeight: '600', lineHeight: 18, marginBottom: 14, fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>
                    Best wholesale rates.
                  </Text>
                  
                  <View style={{
                    backgroundColor: '#db2777',
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: 16,
                    alignSelf: 'flex-start',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    shadowColor: '#db2777',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.2,
                    shadowRadius: 4,
                    elevation: 1
                  }}>
                    <Text style={{ color: '#ffffff', fontSize: 10.5, fontWeight: 'normal', fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif' }}>Shop now</Text>
                    <LucideIcon name="ChevronRight" size={10} color="#ffffff" />
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            {/* ── ROW 3: DRESSES & TEXTILES ── */}
            <View style={[styles.trendingHeader, { marginTop: 24 }]}>
              <View style={styles.trendingHeaderLeft}>
                <Text style={styles.trendingTitleText}>Dresses & Textiles</Text>
                <View style={[styles.discountBadge, { backgroundColor: '#FFE4E6' }]}>
                  <Text style={[styles.discountBadgeText, { color: '#9F1239' }]}>Weavers Special</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch' })}>
                <Text style={styles.seeAllBtn}>See All</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.trendingScroll}
            >
              {DRESSES_PRODUCTS.map((prod) => {
                const inCart = cart.some(x => x.id === prod.id);

                return (
                  <TouchableOpacity 
                    key={`dress-${prod.id}`} 
                    style={styles.essentialProductCard}
                    onPress={() => navigation.navigate('ProductDetail', { productId: prod.id })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.essentialCardTopRow}>
                      <View style={styles.etaBadge}>
                        <Text style={styles.etaText}>{prod.deliveryTime}</Text>
                      </View>
                      {inCart ? (
                        <View style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: '#0284c7',
                          borderRadius: 8,
                          height: 24,
                          paddingHorizontal: 4,
                          gap: 8,
                        }}>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty - 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Minus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                          <Text style={{
                            color: '#ffffff',
                            fontSize: 11,
                            fontWeight: 'bold',
                            fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
                            minWidth: 10,
                            textAlign: 'center',
                          }}>
                            {cart.find(x => x.id === prod.id)?.quantity || 1}
                          </Text>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty + 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Plus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={styles.essentialAddBtn}
                          onPress={(e) => {
                            e.stopPropagation();
                            addToCart({
                              id: prod.id,
                              name: prod.title,
                              price: prod.price,
                              image: prod.image,
                              originalPrice: prod.originalPrice,
                              discount: prod.discount,
                              subtitle: prod.weight,
                              categoryId: 'b2b-textiles',
                            });
                            Alert.alert('Success', `${prod.title} added to cart!`);
                          }}
                          activeOpacity={0.7}
                        >
                          <LucideIcon 
                            name="Plus" 
                            size={14} 
                            color="#0284c7" 
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                    <View style={styles.essentialImageContainer}>
                      <Image source={{ uri: prod.image }} style={styles.essentialProdImage} contentFit="contain" />
                    </View>
                    <Text style={styles.essentialProductTitle} numberOfLines={2}>{prod.title}</Text>
                    <Text style={styles.essentialProductWeight}>{prod.weight}</Text>
                    <View style={styles.essentialPriceRow}>
                      <Text style={styles.essentialPriceText}>₹{prod.price}</Text>
                      {prod.originalPrice > prod.price && (
                        <>
                          <Text style={styles.essentialOriginalPrice}>₹{prod.originalPrice}</Text>
                          <Text style={styles.essentialDiscountText}>{prod.discount}</Text>
                        </>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {/* ── ROW 4: GROCERY STAPLES ── */}
            <View style={[styles.trendingHeader, { marginTop: 24 }]}>
              <View style={styles.trendingHeaderLeft}>
                <Text style={styles.trendingTitleText}>Grocery Staples</Text>
                <View style={[styles.discountBadge, { backgroundColor: '#FEF9C3' }]}>
                  <Text style={[styles.discountBadgeText, { color: '#854D0E' }]}>Super Saver</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch' })}>
                <Text style={styles.seeAllBtn}>See All</Text>
              </TouchableOpacity>
            </View>







            {/* ── ROW 4: GROCERY STAPLES ── */}
            <View style={[styles.trendingHeader, { marginTop: 24 }]}>
              <View style={styles.trendingHeaderLeft}>
                <Text style={styles.trendingTitleText}>Grocery Staples</Text>
                <View style={[styles.discountBadge, { backgroundColor: '#FEF9C3' }]}>
                  <Text style={[styles.discountBadgeText, { color: '#854D0E' }]}>Super Saver</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch' })}>
                <Text style={styles.seeAllBtn}>See All</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.trendingScroll, { paddingBottom: 40 }]}
            >
              {GROCERY_STAPLES_PRODUCTS.map((prod) => {
                const inCart = cart.some(x => x.id === prod.id);

                return (
                  <TouchableOpacity 
                    key={`groc-staple-${prod.id}`} 
                    style={styles.essentialProductCard}
                    onPress={() => navigation.navigate('ProductDetail', { productId: prod.id })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.essentialCardTopRow}>
                      <View style={styles.etaBadge}>
                        <Text style={styles.etaText}>{prod.deliveryTime}</Text>
                      </View>
                      {inCart ? (
                        <View style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: '#0284c7',
                          borderRadius: 8,
                          height: 24,
                          paddingHorizontal: 4,
                          gap: 8,
                        }}>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty - 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Minus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                          <Text style={{
                            color: '#ffffff',
                            fontSize: 11,
                            fontWeight: 'bold',
                            fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
                            minWidth: 10,
                            textAlign: 'center',
                          }}>
                            {cart.find(x => x.id === prod.id)?.quantity || 1}
                          </Text>
                          <TouchableOpacity
                            style={{ padding: 2 }}
                            onPress={(e) => {
                              e.stopPropagation();
                              const cartItem = cart.find(x => x.id === prod.id);
                              const currentQty = cartItem?.quantity || 1;
                              updateCartQuantity(prod.id, currentQty + 1);
                            }}
                            activeOpacity={0.7}
                          >
                            <LucideIcon name="Plus" size={10} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={styles.essentialAddBtn}
                          onPress={(e) => {
                            e.stopPropagation();
                            addToCart({
                              id: prod.id,
                              name: prod.title,
                              price: prod.price,
                              image: prod.image,
                              originalPrice: prod.originalPrice,
                              discount: prod.discount,
                              subtitle: prod.weight,
                              categoryId: 'b2b-groceries',
                            });
                            Alert.alert('Success', `${prod.title} added to cart!`);
                          }}
                          activeOpacity={0.7}
                        >
                          <LucideIcon 
                            name="Plus" 
                            size={14} 
                            color="#0284c7" 
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                    <View style={styles.essentialImageContainer}>
                      <Image source={{ uri: prod.image }} style={styles.essentialProdImage} contentFit="contain" />
                    </View>
                    <Text style={styles.essentialProductTitle} numberOfLines={2}>{prod.title}</Text>
                    <Text style={styles.essentialProductWeight}>{prod.weight}</Text>
                    <View style={styles.essentialPriceRow}>
                      <Text style={styles.essentialPriceText}>₹{prod.price}</Text>
                      {prod.originalPrice > prod.price && (
                        <>
                          <Text style={styles.essentialOriginalPrice}>₹{prod.originalPrice}</Text>
                          <Text style={styles.essentialDiscountText}>{prod.discount}</Text>
                        </>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </ScrollView>
        )}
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
    paddingTop: Platform.OS === 'web' ? 8 : 16,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  topHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
    maxWidth: 1400,
    width: '100%',
    alignSelf: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#0f172a',
    letterSpacing: -0.3,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: 'normal',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  tabsWrapper: {
    height: Platform.OS === 'web' ? 64 : 72,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    alignItems: Platform.OS === 'web' ? 'center' : 'flex-end',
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
    fontWeight: 'normal',
    color: '#64748b',
    marginTop: 5,
    textAlign: 'center',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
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
  scrollContent: {
    paddingTop: 20,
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
    backgroundColor: 'transparent',
    borderWidth: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 150,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  productTitle: {
    fontSize: 13,
    fontWeight: 'normal',
    color: '#0f172a',
    textAlign: 'center',
    paddingTop: 12,
    paddingHorizontal: 8,
    lineHeight: 17,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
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
    borderRadius: 12,
  },
  productOfferText: {
    fontSize: 12,
    fontWeight: 'normal',
    color: '#0f172a',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
    textAlign: 'center',
    marginBottom: 12,
  },
  bannersScroll: {
    paddingLeft: 16,
    paddingRight: 16,
    paddingBottom: 24,
    gap: 16,
  },
  bannerCard: {
    width: 260,
    height: 190,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  bannerInfo: {
    flex: 1.2,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#0f172a',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  bannerSubtitle: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
    lineHeight: 16,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  shopNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
  },
  shopNowText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'normal',
    marginRight: 4,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  bannerImage: {
    width: 100,
    height: 110,
    position: 'absolute',
    right: -10,
    bottom: -10,
    zIndex: 1,
  },
  trendingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 16,
  },
  trendingHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trendingTitleText: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#0f172a',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  discountBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  discountBadgeText: {
    color: '#15803d',
    fontSize: 10,
    fontWeight: 'normal',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  seeAllBtn: {
    fontSize: 13,
    color: '#0284c7',
    fontWeight: 'normal',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  trendingScroll: {
    paddingLeft: 16,
    paddingRight: 16,
    paddingBottom: 40,
    gap: 14,
  },
  trendingProductCard: {
    width: 160,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    position: 'relative',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  etaBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 8,
  },
  etaText: {
    fontSize: 9,
    fontWeight: 'normal',
    color: '#334155',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  productImageContainer: {
    height: 100,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  trendingProdImage: {
    width: '80%',
    height: '100%',
  },
  addButtonOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0284c7',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
    zIndex: 10,
  },
  trendingProductTitle: {
    fontSize: 12,
    fontWeight: 'normal',
    color: '#1e293b',
    height: 34,
    lineHeight: 17,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  trendingProductWeight: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 2,
    marginBottom: 6,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  trendingPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  trendingPriceText: {
    fontSize: 13,
    fontWeight: 'normal',
    color: '#0f172a',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  trendingOriginalPrice: {
    fontSize: 10,
    color: '#94a3b8',
    textDecorationLine: 'line-through',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  trendingDiscountText: {
    fontSize: 9.5,
    fontWeight: 'normal',
    color: '#16a34a',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  // N2U Big Promo Cards Layout
  promoCardsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 16,
    justifyContent: 'space-between',
    width: '100%',
  },
  promoBigCard: {
    flex: 1,
    minWidth: 320,
    borderRadius: 24,
    padding: 20,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    minHeight: 240,
    justifyContent: 'space-between',
  },
  promoCardTitlePink: {
    fontSize: 12,
    fontWeight: 'normal',
    color: '#DB2777',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 12,
    zIndex: 2,
  },
  pinkBoxesRow: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 8,
    zIndex: 2,
  },
  pinkInnerBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    shadowColor: '#DB2777',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  pinkBoxTextBold: {
    fontSize: 11,
    fontWeight: 'normal',
    color: '#BE185D',
    textAlign: 'center',
  },
  promoChecksRowPink: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  promoCheckItemPink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  checkTextPink: {
    fontSize: 10.5,
    fontWeight: 'normal',
    color: '#BE185D',
  },
  tcFootnotePink: {
    fontSize: 8.5,
    color: '#DB2777',
    marginTop: 8,
    opacity: 0.8,
    zIndex: 2,
  },
  // Card 2: Groceries
  promoCardTitleGold: {
    fontSize: 12,
    fontWeight: 'normal',
    color: '#A16207',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 12,
    zIndex: 2,
  },
  goldBoxesRow: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 8,
    zIndex: 2,
  },
  goldInnerBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#FEF08A',
    shadowColor: '#CA8A04',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  goldBoxTextBold: {
    fontSize: 11,
    fontWeight: 'normal',
    color: '#854D0E',
    textAlign: 'center',
  },
  promoChecksRowGold: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  promoCheckItemGold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  checkTextGold: {
    fontSize: 10.5,
    fontWeight: 'normal',
    color: '#854D0E',
  },
  tcFootnoteGold: {
    fontSize: 8.5,
    color: '#A16207',
    marginTop: 8,
    opacity: 0.8,
    zIndex: 2,
  },
  // Daily Essentials Card Styles
  essentialProductCard: {
    width: 145,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 10,
    marginRight: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    justifyContent: 'space-between',
  },
  essentialCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    width: '100%',
  },
  essentialAddBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.2,
    borderColor: '#0284c7',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  essentialAddBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  essentialImageContainer: {
    height: 80,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  essentialProdImage: {
    width: '80%',
    height: '100%',
  },
  essentialProductTitle: {
    fontSize: 12,
    fontWeight: 'normal',
    color: '#1e293b',
    height: 34,
    lineHeight: 17,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  essentialProductWeight: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 2,
    marginBottom: 6,
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  essentialPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  essentialPriceText: {
    fontSize: 13,
    fontWeight: 'normal',
    color: '#0f172a',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  essentialOriginalPrice: {
    fontSize: 10,
    color: '#94a3b8',
    textDecorationLine: 'line-through',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  essentialDiscountText: {
    fontSize: 9.5,
    fontWeight: 'normal',
    color: '#16a34a',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  // N2U Video Stories Styles
  videoStoriesRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 20,
    width: '100%',
  },
  videoStoryCard: {
    flex: 1,
    height: 240,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    position: 'relative',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  storyVideoView: {
    width: '100%',
    height: '100%',
  },
  videoTextOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  videoOverlayText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'normal',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
  shopNowBadgeBtn: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  shopNowBadgeText: {
    fontSize: 10.5,
    fontWeight: 'normal',
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif'
  },
});


