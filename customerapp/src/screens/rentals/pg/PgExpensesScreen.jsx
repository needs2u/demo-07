import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, errorText, inr, dayLabel, monthLabel, thisMonth, todayStr, EXPENSE_CATEGORIES, expenseCategory } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, MonthSwitcher, Empty, Sheet, Field, DateField, Chips, Label, NAVY } from './components';

const CATEGORY_CHIPS = EXPENSE_CATEGORIES.map((c) => ({ value: c.key, label: c.label }));

export default function PgExpensesScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [month, setMonth] = useState(thisMonth());
  const [filter, setFilter] = useState('all');
  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await pgApi.expenses(pgId, month));
    } catch (e) {
      Alert.alert('Could not load expenses', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, month]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openNew = () => setForm({ category: filter === 'all' ? 'electricity' : filter, title: '', amount: '', spentOn: todayStr(), note: '' });
  const openEdit = (e) => setForm({ id: e.id, category: e.category, title: e.title, amount: String(e.amount), spentOn: e.spentOn, note: e.note || '' });

  const save = async () => {
    if (!Number(form.amount)) return Alert.alert('Amount', 'Please enter the amount.');
    setSaving(true);
    try {
      const body = { ...form, amount: Number(form.amount) };
      if (form.id) await pgApi.updateExpense(pgId, form.id, body);
      else await pgApi.addExpense(pgId, body);
      setForm(null);
      if (form.spentOn.slice(0, 7) !== month) setMonth(form.spentOn.slice(0, 7));
      else load();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = () => Alert.alert('Delete this expense?', undefined, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await pgApi.deleteExpense(pgId, form.id);
          setForm(null);
          load();
        } catch (e) {
          Alert.alert('Could not delete', errorText(e));
        }
      },
    },
  ]);

  const list = (data?.expenses || []).filter((e) => filter === 'all' || e.category === filter);
  const shownTotal = list.reduce((n, e) => n + e.amount, 0);

  return (
    <Screen title="Expenses" onBack={() => navigation.goBack()}>
      <View className="bg-white border-b border-slate-200 pt-3">
        <View className="px-4"><MonthSwitcher month={month} onChange={(m) => { setData(null); setMonth(m); }} max={thisMonth()} /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 6 }}>
          {[{ key: 'all', label: 'All' }, ...EXPENSE_CATEGORIES].map((c) => (
            <TouchableOpacity key={c.key} onPress={() => setFilter(c.key)} className="px-3.5 py-2 rounded-full" style={{ backgroundColor: filter === c.key ? NAVY : '#F1F5F9' }}>
              <Text style={{ color: filter === c.key ? '#FFFFFF' : '#475569' }} className="text-[13px] font-semibold">{c.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        {!data ? <Loading /> : (
          <>
            <Card className="mb-3 flex-row items-center justify-between">
              <View>
                <Text className="text-xs text-slate-500">{filter === 'all' ? `Total for ${monthLabel(month)}` : `${expenseCategory(filter).label} in ${monthLabel(month)}`}</Text>
                <Text className="text-xl font-extrabold text-slate-800">{inr(shownTotal)}</Text>
              </View>
              <Ionicons name="trending-down" size={28} color="#DC2626" />
            </Card>
            {list.length ? list.map((e) => {
              const c = expenseCategory(e.category);
              return (
                <Card key={e.id} onPress={() => openEdit(e)} className="mb-2 flex-row items-center py-3">
                  <View style={{ backgroundColor: `${c.color}1A` }} className="w-10 h-10 rounded-xl items-center justify-center">
                    <Ionicons name={c.icon} size={20} color={c.color} />
                  </View>
                  <View className="flex-1 ml-3">
                    <Text className="text-[15px] font-bold text-slate-800" numberOfLines={1}>{e.title}</Text>
                    <Text className="text-xs text-slate-500 mt-0.5">{`${dayLabel(e.spentOn)} · ${c.label}`}</Text>
                  </View>
                  <Text className="text-[15px] font-bold text-slate-800">{inr(e.amount)}</Text>
                </Card>
              );
            }) : <Empty icon="receipt-outline" title="No expenses" body="Add bills and costs to see your real profit in Reports." />}
          </>
        )}
      </ScrollView>

      <BottomBar><Button title="Add Expense" icon="add-circle-outline" onPress={openNew} /></BottomBar>

      <Sheet visible={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit expense' : 'Add expense'}>
        {form ? (
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            <Label required>Category</Label>
            <Chips options={CATEGORY_CHIPS} value={form.category} onChange={(category) => setForm({ ...form, category })} className="mb-4" />
            <Field label="Title" value={form.title} onChangeText={(title) => setForm({ ...form, title })} placeholder={`e.g. ${expenseCategory(form.category).label} bill`} maxLength={100} />
            <Field label="Amount" required value={form.amount} onChangeText={(v) => setForm({ ...form, amount: v.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" placeholder="₹" />
            <DateField label="Date" required value={form.spentOn} onChange={(spentOn) => setForm({ ...form, spentOn })} maxDate={todayStr()} />
            <Field label="Note" value={form.note} onChangeText={(note) => setForm({ ...form, note })} placeholder="Optional" maxLength={300} />
            <Button title={form.id ? 'Save changes' : 'Add expense'} onPress={save} loading={saving} />
            {form.id ? <Button title="Delete" variant="danger" className="mt-2.5" onPress={remove} /> : null}
          </ScrollView>
        ) : null}
      </Sheet>
    </Screen>
  );
}
