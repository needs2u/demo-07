import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  ActivityIndicator,
  RefreshControl,
  ToastAndroid
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../theme/colors';
import { Card, Input, Button } from '../components/UI';
import { 
  UserIcon, 
  CameraIcon, 
  WrenchIcon, 
  ZapIcon, 
  SnowflakeIcon, 
  HammerIcon, 
  BrushIcon,
  CheckIcon,
  PhoneIcon,
  MapPinIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { updateWorkerProfile, uploadImage, getCategories, getSubcategories, resolveImageUrl } from '../lib/api';

interface EditProfileScreenProps {
  onBack: () => void;
}

export const EditProfileScreen: React.FC<EditProfileScreenProps> = ({ onBack }) => {
  const { worker, setWorker, refreshWorker } = useWorkerStore();
  
  // States for basic info
  const [name, setName] = useState('');
  const stylePhone = useState(''); // not used but kept in case
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [tempAvatar, setTempAvatar] = useState<string | null>(null);

  // States for experience & bio
  const [experienceYears, setExperienceYears] = useState('');
  const [about, setAbout] = useState('');
  const [skillsText, setSkillsText] = useState('');
  
  // States for database categories & subcategories
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [fetchingServices, setFetchingServices] = useState(true);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  // Load Categories and Subcategories from Backend
  useEffect(() => {
    const fetchServicesCatalog = async () => {
      try {
        const cats = await getCategories();
        const subs = await getSubcategories();
        setCategories(cats || []);
        setSubcategories(subs || []);
      } catch (err) {
        console.error("Error fetching services catalog:", err);
      } finally {
        setFetchingServices(false);
      }
    };
    fetchServicesCatalog();
  }, []);

  // Sync state with active worker info
  useEffect(() => {
    if (worker) {
      setName(worker.name || '');
      setEmail(worker.email || '');
      setPhone(worker.phone || '');
      setAddress(worker.address || '');
      setTempAvatar(worker.avatar || null);
      
      setExperienceYears(worker.experienceYears !== undefined ? String(worker.experienceYears) : '3');
      setAbout(worker.about || 'Professional worker.');
      setSkillsText(worker.skills ? worker.skills.join(', ') : '');

      if (worker.subcategories) {
        setSelectedSubIds(worker.subcategories.map((s: any) => s.id || s._id));
      }
    }
  }, [worker]);

  const handlePickAvatar = async () => {
    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e: any) => {
          const file = e.target.files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
              if (event.target?.result) {
                setTempAvatar(event.target.result as string);
              }
            };
            reader.readAsDataURL(file);
          }
        };
        input.click();
      }
    } else {
      try {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
          alert("Permission to access media library is required to upload images!");
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          setTempAvatar(result.assets[0].uri);
        }
      } catch (error) {
        console.log("Error picking image:", error);
      }
    }
  };

  const handleSave = async () => {
    if (!worker?._id) return;
    if (!name.trim()) {
      alert("Name cannot be empty!");
      return;
    }
    if (!phone.trim()) {
      alert("Phone number cannot be empty!");
      return;
    }

    setLoading(true);
    try {
      let avatarUrl = worker.avatar || '👨‍🔧';
      if (tempAvatar && tempAvatar !== worker.avatar) {
        avatarUrl = await uploadImage(tempAvatar);
      }

      const skillsArray = skillsText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const updatedWorker = await updateWorkerProfile(worker._id, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        avatar: avatarUrl,
        subcategories: selectedSubIds,
        experienceYears: parseInt(experienceYears) || 3,
        about: about.trim(),
        skills: skillsArray
      });

      // Maintain internal ID mapping for Zustand state updates
      const finalWorker = {
        ...updatedWorker,
        _id: updatedWorker.id || updatedWorker._id
      };

      setWorker(finalWorker);
      if (Platform.OS === 'android') {
        ToastAndroid.show("Profile updated successfully! ✅", ToastAndroid.SHORT);
      } else {
        alert("Profile updated successfully! ✅");
      }
      onBack();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || "Failed to update profile";
      if (Platform.OS === 'android') {
        ToastAndroid.show(`Error: ${errorMsg} ❌`, ToastAndroid.LONG);
      } else {
        alert(`Error: ${errorMsg} ❌`);
      }
    } finally {
      setLoading(false);
    }
  };

  const getSubcatIcon = (iconName: string, isSelected: boolean) => {
    const color = isSelected ? COLORS.primaryDark : COLORS.textSecondary;
    switch (iconName?.toLowerCase()) {
      case 'wrench': case 'droplet': return <WrenchIcon color={color} size={20} />;
      case 'zap': return <ZapIcon color={color} size={20} />;
      case 'snowflake': case 'wind': return <SnowflakeIcon color={color} size={20} />;
      case 'hammer': return <HammerIcon color={color} size={20} />;
      case 'brush': case 'sparkles': return <BrushIcon color={color} size={20} />;
      default: return <UserIcon color={color} size={20} />;
    }
  };

  const toggleSubcategory = (subId: string) => {
    if (selectedSubIds.includes(subId)) {
      setSelectedSubIds(selectedSubIds.filter(id => id !== subId));
    } else {
      setSelectedSubIds([...selectedSubIds, subId]);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={{ fontSize: 24, color: COLORS.textPrimary }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        
        {/* Avatar Upload */}
        <View style={styles.avatarContainer}>
          <TouchableOpacity style={styles.avatarCircle} onPress={handlePickAvatar}>
            {tempAvatar && tempAvatar.length > 5 ? (
              <Image source={{ uri: resolveImageUrl(tempAvatar) }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarEmoji}>{tempAvatar || '👨‍🔧'}</Text>
              </View>
            )}
            <View style={styles.cameraIconCircle}>
              <CameraIcon color="#fff" size={14} />
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHelpText}>Tap to change profile picture</Text>
        </View>

        <Text style={styles.sectionHeading}>Basic Information</Text>
        <Card style={styles.formCard}>
          <Input 
            label="Full Name" 
            placeholder="Enter your full name" 
            value={name} 
            onChangeText={setName} 
          />
          <Input 
            label="Email Address" 
            placeholder="name@example.com" 
            value={email} 
            onChangeText={setEmail} 
            keyboardType="email-address"
          />
          <Input 
            label="Phone Number" 
            placeholder="Enter phone number" 
            value={phone} 
            onChangeText={setPhone} 
            keyboardType="phone-pad"
          />
          <Input 
            label="Residential Address" 
            placeholder="Enter street/locality address" 
            value={address} 
            onChangeText={setAddress} 
            multiline
            numberOfLines={2}
          />
        </Card>

        <Text style={styles.sectionHeading}>Professional Bio & Experience</Text>
        <Card style={styles.formCard}>
          <Input 
            label="Years of Experience" 
            placeholder="e.g. 5" 
            value={experienceYears} 
            onChangeText={setExperienceYears} 
            keyboardType="number-pad"
          />
          <Input 
            label="About Me (Bio)" 
            placeholder="Describe your professional experience and history..." 
            value={about} 
            onChangeText={setAbout} 
            multiline
            numberOfLines={3}
          />
          <Input 
            label="Special Skills (comma separated)" 
            placeholder="e.g. Leak fixing, Pipe replacement, Wiring" 
            value={skillsText} 
            onChangeText={setSkillsText} 
          />
        </Card>

        <Text style={styles.sectionHeading}>My Services & Specialties</Text>
        
        {fetchingServices ? (
          <ActivityIndicator color={COLORS.primary} size="small" style={{ marginVertical: 20 }} />
        ) : categories.length === 0 ? (
          <Text style={styles.noServicesText}>No categories seeded on backend database.</Text>
        ) : (
          categories.map((cat) => {
            const categorySubcats = subcategories.filter(sub => sub.categoryId === cat.id || sub.categoryId === cat._id);
            if (categorySubcats.length === 0) return null;

            return (
              <View key={cat.id || cat._id} style={{ marginBottom: 16 }}>
                <Text style={styles.categoryTitle}>{cat.title}</Text>
                <Card style={styles.formCard}>
                  {categorySubcats.map((sub) => {
                    const isSelected = selectedSubIds.includes(sub.id || sub._id);
                    return (
                      <TouchableOpacity
                        key={sub.id || sub._id}
                        style={[styles.checkboxRow, isSelected ? styles.checkboxRowActive : null]}
                        onPress={() => toggleSubcategory(sub.id || sub._id)}
                      >
                        <View style={styles.checkboxLeft}>
                          <View style={styles.iconContainer}>
                            {getSubcatIcon(sub.icon || cat.icon, isSelected)}
                          </View>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={[styles.categoryLabel, isSelected ? styles.categoryLabelActive : null]}>
                              {sub.name}
                            </Text>
                            <Text style={styles.subcategoryDesc} numberOfLines={1}>
                              {sub.description}
                            </Text>
                          </View>
                        </View>
                        <View style={[styles.checkbox, isSelected ? styles.checkboxActive : null]}>
                          {isSelected && <CheckIcon color="#fff" size={12} strokeWidth={3} />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </Card>
              </View>
            );
          })
        )}

        <Button 
          title={loading ? "Saving Changes..." : "Save Profile Details"} 
          onPress={handleSave} 
          variant="primary" 
          size="lg" 
          loading={loading}
          style={{ marginTop: 20, marginBottom: 40 }}
        />

      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  avatarContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  avatarCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderWidth: 3,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  avatarImage: {
    width: 94,
    height: 94,
    borderRadius: 47,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarEmoji: {
    fontSize: 44,
  },
  cameraIconCircle: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: COLORS.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  avatarHelpText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 8,
    fontWeight: '600',
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
    marginLeft: 4,
    marginTop: 10,
  },
  categoryTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginBottom: 6,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  formCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  checkboxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: '#FAFAFA',
  },
  checkboxRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  checkboxLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  categoryLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  subcategoryDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  checkboxActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  noServicesText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginVertical: 10,
  },
});

export default EditProfileScreen;
