import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  Platform,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useRoute } from '@react-navigation/native';
import { LucideIcon } from '../components/LucideIcon';
import { useStore } from '../store/useStore';
import { PRODUCTS_DATABASE } from '../components/ElectronicsCategoryView';
import {
  TRENDING_PRODUCTS,
  ELECTRONICS_PRODUCTS,
  FRUIT_VEG_PRODUCTS,
  DRESSES_PRODUCTS,
  GROCERY_STAPLES_PRODUCTS,
} from './N2UHomeScreen';

// Combine all product lists into a unified look-up database
const ALL_PRODUCTS = [
  ...PRODUCTS_DATABASE,
  ...TRENDING_PRODUCTS.map(p => ({
    ...p,
    parentId: 'fruits-vegetables',
    typeId: p.title.toLowerCase().includes('curd') ? 'dairy-bread-eggs' : 'fresh-vegetables',
    brand: p.title.toLowerCase().includes('nandini') ? 'Nandini' : (p.title.toLowerCase().includes('sunpure') ? 'Sunpure' : 'Fresho'),
    rating: 4.5,
    reviews: '1.2K',
    subtitle: p.weight,
  })),
  ...ELECTRONICS_PRODUCTS.map(p => ({
    ...p,
    parentId: 'audio-essentials',
    typeId: 'audio-accessories',
    brand: p.title.toLowerCase().includes('apple') ? 'Apple' : 'Generic',
    rating: 4.4,
    reviews: '550',
    subtitle: p.weight,
  })),
  ...FRUIT_VEG_PRODUCTS.map(p => ({
    ...p,
    parentId: 'fruits-vegetables',
    typeId: p.title.toLowerCase().includes('apple') ? 'fresh-fruits' : 'fresh-vegetables',
    brand: 'Fresho',
    rating: 4.5,
    reviews: '1.2K',
    subtitle: p.weight,
  })),
  ...DRESSES_PRODUCTS.map(p => ({
    ...p,
    parentId: 'mens-wear',
    typeId: 'mens-tshirts',
    brand: p.title.toLowerCase().includes('levi') ? "Levi's" : 'Generic',
    rating: 4.3,
    reviews: '280',
    subtitle: p.weight,
  })),
  ...GROCERY_STAPLES_PRODUCTS.map(p => ({
    ...p,
    parentId: 'dairy-bread-eggs',
    typeId: p.title.toLowerCase().includes('curd') ? 'milk' : 'atta-flours',
    brand: p.title.toLowerCase().includes('nandini') ? 'Nandini' : 'Amul',
    rating: 4.6,
    reviews: '2.5K',
    subtitle: p.weight,
  })),
];

interface DescriptionInfo {
  overview: string;
  introduction: string;
  features: string[];
  benefits: string[];
  uses: string[];
  storage: string;
  nutritional?: string[];
}

// Product descriptions dictionary
const DETAILED_DESCRIPTIONS: Record<string, DescriptionInfo> = {
  'sweet potato': {
    overview: 'Sweet potato is a nutritious, fiber-rich root vegetable beloved for its natural sweetness and earthy flavour. Packed with essential vitamins, minerals, and antioxidants, it is a healthy addition to daily meals.',
    introduction: 'Cultivated in mineral-rich soils, our sweet potatoes are handpicked at peak maturity to guarantee optimal taste, texture, and nutritional value. They have a smooth copper skin and a deep orange flesh rich in beta-carotene.',
    features: [
      'Rich in Vitamin A, Vitamin C, and Potassium',
      'High dietary fiber content promoting digestive health',
      '100% natural, freshly harvested daily from local farms',
      'Naturally sweet taste with a soft, creamy texture when cooked',
    ],
    benefits: [
      'Boosts immune system function due to high Vitamin C and Vitamin A content',
      'Helps regulate blood sugar levels with complex carbohydrates',
      'Supports healthy vision and eye health',
      'Aids in muscle recovery post-workout',
    ],
    uses: [
      'Roasted or baked with olive oil, salt, and rosemary',
      'Mashed as a healthy alternative to traditional potatoes',
      'Boiled and chopped for delicious traditional sweet potato chaat',
      'Used in curries, stews, and soups for thick, sweet base notes',
    ],
    storage: 'Store in a cool, dry, and well-ventilated place away from direct sunlight. Do not refrigerate raw sweet potatoes as it can harden their core.',
    nutritional: ['Energy: 86 kcal', 'Carbohydrates: 20 g', 'Dietary Fiber: 3 g', 'Sugars: 4.2 g', 'Protein: 1.6 g', 'Vitamin A: 283% DV'],
  },
  'banana': {
    overview: 'Premium quality robusta bananas, rich in energy, potassium, and essential vitamins. Hand-harvested and naturally ripened for the perfect sweet taste.',
    introduction: 'Our robusta bananas are selected for their firm texture, uniform size, and rich taste. An excellent quick energy snack perfect for active lifestyles.',
    features: [
      'Excellent natural source of Instant energy',
      'High potassium content supporting heart and muscle health',
      'Naturally ripened without harmful chemicals',
      'Convenient, hygienic, and easy to carry on the go',
    ],
    benefits: [
      'Improves digestion and maintains gut health',
      'Supports cardiovascular wellness and healthy blood pressure',
      'Reduces muscle cramps during exercises',
      'Improves mood and energy levels',
    ],
    uses: [
      'Eaten directly as a healthy morning or pre-workout snack',
      'Sliced into milkshakes, smoothies, and oatmeal bowls',
      'Used in baking banana bread, pancakes, and muffins',
    ],
    storage: 'Store at room temperature. Keep away from other ripening fruits to prevent over-ripening. Do not refrigerate.',
    nutritional: ['Energy: 89 kcal', 'Carbohydrates: 22.8 g', 'Dietary Fiber: 2.6 g', 'Potassium: 358 mg', 'Vitamin B6: 20% DV'],
  },
  'green chilli': {
    overview: 'Fresh, fiery green chillies sourced directly from local farms. Adds an intense, aromatic heat and vibrant flavor to any culinary dish.',
    introduction: 'Vibrant green and crisp, our chillies are packed with vitamin C and capsaicin. Sorted to ensure fresh, unblemished quality for daily Indian cooking.',
    features: [
      'Intense, spicy flavor profile with fresh aroma',
      'Rich in antioxidants and Vitamin C',
      'Hand-sorted for consistent spice levels and crispness',
    ],
    benefits: [
      'Capsaicin boosts metabolism and aids in weight management',
      'Improves digestion and stimulates gastric juices',
      'Supports immune health and contains anti-inflammatory properties',
    ],
    uses: [
      'Chopped into curries, dals, sabzis, and biryanis',
      'Stuffed and fried to make delicious green chilli pakoras',
      'Used to prepare spicy home-style picnics and chutneys',
    ],
    storage: 'Remove the stems before storing. Wrap in a dry paper towel and store in an airtight container in the refrigerator to keep fresh for up to 2 weeks.',
    nutritional: ['Energy: 40 kcal', 'Vitamin C: 244% DV', 'Vitamin A: 19% DV', 'Iron: 6% DV'],
  },
  'curd': {
    overview: 'Thick, creamy, and delicious curd prepared from pasteurized toned milk. Packed with calcium and active probiotic cultures.',
    introduction: 'Nandini/Amul Fresh Curd offers the authentic taste of home-set curd. It has a rich, uniform texture that makes it perfect for meals, beverages, and desserts.',
    features: [
      'Prepared from pure pasteurized fresh milk',
      'Thick, creamy consistency with balanced sourness',
      'Contains live active lactic cultures helpful for digestion',
    ],
    benefits: [
      'Improves gut health and relieves digestive discomfort',
      'Strengthens bones and teeth with high calcium content',
      'Keeps the body cool and refreshed during summers',
    ],
    uses: [
      'Consumed directly with rice or roti during meals',
      'Used to prepare refreshing Lassi, Buttermilk (Chaas), or Raita',
      'Acts as a rich marinade for paneer and vegetable tikkas',
    ],
    storage: 'Keep refrigerated between 1°C and 4°C. Consume within 2 days of opening.',
    nutritional: ['Energy: 60 kcal', 'Protein: 3.2 g', 'Fat: 3.0 g', 'Calcium: 120 mg'],
  },
  'coriander': {
    overview: 'Fresh, aromatic green coriander leaves sourced daily from organic fields. The ultimate garnishing herb for Indian dishes.',
    introduction: 'Hand-picked green coriander bunches, washed and sorted to retain their signature refreshing aroma and crisp green leaves.',
    features: [
      'Intense fresh citrusy aroma',
      'High green leaf count with minimal thick stems',
      'Sourced fresh daily under strict quality controls',
    ],
    benefits: [
      'Aids in lowering blood sugar levels',
      'Rich in immune-boosting antioxidants',
      'Supports heart health and healthy digestion',
    ],
    uses: [
      'Garnishing curries, biryanis, dals, and snacks',
      'Blending into fresh coriander-mint green chutney',
      'Added to soups, salads, and wraps for a fresh herbal kick',
    ],
    storage: 'Cut off the bottom roots, wrap gently in a dry paper towel, and place in a zip-lock bag in the vegetable drawer of your refrigerator.',
    nutritional: ['Energy: 23 kcal', 'Vitamin A: 135% DV', 'Vitamin C: 45% DV', 'Folate: 15% DV'],
  },
  'swiss roll': {
    overview: 'Indulgent, soft chocolate sponge cake rolled with a rich, creamy vanilla filing. The perfect sweet treat for kids and adults alike.',
    introduction: 'Sunfeast Dark Fantasy Swiss Roll delivers a premium dessert experience. Every bite is a delightful blend of fluffy chocolate cake and smooth cream.',
    features: [
      'Fluffy, moist chocolate sponge base',
      'Rich, velvety cream filling inside every roll',
      'Individually packed for freshness and convenience',
    ],
    benefits: [
      'Instantly satisfies sweet cravings',
      'Perfect individual portion size for light snacking',
    ],
    uses: [
      'Enjoyed as an evening tea-time snack',
      'Packed in kids lunchboxes as a special treat',
      'Served warm with a scoop of vanilla ice cream',
    ],
    storage: 'Store in a cool, dry, and hygienic place away from direct heat or humidity.',
    nutritional: ['Energy: 390 kcal / 100g', 'Sugar: 38 g', 'Protein: 4.5 g', 'Total Fat: 14 g'],
  }
};

// Generic fallback generator for items not explicitly defined
const getFallbackDescription = (name: string, category: string): DescriptionInfo => {
  const cleanName = name || 'Product';
  return {
    overview: `Premium quality ${cleanName} carefully selected to meet B2B requirements. Sourced under strict quality standards to ensure consistency and excellence for your business operations.`,
    introduction: `Our ${cleanName} is sourced from verified suppliers and undergoes extensive checks. Designed to deliver authentic quality, great performance, and value for money.`,
    features: [
      'Hand-picked and verified for high-grade standards',
      'Hygienically packaged to maintain freshness or safety',
      'Wholesale rates directly suited for retailers, commercial kitchens, and offices',
    ],
    benefits: [
      'Consistent quality guarantees customer satisfaction',
      'Bulk packages offer optimized margins and profit',
      'Long shelf-life / durability for reliable stock inventory',
    ],
    uses: [
      `Used in commercial and household environments as a standard ingredient or tool`,
      `Perfect for direct retail sale or value-added processing`,
    ],
    storage: `Store in a clean, cool, and dry place. Keep away from extreme temperatures and moisture to protect quality.`,
  };
};

// Category FAQs
const CATEGORY_FAQS: Record<string, Array<{ q: string; a: string }>> = {
  'fruits-vegetables': [
    { q: 'How long do these vegetables stay fresh?', a: 'Our fresh produce is harvested daily and delivered within hours. Most leafy greens stay fresh for 2-3 days under refrigeration, while root vegetables like sweet potato can last up to 2-3 weeks in a cool, dark place.' },
    { q: 'Are these fruits chemically ripened?', a: 'No, all our fruits are naturally ripened without the use of chemical accelerators like calcium carbide, ensuring natural sweetness and complete health safety.' },
    { q: 'How should I clean fresh vegetables before consumption?', a: 'Wash them thoroughly in running tap water. For root vegetables and leafy greens, soaking in water with a pinch of salt or vinegar for 5 minutes helps remove dirt and organic residue effectively.' },
  ],
  'dairy-bread-eggs': [
    { q: 'What is the shelf life of this dairy product?', a: 'Fresh pasteurized milk and curd have a shelf life of 2-3 days under proper refrigeration (below 4°C). Butter and ghee can last for several months in clean, dry environments.' },
    { q: 'Is the milk pasteurized?', a: 'Yes, all our packaged milk and curd are pasteurized at certified dairy plants to eliminate bacteria while preserving essential proteins and nutrients.' },
  ],
  'audio-essentials': [
    { q: 'Does this product come with a brand warranty?', a: 'Yes, all original branded electronics come with a 1-year manufacturer warranty. You can register your product on the brand website using the invoice provided.' },
    { q: 'What is the battery backup of these TWS earbuds?', a: 'Most TWS earbuds in our database offer 4-6 hours of continuous playback per charge, with the charging case providing an additional 20-30 hours of standby juice.' },
  ],
  'mens-wear': [
    { q: 'How do I choose the correct size?', a: 'Please refer to the size chart displayed on the listing. If in doubt, we recommend choosing one size larger for a comfortable, regular fit.' },
    { q: 'Is this fabric pre-shrunk?', a: 'Yes, our cotton apparel is bio-washed and pre-shrunk to ensure that the fit and color remain consistent after multiple washes.' },
  ],
};

const DEFAULT_FAQS = [
  { q: 'Is this product certified?', a: 'Yes, all our food items are FSSAI certified, and non-food items carry standard CE/ISO certifications as applicable.' },
  { q: 'What is the return policy?', a: 'We offer a no-questions-asked return or replacement within 24 hours of delivery for fresh produce, and standard 7-day returns for electronic and apparel items if the packaging is intact.' },
  { q: 'How fast is delivery?', a: 'Standard grocery items are delivered within 11-15 minutes, while larger electronics and apparel are shipped within same-day or next-day cycles depending on location.' },
];

export default function ProductDetailScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 800;
  
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  
  const { productId } = route.params || {};
  
  // Find product details
  const product = ALL_PRODUCTS.find(p => p.id === productId) || ALL_PRODUCTS[0];
  
  const { cart, addToCart, updateCartQuantity } = useStore();
  const cartItem = cart.find((x: any) => x.id === product.id);
  const cartQty = cartItem ? (cartItem.quantity || 1) : 0;
  
  // Tab control for highlights & seller info
  const [activeInfoTab, setActiveInfoTab] = useState<'highlights' | 'seller'>('highlights');

  // Gallery states
  const [mainImage, setMainImage] = useState(product.image);
  
  useEffect(() => {
    if (product) {
      setMainImage(product.image);
    }
  }, [product]);

  // Create thumbnail variations using beautiful relevant unsplash images or matching fallbacks
  const thumbnailList = [
    product.image,
    'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1595855759920-86582396756a?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1589244159943-460088ed5c92?w=500&auto=format&fit=crop&q=80',
  ];

  // Resolve category context
  const getCategoryName = () => {
    if (product.parentId === 'fruits-vegetables') return 'Fruits & Vegetables';
    if (product.parentId === 'dairy-bread-eggs') return 'Dairy & Eggs';
    if (product.parentId === 'audio-essentials') return 'Audio Essentials';
    if (product.parentId === 'mens-wear') return 'Mens Wear';
    return 'Groceries';
  };

  const getSubcategoryName = () => {
    if (product.typeId === 'fresh-fruits') return 'Fresh Fruits';
    if (product.typeId === 'fresh-vegetables') return 'Fresh Vegetables';
    if (product.typeId === 'milk') return 'Milk & Dairy';
    if (product.typeId === 'earbuds') return 'Earbuds';
    return 'All Products';
  };

  // Get matching category style theme colors
  const getThemeColor = () => {
    if (product.parentId === 'fruits-vegetables' || product.parentId === 'dairy-bread-eggs') {
      return '#7C3AED'; // Groceries Lavender
    }
    if (product.parentId === 'audio-essentials') {
      return '#6B21A8'; // Electronics Deep Purple
    }
    return '#DB2777'; // Textiles Magenta
  };

  const activeThemeColor = getThemeColor();

  // Get description content
  const descKey = Object.keys(DETAILED_DESCRIPTIONS).find(k => 
    product.title.toLowerCase().includes(k)
  ) || '';
  const desc = descKey ? DETAILED_DESCRIPTIONS[descKey] : getFallbackDescription(product.title, getCategoryName());

  // Filter related/similar products from the unified database
  const relatedProducts = ALL_PRODUCTS.filter(p => 
    p.id !== product.id && 
    (p.parentId === product.parentId || p.typeId === product.typeId)
  ).slice(0, 10);

  // Recommendations lists
  const bestSelling = ALL_PRODUCTS.filter(p => 
    p.parentId === product.parentId && p.id !== product.id
  ).slice(0, 8);

  // Dynamic FAQs
  const faqs = CATEGORY_FAQS[product.parentId || ''] || CATEGORY_FAQS[product.typeId || ''] || DEFAULT_FAQS;

  // Search Terms
  const trendingSearches = [
    'Fresh Vegetables',
    'Sweet Potato',
    'Potato Jyoti',
    'Robusta Banana',
    'Green Chilli Hasiru',
    'Nandini Curd',
    'Amul Pasteurized Butter',
    'Organic Honey',
  ];

  const popularSearches = [
    'Audio Essentials',
    'Smart Watch Active 2',
    'Wireless Earbuds Pro',
    'Casual Cotton Shirts',
    'Kanchipuram Silk Saree',
    'Whole Wheat Bread',
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* ── BREADCRUMBS ── */}
      <View style={styles.breadcrumbBar}>
        <TouchableOpacity style={styles.backButton} onPress={() => {
          if (navigation.canGoBack()) {
            navigation.goBack();
          } else {
            navigation.navigate('Main', { screen: 'HomeTab' } as any);
          }
        }}>
          <LucideIcon name="ArrowLeft" size={16} color="#64748b" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.breadcrumbText}>
          Home  &gt;  {getCategoryName()}  &gt;  {getSubcategoryName()}  &gt;  <Text style={[styles.breadcrumbActive, { color: activeThemeColor }]}>{product.title}</Text>
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContainer}>
        
        {/* ── MAIN PRODUCT SPLIT SECTION ── */}
        <View style={isDesktop ? styles.desktopColumns : styles.mobileColumns}>
          
          {/* LEFT SIDE: Image Gallery (Clean, tightly spaced) */}
          <View style={isDesktop ? styles.leftColumn : styles.fullWidthColumn}>
            <View style={styles.galleryWrapper}>
              <View style={styles.thumbnailContainer}>
                {thumbnailList.map((thumb, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.thumbnailButton, mainImage === thumb && { borderColor: activeThemeColor, borderWidth: 2 }]}
                    onPress={() => setMainImage(thumb)}
                  >
                    <Image source={{ uri: thumb }} style={styles.thumbnailImg} contentFit="contain" />
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.mainImageContainer}>
                <Image source={{ uri: mainImage }} style={styles.mainImage} contentFit="contain" />
              </View>
            </View>
          </View>

          {/* RIGHT SIDE: Product Summary & Info Card */}
          <View style={isDesktop ? styles.rightColumn : styles.fullWidthColumn}>
            <View style={styles.summaryCard}>
              <Text style={styles.productTitle}>{product.title}</Text>
              <Text style={styles.productWeight}>{product.subtitle || product.weight}</Text>

              {/* Rating stars */}
              <View style={styles.ratingContainer}>
                <View style={styles.ratingStars}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <LucideIcon 
                      key={star} 
                      name="Star" 
                      size={13} 
                      color={star <= Math.round(product.rating || 4.5) ? '#f59e0b' : '#cbd5e1'} 
                    />
                  ))}
                </View>
                <Text style={styles.ratingText}>{product.rating || '4.5'} ({product.reviews || '100'} reviews)</Text>
              </View>

              {/* Price section */}
              <View style={styles.priceRow}>
                <Text style={styles.priceValue}>₹{product.price}</Text>
                {product.originalPrice > product.price && (
                  <>
                    <Text style={styles.originalPrice}>₹{product.originalPrice}</Text>
                    <View style={styles.discountBadge}>
                      <Text style={styles.discountBadgeText}>{product.discount || '20% OFF'}</Text>
                    </View>
                  </>
                )}
              </View>
              <Text style={styles.taxInclusive}>MRP (Inclusive of all taxes)</Text>

              {/* Return Policy Badges */}
              <View style={styles.deliveryBadgeRow}>
                <View style={styles.deliveryBadge}>
                  <LucideIcon name="RefreshCw" size={14} color={activeThemeColor} />
                  <Text style={[styles.deliveryBadgeText, { color: activeThemeColor }]}>No return or replacement</Text>
                </View>
                <View style={styles.deliveryBadge}>
                  <LucideIcon name="Clock" size={14} color={activeThemeColor} />
                  <Text style={[styles.deliveryBadgeText, { color: activeThemeColor }]}>{product.deliveryTime || '11 MINS'} Fast Delivery</Text>
                </View>
              </View>

              {/* Action Buttons: Unified inside the Summary Card */}
              <View style={styles.desktopCartRow}>
                {cartQty === 0 ? (
                  <TouchableOpacity 
                    style={[styles.bigAddBtn, { backgroundColor: activeThemeColor }]} 
                    onPress={() => {
                      addToCart(product);
                      Alert.alert('Added', `${product.title} added to cart!`);
                    }}
                  >
                    <LucideIcon name="Plus" size={16} color="#ffffff" />
                    <Text style={styles.bigAddBtnText}>Add to Cart</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.bigStepper}>
                    <TouchableOpacity onPress={() => updateCartQuantity(product.id, cartQty - 1)} style={styles.stepperSubBtn}>
                      <LucideIcon name="Minus" size={14} color="#475569" />
                    </TouchableOpacity>
                    <Text style={styles.stepperQty}>{cartQty}</Text>
                    <TouchableOpacity onPress={() => updateCartQuantity(product.id, cartQty + 1)} style={styles.stepperSubBtn}>
                      <LucideIcon name="Plus" size={14} color="#475569" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            {/* Highlights & Information Tabbed Card (Classy, organized, avoids vertical box clutter) */}
            <View style={styles.tabbedDetailsCard}>
              <View style={styles.tabHeaderRow}>
                <TouchableOpacity
                  style={[styles.infoTabButton, activeInfoTab === 'highlights' && { borderBottomColor: activeThemeColor }]}
                  onPress={() => setActiveInfoTab('highlights')}
                >
                  <Text style={[styles.infoTabText, activeInfoTab === 'highlights' && { color: activeThemeColor, fontWeight: 'normal' }]}>
                    Highlights
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.infoTabButton, activeInfoTab === 'seller' && { borderBottomColor: activeThemeColor }]}
                  onPress={() => setActiveInfoTab('seller')}
                >
                  <Text style={[styles.infoTabText, activeInfoTab === 'seller' && { color: activeThemeColor, fontWeight: 'normal' }]}>
                    Seller Information
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.tabContentContainer}>
                {activeInfoTab === 'highlights' ? (
                  <View style={styles.gridDetails}>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Product Type</Text>
                      <Text style={styles.detailValue}>{product.parentId === 'audio-essentials' ? 'Electronics' : 'Vegetables & Staples'}</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Brand</Text>
                      <Text style={styles.detailValue}>{product.brand || 'Fresho'}</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Imported</Text>
                      <Text style={styles.detailValue}>No</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Dietary Preference</Text>
                      <Text style={styles.detailValue}>Veg</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Good For</Text>
                      <Text style={styles.detailValue}>Healthy Living</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Country of Origin</Text>
                      <Text style={styles.detailValue}>India</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.gridDetails}>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Disclaimer</Text>
                      <Text style={[styles.detailValue, { textAlign: 'left' }]}>
                        All images are for representational purposes only. Please read package labels carefully.
                      </Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Customer Care</Text>
                      <Text style={styles.detailValue}>support@n2uplatform.com / 1800-202-3030</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Seller Name</Text>
                      <Text style={styles.detailValue}>N2U Retail Private Limited</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Seller Address</Text>
                      <Text style={[styles.detailValue, { textAlign: 'left' }]}>
                        Plot 24, Outer Ring Road, Mahadevapura, Bangalore, KA - 560048
                      </Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Seller License</Text>
                      <Text style={styles.detailValue}>11521998000248</Text>
                    </View>
                    <View style={styles.detailItemRow}>
                      <Text style={styles.detailLabel}>Shelf Life</Text>
                      <Text style={styles.detailValue}>4 Days</Text>
                    </View>
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* ── LONG PRODUCT DESCRIPTION CARD ── */}
        <View style={styles.descriptionCardContainer}>
          <View style={[styles.descriptionCard, { borderLeftColor: activeThemeColor, borderLeftWidth: 4 }]}>
            <Text style={styles.descriptionMainHeader}>Buy {product.title} Online</Text>
            
            <View style={isDesktop ? styles.descriptionGrid : styles.descriptionStack}>
              {/* Left Column of text */}
              <View style={isDesktop ? styles.descriptionColLeft : styles.fullWidthCol}>
                <Text style={styles.subSectionTitle}>Introduction</Text>
                <Text style={styles.descriptionBodyText}>{desc.introduction}</Text>
                
                <Text style={styles.subSectionTitle}>Key Features</Text>
                <View style={styles.bulletList}>
                  {desc.features.map((feat, i) => (
                    <View key={i} style={styles.bulletRow}>
                      <LucideIcon name="CheckCircle2" size={14} color={activeThemeColor} />
                      <Text style={styles.bulletText}>{feat}</Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.subSectionTitle}>Benefits</Text>
                <View style={styles.bulletList}>
                  {desc.benefits.map((ben, i) => (
                    <View key={i} style={styles.bulletRow}>
                      <LucideIcon name="CheckCircle2" size={14} color={activeThemeColor} />
                      <Text style={styles.bulletText}>{ben}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Right Column of text */}
              <View style={isDesktop ? styles.descriptionColRight : styles.fullWidthCol}>
                <Text style={styles.subSectionTitle}>How to Enjoy & Uses</Text>
                <View style={styles.bulletList}>
                  {desc.uses.map((use, i) => (
                    <View key={i} style={styles.bulletRow}>
                      <LucideIcon name="CornerDownRight" size={12} color="#64748b" />
                      <Text style={styles.bulletText}>{use}</Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.subSectionTitle}>Storage Guidelines</Text>
                <Text style={styles.descriptionBodyText}>{desc.storage}</Text>

                {desc.nutritional && (
                  <>
                    <Text style={styles.subSectionTitle}>Nutritional Information</Text>
                    <View style={styles.nutritionalTable}>
                      {desc.nutritional.map((nut, i) => {
                        const idx = nut.indexOf(':');
                        const label = idx !== -1 ? nut.substring(0, idx) : nut;
                        const val = idx !== -1 ? nut.substring(idx + 1) : '';
                        return (
                          <View key={i} style={styles.tableRow}>
                            <Text style={styles.tableLabel}>{label.trim()}</Text>
                            <Text style={styles.tableValue}>{val.trim()}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* ── RELATED PRODUCTS ── */}
        <View style={styles.carouselSection}>
          <Text style={styles.carouselHeaderTitle}>Related Products</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carouselContainer}>
            {relatedProducts.map(prod => (
              <TouchableOpacity
                key={prod.id}
                style={styles.productCard}
                onPress={() => {
                  setMainImage(prod.image);
                  navigation.push('ProductDetail', { productId: prod.id });
                }}
              >
                <View style={styles.cardEtaBadge}>
                  <Text style={styles.cardEtaText}>{prod.deliveryTime || '11 MINS'}</Text>
                </View>
                <Image source={{ uri: prod.image }} style={styles.cardImg} contentFit="contain" />
                <Text style={styles.cardTitle} numberOfLines={2}>{prod.title}</Text>
                <Text style={styles.cardWeight}>{prod.subtitle || prod.weight}</Text>
                <View style={styles.cardPriceRow}>
                  <View>
                    <Text style={styles.cardPrice}>₹{prod.price}</Text>
                    {prod.originalPrice > prod.price && (
                      <Text style={styles.cardOriginalPrice}>₹{prod.originalPrice}</Text>
                    )}
                  </View>
                  <TouchableOpacity
                    style={[styles.cardAddBtn, { borderColor: activeThemeColor }]}
                    onPress={() => {
                      addToCart(prod);
                      Alert.alert('Added', `${prod.title} added to cart!`);
                    }}
                  >
                    <LucideIcon name="Plus" size={12} color={activeThemeColor} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ── BEST SELLING IN CATEGORY ── */}
        <View style={styles.carouselSection}>
          <Text style={styles.carouselHeaderTitle}>Best Selling in {getCategoryName()}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carouselContainer}>
            {bestSelling.map(prod => (
              <TouchableOpacity
                key={prod.id}
                style={styles.productCard}
                onPress={() => navigation.push('ProductDetail', { productId: prod.id })}
              >
                <View style={styles.cardEtaBadge}>
                  <Text style={styles.cardEtaText}>{prod.deliveryTime || '11 MINS'}</Text>
                </View>
                <Image source={{ uri: prod.image }} style={styles.cardImg} contentFit="contain" />
                <Text style={styles.cardTitle} numberOfLines={2}>{prod.title}</Text>
                <Text style={styles.cardWeight}>{prod.subtitle || prod.weight}</Text>
                <View style={styles.cardPriceRow}>
                  <Text style={styles.cardPrice}>₹{prod.price}</Text>
                  <TouchableOpacity
                    style={[styles.cardAddBtn, { borderColor: activeThemeColor }]}
                    onPress={() => {
                      addToCart(prod);
                      Alert.alert('Added', `${prod.title} added to cart!`);
                    }}
                  >
                    <LucideIcon name="Plus" size={12} color={activeThemeColor} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ── FREQUENTLY ASKED QUESTIONS ── */}
        <View style={styles.faqSection}>
          <Text style={styles.faqHeader}>Frequently Asked Questions</Text>
          {faqs.map((faq, idx) => (
            <View key={idx} style={styles.faqItem}>
              <Text style={styles.faqQuestion}>{faq.q}</Text>
              <Text style={styles.faqAnswer}>{faq.a}</Text>
            </View>
          ))}
        </View>

        {/* ── TRENDING & POPULAR SEARCHES ── */}
        <View style={styles.searchQueriesSection}>
          <Text style={styles.searchSectionTitle}>Trending Searches</Text>
          <View style={styles.searchPillWrapper}>
            {trendingSearches.map((term, i) => (
              <TouchableOpacity 
                key={i} 
                style={styles.searchPill}
                onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch', params: { category: term } })}
              >
                <Text style={styles.searchPillText}>{term}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.searchSectionTitle, { marginTop: 16 }]}>Popular Searches</Text>
          <View style={styles.searchPillWrapper}>
            {popularSearches.map((term, i) => (
              <TouchableOpacity 
                key={i} 
                style={styles.searchPill}
                onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch', params: { category: term } })}
              >
                <Text style={styles.searchPillText}>{term}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc', // Soft light background for modern look
  },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  backText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 13,
    fontWeight: 'normal',
    color: '#64748b',
    marginLeft: 4,
  },
  breadcrumbText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 11,
    color: '#64748b',
    flexShrink: 1,
  },
  breadcrumbActive: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontWeight: 'normal',
  },
  scrollContainer: {
    paddingBottom: 60,
  },
  desktopColumns: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 10,
    gap: 24,
  },
  mobileColumns: {
    flexDirection: 'column',
    padding: 16,
    gap: 16,
  },
  leftColumn: {
    width: '45%',
  },
  rightColumn: {
    width: '52%',
  },
  fullWidthColumn: {
    width: '100%',
  },
  galleryWrapper: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  thumbnailContainer: {
    flexDirection: 'column',
    gap: 6,
  },
  thumbnailButton: {
    width: 60,
    height: 60,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 6,
    padding: 3,
    backgroundColor: '#ffffff',
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
  },
  mainImageContainer: {
    flex: 1,
    height: 360,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },
  desktopCartRow: {
    marginTop: 16,
    width: '100%',
  },
  bigAddBtn: {
    borderRadius: 8,
    height: 42,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  bigAddBtnText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
color: '#ffffff',
    fontSize: 14,
    fontWeight: 'normal',
  },
  bigStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    height: 42,
    backgroundColor: '#ffffff',
  },
  stepperSubBtn: {
    paddingHorizontal: 20,
    height: '100%',
    justifyContent: 'center',
  },
  stepperQty: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 14,
    fontWeight: 'normal',
    color: '#0f172a',
    minWidth: 32,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    marginBottom: 16,
  },
  productTitle: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 20,
    fontWeight: 'normal',
    color: '#0f172a',
  },
  productWeight: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  ratingStars: {
    flexDirection: 'row',
    gap: 2,
  },
  ratingText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12,
    color: '#64748b',
    fontWeight: 'normal',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  priceValue: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 24,
    fontWeight: 'normal',
    color: '#0f172a',
  },
  originalPrice: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 14,
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  discountBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  discountBadgeText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
color: '#166534',
    fontSize: 10,
    fontWeight: 'normal',
  },
  taxInclusive: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  deliveryBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    flexWrap: 'wrap',
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  deliveryBadgeText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 11,
    fontWeight: 'normal',
  },
  tabbedDetailsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  tabHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#fafafa',
  },
  infoTabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  infoTabText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 13,
    color: '#64748b',
    fontWeight: 'normal',
  },
  tabContentContainer: {
    padding: 16,
  },
  gridDetails: {
    gap: 10,
  },
  detailItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
  },
  detailLabel: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12.5,
    color: '#64748b',
    width: '35%',
  },
  detailValue: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12.5,
    color: '#1e293b',
    fontWeight: 'normal',
    flex: 1,
    textAlign: 'right',
  },
  descriptionCardContainer: {
    paddingHorizontal: 24,
    paddingVertical: 8,
  },
  descriptionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  descriptionMainHeader: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 16,
    fontWeight: 'normal',
    color: '#0f172a',
    marginBottom: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  descriptionGrid: {
    flexDirection: 'row',
    gap: 32,
  },
  descriptionStack: {
    flexDirection: 'column',
    gap: 16,
  },
  descriptionColLeft: {
    flex: 1,
  },
  descriptionColRight: {
    flex: 1,
  },
  fullWidthCol: {
    width: '100%',
  },
  subSectionTitle: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 13,
    fontWeight: 'normal',
    color: '#334155',
    marginTop: 12,
    marginBottom: 6,
  },
  descriptionBodyText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  bulletList: {
    gap: 6,
    marginTop: 4,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bulletText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12.5,
    color: '#475569',
    flex: 1,
  },
  nutritionalTable: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 6,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  tableLabel: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12,
    fontWeight: 'normal',
    color: '#475569',
  },
  tableValue: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12,
    fontWeight: 'normal',
    color: '#1e293b',
  },
  carouselSection: {
    marginTop: 20,
    paddingHorizontal: 24,
  },
  carouselHeaderTitle: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 16,
    fontWeight: 'normal',
    color: '#0f172a',
    marginBottom: 10,
  },
  carouselContainer: {
    gap: 12,
    paddingRight: 24,
  },
  productCard: {
    width: 136,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 8,
    justifyContent: 'space-between',
  },
  cardEtaBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  cardEtaText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 8.5,
    fontWeight: 'normal',
    color: '#475569',
  },
  cardImg: {
    width: '100%',
    height: 72,
    marginVertical: 6,
  },
  cardTitle: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 11,
    fontWeight: 'normal',
    color: '#1e293b',
    height: 28,
  },
  cardWeight: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 9.5,
    color: '#64748b',
    marginTop: 1,
  },
  cardPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  cardPrice: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 13,
    fontWeight: 'normal',
    color: '#0f172a',
  },
  cardOriginalPrice: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 9.5,
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  cardAddBtn: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 3,
  },
  faqSection: {
    marginTop: 24,
    paddingHorizontal: 24,
    backgroundColor: '#ffffff',
    paddingVertical: 20,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  faqHeader: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 16,
    fontWeight: 'normal',
    color: '#0f172a',
    marginBottom: 12,
  },
  faqItem: {
    marginBottom: 12,
  },
  faqQuestion: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 13,
    fontWeight: 'normal',
    color: '#1e293b',
    marginBottom: 2,
  },
  faqAnswer: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 12.5,
    color: '#475569',
    lineHeight: 16,
  },
  searchQueriesSection: {
    padding: 24,
  },
  searchSectionTitle: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 13,
    fontWeight: 'normal',
    color: '#475569',
    marginBottom: 6,
  },
  searchPillWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  searchPill: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  searchPillText: {
    fontFamily: 'ProximaNova, Helvetica, Arial, sans-serif',
fontSize: 11.5,
    color: '#475569',
  },
});
