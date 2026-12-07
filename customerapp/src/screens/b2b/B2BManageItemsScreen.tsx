import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, ScrollView, Switch, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { b2bApi, B2BItem, b2bErrorMessage } from './b2bApi';
import { B, B2BHeader, HeaderAction, Chip, ItemRow, Loading, Empty, PrimaryButton } from './b2bUi';

// The owner's catalogue across their businesses: add, edit, hide or delete
// products and services.
export default function B2BManageItemsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<B2BItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [type, setType] = useState<'' | 'product' | 'service'>('');

  const load = useCallback(async () => {
    try {
      setItems(await b2bApi.myItems());
    } catch (error) {
      console.warn('Failed to load my B2B items:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Hidden items stay in this list (greyed) but buyers no longer see them.
  const setActive = async (item: B2BItem, active: boolean) => {
    setItems((rows) => rows.map((row) => (row.id === item.id ? { ...row, active } : row)));
    try {
      await b2bApi.updateItem(item.id, { active });
    } catch (error) {
      setItems((rows) => rows.map((row) => (row.id === item.id ? { ...row, active: !active } : row)));
      Alert.alert('Could not update', b2bErrorMessage(error));
    }
  };

  const remove = (item: B2BItem) => {
    Alert.alert(`Delete "${item.name}"?`, 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await b2bApi.deleteItem(item.id);
            setItems((rows) => rows.filter((row) => row.id !== item.id));
          } catch (error) {
            Alert.alert('Could not delete', b2bErrorMessage(error));
          }
        },
      },
    ]);
  };

  const visible = type ? items.filter((item) => item.type === type) : items;

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title="Manage Products" onBack={() => navigation.goBack()} right={<HeaderAction icon="Plus" label="Add" onPress={() => navigation.navigate('B2BItemForm')} />} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          <Chip label={`All (${items.length})`} active={!type} onPress={() => setType('')} />
          <Chip label="Products" active={type === 'product'} onPress={() => setType('product')} />
          <Chip label="Services" active={type === 'service'} onPress={() => setType('service')} />
        </ScrollView>
      </View>
      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={B.primary} />}
          ListEmptyComponent={
            <Empty
              icon="Package"
              title="Nothing listed yet"
              subtitle="Add the products and services you offer so buyers can request quotes for them."
              action={<PrimaryButton label="Add Product / Service" icon="Plus" onPress={() => navigation.navigate('B2BItemForm')} />}
            />
          }
          renderItem={({ item }) => (
            <View style={{ opacity: item.active ? 1 : 0.6 }}>
              <ItemRow
                item={item}
                showBusiness
                onPress={() => navigation.navigate('B2BItemForm', { item })}
                trailing={
                  <View style={{ alignItems: 'center', marginLeft: 8 }}>
                    <Switch value={item.active} onValueChange={(value) => setActive(item, value)} trackColor={{ true: B.primary, false: '#CBD5E1' }} thumbColor="#fff" />
                    <Text style={{ color: B.faint, fontSize: 10.5, marginTop: 2 }}>{item.active ? 'Visible' : 'Hidden'}</Text>
                    <TouchableOpacity onPress={() => remove(item)} hitSlop={10} style={{ marginTop: 8 }}>
                      <LucideIcon name="Trash2" size={16} color={B.red} />
                    </TouchableOpacity>
                  </View>
                }
              />
            </View>
          )}
        />
      )}
    </View>
  );
}
