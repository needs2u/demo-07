import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Alert, RefreshControl } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { renderPrintDocument } from '../../../lib/printDocument';
import { sharePdf } from '../../../lib/sharePdf';
import { pgApi, errorText, inr, monthLabel, thisMonth, METHOD_LABEL, expenseCategory } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, MonthSwitcher, NAVY, GREEN, RED, AMBER } from './components';

const Donut = ({ percent, size = 120, stroke = 16 }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#FDE68A" strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={GREEN} strokeWidth={stroke} fill="none" strokeDasharray={`${(c * percent) / 100} ${c}`} strokeLinecap={percent > 0 && percent < 100 ? 'round' : 'butt'} />
      </Svg>
      <Text className="text-2xl font-extrabold text-slate-800">{`${percent}%`}</Text>
    </View>
  );
};

const Bar = ({ label, value, max, color }) => (
  <View className="mb-2.5">
    <View className="flex-row justify-between mb-1">
      <Text className="text-[13px] text-slate-600">{label}</Text>
      <Text className="text-[13px] font-bold text-slate-800">{inr(value)}</Text>
    </View>
    <View className="h-2 bg-slate-100 rounded-full overflow-hidden">
      <View style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%`, backgroundColor: color }} className="h-full rounded-full" />
    </View>
  </View>
);

export default function PgReportsScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [month, setMonth] = useState(thisMonth());
  const [r, setR] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      setR(await pgApi.reports(pgId, month));
    } catch (e) {
      Alert.alert('Could not load the report', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, month]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const download = async () => {
    setExporting(true);
    try {
      const html = renderPrintDocument({
        tone: 'statement',
        pageTitle: `${r.property.title} - ${monthLabel(month)}`,
        heading: 'PG Monthly Report',
        reference: monthLabel(month),
        meta: [
          ['PG', r.property.title],
          ['Address', r.property.location],
          ['Occupancy', `${r.occupancy.occupied} of ${r.occupancy.beds} beds (${r.occupancy.percent}%)`],
          ['Rent due this month', inr(r.rent.expected)],
          ['Rent pending', inr(r.rent.pending)],
          ['Tenants joined / left', `${r.tenantsJoined} / ${r.tenantsLeft}`],
        ],
        rowsTitle: 'Income and expenses',
        rows: [
          ...Object.entries(r.incomeByMethod).map(([m, v]) => ({ label: `Rent received: ${METHOD_LABEL[m] || m}`, amount: inr(v) })),
          { label: 'Total income', amount: inr(r.income), kind: 'normal' },
          ...Object.entries(r.expensesByCategory).map(([k, v]) => ({ label: `Expense: ${expenseCategory(k).label}`, amount: `- ${inr(v)}`, kind: 'deduction' })),
        ],
        total: { label: r.net >= 0 ? 'Net profit' : 'Net loss', amount: inr(r.net) },
        closingLine: 'Generated with Needs2U PG Management.',
      });
      await sharePdf(html, `PG-Report-${month}`, 'Download Report');
    } catch (e) {
      console.warn('PG report PDF failed:', e?.message);
      Alert.alert('Could not create the PDF', 'Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const maxExpense = r ? Math.max(0, ...Object.values(r.expensesByCategory)) : 0;

  return (
    <Screen title="PG Reports" onBack={() => navigation.goBack()}>
      <View className="px-4 py-3 bg-white border-b border-slate-200">
        <MonthSwitcher month={month} onChange={(m) => { setR(null); setMonth(m); }} max={thisMonth()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        {!r ? <Loading /> : (
          <>
            <View className="flex-row" style={{ gap: 10 }}>
              <Card className="flex-1 py-3">
                <Text className="text-xs text-slate-500">Total Income</Text>
                <View className="flex-row items-center mt-0.5">
                  <Ionicons name="arrow-up" size={16} color={GREEN} />
                  <Text style={{ color: GREEN }} className="text-lg font-extrabold ml-0.5">{inr(r.income)}</Text>
                </View>
              </Card>
              <Card className="flex-1 py-3">
                <Text className="text-xs text-slate-500">Total Expenses</Text>
                <View className="flex-row items-center mt-0.5">
                  <Ionicons name="arrow-down" size={16} color={RED} />
                  <Text style={{ color: RED }} className="text-lg font-extrabold ml-0.5">{inr(r.expenses)}</Text>
                </View>
              </Card>
            </View>
            <Card className="mt-2.5 flex-row items-center justify-between">
              <Text className="text-[14px] font-semibold text-slate-600">{r.net >= 0 ? 'Net profit' : 'Net loss'}</Text>
              <Text style={{ color: r.net >= 0 ? GREEN : RED }} className="text-xl font-extrabold">{inr(r.net)}</Text>
            </Card>

            <Card className="mt-2.5 flex-row items-center">
              <Donut percent={r.occupancy.percent} />
              <View className="ml-5 flex-1">
                <Text className="text-[15px] font-bold text-slate-800 mb-2">Occupancy (now)</Text>
                <View className="flex-row items-center mb-1"><View style={{ backgroundColor: GREEN }} className="w-2.5 h-2.5 rounded-full mr-2" /><Text className="text-[13px] text-slate-600">{`Occupied: ${r.occupancy.occupied}`}</Text></View>
                <View className="flex-row items-center mb-1"><View style={{ backgroundColor: '#FDE68A' }} className="w-2.5 h-2.5 rounded-full mr-2" /><Text className="text-[13px] text-slate-600">{`Vacant: ${r.occupancy.vacant}`}</Text></View>
                <Text className="text-xs text-slate-400 mt-1">{`${r.tenantsJoined} joined · ${r.tenantsLeft} left this month`}</Text>
              </View>
            </Card>

            <Card className="mt-2.5">
              <Text className="text-[15px] font-bold text-slate-800 mb-3">{`Rent for ${monthLabel(month)}`}</Text>
              <Bar label="Due" value={r.rent.expected} max={r.rent.expected} color={NAVY} />
              <Bar label="Collected" value={r.rent.collected} max={r.rent.expected} color={GREEN} />
              <Bar label="Pending" value={r.rent.pending} max={r.rent.expected} color={AMBER} />
            </Card>

            <Card className="mt-2.5">
              <Text className="text-[15px] font-bold text-slate-800 mb-3">Expenses by category</Text>
              {Object.keys(r.expensesByCategory).length ? Object.entries(r.expensesByCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                <Bar key={k} label={expenseCategory(k).label} value={v} max={maxExpense} color={expenseCategory(k).color} />
              )) : <Text className="text-sm text-slate-500">No expenses this month.</Text>}
            </Card>
          </>
        )}
      </ScrollView>
      <BottomBar><Button title="Download Report" icon="download-outline" onPress={download} loading={exporting} disabled={!r} /></BottomBar>
    </Screen>
  );
}
