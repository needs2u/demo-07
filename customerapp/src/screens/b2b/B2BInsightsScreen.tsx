import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LucideIcon } from '../../components/LucideIcon';
import { b2bApi, B2BBusiness, B2BInsightPerson, B2BInsights, B2BPlan } from './b2bApi';
import { B, B2BHeader, Chip, Empty, Loading, PrimaryButton, SectionHeader, Tx } from './b2bUi';
import { planDate } from './b2bPlanText';

// What an owner can learn about a listing: how many people viewed it and
// found it in search (every plan), and who they were, what they searched
// and day-by-day charts (as far as the business's premium plan allows).

const RANGES = [7, 30, 90, 365];
const rangeLabel = (days: number) => (days === 365 ? '12 months' : `${days} days`);
const shortDay = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const ago = (iso: string) => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return minutes <= 1 ? 'just now' : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days} day${days === 1 ? '' : 's'} ago` : planDate(iso);
};

// At most 30 bars: a long period is shown in weeks or months.
const toBars = (series: NonNullable<B2BInsights['series']>) => {
  const size = Math.max(1, Math.ceil(series.length / 30));
  const bars: { day: string; views: number; searches: number }[] = [];
  for (let i = 0; i < series.length; i += size) {
    const chunk = series.slice(i, i + size);
    bars.push({
      day: chunk[0].day,
      views: chunk.reduce((n, r) => n + r.views, 0),
      searches: chunk.reduce((n, r) => n + r.searches, 0),
    });
  }
  return bars;
};

const Locked: React.FC<{ icon: string; title: string; text: string; plans: string; onUpgrade: () => void }> = ({ icon, title, text, plans, onUpgrade }) => (
  <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 16, alignItems: 'center' }}>
    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: B.amberSoft, alignItems: 'center', justifyContent: 'center' }}>
      <LucideIcon name={icon} size={20} color={B.amber} />
    </View>
    <Tx style={{ color: B.text, fontWeight: '800', fontSize: 15, marginTop: 10, textAlign: 'center' }}>{title}</Tx>
    <Tx style={{ color: B.muted, fontSize: 13, marginTop: 4, textAlign: 'center', lineHeight: 18 }}>{text}</Tx>
    {plans ? <Tx style={{ color: B.faint, fontSize: 12, marginTop: 6, textAlign: 'center' }}>{`Included in ${plans}`}</Tx> : null}
    <PrimaryButton label="See plans" icon="Gem" onPress={onUpgrade} style={{ marginTop: 12, alignSelf: 'stretch' }} />
  </View>
);

const PersonRow: React.FC<{ person: B2BInsightPerson; detail: string }> = ({ person, detail }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 12, marginBottom: 8 }}>
    <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: B.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: B.primary, fontWeight: '800', fontSize: 15 }}>{(person.name || '?').trim().charAt(0).toUpperCase()}</Text>
    </View>
    <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
      <Text style={{ color: B.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{person.name}</Text>
      <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>{detail}</Text>
    </View>
    {person.phone ? (
      <TouchableOpacity onPress={() => Linking.openURL(`tel:${person.phone}`)} hitSlop={8} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: B.greenSoft, alignItems: 'center', justifyContent: 'center', marginLeft: 8 }} accessibilityLabel={`Call ${person.name}`}>
        <LucideIcon name="PhoneCall" size={16} color={B.green} />
      </TouchableOpacity>
    ) : null}
  </View>
);

const MoreRow: React.FC<{ count: number; onUpgrade: () => void }> = ({ count, onUpgrade }) => (
  <TouchableOpacity onPress={onUpgrade} activeOpacity={0.85} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: B.amberSoft, borderRadius: 12, padding: 12, marginBottom: 8 }}>
    <LucideIcon name="Lock" size={16} color={B.amber} />
    <Tx style={{ color: B.text, fontSize: 13, fontWeight: '600', marginLeft: 8, flex: 1 }}>{`${count} more ${count === 1 ? 'person' : 'people'}: upgrade your plan to see them`}</Tx>
    <LucideIcon name="ChevronRight" size={16} color={B.muted} />
  </TouchableOpacity>
);

export default function B2BInsightsScreen({ navigation, route }: any) {
  const [businesses, setBusinesses] = useState<B2BBusiness[]>([]);
  const [businessId, setBusinessId] = useState<string | undefined>(route.params?.businessId);
  const [plans, setPlans] = useState<B2BPlan[]>([]);
  const [days, setDays] = useState(30);
  const [data, setData] = useState<B2BInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadInsights = useCallback(async (id: string | undefined, range: number) => {
    setData(id ? await b2bApi.insights(id, range) : null);
  }, []);

  const load = useCallback(async () => {
    try {
      const [mine, offered] = await Promise.all([b2bApi.myBusinesses(), b2bApi.plans()]);
      setBusinesses(mine);
      setPlans(offered.plans);
      setBusinessId((id) => (id && mine.some((b) => b.id === id) ? id : mine[0]?.id));
    } catch (error) {
      console.warn('Failed to load B2B insights:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    loadInsights(businessId, days).catch((error) => console.warn('Failed to load B2B insights:', error));
  }, [businessId, days, loadInsights]);

  const upgrade = () => navigation.navigate('Subscriptions', { businessId });
  // Paid plans on sale that include a feature, for "Included in …".
  const plansWith = (key: string) =>
    plans.filter((p) => !p.isFree && p.features[key]?.enabled).map((p) => p.name).join(', ');

  const totals = data?.totals;
  const analytics = !!data?.features.analytics?.enabled;
  const ranges = analytics ? RANGES.filter((d) => d <= (data?.maxDays || 30)) : [];
  const bars = data?.series ? toBars(data.series) : [];
  const maxBar = Math.max(1, ...bars.map((b) => Math.max(b.views, b.searches)));

  const stats = totals ? [
    { label: 'Page views', value: totals.views, icon: 'Eye', bg: '#DBEAFE', fg: '#1D4ED8' },
    { label: 'People who viewed', value: totals.viewers, icon: 'Users', bg: '#EDE9FE', fg: '#7C3AED' },
    { label: 'Found in search', value: totals.searches, icon: 'Search', bg: '#DCFCE7', fg: '#16A34A' },
    { label: 'People who found you', value: totals.searchers, icon: 'Users', bg: '#FFEDD5', fg: '#EA580C' },
    { label: 'Enquiries', value: totals.enquiries, icon: 'ClipboardList', bg: '#FEF3C7', fg: '#D97706' },
  ] : [];

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title="Business Insights" onBack={() => navigation.goBack()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); loadInsights(businessId, days).catch(() => undefined); }} tintColor={B.primary} />}
      >
        {loading ? (
          <Loading />
        ) : businesses.length === 0 ? (
          <Empty icon="Store" title="You have not listed a business yet" subtitle="List your business to see who views and searches for it." />
        ) : !data ? (
          <Loading />
        ) : (
          <>
            {businesses.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
                {businesses.map((b) => (
                  <Chip key={b.id} label={b.name} active={b.id === businessId} onPress={() => setBusinessId(b.id)} />
                ))}
              </ScrollView>
            ) : null}

            <TouchableOpacity onPress={upgrade} activeOpacity={0.85} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 14 }}>
              <LucideIcon name="Gem" size={20} color={data.plan?.color || B.primary} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={{ color: B.text, fontWeight: '800', fontSize: 15 }}>{`${data.plan?.name || 'Free'} plan`}</Text>
                <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }}>
                  {data.subscription ? `Until ${planDate(data.subscription.endsAt)}` : 'Upgrade to see who viewed and searched for you'}
                </Text>
              </View>
              <Tx style={{ color: B.primary, fontWeight: '700', fontSize: 13 }}>{data.plan?.isFree === false ? 'Manage' : 'Upgrade'}</Tx>
            </TouchableOpacity>

            {ranges.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }} contentContainerStyle={{ gap: 8 }}>
                {ranges.map((d) => <Chip key={d} label={`Last ${rangeLabel(d)}`} active={d === data.days} onPress={() => setDays(d)} />)}
              </ScrollView>
            ) : (
              <Tx style={{ color: B.muted, fontSize: 12.5, marginTop: 14 }}>{`Last ${rangeLabel(data.days)}`}</Tx>
            )}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, marginTop: 8 }}>
              {stats.map((stat) => (
                <View key={stat.label} style={{ width: '50%', padding: 5 }}>
                  <View style={{ backgroundColor: stat.bg, borderRadius: 14, padding: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <LucideIcon name={stat.icon} size={14} color={stat.fg} />
                      <Tx style={{ color: B.text, fontWeight: '600', fontSize: 12, marginLeft: 5, flexShrink: 1 }} numberOfLines={1}>{stat.label}</Tx>
                    </View>
                    <Text style={{ color: B.text, fontWeight: '800', fontSize: 22, marginTop: 6 }}>{String(stat.value)}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={{ marginTop: 18 }}>
              <SectionHeader title="Activity" />
              {data.series ? (
                <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120 }}>
                    {bars.map((bar) => (
                      <View key={bar.day} style={{ flex: 1, height: '100%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' }}>
                        <View style={{ width: '38%', height: `${(bar.views / maxBar) * 100}%`, minHeight: bar.views ? 2 : 0, backgroundColor: B.primary, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
                        <View style={{ width: '38%', height: `${(bar.searches / maxBar) * 100}%`, minHeight: bar.searches ? 2 : 0, backgroundColor: B.amber, borderTopLeftRadius: 2, borderTopRightRadius: 2, marginLeft: 1 }} />
                      </View>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                    <Text style={{ color: B.faint, fontSize: 11 }}>{bars[0] ? shortDay(bars[0].day) : ''}</Text>
                    <Text style={{ color: B.faint, fontSize: 11 }}>Today</Text>
                  </View>
                  <View style={{ flexDirection: 'row', marginTop: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 16 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: B.primary, marginRight: 6 }} />
                      <Tx style={{ color: B.muted, fontSize: 12 }}>Page views</Tx>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: B.amber, marginRight: 6 }} />
                      <Tx style={{ color: B.muted, fontSize: 12 }}>Found in search</Tx>
                    </View>
                  </View>
                </View>
              ) : (
                <Locked icon="Activity" title="Day-by-day charts" text="See when people view your page and find you in search." plans={plansWith('analytics')} onUpgrade={upgrade} />
              )}
            </View>

            <View style={{ marginTop: 18 }}>
              <SectionHeader title="Who viewed your page" />
              {!data.viewers.enabled ? (
                <Locked
                  icon="Eye"
                  title={totals!.viewers > 0 ? `${totals!.viewers} ${totals!.viewers === 1 ? 'person' : 'people'} viewed your page` : 'See who views your page'}
                  text="Find out who they are, and follow up while they are still looking."
                  plans={plansWith('profileViewers')}
                  onUpgrade={upgrade}
                />
              ) : data.viewers.items.length === 0 ? (
                <Empty icon="Eye" title="No views yet in this period" subtitle="People who open your business page will appear here." />
              ) : (
                <>
                  {data.viewers.items.map((person, index) => (
                    <PersonRow key={`${person.name}-${index}`} person={person} detail={`${ago(person.lastAt)}${person.count > 1 ? ` · ${person.count} visits` : ''}`} />
                  ))}
                  {data.viewers.hidden > 0 ? <MoreRow count={data.viewers.hidden} onUpgrade={upgrade} /> : null}
                </>
              )}
            </View>

            <View style={{ marginTop: 18 }}>
              <SectionHeader title="Who searched and found you" />
              {!data.searchers.enabled ? (
                <Locked
                  icon="Search"
                  title={totals!.searchers > 0 ? `${totals!.searchers} ${totals!.searchers === 1 ? 'person' : 'people'} found you in search` : 'See who finds you in search'}
                  text="Find out who searched, and what they were looking for."
                  plans={plansWith('searchAppearances')}
                  onUpgrade={upgrade}
                />
              ) : data.searchers.items.length === 0 ? (
                <Empty icon="Search" title="No searches yet in this period" subtitle="People whose search results show your business will appear here." />
              ) : (
                <>
                  {data.searchers.items.map((person, index) => (
                    <PersonRow key={`${person.name}-${index}`} person={person} detail={`${person.query ? `Searched “${person.query}” · ` : ''}${ago(person.lastAt)}`} />
                  ))}
                  {data.searchers.hidden > 0 ? <MoreRow count={data.searchers.hidden} onUpgrade={upgrade} /> : null}
                </>
              )}
              {(data.viewers.enabled || data.searchers.enabled) && !data.features.viewerPhones?.enabled ? (
                <TouchableOpacity onPress={upgrade} activeOpacity={0.85} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                  <LucideIcon name="Lock" size={13} color={B.muted} />
                  <Tx style={{ color: B.muted, fontSize: 12, marginLeft: 6 }}>Phone numbers are shown on higher plans</Tx>
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={{ marginTop: 18 }}>
              <SectionHeader title="What people searched" />
              {!data.keywords.enabled ? (
                <Locked icon="Tag" title="Search words" text="See the words people typed when your business came up." plans={plansWith('searchKeywords')} onUpgrade={upgrade} />
              ) : data.keywords.items.length === 0 ? (
                <Empty icon="Tag" title="No searches yet in this period" />
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {data.keywords.items.map((k) => (
                    <View key={k.query} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: B.border, paddingHorizontal: 12, paddingVertical: 7 }}>
                      <Text style={{ color: B.text, fontSize: 13, fontWeight: '600' }}>{k.query}</Text>
                      <Text style={{ color: B.muted, fontSize: 12, marginLeft: 6 }}>{String(k.count)}</Text>
                    </View>
                  ))}
                  {data.keywords.hidden > 0 ? (
                    <TouchableOpacity onPress={upgrade} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: B.amberSoft, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 }}>
                      <LucideIcon name="Lock" size={12} color={B.amber} />
                      <Tx style={{ color: B.text, fontSize: 12.5, marginLeft: 5 }}>{`${data.keywords.hidden} more`}</Tx>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}
            </View>

            <Tx style={{ color: B.faint, fontSize: 11.5, marginTop: 16, lineHeight: 16 }}>
              Counted for signed-in buyers. A repeat visit or search by the same person within half an hour counts once.
            </Tx>
          </>
        )}
      </ScrollView>
    </View>
  );
}
