import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, StyleSheet, Platform, Dimensions, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { SUB_SERVICES_METADATA, SERVICE_IMAGES } from '../constants/mockData';
import { resolveImageUrl } from '../api/client';
import { Image as ExpoImage } from 'expo-image';

const getDetailsMap = (subcatId: string, subcatName: string) => {
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(subcatId) || /^[0-9a-fA-F]{24}$/.test(subcatId);
  const id = isUuid ? subcatName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') : subcatId.toLowerCase().trim();
  
  if (id === 'window-cleaning' || id.includes('window')) {
    return {
      whatsIncluded: [
        'Glass Pane Wiping',
        'Frame Dusting',
        'Track Cleaning',
        'Screen Wipe-down',
        'Sill Cleaning'
      ],
      whatsNotIncluded: [
        'Exterior high-rise cleaning',
        'Glass replacement',
        'Grille/mesh repair',
        'Waterproofing',
        'Curtain washing'
      ]
    };
  }
  
  if (id.includes('bathroom') || id.includes('toilet') || id.includes('washroom') || id.includes('bath')) {
    return {
      whatsIncluded: [
        'Wall tiles scrubbing & cleaning',
        'Toilet bowl scrubbing & disinfection',
        'Wash basin & tap sanitization',
        'Mirror & glass shelf wiping',
        'Floor scrubbing & sanitization'
      ],
      whatsNotIncluded: [
        'Hard water stain removal from walls',
        'Grout repair or whitening',
        'Plumbing repair work',
        'Exhaust fan deep cleaning',
        'Drain blockage clearance'
      ]
    };
  }
  
  if (id.includes('kitchen')) {
    return {
      whatsIncluded: [
        'Countertop & sink sanitization',
        'Tile backsplash scrubbing',
        'Cabinet exteriors wiping',
        'Chimney surface grease removal',
        'Floor sweeping & mopping'
      ],
      whatsNotIncluded: [
        'Inside cabinet organization',
        'Appliance internal deep cleaning',
        'Grease filter deep washing',
        'Pest control or insect spray',
        'Utensil washing'
      ]
    };
  }
  
  return {
    whatsIncluded: [
      'Verified service execution',
      'Advanced tools & chemicals',
      'Post-service clean up',
      'Professional assessment',
      'Safety check & guidance'
    ],
    whatsNotIncluded: [
      'Material cost (if applicable)',
      'Structural alterations',
      'Third-party repairs',
      'Civil masonry work',
      'Debris disposal outside premises'
    ]
  };
};

export const ServiceDetailScreen: React.FC<RootStackScreenProps<'ServiceDetail'>> = ({ route, navigation }) => {
  const { subcategoryId, optionName, image: paramImage } = (route.params || {}) as any;
  const { subcategories, cart, addToCart, removeFromCart, setSelectedSubcategory } = useStore();
  const { t, getDisplayName } = useTranslation();
  
  const subcat = subcategories.find(s => s.id === subcategoryId);
  if (!subcat) {
    return (
      <SafeAreaView className="flex-1 justify-center items-center bg-white">
        <Text className="text-slate-800 font-bold">Service not found.</Text>
      </SafeAreaView>
    );
  }

  const metadata = SUB_SERVICES_METADATA[subcat.id] || {
    rating: '4.9',
    reviews: '20K+ Reviews',
    duration: '2 Hours',
    price: subcat.price || '199',
    image: require('../../assets/n2pics/windowclean.png')
  };

  const details = getDetailsMap(subcat.id, optionName || subcat.name);
  
  const cartItemId = optionName 
    ? `${subcat.id}-${optionName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` 
    : subcat.id;
  const isInCart = cart.some(x => x.id === cartItemId);
  
  const priceNum = optionName 
    ? (optionName.toLowerCase().includes('advisor') ? 1 : (subcat.price || 500)) 
    : (subcat.price || 199);

  const getSubcatDisplayName = () => {
    if (optionName) return optionName;
    return getDisplayName(subcat, t);
  };

  // Specific option image resolution
  let optionSpecificImage: any = null;
  if (paramImage) {
    optionSpecificImage = paramImage;
  } else if (optionName && optionName.toLowerCase().includes('advisor')) {
    optionSpecificImage = require('../../assets/n2pics/hands.png');
  }

  const resolvedImage = optionSpecificImage
    || (subcat.imageKey && SERVICE_IMAGES[subcat.imageKey])
    || SERVICE_IMAGES[subcat.id]
    || SERVICE_IMAGES[subcat.id.replace(/-/g, '_')];

  const bannerImage = resolvedImage || metadata.image || require('../../assets/n2pics/help.png');

  const handleBookNow = () => {
    if (optionName) {
      setSelectedSubcategory({
        ...subcat,
        name: optionName,
        price: priceNum,
        image: bannerImage,
      });
      navigation.navigate('Booking', { 
        workerId: 'broadcast',
        formRequirements: {
          subServicePreference: optionName,
          image: bannerImage
        }
      });
    } else {
      setSelectedSubcategory({
        ...subcat,
        image: bannerImage,
      });
      navigation.navigate('Booking', { 
        workerId: 'broadcast',
        formRequirements: {
          image: bannerImage
        }
      });
    }
  };

  const handleCartAction = () => {
    if (isInCart) {
      removeFromCart(cartItemId);
      Alert.alert('Removed', `${getSubcatDisplayName()} removed from cart!`);
    } else {
      addToCart({
        ...subcat,
        id: cartItemId,
        name: optionName || subcat.name,
        price: priceNum,
        image: bannerImage
      });
      Alert.alert('Success', `${getSubcatDisplayName()} added to cart!`);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <StatusBar style="light" />
      
      {/* Scrollable Container */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Banner Section */}
        <View style={{ width: '100%', height: 320, position: 'relative', backgroundColor: '#f1f5f9' }}>
          <ExpoImage
            source={bannerImage}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            contentPosition="top center"
          />
          
          {/* Floating Back Button */}
          <TouchableOpacity
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main', { screen: 'HomeTab' } as any);
              }
            }}
            style={{
              position: 'absolute',
              top: Platform.OS === 'ios' ? 50 : 20,
              left: 20,
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.1,
              shadowRadius: 4,
              elevation: 4,
              zIndex: 10
            }}
          >
            <LucideIcon name="ArrowLeft" size={20} color="#0f172a" />
          </TouchableOpacity>

          {/* Floating Cart Button */}
          <TouchableOpacity
            onPress={() => navigation.navigate('Cart')}
            style={{
              position: 'absolute',
              top: Platform.OS === 'ios' ? 50 : 20,
              right: 20,
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.1,
              shadowRadius: 4,
              elevation: 4,
              zIndex: 10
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

        {/* Content Container */}
        <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 30 }}>
          {/* Title */}
          <Text style={{ fontSize: 24, fontWeight: '800', color: '#0f172a', marginBottom: 8 }}>
            {getSubcatDisplayName()}
          </Text>

          {/* Rating / Review Row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
              <LucideIcon name="Star" size={12} color="#f59e0b" className="fill-amber-400" />
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#b45309' }}>
                {metadata.rating || '4.9'}
              </Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b' }}>
              ({metadata.reviews || '20K+ Reviews'})
            </Text>
            <View style={{ width: 1, height: 12, backgroundColor: '#cbd5e1', marginHorizontal: 4 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <LucideIcon name="Clock" size={13} color="#64748b" />
              <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b' }}>
                {metadata.duration || '2 hrs'}
              </Text>
            </View>
          </View>

          {/* Badges Row */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#dcfce7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
              <LucideIcon name="ShieldCheck" size={12} color="#16a34a" />
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803d' }}>Verified</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#dcfce7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
              <LucideIcon name="UserCheck" size={12} color="#16a34a" />
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803d' }}>Background Checked</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#dcfce7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
              <LucideIcon name="Clock" size={12} color="#16a34a" />
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803d' }}>On-time</Text>
            </View>
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: '#f1f5f9', marginBottom: 20 }} />

          {/* What's Included */}
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>
            What's Included
          </Text>
          <View style={{ gap: 12, marginBottom: 24 }}>
            {details.whatsIncluded.map((item, index) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#eaf5e8', justifyContent: 'center', alignItems: 'center' }}>
                  <LucideIcon name="Check" size={11} color="#2CA01C" />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155' }}>
                  {item}
                </Text>
              </View>
            ))}
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: '#f1f5f9', marginBottom: 20 }} />

          {/* What's Not Included */}
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>
            What's Not Included
          </Text>
          <View style={{ gap: 12, marginBottom: 24 }}>
            {details.whatsNotIncluded.map((item, index) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fef2f2', justifyContent: 'center', alignItems: 'center' }}>
                  <LucideIcon name="X" size={11} color="#ef4444" />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#64748b' }}>
                  {item}
                </Text>
              </View>
            ))}
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: '#f1f5f9', marginBottom: 20 }} />

          {/* Why Choose Needs2U? */}
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>
            Why Choose Needs2U?
          </Text>
          <View style={{ gap: 12, marginBottom: 24 }}>
            {[
              { text: 'Trained & Verified Professionals', icon: 'UserCheck' },
              { text: 'Safe & Eco-Friendly Cleaning Products', icon: 'Leaf' },
              { text: '100% Satisfaction Guarantee', icon: 'Award' },
              { text: 'On-time Arrival & Prompt Servicing', icon: 'Clock' }
            ].map((item, index) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center' }}>
                  <LucideIcon name={item.icon} size={14} color="#083281" />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155' }}>
                  {item.text}
                </Text>
              </View>
            ))}
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: '#f1f5f9', marginBottom: 20 }} />

          {/* Customer Photos */}
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 14 }}>
            Customer Photos
          </Text>
          <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
            {/* Before Photo */}
            <View style={{ flex: 1, height: 120, borderRadius: 16, overflow: 'hidden', position: 'relative' }}>
              <ExpoImage
                source={{ uri: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=400' }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
              <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(15, 23, 42, 0.75)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#ffffff', letterSpacing: 0.5 }}>BEFORE</Text>
              </View>
            </View>
            {/* After Photo */}
            <View style={{ flex: 1, height: 120, borderRadius: 16, overflow: 'hidden', position: 'relative' }}>
              <ExpoImage
                source={{ uri: 'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?w=400' }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
              <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(8, 50, 129, 0.85)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#ffffff', letterSpacing: 0.5 }}>AFTER</Text>
              </View>
            </View>
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: '#f1f5f9', marginBottom: 20 }} />

          {/* Trust & Safety */}
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>
            Trust & Safety
          </Text>
          <View style={{ gap: 12, marginBottom: 24 }}>
            {[
              { text: 'Background Verified Workers', icon: 'ShieldCheck' },
              { text: 'Damage Protection Assured', icon: 'ShieldAlert' },
              { text: 'Secure & encrypted Payments', icon: 'Lock' },
              { text: 'Satisfaction Guarantee', icon: 'ThumbsUp' }
            ].map((item, index) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: '#f8fafc', borderStyle: 'solid', borderWidth: 1, borderColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' }}>
                  <LucideIcon name={item.icon} size={14} color="#083281" />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155' }}>
                  {item.text}
                </Text>
              </View>
            ))}
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: '#f1f5f9', marginBottom: 20 }} />

          {/* Top Reviews */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>
              Top Reviews
            </Text>
            <TouchableOpacity onPress={() => Alert.alert('Reviews', 'Showing premium ratings from verified accounts.')}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#083281' }}>
                View all
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#f1f5f9', borderRadius: 16, padding: 16, marginBottom: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <ExpoImage
                source={{ uri: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100' }}
                style={{ width: 36, height: 36, borderRadius: 18 }}
              />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>Priya Sharma</Text>
                  <View style={{ backgroundColor: '#eaf5e8', padding: 2, borderRadius: 999 }}>
                    <LucideIcon name="Check" size={8} color="#2CA01C" />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <LucideIcon key={i} name="Star" size={10} color="#f59e0b" className="fill-amber-400" />
                  ))}
                  <Text style={{ fontSize: 10, color: '#94a3b8', marginLeft: 2 }}>2 days ago</Text>
                </View>
              </View>
            </View>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              Excellent service! My home feels brand new. The team was professional, extremely thorough, and paid attention to every corner. Highly recommend for festive cleaning!
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Footer Bar - Placed as standard sibling layout flex container so it never gets cut off */}
      <View
        style={{
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#f1f5f9',
          paddingVertical: 16,
          paddingHorizontal: 20,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.05,
          shadowRadius: 10,
          elevation: 10,
          zIndex: 100
        }}
      >
        <View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#0f172a' }}>
            ₹{priceNum}
          </Text>
          <Text style={{ fontSize: 12, color: '#94a3b8', textDecorationLine: 'line-through', marginTop: 1 }}>
            ₹{priceNum * 2}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {/* Add to Cart Button with Cart Symbol */}
          <TouchableOpacity
            onPress={handleCartAction}
            style={{
              borderWidth: 1.5,
              borderColor: '#083281',
              backgroundColor: isInCart ? '#eff6ff' : '#ffffff',
              paddingHorizontal: 16,
              paddingVertical: 12,
              borderRadius: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              justifyContent: 'center'
            }}
            activeOpacity={0.7}
          >
            <LucideIcon name="ShoppingCart" size={14} color="#083281" />
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#083281' }}>
              {isInCart ? 'Added' : 'Add to Cart'}
            </Text>
          </TouchableOpacity>

          {/* Book Now Button */}
          <TouchableOpacity
            onPress={handleBookNow}
            style={{
              backgroundColor: '#083281',
              paddingHorizontal: 24,
              paddingVertical: 12,
              borderRadius: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              justifyContent: 'center'
            }}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#ffffff' }}>
              Book Now
            </Text>
            <LucideIcon name="ArrowRight" size={14} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

export default ServiceDetailScreen;
