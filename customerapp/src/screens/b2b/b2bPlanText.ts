import type { B2BPlan, B2BPlanFeatureInfo } from './b2bApi';

// Wording shared by the Subscriptions and Business Insights screens.

export const durationText = (days: number) =>
  days % 365 === 0 ? `${days / 365} year${days === 365 ? '' : 's'}`
  : days % 30 === 0 ? `${days / 30} month${days === 30 ? '' : 's'}`
  : `${days} days`;

export const planDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// "3 months + 7 days free"
export const packageLength = (plan: Pick<B2BPlan, 'durationDays' | 'bonusDays'>) => {
  const bonus = plan.bonusDays || 0;
  return bonus > 0 ? `${durationText(plan.durationDays)} + ${bonus} day${bonus === 1 ? '' : 's'} free` : durationText(plan.durationDays);
};

// What the owner pays, with the platform fee and GST.
export const packageTotal = (plan: Pick<B2BPlan, 'price' | 'charges'>) => plan.charges?.total ?? plan.price;

// One line of a plan's card: the feature, and how much of it the plan gives.
export const featureLine = (info: B2BPlanFeatureInfo, value?: { enabled: boolean; limit: number | null }) => {
  if (!value?.enabled || !info.limitLabel) return info.label;
  switch (info.key) {
    case 'profileViewers':
    case 'searchAppearances':
      return value.limit ? `${info.label}: up to ${value.limit} people` : `${info.label}: everyone`;
    case 'searchKeywords':
      return value.limit ? `${info.label}: top ${value.limit}` : `${info.label}: all of them`;
    case 'analytics':
      return `${info.label}: ${value.limit || 365} days of history`;
    default:
      return value.limit ? `${info.label} (${info.limitLabel}: ${value.limit})` : info.label;
  }
};
