// A PG management notification ({ type: 'pg', screen, params }) opens the
// screen it is about: for a tenant their stay, ledger, complaints and so on;
// for an owner the PG dashboard, a tenant, complaints and so on. Only these
// screens can be opened, whatever the notification says.
const PG_SCREENS = [
  'MyPg', 'MyPgStay', 'MyPgComplaints', 'MyPgAttendance',
  'PgLedger', 'PgAgreement', 'PgTerms', 'PgPlan',
  'PgDashboard', 'PgTenantDetail', 'PgComplaints', 'PgAttendance',
];

export const openPgNotification = (navigate: (screen: string, params?: any) => void, data: any): boolean => {
  if (data?.type !== 'pg') return false;
  const screen = PG_SCREENS.includes(data.screen) ? data.screen : 'MyPg';
  const params = data.params && typeof data.params === 'object' ? data.params : undefined;
  navigate(screen, params);
  return true;
};
