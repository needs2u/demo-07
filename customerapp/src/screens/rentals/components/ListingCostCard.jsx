import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { inr, lengthText, planLimitText } from '../utils/rentalCosts';

// One plan to pick from, for a PG or coliving property.
export function PlanChoice({ plan, selected, onPress, roomsAndBeds }) {
  const tooSmall = plan.fits === false;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={tooSmall}
      activeOpacity={0.8}
      className={`rounded-xl border p-3.5 mb-2.5 flex-row items-center ${selected ? 'border-primary bg-primary-light' : 'border-gray-200 bg-white'} ${tooSmall ? 'opacity-50' : ''}`}
    >
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={selected ? '#083281' : '#9CA3AF'} />
      <View className="flex-1 ml-3">
        <Text className="text-sm font-bold text-text-primary">{plan.name}</Text>
        <Text className="text-xs text-text-secondary mt-0.5">{`${planLimitText(plan)} · ${lengthText(plan.durationDays)}`}</Text>
        {plan.description ? <Text className="text-xs text-text-secondary mt-0.5">{plan.description}</Text> : null}
        {tooSmall ? <Text className="text-xs text-red-600 mt-0.5">{`Too small for ${roomsAndBeds}`}</Text> : null}
      </View>
      <View className="items-end ml-2">
        <Text className="text-base font-bold text-primary">{inr(plan.charges.total)}</Text>
        <Text className="text-[10px] text-text-secondary">incl. GST</Text>
      </View>
    </TouchableOpacity>
  );
}

// What this listing will cost, on the post form: a price by BHK or sqft, a plan
// to choose for a PG or coliving, or nothing to pay. Nothing shows when it is free.
export default function ListingCostCard({ quote, loading, planId, onPlan, onSeePlans }) {
  if (!quote && !loading) return null;
  if (quote?.mode === 'free' && !quote.plansForFlats) return null;

  return (
    <View className="mb-5">
      <Text className="text-sm font-bold text-text-primary mb-2">Listing cost</Text>

      {!quote ? (
        <View className="bg-gray-50 rounded-xl p-4 items-center border border-gray-100">
          <ActivityIndicator color="#083281" />
        </View>
      ) : null}

      {quote?.mode === 'perProperty' ? (
        <View className="bg-gray-50 rounded-xl p-4 border border-gray-100">
          {quote.needsArea ? (
            <>
              <Text className="text-sm font-bold text-text-primary">{`${inr(quote.ratePerSqft)} per sqft`}</Text>
              <Text className="text-xs text-text-secondary mt-1">
                {`${quote.minimum > 0 ? `Minimum ${inr(quote.minimum)}, plus ` : 'Plus '}${quote.gstPercent}% GST. Enter the area above to see your cost.`}
              </Text>
            </>
          ) : (
            <>
              <View className="flex-row items-center justify-between">
                <Text className="text-sm text-text-secondary flex-1 mr-3">
                  {quote.sqft ? `${Number(quote.sqft).toLocaleString('en-IN')} sqft at ${inr(quote.ratePerSqft)} per sqft` : quote.bandLabel}
                </Text>
                <Text className="text-lg font-bold text-primary">{inr(quote.charges.total)}</Text>
              </View>
              <Text className="text-xs text-text-secondary mt-1">
                {`${inr(quote.charges.amount)} + ${inr(quote.charges.gstAmount)} GST (${quote.gstPercent}%). Paid in the app when you post; admin then reviews your listing.`}
              </Text>
            </>
          )}
        </View>
      ) : null}

      {quote?.mode === 'covered' ? (
        <View className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 flex-row items-start">
          <Ionicons name="checkmark-circle" size={18} color="#059669" style={{ marginTop: 1 }} />
          <Text className="text-sm text-text-primary ml-2 flex-1">
            {`Nothing to pay: this flat goes on your ${quote.covered.planName} plan${quote.covered.flatsLeft != null ? ` (${quote.covered.flatsLeft} flat${quote.covered.flatsLeft === 1 ? '' : 's'} left)` : ''}.`}
          </Text>
        </View>
      ) : null}

      {quote?.mode === 'plan' ? (
        <View>
          <Text className="text-xs text-text-secondary mb-2.5">
            {quote.rooms > 0
              ? `Choose a plan for your ${quote.rooms} room${quote.rooms === 1 ? '' : 's'} and ${quote.beds} bed${quote.beds === 1 ? '' : 's'}. It is paid in the app, and lets you keep your vacant beds up to date.`
              : 'Enter your rooms above to see which plans fit. A plan is paid in the app, and lets you keep your vacant beds up to date.'}
          </Text>
          {quote.plans.map((plan) => (
            <PlanChoice
              key={plan.id}
              plan={plan}
              selected={plan.id === planId}
              onPress={() => onPlan(plan.id)}
              roomsAndBeds={`${quote.rooms} rooms and ${quote.beds} beds`}
            />
          ))}
        </View>
      ) : null}

      {quote?.plansForFlats ? (
        <TouchableOpacity onPress={onSeePlans} activeOpacity={0.7} className="flex-row items-center mt-2.5">
          <Ionicons name="business-outline" size={15} color="#083281" />
          <Text className="text-xs font-bold text-primary ml-1.5">Have many flats? See plans</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
