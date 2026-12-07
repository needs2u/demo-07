// The PG's cash book: money in (rent, charges, deposits taken) and out
// (expenses, deposits refunded) for a month or a whole year, with the opening
// balance carried from before and the running cash in hand. Shares as a PDF.
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pgApi, errorText, inr, thisMonth, monthLabel } from './pgApi';
import { Screen, Loading, Card, Segments, MonthSwitcher, InfoRow, LedgerRows, Empty, NAVY, GREEN, RED } from './components';
import { sharePdf, cashBookHtml } from './pgPrint';

const pad = (n) => String(n).padStart(2, '0');
const monthEnd = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return `${m}-${pad(new Date(y, mo, 0).getDate())}`;
};

export default function PgCashBookScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [period, setPeriod] = useState('month');
  const [month, setMonth] = useState(thisMonth());
  const [year, setYear] = useState(Number(thisMonth().slice(0, 4)));
  const [book, setBook] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const range = period === 'month' ? [`${month}-01`, monthEnd(month)] : [`${year}-01-01`, `${year}-12-31`];

  const load = useCallback(async () => {
    try {
      setBook(await pgApi.cashBook(pgId, range[0], range[1]));
    } catch (e) {
      Alert.alert('Could not load the cash book', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, range[0], range[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setBook(null);
    load();
  }, [load]);

  const pdf = book ? (
    <TouchableOpacity onPress={() => sharePdf(cashBookHtml(book), `cash-book-${range[0]}`)} hitSlop={10} accessibilityLabel="Share as PDF">
      <Ionicons name="share-outline" size={22} color={NAVY} />
    </TouchableOpacity>
  ) : null;

  const thisYear = Number(thisMonth().slice(0, 4));

  return (
    <Screen title="Ledger Book" onBack={() => navigation.goBack()} right={pdf}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        <Segments options={[{ value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} value={period} onChange={setPeriod} className="mb-3" />
        {period === 'month' ? <MonthSwitcher month={month} onChange={setMonth} max={thisMonth()} /> : (
          <View className="flex-row items-center justify-between bg-white rounded-xl border border-slate-200 px-2 py-2">
            <TouchableOpacity onPress={() => setYear(year - 1)} hitSlop={10} className="p-1"><Ionicons name="chevron-back" size={20} color={NAVY} /></TouchableOpacity>
            <Text className="text-[15px] font-bold text-slate-800">{`Jan – Dec ${year}`}</Text>
            <TouchableOpacity onPress={() => setYear(year + 1)} disabled={year >= thisYear} hitSlop={10} className="p-1">
              <Ionicons name="chevron-forward" size={20} color={year >= thisYear ? '#CBD5E1' : NAVY} />
            </TouchableOpacity>
          </View>
        )}

        {!book ? <View className="py-16"><Loading /></View> : (
          <>
            <Card className="mt-3" style={{ backgroundColor: NAVY, borderColor: NAVY }}>
              <Text className="text-[13px]" style={{ color: '#C7D2FE' }}>{`Cash in hand at the end of ${period === 'month' ? monthLabel(month) : year}`}</Text>
              <Text className="text-3xl font-extrabold text-white mt-0.5">{inr(book.totals.closing)}</Text>
              <View className="flex-row mt-3 pt-3" style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)', gap: 8 }}>
                {[['Opening', inr(book.opening), '#FFFFFF'], ['Money in', `+${inr(book.totals.moneyIn)}`, '#86EFAC'], ['Money out', `-${inr(book.totals.moneyOut)}`, '#FCA5A5']].map(([k, v, c]) => (
                  <View key={k} className="flex-1">
                    <Text className="text-[11px]" style={{ color: '#C7D2FE' }}>{k}</Text>
                    <Text className="text-[15px] font-bold" style={{ color: c }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
                  </View>
                ))}
              </View>
            </Card>

            <Card className="mt-3 py-2">
              <InfoRow label="Rent received" value={inr(book.totals.rentIn)} valueColor={GREEN} />
              <InfoRow label="Extra charges received" value={inr(book.totals.chargesIn)} valueColor={GREEN} />
              <InfoRow label="Security deposits taken" value={inr(book.totals.depositsIn)} valueColor={GREEN} />
              <InfoRow label="Expenses" value={inr(book.totals.expensesOut)} valueColor={RED} />
              <InfoRow label="Deposits refunded" value={inr(book.totals.refundsOut)} valueColor={RED} />
            </Card>

            <Text className="text-[15px] font-bold text-slate-800 mt-5 mb-2">Entries</Text>
            {book.entries.length ? (
              <LedgerRows cash inr={inr} entries={[{ date: book.from, type: 'deposit_in', title: 'Opening balance', ref: null, debit: 0, credit: 0, balance: book.opening }, ...book.entries]} />
            ) : <Empty icon="book-outline" title="Nothing this period" body="Payments, deposits, expenses and refunds show up here." />}
            <Text className="text-xs text-slate-400 mt-2 text-center">Rent paid out of a deposit is not cash, so it is not counted again here. A deposit counts as received on the tenant's joining day.</Text>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
