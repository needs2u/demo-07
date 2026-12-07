import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Register: undefined;
  Login: undefined;
  Address: { view?: 'form' | 'overview' } | undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
  Categories: undefined;
  Subcategory: { categoryId: string };
  ServiceForm: { subcategoryId: string; preselectedOption?: string };
  HouseWorkerDetails: { subcategoryId: string; selectedOption?: string };
  WorkerList: { 
    subcategoryId: string; 
    formRequirements?: {
      flatType?: string;
      rooms?: number;
      bathrooms?: number;
      familyMembers?: number;
      pets?: string;
      durationType?: 'days' | 'weeks' | 'months';
      durationValue?: number;
      subServicePreference?: string;
      packages?: number;
      weight?: number;
      numWorkers?: number;
    };
  };
  WorkerDetails: { 
    workerId: string; 
    formRequirements?: RootStackParamList['WorkerList']['formRequirements'];
  };
  Booking: { 
    workerId: string; 
    formRequirements?: RootStackParamList['WorkerList']['formRequirements'];
  };
  LiveTracking: { bookingId: string };
  BookingCompleted: { bookingId: string };
  EditProfile: undefined;
  AccountSettings: undefined;
  PrivacySafety: undefined;
  TermsOfService: undefined;
  SupportFAQ: undefined;
  Help: undefined;
  LiveChat: undefined;
  CallSupport: undefined;
  Notifications: undefined;
  Wallet: undefined;
  Rewards: undefined;
  Coupons: undefined;
  Services: undefined;
  Cart: undefined;
  Subscriptions: { businessId?: string; section?: 'b2b' | 'rentals' } | undefined;
  Bookings: undefined;
  Tickets: { initialView?: 'form' | 'list'; initialTab?: 'form' | 'list'; categoryId?: string; subcategoryId?: string; bookingId?: string } | undefined;
  
  // Rentals Flow - Original screens
  RentalsHome: { activeCategory?: string } | undefined;
  RentalsSearch: { openFilters?: string; query?: string } | undefined;
  RentalsListing: { selectedType?: string } | undefined;
  RentalsPropertyDetail: { id?: string } | undefined;
  RentalsPost: { type?: string } | undefined;
  RentalsVacancy: { propertyId: string };
  RentalsMyProperties: undefined;
  RentalsEditProperty: { property: any } | { id: string } | undefined;
  RentalsSchedule: { id?: string } | undefined;
  RentalsSaved: undefined;
  RentalsChats: { propertyId?: string } | undefined;
  RentalsChatRoom: { chatId: string; property?: any; otherUser?: any } | undefined;
  RentalsAmenities: { id?: string } | undefined;
  RentalsApply: { id?: string } | undefined;
  // PG management (owner side): the owner's PGs, then everything for one PG.
  PgList: undefined;
  PgForm: { pgId?: string } | undefined;
  PgDashboard: { pgId: string; property?: any };
  PgSetup: { pgId: string };
  PgRooms: { pgId: string };
  PgTenants: { pgId: string };
  PgTenantForm: { pgId: string; tenantId?: string; bedId?: string };
  PgTenantDetail: { pgId: string; tenantId: string };
  PgMoveOut: { pgId: string; tenantId: string };
  PgAttendance: { pgId: string };
  PgPayments: { pgId: string };
  PgRecordPayment: { pgId: string; tenantId?: string; dueId?: string };
  PgExpenses: { pgId: string };
  PgComplaints: { pgId: string };
  PgVisitors: { pgId: string };
  PgReports: { pgId: string };
  PgCashBook: { pgId: string };
  // Shared by owner (mode 'owner', with pgId) and tenant (mode 'tenant').
  PgLedger: { mode: 'owner' | 'tenant'; tenantId: string; pgId?: string; addCharge?: boolean };
  PgAgreement: { mode: 'owner' | 'tenant'; tenantId: string; pgId?: string };
  PgTerms: { mode: 'owner' | 'tenant'; pgId?: string; tenantId?: string; canSign?: boolean };
  PgPlan: { pgId: string };
  // PG stay (tenant side), opened from Profile → My PG.
  MyPg: undefined;
  MyPgStay: { tenantId: string };
  MyPgComplaints: { tenantId: string; canRaise?: boolean; pgTitle?: string };
  MyPgDetails: { tenantId: string };
  MyPgAttendance: { tenantId: string; joinDate?: string; lastDay?: string | null };
  MyPgHistory: { tenantId: string; title?: string };

  // B2B Screens
  B2BMain: undefined;
  B2BSearch: { category?: string; query?: string; fresh?: number } | undefined;
  B2BProfile: { id: number | string; business?: any } | undefined;
  B2BCategories: undefined;
  B2BCategory: { name: string };
  B2BBusinessList: {
    title?: string; q?: string; category?: string; subCategory?: string; businessType?: string;
    minRating?: number; location?: string; openNow?: boolean; sort?: 'relevance' | 'rating' | 'newest' | 'distance';
  } | undefined;
  B2BItems: { type?: 'product' | 'service'; businessId?: string; businessName?: string; category?: string; q?: string; minPrice?: number; maxPrice?: number } | undefined;
  B2BRequestQuote: { businessId: string; businessName?: string; item?: any };
  MyB2B: undefined;
  B2BEnquiries: { mode?: 'buyer' | 'owner'; status?: string; title?: string; businessId?: string } | undefined;
  // Opened from a list row (`quote`) or from a notification (`quoteId` only).
  B2BEnquiryDetail: { quote?: any; quoteId?: string; mode?: 'buyer' | 'owner' };
  B2BCollection: { mode: 'saved' | 'recent' | 'myReviews' | 'receivedReviews' };
  B2BManageItems: undefined;
  BookingAddOns: { bookingId: string };
  B2BItemForm: { item?: any; businessId?: string } | undefined;
  B2BInsights: { businessId?: string } | undefined;
  MyB2BBusinesses: undefined;
  EditB2BBusiness: { business: any } | undefined;
  MyB2BQuotes: { mode?: 'buyer' | 'owner'; status?: string; title?: string; businessId?: string } | undefined;
  MyB2BChats: undefined;
  B2BChatRoom: { businessId: string; businessName?: string; customerId: string; customerName?: string };
  PaymentCheckout: { amount?: number; bookingId: string; purpose?: 'booking' | 'wallet'; billBookingId?: string; rentalPropertyId?: string; rentalPlanId?: string; pgId?: string; pgPlanId?: string };
};

export type MainTabParamList = {
  HomeTab: undefined;
  HelpTab: undefined;
  ServicesTab: undefined;
  ProfileTab: undefined;
  RentalsHome: { activeCategory?: string } | undefined;
  B2BMain: undefined;
  B2BSearch: { category?: string; query?: string; fresh?: number } | undefined;
  B2BDashboard: undefined;
  B2BCategories: undefined;
  MyB2B: undefined;
};

export type RootStackScreenProps<T extends keyof RootStackParamList> = 
  NativeStackScreenProps<RootStackParamList, T>;

export type MainTabScreenProps<T extends keyof MainTabParamList> = 
  CompositeScreenProps<
    BottomTabScreenProps<MainTabParamList, T>,
    NativeStackScreenProps<RootStackParamList>
  >;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
