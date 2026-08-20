import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  Modal,
} from 'react-native';
import { Image } from 'expo-image';
import { LucideIcon } from './LucideIcon';
import { useStore } from '../store/useStore';
import { MiniCartDrawer } from './MiniCartDrawer';
import { SavedItemsDrawer } from './SavedItemsDrawer';
import { BuyAgainDrawer } from './BuyAgainDrawer';


const CATEGORY_STICKERS: Record<string, string> = {
  // Left Sidebar / Grandparents
  'all': 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=200&auto=format&fit=crop&q=80',
  'b2b-electronics': 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=200&auto=format&fit=crop&q=80',
  'b2b-groceries': 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&auto=format&fit=crop&q=80',
  'b2b-textiles': 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=200&auto=format&fit=crop&q=80',

  // Electronics Subcategories (Parents)
  'audio-essentials': 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200&auto=format&fit=crop&q=80',
  'home-appliances': 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=200&auto=format&fit=crop&q=80',
  'grooming-wellness': 'https://images.unsplash.com/photo-1621607512022-6aecc4fed814?w=200&auto=format&fit=crop&q=80',
  'kitchen-appliances': 'https://images.unsplash.com/photo-1556909172-54557c7e4fb7?w=200&auto=format&fit=crop&q=80',
  'computer-accessories': 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=200&auto=format&fit=crop&q=80',
  'smart-wearables': 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200&auto=format&fit=crop&q=80',
  'batteries-power': 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=200&auto=format&fit=crop&q=80',
  'more-categories': 'https://images.unsplash.com/photo-1555664424-778a1e5e1b48?w=200&auto=format&fit=crop&q=80',

  // Groceries Subcategories (Parents)
  'fruits-vegetables': 'https://images.unsplash.com/photo-1610348725531-843dff563e2c?w=200&auto=format&fit=crop&q=80',
  'dairy-bread-eggs': 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=200&auto=format&fit=crop&q=80',
  'staples-pulses': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=200&auto=format&fit=crop&q=80',
  'snacks-beverages': 'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=200&auto=format&fit=crop&q=80',
  'packaged-foods': 'https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?w=200&auto=format&fit=crop&q=80',
  'personal-care': 'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?w=200&auto=format&fit=crop&q=80',
  'household-essentials': 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?w=200&auto=format&fit=crop&q=80',

  // Textiles Subcategories (Parents)
  'mens-wear': 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=200&auto=format&fit=crop&q=80',
  'womens-wear': 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=200&auto=format&fit=crop&q=80',
  'kids-wear': 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=200&auto=format&fit=crop&q=80',
  'home-furnishing': 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=200&auto=format&fit=crop&q=80',
  'fabrics-materials': 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=200&auto=format&fit=crop&q=80',
  'accessories-footwear': 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=200&auto=format&fit=crop&q=80',

  // Audio Essentials Child Categories (Sub-subcategories)
  'earbuds': 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=200&auto=format&fit=crop&q=80',
  'wired-earphones': 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=200&auto=format&fit=crop&q=80',
  'headphones': 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200&auto=format&fit=crop&q=80',
  'neckbands': 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=200&auto=format&fit=crop&q=80',
  'speakers-soundbars': 'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=200&auto=format&fit=crop&q=80',
  'microphones': 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=200&auto=format&fit=crop&q=80',
  'audio-accessories': 'https://images.unsplash.com/photo-1519183071298-a2962a681fc7?w=200&auto=format&fit=crop&q=80',
  'more-types': 'https://images.unsplash.com/photo-1555664424-778a1e5e1b48?w=200&auto=format&fit=crop&q=80',

  // Fruits & Vegetables Child Categories
  'fresh-fruits': 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=200&auto=format&fit=crop&q=80',
  'fresh-vegetables': 'https://images.unsplash.com/photo-1597362925123-77861d3fbac7?w=200&auto=format&fit=crop&q=80',
  'organic-produce': 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=200&auto=format&fit=crop&q=80',
  'herbs-seasoning': 'https://images.unsplash.com/photo-1466637574441-749b8f19452f?w=200&auto=format&fit=crop&q=80',

  // Dairy & Eggs Child Categories
  'milk': 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=200&auto=format&fit=crop&q=80',
  'butter-cheese': 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=200&auto=format&fit=crop&q=80',
  'breads': 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=200&auto=format&fit=crop&q=80',
  'eggs': 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=200&auto=format&fit=crop&q=80',
  'paneer-tofu': 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=200&auto=format&fit=crop&q=80',

  // Staples & Pulses Child Categories
  'atta-flours': 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=200&auto=format&fit=crop&q=80',
  'rice-grains': 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6a2?w=200&auto=format&fit=crop&q=80',
  'pulses-dals': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=200&auto=format&fit=crop&q=80',
  'edible-oils': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=200&auto=format&fit=crop&q=80',
  'salt-sugar-spices': 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=200&auto=format&fit=crop&q=80',

  // Snacks & Beverages Child Categories
  'chips-crisps': 'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=200&auto=format&fit=crop&q=80',
  'biscuits-cookies': 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=200&auto=format&fit=crop&q=80',
  'cold-drinks-juices': 'https://images.unsplash.com/photo-1437418747212-8d9709afab22?w=200&auto=format&fit=crop&q=80',
  'tea-coffee': 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=200&auto=format&fit=crop&q=80',

  // Packaged Foods Child Categories
  'noodles-pasta': 'https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?w=200&auto=format&fit=crop&q=80',
  'sauces-spreads': 'https://images.unsplash.com/photo-1472476443507-c7a5948772fc?w=200&auto=format&fit=crop&q=80',
  'breakfast-cereals': 'https://images.unsplash.com/photo-1517673400267-0251440c45dc?w=200&auto=format&fit=crop&q=80',
  'ready-to-eat': 'https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?w=200&auto=format&fit=crop&q=80',

  // Personal Care Child Categories
  'soaps-bodywash': 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=200&auto=format&fit=crop&q=80',
  'hair-care': 'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=200&auto=format&fit=crop&q=80',
  'oral-care': 'https://images.unsplash.com/photo-1559591937-7cf665cf9fb0?w=200&auto=format&fit=crop&q=80',
  'skincare': 'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?w=200&auto=format&fit=crop&q=80',

  // Household Essentials Child Categories
  'detergents': 'https://images.unsplash.com/photo-1558618047-3c8c76ca0d5c?w=200&auto=format&fit=crop&q=80',
  'garbage-bags': 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=200&auto=format&fit=crop&q=80',
  'kitchen-towels': 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&auto=format&fit=crop&q=80',
  'pooja-needs': 'https://images.unsplash.com/photo-1592659762303-90081d34b277?w=200&auto=format&fit=crop&q=80',

  // Home Appliances Child Categories
  'ceiling-fans': 'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?w=200&auto=format&fit=crop&q=80',
  'vacuum-cleaners': 'https://images.unsplash.com/photo-1558317374-067fb5f30001?w=200&auto=format&fit=crop&q=80',
  'air-conditioners': 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=200&auto=format&fit=crop&q=80',
  'washing-machines': 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?w=200&auto=format&fit=crop&q=80',
  'refrigerators': 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=200&auto=format&fit=crop&q=80',
  'air-purifiers': 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=200&auto=format&fit=crop&q=80',

  // Grooming & Wellness Child Categories
  'hair-dryers': 'https://images.unsplash.com/photo-1522338140262-f46f5913618a?w=200&auto=format&fit=crop&q=80',
  'trimmers': 'https://images.unsplash.com/photo-1621607512022-6aecc4fed814?w=200&auto=format&fit=crop&q=80',
  'hair-straighteners': 'https://images.unsplash.com/photo-1522338140262-f46f5913618a?w=200&auto=format&fit=crop&q=80',
  'massagers': 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=200&auto=format&fit=crop&q=80',
  'electric-toothbrushes': 'https://images.unsplash.com/photo-1559591937-7cf665cf9fb0?w=200&auto=format&fit=crop&q=80',

  // Kitchen Appliances Child Categories
  'air-fryers': 'https://images.unsplash.com/photo-1556909172-54557c7e4fb7?w=200&auto=format&fit=crop&q=80',
  'induction-cooktops': 'https://images.unsplash.com/photo-1556909172-54557c7e4fb7?w=200&auto=format&fit=crop&q=80',
  'mixer-grinders': 'https://images.unsplash.com/photo-1575318634028-6a0cfcb60c59?w=200&auto=format&fit=crop&q=80',
  'electric-kettles': 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=200&auto=format&fit=crop&q=80',
  'microwave-ovens': 'https://images.unsplash.com/photo-1556909172-54557c7e4fb7?w=200&auto=format&fit=crop&q=80',

  // Computer Accessories Child Categories
  'keyboards': 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=200&auto=format&fit=crop&q=80',
  'mice': 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=200&auto=format&fit=crop&q=80',
  'monitors': 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=200&auto=format&fit=crop&q=80',
  'webcams': 'https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?w=200&auto=format&fit=crop&q=80',
  'hard-drives': 'https://images.unsplash.com/photo-1531492746076-161ca9bcad58?w=200&auto=format&fit=crop&q=80',
  'usb-hubs': 'https://images.unsplash.com/photo-1600267165477-6d4cc741b379?w=200&auto=format&fit=crop&q=80',

  // Smart Wearables Child Categories
  'smartwatches': 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200&auto=format&fit=crop&q=80',
  'fitness-bands': 'https://images.unsplash.com/photo-1575311373937-040b8e1fd5b6?w=200&auto=format&fit=crop&q=80',
  'smart-rings': 'https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=200&auto=format&fit=crop&q=80',
  'wearable-chargers': 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=200&auto=format&fit=crop&q=80',

  // Batteries & Power Child Categories
  'power-banks': 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=200&auto=format&fit=crop&q=80',
  'extension-cables': 'https://images.unsplash.com/photo-1600267165477-6d4cc741b379?w=200&auto=format&fit=crop&q=80',
  'fast-chargers': 'https://images.unsplash.com/photo-1583863788434-e62bd5e8b6f7?w=200&auto=format&fit=crop&q=80',
  'surge-protectors': 'https://images.unsplash.com/photo-1600267165477-6d4cc741b379?w=200&auto=format&fit=crop&q=80',

  // More Categories Child Categories
  'gadgets-all': 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=200&auto=format&fit=crop&q=80',
  'smart-home': 'https://images.unsplash.com/photo-1558002038-1055907df827?w=200&auto=format&fit=crop&q=80',
  'security-cams': 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?w=200&auto=format&fit=crop&q=80',

  // Textiles - Men's Wear Child Categories
  'mens-tshirts': 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=200&auto=format&fit=crop&q=80',
  'mens-shirts': 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=200&auto=format&fit=crop&q=80',
  'mens-jeans': 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=200&auto=format&fit=crop&q=80',
  'mens-ethnic': 'https://images.unsplash.com/photo-1583391733956-6c78276477e2?w=200&auto=format&fit=crop&q=80',
  'mens-activewear': 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=200&auto=format&fit=crop&q=80',

  // Textiles - Women's Wear Child Categories
  'womens-kurtas': 'https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5?w=200&auto=format&fit=crop&q=80',
  'womens-tops': 'https://images.unsplash.com/photo-1548549557-dbe9155db23b?w=200&auto=format&fit=crop&q=80',
  'womens-jeans': 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=200&auto=format&fit=crop&q=80',
  'womens-sarees': 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=200&auto=format&fit=crop&q=80',
  'womens-western': 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=200&auto=format&fit=crop&q=80',

  // Textiles - Kids' Wear Child Categories
  'boys-clothing': 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=200&auto=format&fit=crop&q=80',
  'girls-clothing': 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?w=200&auto=format&fit=crop&q=80',
  'infants': 'https://images.unsplash.com/photo-1522771930-78848d9293e8?w=200&auto=format&fit=crop&q=80',

  // Textiles - Home Furnishing Child Categories
  'bedsheets': 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=200&auto=format&fit=crop&q=80',
  'curtains': 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&auto=format&fit=crop&q=80',
  'towels': 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=200&auto=format&fit=crop&q=80',
  'pillows-covers': 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=200&auto=format&fit=crop&q=80',

  // Textiles - Fabrics & Materials Child Categories
  'cotton-fabric': 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=200&auto=format&fit=crop&q=80',
  'silk-material': 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=200&auto=format&fit=crop&q=80',
  'synthetic-blend': 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=200&auto=format&fit=crop&q=80',

  // Textiles - Footwear & Accessories Child Categories
  'shoes-sneakers': 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=200&auto=format&fit=crop&q=80',
  'sandals-slippers': 'https://images.unsplash.com/photo-1603808033192-082d6919d3e1?w=200&auto=format&fit=crop&q=80',
  'socks': 'https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?w=200&auto=format&fit=crop&q=80',
  'belts-wallets': 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=200&auto=format&fit=crop&q=80',
};
interface Props {
  selectedGrandparent: string;
  onSelectGrandparent: (id: string) => void;
  navigation: any;
  initialParentId?: string;
  onBack?: () => void;
}

// Grandparent categories list (for left sidebar)
const GRANDPARENTS = [
  { id: 'all', name: 'All', icon: 'LayoutGrid' },
  { id: 'b2b-electronics', name: 'Electronics', icon: 'Monitor' },
  { id: 'b2b-groceries', name: 'Groceries', icon: 'ShoppingBasket' },
  { id: 'b2b-textiles', name: 'Textiles', icon: 'Shirt' },
];

const SIDEBAR_THEMES: Record<string, { bg: string; activeColor: string }> = {
  'all':             { bg: '#E0F2FE', activeColor: '#0284c7' }, // Light blue / Blue
  'b2b-electronics': { bg: '#EAF8EF', activeColor: '#16A34A' }, // Light green / Green
  'b2b-groceries':   { bg: '#F5F3FF', activeColor: '#7C3AED' }, // Light yellow / Orange-brown
  'b2b-textiles':    { bg: '#FCE7F3', activeColor: '#DB2777' }, // Light pink / Pink
};

const GRANDPARENT_PARENTS: Record<string, Array<{ id: string; name: string; icon: string }>> = {
  'b2b-electronics': [
    { id: 'audio-essentials', name: 'Audio essentials', icon: 'Headphones' },
    { id: 'home-appliances', name: 'Home appliances', icon: 'Tv' },
    { id: 'grooming-wellness', name: 'Grooming & wellness', icon: 'Wind' },
    { id: 'kitchen-appliances', name: 'Kitchen appliances', icon: 'Utensils' },
    { id: 'computer-accessories', name: 'Computer accessories', icon: 'Keyboard' },
    { id: 'smart-wearables', name: 'Smart wearables', icon: 'Watch' },
    { id: 'batteries-power', name: 'Batteries & power', icon: 'BatteryCharging' },
    { id: 'more-categories', name: 'More categories', icon: 'LayoutGrid' },
  ],
  'b2b-groceries': [
    { id: 'fruits-vegetables', name: 'Fruits & Vegetables', icon: 'Apple' },
    { id: 'dairy-bread-eggs', name: 'Dairy & Eggs', icon: 'Milk' },
    { id: 'staples-pulses', name: 'Staples & Pulses', icon: 'Wheat' },
    { id: 'snacks-beverages', name: 'Snacks & Beverages', icon: 'Cookie' },
    { id: 'packaged-foods', name: 'Packaged Foods', icon: 'Package' },
    { id: 'personal-care', name: 'Personal Care', icon: 'Sparkles' },
    { id: 'household-essentials', name: 'Household Essentials', icon: 'Home' },
  ],
  'b2b-textiles': [
    { id: 'mens-wear', name: "Men's Wear", icon: 'User' },
    { id: 'womens-wear', name: "Women's Wear", icon: 'User2' },
    { id: 'kids-wear', name: "Kids' Wear", icon: 'Smile' },
    { id: 'home-furnishing', name: 'Home Furnishing', icon: 'Bed' },
    { id: 'fabrics-materials', name: 'Fabrics & Materials', icon: 'Scissors' },
    { id: 'accessories-footwear', name: 'Footwear & Acc.', icon: 'Footprints' },
  ],
  'all': [
    { id: 'audio-essentials', name: 'Audio essentials', icon: 'Headphones' },
    { id: 'fruits-vegetables', name: 'Fruits & Vegetables', icon: 'Apple' },
    { id: 'mens-wear', name: "Men's Wear", icon: 'User' },
    { id: 'dairy-bread-eggs', name: 'Dairy & Eggs', icon: 'Milk' },
    { id: 'womens-wear', name: "Women's Wear", icon: 'User2' },
    { id: 'kitchen-appliances', name: 'Kitchen appliances', icon: 'Utensils' },
  ]
};

// Per-Parent Child Types Mapping
const PARENT_CHILD_TYPES: Record<string, Array<{ id: string; name: string; icon: string }>> = {
  'audio-essentials': [
    { id: 'earbuds', name: 'Earbuds', icon: 'Headphones' },
    { id: 'wired-earphones', name: 'Wired Earphones', icon: 'Cable' },
    { id: 'headphones', name: 'Headphones', icon: 'Headphones' },
    { id: 'neckbands', name: 'Neckbands', icon: 'Activity' },
    { id: 'speakers-soundbars', name: 'Speakers & Soundbars', icon: 'Speaker' },
    { id: 'microphones', name: 'Microphones', icon: 'Mic' },
    { id: 'audio-accessories', name: 'Audio Accessories', icon: 'Sliders' },
    { id: 'more-types', name: 'More', icon: 'LayoutGrid' },
  ],
  'home-appliances': [
    { id: 'ceiling-fans', name: 'Ceiling Fans', icon: 'Fan' },
    { id: 'vacuum-cleaners', name: 'Vacuum Cleaners', icon: 'Wind' },
    { id: 'air-conditioners', name: 'Air Conditioners', icon: 'Snowflake' },
    { id: 'washing-machines', name: 'Washing Machines', icon: 'RefreshCw' },
    { id: 'refrigerators', name: 'Refrigerators', icon: 'Box' },
    { id: 'air-purifiers', name: 'Air Purifiers', icon: 'ShieldCheck' },
  ],
  'grooming-wellness': [
    { id: 'hair-dryers', name: 'Hair Dryers', icon: 'Wind' },
    { id: 'trimmers', name: 'Trimmers', icon: 'Scissors' },
    { id: 'hair-straighteners', name: 'Hair Straighteners', icon: 'Zap' },
    { id: 'massagers', name: 'Massagers', icon: 'Activity' },
    { id: 'electric-toothbrushes', name: 'Electric Toothbrushes', icon: 'Sparkles' },
  ],
  'kitchen-appliances': [
    { id: 'air-fryers', name: 'Air Fryers', icon: 'Flame' },
    { id: 'induction-cooktops', name: 'Induction Cooktops', icon: 'Zap' },
    { id: 'mixer-grinders', name: 'Mixer Grinders', icon: 'RefreshCw' },
    { id: 'electric-kettles', name: 'Electric Kettles', icon: 'Droplet' },
    { id: 'microwave-ovens', name: 'Microwave Ovens', icon: 'Tv' },
  ],
  'computer-accessories': [
    { id: 'keyboards', name: 'Keyboards', icon: 'Keyboard' },
    { id: 'mice', name: 'Mice', icon: 'MousePointer' },
    { id: 'monitors', name: 'Monitors', icon: 'Monitor' },
    { id: 'webcams', name: 'Webcams', icon: 'Camera' },
    { id: 'hard-drives', name: 'Hard Drives', icon: 'HardDrive' },
    { id: 'usb-hubs', name: 'USB Hubs', icon: 'Cpu' },
  ],
  'smart-wearables': [
    { id: 'smartwatches', name: 'Smartwatches', icon: 'Watch' },
    { id: 'fitness-bands', name: 'Fitness Bands', icon: 'Activity' },
    { id: 'smart-rings', name: 'Smart Rings', icon: 'Circle' },
    { id: 'wearable-chargers', name: 'Wearable Chargers', icon: 'Zap' },
  ],
  'batteries-power': [
    { id: 'power-banks', name: 'Power Banks', icon: 'BatteryCharging' },
    { id: 'extension-cables', name: 'Extension Cables', icon: 'Cable' },
    { id: 'fast-chargers', name: 'Fast Chargers', icon: 'Zap' },
    { id: 'surge-protectors', name: 'Surge Protectors', icon: 'ShieldCheck' },
  ],
  'more-categories': [
    { id: 'gadgets-all', name: 'All Gadgets', icon: 'LayoutGrid' },
    { id: 'smart-home', name: 'Smart Home', icon: 'Home' },
    { id: 'security-cams', name: 'Security Cams', icon: 'Camera' },
  ],
  // Groceries Child Types
  'fruits-vegetables': [
    { id: 'fresh-fruits', name: 'Fresh Fruits', icon: 'Apple' },
    { id: 'fresh-vegetables', name: 'Fresh Vegetables', icon: 'Leaf' },
    { id: 'organic-produce', name: 'Organic Produce', icon: 'ShieldCheck' },
    { id: 'herbs-seasoning', name: 'Herbs & Seasoning', icon: 'Flower' },
  ],
  'dairy-bread-eggs': [
    { id: 'milk', name: 'Milk', icon: 'Milk' },
    { id: 'butter-cheese', name: 'Butter & Cheese', icon: 'Box' },
    { id: 'breads', name: 'Breads & Buns', icon: 'Wheat' },
    { id: 'eggs', name: 'Eggs', icon: 'Circle' },
    { id: 'paneer-tofu', name: 'Paneer & Tofu', icon: 'Flame' },
  ],
  'staples-pulses': [
    { id: 'atta-flours', name: 'Atta & Flours', icon: 'Wheat' },
    { id: 'rice-grains', name: 'Rice & Grains', icon: 'Wheat' },
    { id: 'pulses-dals', name: 'Pulses & Dals', icon: 'Wheat' },
    { id: 'edible-oils', name: 'Edible Oils', icon: 'Droplet' },
    { id: 'salt-sugar-spices', name: 'Salt, Sugar & Spices', icon: 'Flame' },
  ],
  'snacks-beverages': [
    { id: 'chips-crisps', name: 'Chips & Crisps', icon: 'Cookie' },
    { id: 'biscuits-cookies', name: 'Biscuits & Cookies', icon: 'Cookie' },
    { id: 'cold-drinks-juices', name: 'Soft Drinks & Juices', icon: 'CupSoap' },
    { id: 'tea-coffee', name: 'Tea & Coffee', icon: 'CupSoap' },
  ],
  'packaged-foods': [
    { id: 'noodles-pasta', name: 'Noodles & Pasta', icon: 'Package' },
    { id: 'sauces-spreads', name: 'Sauces & Spreads', icon: 'Droplet' },
    { id: 'breakfast-cereals', name: 'Breakfast Cereals', icon: 'Wheat' },
    { id: 'ready-to-eat', name: 'Ready to Eat', icon: 'Package' },
  ],
  'personal-care': [
    { id: 'soaps-bodywash', name: 'Soaps & Body Wash', icon: 'Sparkles' },
    { id: 'hair-care', name: 'Hair Care', icon: 'Wind' },
    { id: 'oral-care', name: 'Oral Care', icon: 'Sparkles' },
    { id: 'skincare', name: 'Skin Care', icon: 'Smile' },
  ],
  'household-essentials': [
    { id: 'detergents', name: 'Detergents & Cleaners', icon: 'Droplet' },
    { id: 'garbage-bags', name: 'Garbage Bags', icon: 'Package' },
    { id: 'kitchen-towels', name: 'Kitchen Towels', icon: 'Paperclip' },
    { id: 'pooja-needs', name: 'Pooja Needs', icon: 'Flame' },
  ],
  // Textiles Child Types
  'mens-wear': [
    { id: 'mens-tshirts', name: 'T-Shirts & Polos', icon: 'Shirt' },
    { id: 'mens-shirts', name: 'Shirts', icon: 'Shirt' },
    { id: 'mens-jeans', name: 'Jeans & Trousers', icon: 'Scissors' },
    { id: 'mens-ethnic', name: 'Ethnic Wear', icon: 'Sparkles' },
    { id: 'mens-activewear', name: 'Activewear', icon: 'Activity' },
  ],
  'womens-wear': [
    { id: 'womens-kurtas', name: 'Kurtas & Suits', icon: 'Sparkles' },
    { id: 'womens-tops', name: 'Tops & Tees', icon: 'Shirt' },
    { id: 'womens-jeans', name: 'Jeans & Jeggings', icon: 'Scissors' },
    { id: 'womens-sarees', name: 'Sarees', icon: 'Sparkles' },
    { id: 'womens-western', name: 'Western Wear', icon: 'Shirt' },
  ],
  'kids-wear': [
    { id: 'boys-clothing', name: 'Boys Clothing', icon: 'Smile' },
    { id: 'girls-clothing', name: 'Girls Clothing', icon: 'Smile' },
    { id: 'infants', name: 'Infants & Toddlers', icon: 'Heart' },
  ],
  'home-furnishing': [
    { id: 'bedsheets', name: 'Bedsheets', icon: 'Bed' },
    { id: 'curtains', name: 'Curtains', icon: 'Bed' },
    { id: 'towels', name: 'Towels & Bath Mats', icon: 'Bed' },
    { id: 'pillows-covers', name: 'Pillows & Covers', icon: 'Bed' },
  ],
  'fabrics-materials': [
    { id: 'cotton-fabric', name: 'Cotton Fabrics', icon: 'Scissors' },
    { id: 'silk-material', name: 'Silk & Brocades', icon: 'Sparkles' },
    { id: 'synthetic-blend', name: 'Synthetic & Blends', icon: 'Scissors' },
  ],
  'accessories-footwear': [
    { id: 'shoes-sneakers', name: 'Shoes & Sneakers', icon: 'Footprints' },
    { id: 'sandals-slippers', name: 'Sandals & Slippers', icon: 'Footprints' },
    { id: 'socks', name: 'Socks', icon: 'Shirt' },
    { id: 'belts-wallets', name: 'Belts & Wallets', icon: 'Box' },
  ]
};

// Brands Mapping for Each Parent
const PARENT_BRANDS: Record<string, string[]> = {
  'audio-essentials': ['All', 'boAt', 'OnePlus', 'Realme', 'Noise', 'Boult', 'Sony', 'JBL', 'Zebronics', 'pTron', 'Mivi'],
  'home-appliances': ['All', 'Philips', 'Atomberg', 'Dyson', 'LG', 'Samsung', 'Havells', 'Bajaj', 'Orient', 'Crompton'],
  'grooming-wellness': ['All', 'Philips', 'VEGA', 'Nova', 'Agard', 'Panasonic', 'Lifelong', 'Beurer'],
  'kitchen-appliances': ['All', 'Philips', 'Prestige', 'Pigeon', 'Bajaj', 'Wonderchef', 'Morphy Richards', 'Borosil'],
  'computer-accessories': ['All', 'Logitech', 'HP', 'Dell', 'Lenovo', 'Zebronics', 'Portronics', 'Asus'],
  'smart-wearables': ['All', 'Apple', 'Samsung', 'Noise', 'boAt', 'Fire-Boltt', 'Amazfit', 'Fastrack'],
  'batteries-power': ['All', 'Anker', 'Ambrane', 'Mi', 'Portronics', 'Duracell', 'SYSKA', 'Belkin'],
  'more-categories': ['All', 'Xiaomi', 'TP-Link', 'Realme', 'Amazon', 'Google'],
  // Groceries Brands
  'fruits-vegetables': ['All', 'Fresho', 'Organic India', 'Safe Harvest', 'Zespri'],
  'dairy-bread-eggs': ['All', 'Amul', 'Mother Dairy', 'Nandini', 'Milkbasket', 'Britannia', 'Harvest Gold'],
  'staples-pulses': ['All', 'Aashirvaad', 'Tata Sampann', 'Fortune', 'Dawat', 'Catch', 'Everest'],
  'snacks-beverages': ['All', 'Lay\'s', 'Kurkure', 'Haldiram\'s', 'Cadbury', 'Coca-Cola', 'Pepsi', 'Nescafe', 'Tata Tea'],
  'packaged-foods': ['All', 'Maggi', 'Yippee', 'Kissan', 'Knorr', 'Kellogg\'s', 'MTR'],
  'personal-care': ['All', 'Dettol', 'Dove', 'Colgate', 'Pepsodent', 'Himalaya', 'Nivea', 'L\'Oreal'],
  'household-essentials': ['All', 'Surf Excel', 'Ariel', 'Vim', 'Lizol', 'Harpic', 'Colin'],
  // Textiles Brands
  'mens-wear': ['All', 'Levi\'s', 'Peter England', 'US Polo', 'Tommy Hilfiger', 'Puma', 'Adidas', 'Manyavar'],
  'womens-wear': ['All', 'Biba', 'W', 'Aurelia', 'Zara', 'H&M', 'Allen Solly', 'Fabindia'],
  'kids-wear': ['All', 'Gini & Jony', 'Lilliput', 'US Polo Kids', 'Mothercare', 'FirstCry'],
  'home-furnishing': ['All', 'Bombay Dyeing', 'Spaces', 'Portico New York', 'D\'Decor', 'Welspun'],
  'fabrics-materials': ['All', 'Raymond', 'Siyaram\'s', 'Linen Club', 'Arvind'],
  'accessories-footwear': ['All', 'Bata', 'Nike', 'Adidas', 'Puma', 'Red Tape', 'Woodland', 'Wildcraft'],
};

export interface ProductItem {
  id: string;
  parentId: string;
  typeId: string;
  brand: string;
  title: string;
  subtitle: string;
  rating: number;
  reviews: string;
  price: number;
  originalPrice: number;
  discount: string;
  image: string;
  badge?: string;
  badgeType?: 'bestseller' | 'discount';
  weight?: string;
  deliveryTime?: string;
}

export const PRODUCTS_DATABASE: ProductItem[] = [
  // Audio Essentials Products
  {
    id: 'earbuds-1',
    parentId: 'audio-essentials',
    typeId: 'earbuds',
    brand: 'boAt',
    title: 'Airdopes 141 Pro',
    subtitle: 'TWS Earbuds',
    rating: 4.4,
    reviews: '12.6K',
    price: 999,
    originalPrice: 2990,
    discount: '67% OFF',
    image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=500&auto=format&fit=crop&q=80',
    badge: 'BESTSELLER',
    badgeType: 'bestseller',
  },
  {
    id: 'earbuds-2',
    parentId: 'audio-essentials',
    typeId: 'earbuds',
    brand: 'OnePlus',
    title: 'Nord Buds 2',
    subtitle: 'TWS Earbuds',
    rating: 4.3,
    reviews: '8.4K',
    price: 1499,
    originalPrice: 1999,
    discount: '25% OFF',
    image: 'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=500&auto=format&fit=crop&q=80',
    badge: '25% OFF',
    badgeType: 'discount',
  },
  {
    id: 'earbuds-3',
    parentId: 'audio-essentials',
    typeId: 'earbuds',
    brand: 'Realme',
    title: 'Buds T300',
    subtitle: 'TWS Earbuds',
    rating: 4.2,
    reviews: '5.2K',
    price: 1299,
    originalPrice: 2499,
    discount: '48% OFF',
    image: 'https://images.unsplash.com/photo-1572536147248-ac59a8abfa4b?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'earbuds-4',
    parentId: 'audio-essentials',
    typeId: 'earbuds',
    brand: 'Noise',
    title: 'Buds VS104',
    subtitle: 'TWS Earbuds',
    rating: 4.2,
    reviews: '7.1K',
    price: 899,
    originalPrice: 1799,
    discount: '50% OFF',
    image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'earbuds-5',
    parentId: 'audio-essentials',
    typeId: 'earbuds',
    brand: 'Boult',
    title: 'Z40 Ultra',
    subtitle: 'TWS Earbuds',
    rating: 4.4,
    reviews: '3.6K',
    price: 1099,
    originalPrice: 2499,
    discount: '56% OFF',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'earbuds-6',
    parentId: 'audio-essentials',
    typeId: 'earbuds',
    brand: 'pTron',
    title: 'Bassbuds Duo',
    subtitle: 'TWS Earbuds',
    rating: 4.1,
    reviews: '2.8K',
    price: 699,
    originalPrice: 1299,
    discount: '46% OFF',
    image: 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'earbuds-7',
    parentId: 'audio-essentials',
    typeId: 'earbuds',
    brand: 'Sony',
    title: 'WF-C500 True Wireless',
    subtitle: 'TWS Earbuds',
    rating: 4.6,
    reviews: '14.2K',
    price: 4490,
    originalPrice: 8990,
    discount: '50% OFF',
    image: 'https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=500&auto=format&fit=crop&q=80',
    badge: 'BESTSELLER',
    badgeType: 'bestseller',
  },

  // Home Appliances Products
  {
    id: 'home-1',
    parentId: 'home-appliances',
    typeId: 'ceiling-fans',
    brand: 'Atomberg',
    title: 'Renesa 1200mm BLDC Fan',
    subtitle: 'Smart Energy Saving Fan',
    rating: 4.6,
    reviews: '22.1K',
    price: 3699,
    originalPrice: 5250,
    discount: '30% OFF',
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500&auto=format&fit=crop&q=80',
    badge: 'TOP BRAND',
    badgeType: 'bestseller',
  },
  {
    id: 'home-2',
    parentId: 'home-appliances',
    typeId: 'vacuum-cleaners',
    brand: 'Dyson',
    title: 'V12 Detect Slim Cordless',
    subtitle: 'Vacuum Cleaner',
    rating: 4.8,
    reviews: '4.5K',
    price: 49900,
    originalPrice: 55900,
    discount: '11% OFF',
    image: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'home-3',
    parentId: 'home-appliances',
    typeId: 'air-conditioners',
    brand: 'LG',
    title: '1.5 Ton 5 Star AI Dual Inverter AC',
    subtitle: 'Split AC',
    rating: 4.5,
    reviews: '18.3K',
    price: 37490,
    originalPrice: 68990,
    discount: '45% OFF',
    image: 'https://images.unsplash.com/photo-1613665813446-82a78c468a1d?w=500&auto=format&fit=crop&q=80',
    badge: '45% OFF',
    badgeType: 'discount',
  },

  // Grooming & Wellness Products
  {
    id: 'groom-1',
    parentId: 'grooming-wellness',
    typeId: 'hair-dryers',
    brand: 'Philips',
    title: 'BHD308/10 1600W Dryer',
    subtitle: 'ThermoProtect Hair Dryer',
    rating: 4.4,
    reviews: '15.9K',
    price: 1399,
    originalPrice: 1995,
    discount: '30% OFF',
    image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
    badge: 'BESTSELLER',
    badgeType: 'bestseller',
  },
  {
    id: 'groom-2',
    parentId: 'grooming-wellness',
    typeId: 'trimmers',
    brand: 'Philips',
    title: 'BT3211/15 Beard Trimmer',
    subtitle: 'Lift & Trim System',
    rating: 4.5,
    reviews: '38.4K',
    price: 1299,
    originalPrice: 1595,
    discount: '18% OFF',
    image: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  },

  // Kitchen Appliances Products
  {
    id: 'kitch-1',
    parentId: 'kitchen-appliances',
    typeId: 'air-fryers',
    brand: 'Philips',
    title: 'HD9200/90 Digital Air Fryer',
    subtitle: 'Rapid Air Technology',
    rating: 4.6,
    reviews: '29.2K',
    price: 5499,
    originalPrice: 9995,
    discount: '45% OFF',
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=500&auto=format&fit=crop&q=80',
    badge: 'BESTSELLER',
    badgeType: 'bestseller',
  },
  {
    id: 'kitch-2',
    parentId: 'kitchen-appliances',
    typeId: 'induction-cooktops',
    brand: 'Prestige',
    title: 'PIC 20 2000W Induction',
    subtitle: 'Push Button Cooktop',
    rating: 4.3,
    reviews: '42.1K',
    price: 1899,
    originalPrice: 3495,
    discount: '46% OFF',
    image: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=500&auto=format&fit=crop&q=80',
  },

  // Computer Accessories Products
  {
    id: 'comp-1',
    parentId: 'computer-accessories',
    typeId: 'keyboards',
    brand: 'Logitech',
    title: 'MK215 Wireless Keyboard & Mouse Combo',
    subtitle: '2.4 GHz Wireless',
    rating: 4.4,
    reviews: '55.6K',
    price: 1399,
    originalPrice: 1645,
    discount: '15% OFF',
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'comp-2',
    parentId: 'computer-accessories',
    typeId: 'monitors',
    brand: 'Dell',
    title: 'S2421HN 24-inch Full HD Monitor',
    subtitle: 'IPS Panel 75Hz',
    rating: 4.6,
    reviews: '12.8K',
    price: 10499,
    originalPrice: 17000,
    discount: '38% OFF',
    image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop&q=80',
  },

  // Smart Wearables Products
  {
    id: 'wear-1',
    parentId: 'smart-wearables',
    typeId: 'smartwatches',
    brand: 'Noise',
    title: 'ColorFit Pulse 2 Max',
    subtitle: '1.85" Display Smartwatch',
    rating: 4.2,
    reviews: '62.4K',
    price: 1199,
    originalPrice: 5999,
    discount: '80% OFF',
    image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=500&auto=format&fit=crop&q=80',
    badge: '80% OFF',
    badgeType: 'discount',
  },

  // ── GROCERIES PRODUCTS ──
  // Fruits & Vegetables
  {
    id: 'groc-fruit-1',
    parentId: 'fruits-vegetables',
    typeId: 'fresh-fruits',
    brand: 'Fresho',
    title: 'Royal Gala Apple',
    subtitle: 'Fresh & sweet apples, 1 kg',
    rating: 4.5,
    reviews: '1.2K',
    price: 179,
    originalPrice: 220,
    discount: '18% OFF',
    image: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500&auto=format&fit=crop&q=80',
    badge: 'FRESH',
    badgeType: 'bestseller',
  },
  {
    id: 'groc-fruit-2',
    parentId: 'fruits-vegetables',
    typeId: 'fresh-fruits',
    brand: 'Fresho',
    title: 'Alphonso Mangoes',
    subtitle: 'Sweet mangoes, 1 dozen',
    rating: 4.8,
    reviews: '4.5K',
    price: 599,
    originalPrice: 799,
    discount: '25% OFF',
    image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=500&auto=format&fit=crop&q=80',
    badge: 'SEASONAL',
    badgeType: 'bestseller',
  },
  {
    id: 'groc-fruit-3',
    parentId: 'fruits-vegetables',
    typeId: 'fresh-fruits',
    brand: 'Fresho',
    title: 'Cavendish Bananas',
    subtitle: 'Sweet yellow bananas, 6 pcs',
    rating: 4.4,
    reviews: '9.2K',
    price: 39,
    originalPrice: 49,
    discount: '20% OFF',
    image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'groc-veg-1',
    parentId: 'fruits-vegetables',
    typeId: 'fresh-vegetables',
    brand: 'Fresho',
    title: 'Potato / Aloo',
    subtitle: 'Farm fresh potatoes, 1 kg',
    rating: 4.3,
    reviews: '18.4K',
    price: 29,
    originalPrice: 38,
    discount: '23% OFF',
    image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'groc-veg-2',
    parentId: 'fruits-vegetables',
    typeId: 'fresh-vegetables',
    brand: 'Fresho',
    title: 'Hybrid Tomato',
    subtitle: 'Fresh red tomatoes, 500g',
    rating: 4.2,
    reviews: '8.4K',
    price: 24,
    originalPrice: 35,
    discount: '31% OFF',
    image: 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'groc-veg-3',
    parentId: 'fruits-vegetables',
    typeId: 'fresh-vegetables',
    brand: 'Fresho',
    title: 'Red Onion / Pyaz',
    subtitle: 'Premium local onions, 1 kg',
    rating: 4.4,
    reviews: '22.1K',
    price: 35,
    originalPrice: 45,
    discount: '22% OFF',
    image: 'https://images.unsplash.com/photo-1618512496248-a07fe83766e4?w=500&auto=format&fit=crop&q=80',
  },
  // Dairy, Bread & Eggs
  {
    id: 'groc-dairy-1',
    parentId: 'dairy-bread-eggs',
    typeId: 'milk',
    brand: 'Amul',
    title: 'Taaza Toned Milk',
    subtitle: 'Homogenized milk, 1L',
    rating: 4.6,
    reviews: '45K',
    price: 56,
    originalPrice: 56,
    discount: '0% OFF',
    image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'groc-dairy-2',
    parentId: 'dairy-bread-eggs',
    typeId: 'butter-cheese',
    brand: 'Amul',
    title: 'Salted Butter',
    subtitle: 'Delicious table butter, 500g',
    rating: 4.8,
    reviews: '12K',
    price: 275,
    originalPrice: 275,
    discount: '0% OFF',
    image: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'groc-dairy-3',
    parentId: 'dairy-bread-eggs',
    typeId: 'breads',
    brand: 'Britannia',
    title: '100% Whole Wheat Bread',
    subtitle: 'Soft wheat bread, 400g',
    rating: 4.4,
    reviews: '5.5K',
    price: 50,
    originalPrice: 55,
    discount: '9% OFF',
    image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'groc-dairy-4',
    parentId: 'dairy-bread-eggs',
    typeId: 'eggs',
    brand: 'Milkbasket',
    title: 'Farm Fresh White Eggs',
    subtitle: 'Cleaned farm eggs, 6 pcs',
    rating: 4.5,
    reviews: '3.2K',
    price: 42,
    originalPrice: 48,
    discount: '12% OFF',
    image: 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=500&auto=format&fit=crop&q=80',
  },
  // Staples & Pulses
  {
    id: 'groc-staple-1',
    parentId: 'staples-pulses',
    typeId: 'atta-flours',
    brand: 'Aashirvaad',
    title: 'Chakki Fresh Atta',
    subtitle: '100% whole wheat flour, 5 kg',
    rating: 4.7,
    reviews: '18.2K',
    price: 250,
    originalPrice: 290,
    discount: '13% OFF',
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=80',
    badge: 'BESTSELLER',
    badgeType: 'bestseller',
  },
  {
    id: 'groc-staple-2',
    parentId: 'staples-pulses',
    typeId: 'rice-grains',
    brand: 'Fortune',
    title: 'Super Basmati Rice',
    subtitle: 'Long grain basmati rice, 5 kg',
    rating: 4.5,
    reviews: '11.4K',
    price: 620,
    originalPrice: 750,
    discount: '17% OFF',
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'groc-staple-3',
    parentId: 'staples-pulses',
    typeId: 'pulses-dals',
    brand: 'Tata Sampann',
    title: 'Toor Dal',
    subtitle: 'Unpolished toor dal, 1 kg',
    rating: 4.6,
    reviews: '9.6K',
    price: 180,
    originalPrice: 210,
    discount: '14% OFF',
    image: 'https://images.unsplash.com/photo-1547058886-d2411e74f26b?w=500&auto=format&fit=crop&q=80',
  },

  // ── TEXTILES PRODUCTS ──
  // Men's Wear
  {
    id: 'text-men-1',
    parentId: 'mens-wear',
    typeId: 'mens-tshirts',
    brand: "Levi's",
    title: 'Classic Graphic Tee',
    subtitle: 'Cotton crew neck t-shirt',
    rating: 4.3,
    reviews: '2.5K',
    price: 799,
    originalPrice: 1499,
    discount: '46% OFF',
    image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=80',
    badge: 'TRENDING',
    badgeType: 'bestseller',
  },
  {
    id: 'text-men-2',
    parentId: 'mens-wear',
    typeId: 'mens-tshirts',
    brand: 'US Polo',
    title: 'Solid Cotton Polo',
    subtitle: 'Pique cotton polo shirt',
    rating: 4.4,
    reviews: '1.8K',
    price: 1199,
    originalPrice: 1999,
    discount: '40% OFF',
    image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'text-men-3',
    parentId: 'mens-wear',
    typeId: 'mens-shirts',
    brand: 'Peter England',
    title: 'Formal Plain Shirt',
    subtitle: 'Slim fit formal cotton shirt',
    rating: 4.2,
    reviews: '980',
    price: 999,
    originalPrice: 1799,
    discount: '44% OFF',
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'text-men-4',
    parentId: 'mens-wear',
    typeId: 'mens-jeans',
    brand: "Levi's",
    title: '511 Slim Fit Jeans',
    subtitle: 'Stretchable slim fit jeans',
    rating: 4.5,
    reviews: '4.2K',
    price: 2199,
    originalPrice: 3999,
    discount: '45% OFF',
    image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=500&auto=format&fit=crop&q=80',
    badge: 'BESTSELLER',
    badgeType: 'bestseller',
  },
  // Women's Wear
  {
    id: 'text-women-1',
    parentId: 'womens-wear',
    typeId: 'womens-kurtas',
    brand: 'Biba',
    title: 'Printed A-Line Kurta',
    subtitle: 'Cotton traditional kurta',
    rating: 4.4,
    reviews: '3.1K',
    price: 1499,
    originalPrice: 2499,
    discount: '40% OFF',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'text-women-2',
    parentId: 'womens-wear',
    typeId: 'womens-western',
    brand: 'Zara',
    title: 'Floral Print Dress',
    subtitle: 'Lightweight summer dress',
    rating: 4.3,
    reviews: '750',
    price: 2999,
    originalPrice: 4999,
    discount: '40% OFF',
    image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=500&auto=format&fit=crop&q=80',
  },
  // Home Furnishing
  {
    id: 'text-furn-1',
    parentId: 'home-furnishing',
    typeId: 'bedsheets',
    brand: 'Bombay Dyeing',
    title: 'Double Cotton Bedsheet',
    subtitle: 'Floral pattern with 2 pillow covers',
    rating: 4.5,
    reviews: '2.1K',
    price: 1299,
    originalPrice: 1999,
    discount: '35% OFF',
    image: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=500&auto=format&fit=crop&q=80',
  },
];

export function ElectronicsCategoryView({
  selectedGrandparent,
  onSelectGrandparent,
  navigation,
  initialParentId = 'audio-essentials',
  onBack,
}: Props) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 800;
  const { cart, addToCart, updateCartQuantity, savedItems, toggleSavedItem } = useStore();
  const scrollRef = useRef<any>(null);
  const [activeParent, setActiveParent] = useState(initialParentId || 'audio-essentials');
  const [activeType, setActiveType] = useState('earbuds');
  const [selectedBrands, setSelectedBrands] = useState<string[]>(['All']);

  const handleBrandToggle = (brand: string) => {
    setSelectedBrands(prev => {
      if (brand === 'All') {
        return ['All'];
      }
      if (prev.includes(brand)) {
        const next = prev.filter(x => x !== brand);
        return next.length === 0 ? ['All'] : next;
      } else {
        const next = prev.filter(x => x !== 'All');
        return [...next, brand];
      }
    });
  };
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [relevanceOpen, setRelevanceOpen] = useState(true);
  const [priceOpen, setPriceOpen] = useState(true);
  const [brandOpen, setBrandOpen] = useState(true);
  const [ratingOpen, setRatingOpen] = useState(true);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [selectedPriceRange, setSelectedPriceRange] = useState<string | null>(null);
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const [selectedDiscount, setSelectedDiscount] = useState<string | null>(null);

  // Infinite scroll state
  const [visibleCount, setVisibleCount] = useState(8);
  const [suggestedCount, setSuggestedCount] = useState(8);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [sortBy, setSortBy] = useState('Relevance');
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [isFilterVisible, setIsFilterVisible] = useState(false);

  const currentTheme = SIDEBAR_THEMES[selectedGrandparent] || SIDEBAR_THEMES['all'];
  const activeColor = currentTheme.activeColor;
  const activeBg = currentTheme.bg;

  const currentParents = GRANDPARENT_PARENTS[selectedGrandparent] || GRANDPARENT_PARENTS['b2b-electronics'];

  React.useEffect(() => {
    // Reset active parent and child categories when switching sidebar categories
    const parentExists = currentParents.some(p => p.id === activeParent);
    if (!parentExists && currentParents.length > 0) {
      const defaultParentId = currentParents[0].id;
      setActiveParent(defaultParentId);
      const newTypes = PARENT_CHILD_TYPES[defaultParentId] || [];
      if (newTypes.length > 0) {
        setActiveType(newTypes[0].id);
      } else {
        setActiveType('');
      }
      setSelectedBrands(['All']);
    }
  }, [selectedGrandparent, currentParents]);

  const activeParentObj = currentParents.find(p => p.id === activeParent) || currentParents[0];
  const currentChildTypes = PARENT_CHILD_TYPES[activeParent] || [];
  const currentBrands = PARENT_BRANDS[activeParent] || ['All'];

  // Handle Parent Category Switch ON THE SAME PAGE
  const handleParentSelect = (parentId: string) => {
    setActiveParent(parentId);
    const newTypes = PARENT_CHILD_TYPES[parentId] || [];
    if (newTypes.length > 0) {
      setActiveType(newTypes[0].id);
    } else {
      setActiveType('');
    }
    setSelectedBrands(['All']);
    setVisibleCount(8);
    setSuggestedCount(8);
    // Scroll to top
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 50);
  };

  const activeTypeObj = currentChildTypes.find(t => t.id === activeType) || currentChildTypes[0] || { id: 'all', name: 'All', icon: 'LayoutGrid' };

  // Filter products dynamically on the SAME page
  const filteredProducts = PRODUCTS_DATABASE.filter(prod => {
    const parentMatches = prod.parentId === activeParent;
    
    // 1. Brand Filter
    const brandMatches = selectedBrands.includes('All') || selectedBrands.length === 0 || selectedBrands.some(b => b.toLowerCase() === prod.brand.toLowerCase());
    
    // 2. Price Filter
    let priceMatches = true;
    if (selectedPriceRange) {
      const price = prod.price;
      if (selectedPriceRange === 'under500') priceMatches = price < 500;
      else if (selectedPriceRange === '500-1000') priceMatches = price >= 500 && price <= 1000;
      else if (selectedPriceRange === '1000-5000') priceMatches = price >= 1000 && price <= 5000;
      else if (selectedPriceRange === '5000-10000') priceMatches = price >= 5000 && price <= 10000;
      else if (selectedPriceRange === 'above10000') priceMatches = price > 10000;
    }
    
    // 3. Rating Filter
    let ratingMatches = true;
    if (selectedRating) {
      ratingMatches = prod.rating >= selectedRating;
    }
    
    // 4. Discount Filter
    let discountMatches = true;
    if (selectedDiscount) {
      const discPercent = parseInt(prod.discount) || 0;
      discountMatches = discPercent >= parseInt(selectedDiscount);
    }
    
    return parentMatches && brandMatches && priceMatches && ratingMatches && discountMatches;
  });

  // Sort products based on sortBy selection
  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === 'Price - Low to High') {
      return a.price - b.price;
    }
    if (sortBy === 'Price - High to Low') {
      return b.price - a.price;
    }
    if (sortBy === 'Rupee Saving - High to Low') {
      const saveA = a.originalPrice - a.price;
      const saveB = b.originalPrice - b.price;
      return saveB - saveA;
    }
    if (sortBy === 'Rupee Saving - Low to High') {
      const saveA = a.originalPrice - a.price;
      const saveB = b.originalPrice - b.price;
      return saveA - saveB;
    }
    if (sortBy === '% Off - High to Low') {
      const getDisc = (d: string) => parseInt(d) || 0;
      return getDisc(b.discount) - getDisc(a.discount);
    }
    return 0; // Default: 'Relevance'
  });

  // Fallback products if empty
  const allMatchedProducts = sortedProducts.length > 0 ? sortedProducts : PRODUCTS_DATABASE.filter(p => p.parentId === 'audio-essentials');
  // Visible slice for infinite scroll
  const displayProducts = allMatchedProducts.slice(0, visibleCount);
  const hasMoreMain = visibleCount < allMatchedProducts.length;

  // Suggested = all other products NOT in current filter
  const suggestedAll = PRODUCTS_DATABASE.filter(p => p.parentId !== activeParent);
  const suggestedProducts = suggestedAll.slice(0, suggestedCount);
  const hasMoreSuggested = suggestedCount < suggestedAll.length;

  // Called when user reaches bottom of scroll
  const handleScrollEnd = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isNearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;
    if (!isNearBottom || isLoadingMore) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      if (hasMoreMain) {
        setVisibleCount(prev => prev + 8);
      } else if (hasMoreSuggested) {
        setSuggestedCount(prev => prev + 8);
      }
      setIsLoadingMore(false);
    }, 600);
  };

  const toggleWishlist = (item: any) => {
    toggleSavedItem(item);
  };

  // Responsive grid col count calculation for straight, neat, clean card rows
  let gridCols = 2;
  if (isDesktop) {
    gridCols = isFilterVisible ? 3 : 4;
  } else {
    gridCols = 2; // Mandatory 2 cards per row in mobile view
  }

  const containerPadding = isDesktop ? 20 : 12;
  const gap = isDesktop ? 12 : 8;
  const leftSidebarWidth = isDesktop ? 120 : 92;
  const rightSidebarWidth = (isDesktop && isFilterVisible) ? 220 : 0;
  const sidebarWidth = leftSidebarWidth + rightSidebarWidth;
  const availableContentWidth = width - sidebarWidth - (containerPadding * 2);
  const cardWidth = Math.floor((availableContentWidth - (gap * (gridCols - 1))) / gridCols) - 3;

  return (
    <View style={styles.outerContainer}>
      {/* ── L-SHAPED HIERARCHY LAYOUT ── */}
      <View style={styles.layoutRow}>
        
        {/* ── LEFT FIXED CATEGORIES SIDEBAR ── */}
        <View style={[
          styles.leftFixedSidebar, 
          !isDesktop && styles.leftFixedSidebarMobile,
          { backgroundColor: (SIDEBAR_THEMES[selectedGrandparent] || SIDEBAR_THEMES['all']).bg }
        ]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sidebarScroll}>
            {isDesktop && (
              /* ── SIDEBAR HEADER ── */
              <View style={styles.sidebarHeader}>
                <LucideIcon name="LayoutGrid" size={15} color={activeColor} />
                <Text style={styles.sidebarHeaderText}>Categories</Text>
              </View>
            )}

            <View style={[styles.accordionBody, !isDesktop && { paddingHorizontal: 0 }]}>
              {GRANDPARENTS.map((gp) => {
                const isActive = gp.id === selectedGrandparent;
                const gpTheme = SIDEBAR_THEMES[gp.id] || SIDEBAR_THEMES['all'];
                const itemColor = isActive ? gpTheme.activeColor : '#64748b'; // Gray when inactive
                return (
                  <TouchableOpacity
                    key={gp.id}
                    style={[
                      styles.catRow,
                      !isDesktop && styles.catRowMobile,
                      isActive && styles.catRowActive,
                      isActive && !isDesktop && styles.catRowActiveMobile
                    ]}
                    onPress={() => onSelectGrandparent(gp.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.catIconWrap, isActive && styles.catIconWrapActive]}>
                      {CATEGORY_STICKERS[gp.id] ? (
                        <Image
                          source={{ uri: CATEGORY_STICKERS[gp.id] }}
                          style={{ width: isDesktop ? 20 : 22, height: isDesktop ? 20 : 22, borderRadius: 4 }}
                          resizeMode="cover"
                          onError={() => {}}
                        />
                      ) : (
                        <LucideIcon name={gp.icon} size={isDesktop ? 14 : 16} color={itemColor} />
                      )}
                    </View>
                    <Text 
                      style={[
                        styles.catRowText, 
                        !isDesktop && styles.catRowTextMobile, 
                        { color: itemColor, fontWeight: isActive ? '700' : '500' }
                      ]} 
                      numberOfLines={1}
                    >
                      {gp.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

          </ScrollView>
        </View>

        {/* ── RIGHT MAIN CONTENT AREA ── */}
        <View style={styles.rightContentArea}>
          {['all', 'b2b-electronics', 'b2b-groceries', 'b2b-textiles'].includes(selectedGrandparent) ? (
            <>
              {/* ── TOP PARENT NAVIGATION ── */}
          <View style={[styles.topParentBar, { backgroundColor: activeBg }]}>
            {onBack && (
              <TouchableOpacity
                style={styles.backBtn}
                onPress={onBack}
                activeOpacity={0.7}
              >
                <LucideIcon name="ArrowLeft" size={18} color="#0f172a" />
              </TouchableOpacity>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topParentScroll}>
              {currentParents.map((parent) => {
                const isActive = activeParent === parent.id;
                return (
                  <TouchableOpacity
                    key={parent.id}
                    style={[styles.parentTab, isActive && styles.parentTabActive]}
                    onPress={() => handleParentSelect(parent.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.parentIconWrap, isActive && styles.parentIconWrapActive]}>
                      {CATEGORY_STICKERS[parent.id] ? (
                        <Image
                          source={{ uri: CATEGORY_STICKERS[parent.id] }}
                          style={{ width: 24, height: 24, borderRadius: 4 }}
                          resizeMode="cover"
                          onError={() => {}}
                        />
                      ) : (
                        <LucideIcon
                          name={parent.icon}
                          size={18}
                          color={isActive ? activeColor : '#64748b'}
                        />
                      )}
                    </View>
                    <Text style={[styles.parentTabText, { color: isActive ? activeColor : '#64748b' }, isActive && { fontWeight: '700' }]} numberOfLines={1}>
                      {parent.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* ── ROW WRAPPER FOR SCROLL CONTENT AND SIDEBAR FILTERS ── */}
          <View style={{ flex: 1, flexDirection: 'row' }}>
            {/* ── MAIN SCROLLABLE CONTENT BODY ── */}
            <ScrollView
              ref={scrollRef}
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.contentBodyScroll, { paddingHorizontal: containerPadding }]}
              onScroll={handleScrollEnd}
              scrollEventThrottle={200}
            >
            

            {/* 2. SECOND ROW: CHILD TYPES NAVIGATION FOR ACTIVE PARENT ── */}
            <View style={styles.childTypesCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.childTypesScroll}>
                {currentChildTypes.map((type) => {
                  const isActive = activeType === type.id;
                  return (
                    <TouchableOpacity
                      key={type.id}
                      style={[styles.typeTab, isActive && { borderBottomColor: activeColor }]}
                      onPress={() => setActiveType(type.id)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.typeIconWrap, isActive && styles.typeIconWrapActive]}>
                        {CATEGORY_STICKERS[type.id] ? (
                          <Image
                            source={{ uri: CATEGORY_STICKERS[type.id] }}
                            style={{ width: 24, height: 24, borderRadius: 4 }}
                            resizeMode="cover"
                            onError={() => {}}
                          />
                        ) : (
                          <LucideIcon
                            name={type.icon}
                            size={18}
                            color={isActive ? activeColor : '#475569'}
                          />
                        )}
                      </View>
                      <Text style={[styles.typeTabText, { color: isActive ? activeColor : '#475569' }, isActive && { fontWeight: '700' }]}>
                        {type.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* 3. SHOP BY BRAND FILTERS ROW ── */}
            <View style={styles.brandFilterRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Text style={styles.brandLabel}>Shop by Brand</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.brandChipsScroll}>
                  {currentBrands.map((b) => {
                    const isActive = selectedBrands.includes(b);
                    return (
                      <TouchableOpacity
                        key={b}
                        style={[styles.brandChip, isActive && { borderColor: activeColor, backgroundColor: activeColor + '12' }]}
                        onPress={() => handleBrandToggle(b)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.brandChipText, { color: isActive ? activeColor : '#454B57' }, isActive && { fontWeight: '700' }]}>
                          {b}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity style={styles.brandChipMore}>
                    <Text style={styles.brandChipMoreText}>More</Text>
                    <LucideIcon name="ChevronDown" size={13} color="#64748b" />
                  </TouchableOpacity>
                </ScrollView>
              </View>

              {/* Show/Hide Filter Button on the right corner */}
              <TouchableOpacity
                style={styles.rightCornerFilterBtn}
                onPress={() => setIsFilterVisible(prev => !prev)}
                activeOpacity={0.8}
              >
                <LucideIcon
                  name={isFilterVisible ? "EyeOff" : "SlidersHorizontal"}
                  size={13}
                  color={activeColor}
                />
                <Text style={[styles.rightCornerFilterBtnText, { color: activeColor }]}>
                  {isFilterVisible ? 'Hide Filter' : 'Filter'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.pageTitle}>{activeTypeObj.name}</Text>




            {/* 5. PRODUCT LISTING GRID (Straight, Neat, Clean Cards) ── */}
            <View style={[styles.productGrid, { gap: gap }]}>
              {displayProducts.map((prod) => {
                const isWishlisted = savedItems.some((x: any) => x.id === prod.id);
                const cartItem = cart.find((x: any) => x.id === prod.id);
                const cartQty = cartItem ? (cartItem.quantity || 1) : 0;

                return (
                  <TouchableOpacity 
                    key={prod.id} 
                    style={[styles.productCard, { width: cardWidth }, !isDesktop && styles.productCardMobile]}
                    onPress={() => navigation.navigate('ProductDetail', { productId: prod.id })}
                    activeOpacity={0.95}
                  >
                    {/* ── FIXED HEADER: Badge + Wishlist ── */}
                    <View style={styles.cardHeaderRow}>
                      {prod.badge ? (
                        <View style={[
                          styles.badgeTag,
                          prod.badgeType === 'bestseller' ? styles.badgeBestseller : styles.badgeDiscount
                        ]}>
                          <Text style={styles.badgeText}>{prod.badge}</Text>
                        </View>
                      ) : <View />}
                      <TouchableOpacity 
                        style={styles.wishlistBtn}
                        onPress={(e) => { e.stopPropagation(); toggleWishlist(prod); }}
                        activeOpacity={0.7}
                      >
                        <LucideIcon 
                          name="Heart" 
                          size={isDesktop ? 16 : 14} 
                          color={isWishlisted ? '#ef4444' : '#94a3b8'} 
                        />
                      </TouchableOpacity>
                    </View>

                    {/* ── FIXED IMAGE AREA ── */}
                    <View style={[styles.productImageWrapper, !isDesktop && styles.productImageWrapperMobile]}>
                      <Image
                        source={{ uri: prod.image }}
                        style={styles.productImg}
                        contentFit="contain"
                      />
                    </View>

                    {/* ── FIXED CONTENT AREA ── */}
                    <View style={styles.cardContentArea}>
                      {/* Info: brand, title, desc, rating */}
                      <View style={styles.cardInfoBlock}>
                        <Text style={[styles.brandNameText, !isDesktop && styles.brandNameTextMobile]}>{prod.brand}</Text>
                        <Text style={[styles.productTitleText, !isDesktop && styles.productTitleTextMobile]} numberOfLines={1}>{prod.title}</Text>
                        <Text style={[styles.productSubtitleText, !isDesktop && styles.productSubtitleTextMobile]} numberOfLines={1}>{prod.subtitle}</Text>
                        <View style={styles.ratingRow}>
                          <LucideIcon name="Star" size={isDesktop ? 11 : 10} color="#f59e0b" />
                          <Text style={[styles.ratingValueText, !isDesktop && { fontSize: 10 }]}>{prod.rating}</Text>
                          <Text style={[styles.reviewsCountText, !isDesktop && { fontSize: 8.5 }]}>({prod.reviews})</Text>
                        </View>
                      </View>

                      {/* Price row */}
                      <View style={[styles.priceRow, !isDesktop && styles.priceRowMobile]}>
                        <Text style={[styles.currentPriceText, !isDesktop && styles.currentPriceTextMobile]}>₹{prod.price.toLocaleString('en-IN')}</Text>
                        <Text style={[styles.originalPriceText, !isDesktop && styles.originalPriceTextMobile]}>₹{prod.originalPrice.toLocaleString('en-IN')}</Text>
                        <Text style={[styles.discountPercentText, !isDesktop && styles.discountPercentTextMobile, { color: activeColor }]}>{prod.discount}</Text>
                      </View>

                      {/* ── PINNED BUTTON AREA ── */}
                      <View style={styles.cardBtnArea}>
                        {cartQty === 0 ? (
                          <TouchableOpacity
                            style={[styles.addBtn, !isDesktop && styles.addBtnMobile, { borderColor: activeColor }]}
                            onPress={(e) => { e.stopPropagation(); addToCart(prod); }}
                            activeOpacity={0.8}
                          >
                            <LucideIcon name="Plus" size={isDesktop ? 13 : 11} color={activeColor} />
                            <Text style={[styles.addBtnText, !isDesktop && styles.addBtnTextMobile, { color: activeColor }]}>Add</Text>
                          </TouchableOpacity>
                        ) : (
                          <View style={[styles.cardStepperBtn, !isDesktop && styles.cardStepperBtnMobile, { backgroundColor: activeColor }]}>
                            <TouchableOpacity
                              style={[styles.cardStepperIconBtn, !isDesktop && styles.cardStepperIconBtnMobile]}
                              onPress={(e) => { e.stopPropagation(); updateCartQuantity(prod.id, cartQty - 1); }}
                              activeOpacity={0.7}
                            >
                              <LucideIcon name="Minus" size={isDesktop ? 12 : 10} color="#ffffff" />
                            </TouchableOpacity>
                            <Text style={[styles.cardStepperQtyText, !isDesktop && styles.cardStepperQtyTextMobile]}>{cartQty}</Text>
                            <TouchableOpacity
                              style={[styles.cardStepperIconBtn, !isDesktop && styles.cardStepperIconBtnMobile]}
                              onPress={(e) => { e.stopPropagation(); updateCartQuantity(prod.id, cartQty + 1); }}
                              activeOpacity={0.7}
                            >
                              <LucideIcon name="Plus" size={12} color="#ffffff" />
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>

                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 6. LOAD MORE INDICATOR ── */}
            {isLoadingMore && hasMoreMain && (
              <View style={styles.loadMoreRow}>
                <View style={styles.loadingDot} />
                <View style={[styles.loadingDot, { opacity: 0.6 }]} />
                <View style={[styles.loadingDot, { opacity: 0.3 }]} />
              </View>
            )}

            {/* 7. RELATED CATEGORIES (grouped by parent name) */}
            {!hasMoreMain && (() => {
              // Group suggested products by parentId, only parents != activeParent
              const otherParents = currentParents.filter(p => p.id !== activeParent && p.id !== 'more-categories');
              return otherParents.map((parent) => {
                const parentProds = PRODUCTS_DATABASE.filter(p => p.parentId === parent.id);
                const sliced = parentProds.slice(0, 4); // show 4 per section
                if (sliced.length === 0) return null;
                return (
                  <React.Fragment key={parent.id}>
                    {/* Section heading */}
                    <View style={styles.relatedSectionHeader}>
                      <LucideIcon name={parent.icon} size={15} color={activeColor} />
                      <Text style={styles.relatedSectionTitle}>{parent.name}</Text>
                      <View style={styles.relatedSectionLine} />
                      <TouchableOpacity onPress={() => handleParentSelect(parent.id)} activeOpacity={0.7}>
                        <Text style={styles.viewAllInlineText}>View all</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Cards row */}
                    <View style={[styles.productGrid, { gap: gap }]}>
                      {sliced.map((prod) => {
                        const isWishlisted = savedItems.some((x: any) => x.id === prod.id);
                        const cartItem = cart.find((x: any) => x.id === prod.id);
                        const cartQty = cartItem ? (cartItem.quantity || 1) : 0;
                        return (
                          <TouchableOpacity 
                            key={`rel-${prod.id}`} 
                            style={[styles.productCard, { width: cardWidth }, !isDesktop && styles.productCardMobile]}
                            onPress={() => navigation.navigate('ProductDetail', { productId: prod.id })}
                            activeOpacity={0.95}
                          >
                            <View style={styles.cardHeaderRow}>
                              {prod.badge ? (
                                <View style={[styles.badgeTag, prod.badgeType === 'bestseller' ? styles.badgeBestseller : styles.badgeDiscount]}>
                                  <Text style={styles.badgeText}>{prod.badge}</Text>
                                </View>
                              ) : <View />}
                              <TouchableOpacity style={styles.wishlistBtn} onPress={(e) => { e.stopPropagation(); toggleWishlist(prod); }} activeOpacity={0.7}>
                                <LucideIcon name="Heart" size={isDesktop ? 16 : 14} color={isWishlisted ? '#ef4444' : '#94a3b8'} />
                              </TouchableOpacity>
                            </View>
                            <View style={[styles.productImageWrapper, !isDesktop && styles.productImageWrapperMobile]}>
                              <Image source={{ uri: prod.image }} style={styles.productImg} contentFit="contain" />
                            </View>
                            {/* ── FIXED CONTENT AREA (related card) ── */}
                            <View style={styles.cardContentArea}>
                              <View style={styles.cardInfoBlock}>
                                <Text style={[styles.brandNameText, !isDesktop && styles.brandNameTextMobile]}>{prod.brand}</Text>
                                <Text style={[styles.productTitleText, !isDesktop && styles.productTitleTextMobile]} numberOfLines={1}>{prod.title}</Text>
                                <Text style={[styles.productSubtitleText, !isDesktop && styles.productSubtitleTextMobile]} numberOfLines={1}>{prod.subtitle}</Text>
                                <View style={styles.ratingRow}>
                                  <LucideIcon name="Star" size={isDesktop ? 11 : 10} color="#f59e0b" />
                                  <Text style={[styles.ratingValueText, !isDesktop && { fontSize: 10 }]}>{prod.rating}</Text>
                                  <Text style={[styles.reviewsCountText, !isDesktop && { fontSize: 8.5 }]}>({prod.reviews})</Text>
                                </View>
                              </View>
                              <View style={[styles.priceRow, !isDesktop && styles.priceRowMobile]}>
                                <Text style={[styles.currentPriceText, !isDesktop && styles.currentPriceTextMobile]}>₹{prod.price.toLocaleString('en-IN')}</Text>
                                <Text style={[styles.originalPriceText, !isDesktop && styles.originalPriceTextMobile]}>₹{prod.originalPrice.toLocaleString('en-IN')}</Text>
                                <Text style={[styles.discountPercentText, !isDesktop && styles.discountPercentTextMobile, { color: activeColor }]}>{prod.discount}</Text>
                              </View>
                              <View style={styles.cardBtnArea}>
                                {cartQty === 0 ? (
                                  <TouchableOpacity style={[styles.addBtn, !isDesktop && styles.addBtnMobile, { borderColor: activeColor }]} onPress={(e) => { e.stopPropagation(); addToCart(prod); }} activeOpacity={0.8}>
                                    <LucideIcon name="Plus" size={isDesktop ? 13 : 11} color={activeColor} />
                                    <Text style={[styles.addBtnText, !isDesktop && styles.addBtnTextMobile, { color: activeColor }]}>Add</Text>
                                  </TouchableOpacity>
                                ) : (
                                  <View style={[styles.cardStepperBtn, !isDesktop && styles.cardStepperBtnMobile, { backgroundColor: activeColor }]}>
                                    <TouchableOpacity style={[styles.cardStepperIconBtn, !isDesktop && styles.cardStepperIconBtnMobile]} onPress={(e) => { e.stopPropagation(); updateCartQuantity(prod.id, cartQty - 1); }} activeOpacity={0.7}>
                                      <LucideIcon name="Minus" size={isDesktop ? 12 : 10} color="#ffffff" />
                                    </TouchableOpacity>
                                    <Text style={[styles.cardStepperQtyText, !isDesktop && styles.cardStepperQtyTextMobile]}>{cartQty}</Text>
                                    <TouchableOpacity style={[styles.cardStepperIconBtn, !isDesktop && styles.cardStepperIconBtnMobile]} onPress={(e) => { e.stopPropagation(); updateCartQuantity(prod.id, cartQty + 1); }} activeOpacity={0.7}>
                                      <LucideIcon name="Plus" size={isDesktop ? 12 : 10} color="#ffffff" />
                                    </TouchableOpacity>
                                  </View>
                                )}
                              </View>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                  </React.Fragment>
                );
              });
            })()}


           </ScrollView>

           {/* ── RIGHT TOGGLEABLE FILTER SIDEBAR (inside the row wrapper under rightContentArea) ── */}
           {isDesktop && isFilterVisible && (
             <View style={styles.rightToggleSidebar}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sidebarScroll}>

              {/* ── SIDEBAR HEADER ── */}
              <View style={styles.sidebarHeader}>
                <LucideIcon name="SlidersHorizontal" size={15} color="#128A3F" />
                <Text style={styles.sidebarHeaderText}>Filters</Text>
              </View>

              {/* ════ Relevance / Sorting ════ */}
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setRelevanceOpen(v => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.accordionTitle}>Sort By</Text>
                <LucideIcon name={relevanceOpen ? 'ChevronUp' : 'ChevronDown'} size={15} color="#64748b" />
              </TouchableOpacity>
              {relevanceOpen && (
                <View style={styles.accordionBody}>
                  {[
                    'Relevance',
                    'Price - Low to High',
                    'Price - High to Low',
                    'Rupee Saving - High to Low',
                    'Rupee Saving - Low to High',
                    '% Off - High to Low',
                  ].map((opt) => {
                    const isSelected = sortBy === opt;
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={styles.filterRow}
                        onPress={() => setSortBy(opt)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                        <Text style={[styles.filterRowText, isSelected && styles.filterRowTextActive]}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <View style={styles.sidebarDivider} />

              {/* ════ Sort by Price ════ */}
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setPriceOpen(v => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.accordionTitle}>Sort by Price</Text>
                <LucideIcon name={priceOpen ? 'ChevronUp' : 'ChevronDown'} size={15} color="#64748b" />
              </TouchableOpacity>
              {priceOpen && (
                <View style={styles.accordionBody}>
                  {[
                    { label: 'Under ₹500', value: 'under500' },
                    { label: '₹500 – ₹1,000', value: '500-1000' },
                    { label: '₹1,000 – ₹5,000', value: '1000-5000' },
                    { label: '₹5,000 – ₹10,000', value: '5000-10000' },
                    { label: 'Above ₹10,000', value: 'above10000' },
                  ].map((range) => {
                    const isSelected = selectedPriceRange === range.value;
                    return (
                      <TouchableOpacity
                        key={range.value}
                        style={styles.filterRow}
                        onPress={() => setSelectedPriceRange(isSelected ? null : range.value)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                        <Text style={[styles.filterRowText, isSelected && styles.filterRowTextActive]}>
                          {range.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <View style={styles.sidebarDivider} />

              {/* ════ Sort by Brand ════ */}
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setBrandOpen(v => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.accordionTitle}>Sort by Brand</Text>
                <LucideIcon name={brandOpen ? 'ChevronUp' : 'ChevronDown'} size={15} color="#64748b" />
              </TouchableOpacity>
              {brandOpen && (
                <View style={styles.accordionBody}>
                  {currentBrands.map((brand) => {
                    const isSelected = selectedBrands.includes(brand);
                    return (
                      <TouchableOpacity
                        key={brand}
                        style={styles.filterRow}
                        onPress={() => handleBrandToggle(brand)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                          {isSelected && <LucideIcon name="Check" size={10} color="#fff" />}
                        </View>
                        <Text style={[styles.filterRowText, isSelected && styles.filterRowTextActive]}>
                          {brand}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <View style={styles.sidebarDivider} />

              {/* ════ Customer Rating ════ */}
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setRatingOpen(v => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.accordionTitle}>Customer Rating</Text>
                <LucideIcon name={ratingOpen ? 'ChevronUp' : 'ChevronDown'} size={15} color="#64748b" />
              </TouchableOpacity>
              {ratingOpen && (
                <View style={styles.accordionBody}>
                  {[4, 3, 2, 1].map((star) => {
                    const isSelected = selectedRating === star;
                    return (
                      <TouchableOpacity
                        key={star}
                        style={styles.filterRow}
                        onPress={() => setSelectedRating(isSelected ? null : star)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                        <View style={styles.starRow}>
                          {[1,2,3,4,5].map(s => (
                            <LucideIcon key={s} name="Star" size={11} color={s <= star ? '#F59E0B' : '#D1D5DB'} />
                          ))}
                          <Text style={styles.starLabel}> & above</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <View style={styles.sidebarDivider} />

              {/* ════ Discount ════ */}
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setDiscountOpen(v => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.accordionTitle}>Discount</Text>
                <LucideIcon name={discountOpen ? 'ChevronUp' : 'ChevronDown'} size={15} color="#64748b" />
              </TouchableOpacity>
              {discountOpen && (
                <View style={styles.accordionBody}>
                  {[
                    { label: '10% and above', value: '10' },
                    { label: '25% and above', value: '25' },
                    { label: '40% and above', value: '40' },
                    { label: '50% and above', value: '50' },
                    { label: '70% and above', value: '70' },
                  ].map((disc) => {
                    const isSelected = selectedDiscount === disc.value;
                    return (
                      <TouchableOpacity
                        key={disc.value}
                        style={styles.filterRow}
                        onPress={() => setSelectedDiscount(isSelected ? null : disc.value)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                          {isSelected && <LucideIcon name="Check" size={10} color="#fff" />}
                        </View>
                        <Text style={[styles.filterRowText, isSelected && styles.filterRowTextActive]}>
                          {disc.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <View style={styles.sidebarDivider} />

              {/* ── CLEAR ALL FILTERS ── */}
              <TouchableOpacity
                style={styles.clearFiltersBtn}
                onPress={() => {
                  setSelectedPriceRange(null);
                  setSelectedBrands(['All']);
                  setSelectedRating(null);
                  setSelectedDiscount(null);
                }}
                activeOpacity={0.8}
              >
                <LucideIcon name="Trash2" size={13} color="#EF4444" />
                <Text style={styles.clearFiltersText}>Clear All Filters</Text>
              </TouchableOpacity>

            </ScrollView>
          </View>
        )}
      </View> {/* Closes row wrapper */}
            </>
          ) : (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#64748b' }}>no categories found</Text>
            </View>
          )}
    </View> {/* Closes rightContentArea */}
  </View> {/* Closes layoutRow */}


      {/* ── MOBILE FILTERS BOTTOM SHEET MODAL ── */}
      <Modal
        visible={!isDesktop && isFilterVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsFilterVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.mobileBottomSheet}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <LucideIcon name="SlidersHorizontal" size={16} color="#16A34A" />
                <Text style={styles.modalTitle}>Filters</Text>
              </View>
              <TouchableOpacity onPress={() => setIsFilterVisible(false)}>
                <LucideIcon name="X" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
              {/* Sort By section */}
              <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 12 }}>Sort By</Text>
                {[
                  'Relevance',
                  'Price - Low to High',
                  'Price - High to Low',
                  'Rupee Saving - High to Low',
                  'Rupee Saving - Low to High',
                  '% Off - High to Low',
                ].map((opt) => {
                  const isSelected = sortBy === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={styles.filterRow}
                      onPress={() => setSortBy(opt)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                        {isSelected && <View style={styles.radioInner} />}
                      </View>
                      <Text style={[styles.filterRowText, isSelected && styles.filterRowTextActive]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              
              <View style={styles.sidebarDivider} />

              {/* Sort by Price section */}
              <View style={{ paddingHorizontal: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 12 }}>Sort by Price</Text>
                {[
                  { label: 'Under ₹500', value: 'under500' },
                  { label: '₹500 – ₹1,000', value: '500-1000' },
                  { label: '₹1,000 – ₹5,000', value: '1000-5000' },
                  { label: '₹5,000 – ₹10,000', value: '5000-10000' },
                  { label: 'Above ₹10,000', value: 'above10000' },
                ].map((range) => {
                  const isSelected = selectedPriceRange === range.value;
                  return (
                    <TouchableOpacity
                      key={range.value}
                      style={styles.filterRow}
                      onPress={() => setSelectedPriceRange(isSelected ? null : range.value)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                        {isSelected && <View style={styles.radioInner} />}
                      </View>
                      <Text style={[styles.filterRowText, isSelected && styles.filterRowTextActive]}>
                        {range.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.sidebarDivider} />

              {/* Sort by Brand section */}
              <View style={{ paddingHorizontal: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 12 }}>Sort by Brand</Text>
                {currentBrands.map((brand) => {
                  const isSelected = selectedBrands.includes(brand);
                  return (
                    <TouchableOpacity
                      key={brand}
                      style={styles.filterRow}
                      onPress={() => handleBrandToggle(brand)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                        {isSelected && <LucideIcon name="Check" size={10} color="#fff" />}
                      </View>
                      <Text style={[styles.filterRowText, isSelected && styles.filterRowTextActive]}>
                        {brand}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            
            <TouchableOpacity 
              style={{ backgroundColor: '#059669', margin: 16, paddingVertical: 12, borderRadius: 8, alignItems: 'center' }}
              onPress={() => setIsFilterVisible(false)}
            >
              <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 14 }}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Mini Cart Drawer */}
      <MiniCartDrawer navigation={navigation} />
      <SavedItemsDrawer navigation={navigation} />
      <BuyAgainDrawer navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  layoutRow: {
    flex: 1,
    flexDirection: 'row',
  },

  /* ── LEFT FIXED CATEGORIES SIDEBAR ── */
  leftFixedSidebar: {
    width: 120,
    backgroundColor: '#EAF8EF',
  },
  /* ── RIGHT TOGGLE SIDEBAR ── */
  rightToggleSidebar: {
    width: 220,
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1,
    borderLeftColor: '#E7E9ED',
  },
  sidebarScroll: {
    paddingVertical: 12,
    paddingHorizontal: 0,
    paddingBottom: 40,
  },
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 8,
    paddingRight: 8,
    paddingBottom: 10,
    marginBottom: 4,
  },
  sidebarHeaderText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: 0.2,
  },
  /* Accordion */
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  accordionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#172033',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  accordionBody: {
    paddingLeft: 2,
    paddingRight: 0,
    paddingBottom: 8,
  },
  sidebarDivider: {
    height: 1,
    backgroundColor: '#F0F2F5',
    marginHorizontal: 0,
    marginVertical: 2,
  },
  /* Category rows */
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingLeft: 6,
    paddingRight: 6,
    borderRadius: 8,
    marginBottom: 1,
    gap: 6,
    backgroundColor: 'transparent',
  },
  catRowActive: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    marginRight: 0,
    paddingRight: 10,
  },
  catIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIconWrapActive: {
    backgroundColor: 'transparent',
  },
  catRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#16A34A',
  },
  catRowTextActive: {
    color: '#16A34A',
    fontWeight: '700',
  },
  /* Generic filter rows */
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 9,
  },
  filterRowText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '400',
    flex: 1,
  },
  filterRowTextActive: {
    color: '#128A3F',
    fontWeight: '600',
  },
  /* Radio */
  radioOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: '#128A3F',
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#128A3F',
  },
  /* Checkbox */
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: {
    backgroundColor: '#128A3F',
    borderColor: '#128A3F',
  },
  /* Star rating */
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  starLabel: {
    fontSize: 11,
    color: '#64748b',
    marginLeft: 3,
  },
  /* Clear filters button */
  clearFiltersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    margin: 14,
    marginTop: 16,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
  },
  clearFiltersText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  /* kept for legacy ref */
  sidebarItem: {} as any,
  sidebarItemActive: {} as any,
  sidebarText: {} as any,
  sidebarTextActive: {} as any,

  /* ── RIGHT CONTENT AREA ── */
  rightContentArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    position: 'relative',
  },

  /* ── TOP PARENT NAVIGATION ── */
  topParentBar: {
    backgroundColor: '#EAF8EF',
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
  },
  backBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  topParentScroll: {
    paddingHorizontal: 8,
    alignItems: 'flex-end',
    height: 72,
  },
  parentTab: {
    paddingHorizontal: 16,
    height: 62,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
    backgroundColor: 'transparent',
    gap: 2,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  parentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 4,
  },
  parentIconWrap: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  parentIconWrapActive: {
    backgroundColor: 'transparent',
  },
  parentTabText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#16A34A',
    marginTop: 2,
  },
  parentTabTextActive: {
    color: '#16A34A',
    fontWeight: '700',
  },

  /* ── MAIN BODY SCROLL ── */
  contentBodyScroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 80,
  },

  /* ── BREADCRUMB ── */
  breadcrumbRow: {
    marginBottom: 6,
  },
  breadcrumbText: {
    fontSize: 13,
    color: '#7A808B',
    fontWeight: '400',
    letterSpacing: 0.1,
  },
  breadcrumbSeparator: {
    color: '#C5C9D2',
    marginHorizontal: 4,
  },
  breadcrumbActive: {
    color: '#202534',
    fontWeight: '600',
  },

  /* ── PAGE TITLE ── */
  pageTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#172033',
    marginBottom: 16,
    letterSpacing: -0.2,
    lineHeight: 26,
  },

  /* ── CHILD TYPES SCROLL BAR ── */
  childTypesCard: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E7E9ED',
    paddingVertical: 0,
    height: 56,
    marginBottom: 16,
  },
  childTypesScroll: {
    paddingHorizontal: 8,
    gap: 4,
    alignItems: 'stretch',
    height: 56,
  },
  typeTab: {
    paddingHorizontal: 14,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 3,
    backgroundColor: 'transparent',
    gap: 2,
  },
  typeTabActive: {},
  typeIconWrap: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  typeIconWrapActive: {
    backgroundColor: 'transparent',
  },
  typeTabText: {
    fontSize: 12,
    fontWeight: '400',
    color: '#475569',
    marginTop: 2,
  },
  typeTabTextActive: {
    color: '#16A34A',
    fontWeight: '500',
  },

  /* ── BRAND FILTER ROW ── */
  brandFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  brandLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#202534',
    marginRight: 12,
    whiteSpace: 'nowrap',
  } as any,
  brandChipsScroll: {
    alignItems: 'center',
    gap: 6,
  },
  brandChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 6,
  },
  brandChipActive: {
    backgroundColor: '#EAF8EF',
    borderColor: '#16A34A',
  },
  brandChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#454B57',
  },
  brandChipTextActive: {
    color: '#16A34A',
    fontWeight: '600',
  },
  brandChipMore: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 3,
  },
  brandChipMoreText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#454B57',
  },

  /* ── RESULTS HEADER ── */
  resultsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  resultsCountText: {
    fontSize: 13,
    fontWeight: '400',
    color: '#737985',
  },
  sortDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7E9ED',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  sortLabelText: {
    fontSize: 12,
    color: '#737985',
  },
  sortValueText: {
    fontSize: 12,
    color: '#202534',
    fontWeight: '600',
  },

  /* ── PRODUCT GRID ── */
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 24,
  },
  productCard: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    flexDirection: 'column',
    overflow: 'hidden',
  },
  cardContentArea: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  cardInfoBlock: {
    flex: 1,
  },
  cardBtnArea: {
    alignItems: 'center',
    paddingTop: 6,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 20,
    marginBottom: 1,
  },
  badgeTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeBestseller: {
    backgroundColor: '#FDF2FA',
    borderWidth: 1,
    borderColor: '#F0ABDF',
  },
  badgeDiscount: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#9D174D',
    letterSpacing: 0.2,
  },
  wishlistBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImageWrapper: {
    height: 86,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 0,
  },
  productImg: {
    width: '80%',
    height: '100%',
  },
  brandNameText: {
    fontSize: 9,
    color: '#737985',
    fontWeight: '500',
    marginBottom: 1,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  productTitleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#202534',
    marginBottom: 1,
    lineHeight: 16,
  },
  productSubtitleText: {
    fontSize: 10,
    color: '#737985',
    fontWeight: '400',
    marginBottom: 3,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 3,
  },
  ratingValueText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#202534',
  },
  reviewsCountText: {
    fontSize: 11,
    color: '#737985',
    fontWeight: '400',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 0,
    gap: 4,
  },
  currentPriceText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#172033',
  },
  originalPriceText: {
    fontSize: 11,
    color: '#A0A6B1',
    textDecorationLine: 'line-through',
    fontWeight: '400',
  },
  discountPercentText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#16A34A',
  },

  /* ── ADD / STEPPER BUTTONS ── */
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 110,
    height: 32,
    borderWidth: 1,
    borderColor: '#16A34A',
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    gap: 4,
  },
  addBtnActive: {
    backgroundColor: '#EAF8EF',
  },
  addBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#16A34A',
  },
  cardStepperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#16A34A',
    borderRadius: 7,
    paddingVertical: 4,
    paddingHorizontal: 8,
    width: 110,
    height: 32,
  },
  cardStepperIconBtn: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardStepperQtyText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  /* ── RELATED CATEGORY SECTION HEADER ── */
  relatedSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 28,
    marginBottom: 14,
  },
  relatedSectionTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#0f172a',
    letterSpacing: 0.2,
  },
  relatedSectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EAF8EF',
  },

  /* ── VIEW ALL INLINE TEXT ── */
  viewAllInlineText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
    textDecorationLine: 'underline',
  },

  /* ── RELEVANCE / SORTING BUTTON & DROPDOWN ── */
  relevanceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2D3139',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 16,
    gap: 8,
  },
  relevanceBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  relevanceDropdown: {
    position: 'absolute',
    top: 76,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    width: 220,
    zIndex: 9999,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
    paddingVertical: 6,
  },
  relevanceDropdownOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  relevanceOptionText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '400',
  },
  relevanceOptionTextSelected: {
    color: '#0F172A',
    fontWeight: '700',
  },

  /* ── INFINITE SCROLL / LOAD MORE ── */
  loadMoreRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 20,
  },
  loadingDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#16A34A',
  },

  /* ── FILTER TOGGLE BUTTON ── */
  filterControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  filterToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#FAFBFC',
    gap: 6,
  },
  filterToggleBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#0f172a',
  },
  /* ── SIDEBAR BOTTOM BUTTON ── */
  sidebarBottomBtnWrap: {
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#DCEFE2',
    backgroundColor: '#EAF8EF',
  },
  rightCornerFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEFE2',
    marginLeft: 12,
    gap: 6,
  },
  rightCornerFilterBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16A34A',
  },
  leftFixedSidebarMobile: {
    width: 92,
    backgroundColor: '#EAF8EF',
    borderRightWidth: 0,
  },
  catRowMobile: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 8,
    marginRight: 0,
    marginLeft: 0,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  catRowActiveMobile: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    marginRight: -1,
  },
  catRowTextMobile: {
    fontSize: 9,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
    marginLeft: 0,
  },
  productCardMobile: {
    padding: 5,
    borderRadius: 8,
  },
  productImageWrapperMobile: {
    height: 76,
    marginTop: 3,
    marginBottom: 0,
  },
  brandNameTextMobile: {
    fontSize: 8,
  },
  productTitleTextMobile: {
    fontSize: 11,
    lineHeight: 13,
    marginTop: 1,
  },
  productSubtitleTextMobile: {
    fontSize: 9,
    marginTop: 0,
    marginBottom: 2,
  },
  priceRowMobile: {
    flexWrap: 'wrap',
    gap: 2,
    marginBottom: 3,
  },
  currentPriceTextMobile: {
    fontSize: 11,
  },
  originalPriceTextMobile: {
    fontSize: 8.5,
  },
  discountPercentTextMobile: {
    fontSize: 8.5,
  },
  addBtnMobile: {
    width: 90,
    height: 28,
    borderRadius: 6,
    paddingHorizontal: 0,
    alignSelf: 'center',
  },
  addBtnTextMobile: {
    fontSize: 11,
  },
  cardStepperBtnMobile: {
    height: 28,
    width: 90,
    borderRadius: 6,
  },
  cardStepperIconBtnMobile: {
    width: 24,
    height: 24,
  },
  cardStepperQtyTextMobile: {
    fontSize: 11.5,
  },
  mobileCategoriesTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEFE2',
    marginRight: 8,
    gap: 4,
  },
  mobileCategoriesTriggerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16A34A',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  mobileBottomSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  mobileCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  mobileCatRowActive: {
    backgroundColor: '#f0fdf4',
  },
  mobileCatRowText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#475569',
    marginLeft: 12,
  },
  mobileCatRowTextActive: {
    color: '#16A34A',
    fontWeight: '600',
  },
});






