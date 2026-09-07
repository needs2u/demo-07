import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  RefreshControl,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Button, Badge, Input } from '../components/UI';
import { useWorkerStore } from '../store/workerStore';
import { getWorkerVehicles, addWorkerVehicle } from '../lib/api';

interface Vehicle {
  id: string;
  type: string;
  model?: string;
  plate?: string;
  status?: 'Approved' | 'Pending' | 'Rejected';
  capacity?: string;
  rcStatus?: string;
  insuranceStatus?: string;
}

import { TruckIcon, PackageIcon } from '../components/CustomIcons';

const { width } = Dimensions.get('window');

export const VehicleScreen: React.FC = () => {
  const { worker } = useWorkerStore();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Form States for adding new vehicle
  const [newType, setNewType] = useState('Scooty');
  const [newRegNo, setNewRegNo] = useState('');
  const [newCapacity, setNewCapacity] = useState('Up to 20 kg');
  const [isAddingVehicle, setIsAddingVehicle] = useState(false);

  useEffect(() => {
    if (worker?._id) {
      fetchVehicles();
    }
  }, [worker]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchVehicles();
    setRefreshing(false);
  }, [worker]);

  const fetchVehicles = async () => {
    try {
      setLoading(true);
      const data = await getWorkerVehicles(worker!._id);
      setVehicles(data);
      if (data && data.length > 0) {
        setSelectedVehicle(data[0]);
      }
    } catch (err) {
      console.log('Error fetching vehicles:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectVehicle = (v: Vehicle) => {
    setSelectedVehicle(v);
  };

  const handleAddVehicle = async () => {
    if (!worker?._id) return;
    if (!newRegNo.trim()) {
      alert("Please enter Registration Number!");
      return;
    }

    setIsAddingVehicle(true);
    try {
      const payload = {
        type: newType,
        model: newType === 'Tata Ace (Open)' ? 'Tata Ace' : newType === 'Pickup Truck (Open)' ? 'Mahindra Bolero' : 'Honda Activa 6G',
        plate: newRegNo.trim().toUpperCase(),
        capacity: newCapacity
      };
      
      const newV = await addWorkerVehicle(worker._id, payload);
      
      // Update local list
      const updatedV: Vehicle = {
        ...newV,
        id: newV.id || newV._id
      };
      setVehicles(prev => [...prev, updatedV]);
      setSelectedVehicle(updatedV);
      setShowAddModal(false);
      setNewRegNo('');
      alert('Vehicle registered successfully!');
    } catch (err) {
      console.log('Error adding vehicle:', err);
      alert('Failed to register vehicle');
    } finally {
      setIsAddingVehicle(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        
        {/* Active Selected Vehicle Card */}
        {selectedVehicle && (
          <Card style={styles.activeVehicleCard}>
            <View style={styles.activeHeader}>
              <Badge label="ACTIVE VEHICLE" type="success" />
              <Text style={styles.activeRegNo}>{selectedVehicle.plate || 'No Plate Number'}</Text>
            </View>
            <View style={styles.activeBodyRow}>
              <View style={styles.activeIconCircle}>
                {selectedVehicle.type.includes('Truck') || selectedVehicle.type.includes('Ace') ? (
                  <TruckIcon color={COLORS.primary} size={44} />
                ) : (
                  <PackageIcon color={COLORS.primary} size={44} />
                )}
              </View>
              <View style={styles.activeDetails}>
                <Text style={styles.activeTypeTitle}>{selectedVehicle.type}</Text>
                <Text style={styles.activeCapacityText}>Load Capacity: <Text style={{ fontWeight: '700' }}>{selectedVehicle.capacity}</Text></Text>
                
                <View style={styles.activeStatusRow}>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusLabel}>RC Status: </Text>
                    <Text style={[
                      styles.statusVal, 
                      selectedVehicle.rcStatus === 'Verified' ? styles.statusValSuccess : styles.statusValPending
                    ]}>{selectedVehicle.rcStatus}</Text>
                  </View>
                  <View style={[styles.statusPill, { marginLeft: 8 }]}>
                    <Text style={styles.statusLabel}>Insurance: </Text>
                    <Text style={[
                      styles.statusVal, 
                      selectedVehicle.insuranceStatus === 'Active' ? styles.statusValSuccess : styles.statusValDanger
                    ]}>{selectedVehicle.insuranceStatus}</Text>
                  </View>
                </View>
              </View>
            </View>
          </Card>
        )}

        {/* Catalog Headline */}
        <View style={styles.catalogHeadingRow}>
          <View>
            <Text style={styles.catalogTitle}>My Logistics Fleet</Text>
            <Text style={styles.catalogSub}>Manage and register vehicles for logistics bookings</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
            <Text style={styles.addBtnText}>+ Add</Text>
          </TouchableOpacity>
        </View>

        {/* Complete scroll list of all 20 vehicles */}
        <View style={styles.gridContainer}>
          {vehicles.map((v) => {
            const isSelected = selectedVehicle?.id === v.id;
            return (
              <Card 
                key={v.id} 
                style={[styles.vehicleGridCard, isSelected ? styles.vehicleGridCardSelected : null]}
                onPress={() => handleSelectVehicle(v)}
              >
                <View style={styles.gridCardTop}>
                  <View style={[styles.gridIconCircle, isSelected ? styles.gridIconCircleSelected : null]}>
                    {v.type.includes('Truck') || v.type.includes('Ace') ? (
                      <TruckIcon color={isSelected ? COLORS.primaryDark : COLORS.textSecondary} size={24} />
                    ) : (
                      <PackageIcon color={isSelected ? COLORS.primaryDark : COLORS.textSecondary} size={24} />
                    )}
                  </View>
                  <Badge 
                    label={v.rcStatus || 'Pending'} 
                    type={v.rcStatus === 'Verified' ? 'success' : 'warning'} 
                    style={styles.gridBadge}
                  />
                </View>
                <Text style={styles.gridType} numberOfLines={1}>{v.type}</Text>
                <Text style={styles.gridCap}>{v.capacity}</Text>
              </Card>
            );
          })}
        </View>

      </ScrollView>

      {/* Register New Vehicle Mock Dialog Sheet */}
      {showAddModal && (
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView contentContainerStyle={styles.modalScrollContent} keyboardShouldPersistTaps="handled">
            <Card style={styles.modalCard}>
              <Text style={styles.modalTitle}>Register New Vehicle</Text>
              <Text style={styles.modalSub}>Select category and enter transport registration plate info.</Text>

              <Text style={styles.modalFieldLabel}>Vehicle Logistics Type</Text>
              <View style={styles.modalPicker}>
                {['Motorcycle', 'Scooty', 'Tata Ace (Open)', 'Pickup Truck (Open)'].map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.modalPickerPill, newType === type ? styles.modalPickerPillActive : null]}
                    onPress={() => {
                      setNewType(type);
                      setNewCapacity(type.includes('Ace') ? 'Up to 850 kg' : type.includes('Pickup') ? 'Up to 1.5 Tons' : 'Up to 20 kg');
                    }}
                  >
                    <Text style={[styles.modalPickerText, newType === type ? styles.modalPickerTextActive : null]}>{type}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Input
                label="Registration Plate Number (RC)"
                placeholder="e.g. KA-03-MX-1234"
                value={newRegNo}
                onChangeText={setNewRegNo}
              />

              <View style={styles.modalActions}>
                <Button
                  title="Cancel"
                  onPress={() => setShowAddModal(false)}
                  variant="outline"
                  disabled={isAddingVehicle}
                  style={{ flex: 1, marginRight: 8 }}
                />
                <Button
                  title="Submit Documents"
                  onPress={handleAddVehicle}
                  variant="primary"
                  loading={isAddingVehicle}
                  style={{ flex: 1, marginLeft: 8 }}
                />
              </View>
            </Card>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  
  // Active Selected vehicle
  activeVehicleCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: COLORS.secondary,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
    marginBottom: 16,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 10,
    marginBottom: 12,
  },
  activeRegNo: {
    fontSize: 14,
    color: COLORS.textOnPrimary,
    fontWeight: '800',
  },
  activeBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeIconCircle: {
    width: 65,
    height: 65,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  activeDetails: {
    flex: 1,
  },
  activeTypeTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textOnPrimary,
  },
  activeCapacityText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  activeStatusRow: {
    flexDirection: 'row',
    marginTop: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
  },
  statusVal: {
    fontSize: 9,
    fontWeight: '800',
  },
  statusValSuccess: {
    color: COLORS.primary,
  },
  statusValPending: {
    color: COLORS.warning,
  },
  statusValDanger: {
    color: COLORS.danger,
  },

  // Catalog grid
  catalogHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  catalogTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  catalogSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    width: width * 0.7,
  },
  addBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  vehicleGridCard: {
    width: '48%',
    padding: 12,
    borderRadius: 14,
    marginVertical: 5,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  vehicleGridCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  gridCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  gridIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridIconCircleSelected: {
    backgroundColor: COLORS.surface,
  },
  gridBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  gridType: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  gridCap: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 2,
  },

  // Modal overlay
  modalOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    zIndex: 10,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    padding: 20,
    borderRadius: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 16,
  },
  modalFieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  modalPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  modalPickerPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    marginRight: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalPickerPillActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  modalPickerText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  modalPickerTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 16,
  },
});
