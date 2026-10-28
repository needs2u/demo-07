import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Alert, DeviceEventEmitter } from 'react-native';
import { KeyboardAwareFlatList } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';

export const WalletScreen: React.FC<RootStackScreenProps<'Wallet'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { walletBalance, transactions, addWalletFunds, fetchTransactions, cart } = useStore(
    useShallow((state) => ({
      walletBalance: state.walletBalance,
      transactions: state.transactions,
      addWalletFunds: state.addWalletFunds,
      fetchTransactions: state.fetchTransactions,
      cart: state.cart,
    }))
  );
  const [rechargeAmount, setRechargeAmount] = useState('');
  const { t } = useTranslation();

  React.useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // Opens a real online checkout for the amount and only credits the
  // wallet after that payment is verified server-side — this used to credit
  // the wallet directly with no payment collected at all.
  const handleAddFunds = (amount: number) => {
    if (!amount || amount <= 0) return;
    const rechargeRef = `wallet_${Date.now()}`;
    const cleanup = () => {
      successSub.remove();
      failSub.remove();
      cancelSub.remove();
    };
    const successSub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${rechargeRef}`, async (proof: any) => {
      cleanup();
      const ok = await addWalletFunds({ orderId: proof.orderId, paymentId: proof.paymentId, signature: proof.signature });
      if (ok) {
        Alert.alert(
          t('recharge_success_title'),
          t('recharge_success_msg').replace('{amount}', amount.toFixed(2)),
          [{ text: t('recharge_success_btn') }]
        );
      } else {
        Alert.alert(t('error'), 'Payment succeeded but we could not update your wallet. Please contact support with your payment ID.');
      }
    });
    const failSub = DeviceEventEmitter.addListener(`PAYMENT_FAILED_${rechargeRef}`, () => {
      cleanup();
    });
    const cancelSub = DeviceEventEmitter.addListener(`PAYMENT_CANCELLED_${rechargeRef}`, () => {
      cleanup();
    });
    navigation.navigate('PaymentCheckout', {
      amount: Math.round(amount * 100),
      bookingId: rechargeRef,
      purpose: 'wallet',
    });
  };

  const handleCustomAddFunds = () => {
    const amt = parseFloat(rechargeAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert(t('invalid_amount_title'), t('invalid_amount_msg'), [{ text: t('ok') }]);
      return;
    }
    handleAddFunds(amt);
    setRechargeAmount('');
  };

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTransactions();
    setRefreshing(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100 flex-row justify-between items-center">
        <View className="flex-row items-center">
          <BackButton
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'HomeTab' }))}
            style={{ marginRight: 12 }}
          />
          <Text className="text-slate-800 font-extrabold text-lg">{t('my_wallet')}</Text>
        </View>

        <TouchableOpacity 
          onPress={() => navigation.navigate('Cart')}
          className="p-2.5 rounded-full relative active:scale-95 ml-2"
          style={{ backgroundColor: '#1D4ED8' }}
        >
          <LucideIcon name="ShoppingCart" size={18} color="#FFFFFF" />
          {cart.length > 0 && (
            <View className="absolute -top-1 -right-1 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
              <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAwareFlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        refreshing={refreshing}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
        onRefresh={onRefresh}
        contentContainerStyle={{ padding: 20 }}
        ListHeaderComponent={
          <View className="mb-6 space-y-6">
            {/* Holographic Balance Card */}
            <View 
              className="bg-primary-brand rounded-3xl p-6 border border-[#083281] relative overflow-hidden"
              style={styles.balanceCard}
            >
              {/* Graphic Overlays */}
              <View className="absolute -top-16 -right-16 w-44 h-44 bg-[#083281] rounded-full opacity-30" />
              <View className="absolute -bottom-10 -left-10 w-32 h-32 bg-[#083281] rounded-full opacity-20" />

              <View className="flex-row justify-between items-center mb-6">
                <Text className="text-blue-200 text-xs font-bold uppercase tracking-wider">{t('available_balance')}</Text>
                <LucideIcon name="Wallet" size={24} color="#ffffff" />
              </View>

              <Text className="text-white text-4xl font-extrabold tracking-tight">
                ₹{walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
              
              <Text className="text-blue-200 text-xxs font-bold uppercase tracking-wider mt-4">
                {t('virtual_card')}
              </Text>
            </View>

            {/* Quick Recharge Card */}
            <View className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm">
              <Text className="text-slate-800 font-extrabold text-base mb-3">{t('recharge_wallet')}</Text>
              
              {/* Quick options */}
              <View className="flex-row justify-between mb-4">
                {[500, 1000, 2000].map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    className="bg-primary-50 border border-[#083281] px-4 py-2.5 rounded-2xl flex-1 mx-1 items-center active:bg-primary-100"
                    onPress={() => handleAddFunds(amt)}
                  >
                    <Text className="text-primary-brand font-extrabold text-xs">+₹{amt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Custom input */}
              <View className="flex-row items-center border border-slate-200 rounded-2xl bg-slate-50 px-4 py-3">
                <Text className="text-slate-500 font-bold text-base mr-2">₹</Text>
                <TextInput
                  placeholder={t('enter_amount')}
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                  value={rechargeAmount}
                  onChangeText={setRechargeAmount}
                  className="flex-1 text-slate-700 font-bold text-sm p-0"
                />
                <TouchableOpacity 
                  className="bg-primary-brand px-4 py-2 rounded-xl"
                  style={styles.addBtn}
                  onPress={handleCustomAddFunds}
                >
                  <Text className="text-white font-bold text-xs">{t('add')}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text className="text-slate-800 font-extrabold text-base">{t('transaction_history')}</Text>
          </View>
        }
        ListEmptyComponent={
          <View className="items-center justify-center py-10 bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
            <LucideIcon name="History" size={36} color="#cbd5e1" className="mb-2" />
            <Text className="text-slate-400 font-bold">{t('no_transactions')}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex-row items-center justify-between mb-3">
            <View className="flex-row items-center flex-1 mr-4">
              <View className={`p-2.5 rounded-xl mr-3 ${item.type === 'credit' ? 'bg-[#eaf5e8]' : 'bg-rose-50'}`}>
                <LucideIcon 
                  name={item.type === 'credit' ? 'ArrowUpRight' : 'ArrowDownLeft'} 
                  size={18} 
                  color={item.type === 'credit' ? '#2CA01C' : '#ef4444'} 
                />
              </View>
              <View className="flex-1">
                <Text className="text-slate-800 font-extrabold text-sm" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text className="text-slate-400 text-xxs font-semibold mt-0.5">
                  {new Date(item.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </Text>
              </View>
            </View>

            <View className="items-end">
              <Text className={`font-extrabold text-sm ${item.type === 'credit' ? 'text-[#2CA01C]' : 'text-slate-800'}`}>
                {item.type === 'credit' ? '+' : '-'}₹{Number(item.amount || 0).toFixed(2)}
              </Text>
              <Text className="text-slate-400 text-xxs font-bold mt-0.5 uppercase tracking-wide">
                {item.status}
              </Text>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  balanceCard: {
    backgroundColor: '#063970',
    shadowColor: '#063970',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  addBtn: {
    backgroundColor: '#063970',
  }
});

export default WalletScreen;
