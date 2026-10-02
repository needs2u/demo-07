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
  DeliveryFlow: undefined;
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
  ChangePassword: undefined;
  PrivacySafety: undefined;
  TermsOfService: undefined;
  SupportFAQ: undefined;
  Help: undefined;
  LiveChat: undefined;
  CallSupport: undefined;
  // In-app calling disabled — Phone icons now open the native dialer instead.
  // InAppCall: { targetId: string; bookingId: string; targetPhone?: string; isIncoming?: boolean };
  Notifications: undefined;
  Wallet: undefined;
  Rewards: undefined;
  Coupons: undefined;
  Services: undefined;
  Cart: undefined;
  Subscriptions: undefined;
  Bookings: undefined;
  Tickets: { initialView?: 'form' | 'list' } | undefined;
  
  // Rentals Flow - Original screens
  RentalsHome: { activeCategory?: string } | undefined;
  RentalsSearch: { openFilters?: string; query?: string } | undefined;
  RentalsListing: { selectedType?: string } | undefined;
  RentalsPropertyDetail: { id?: string } | undefined;
  RentalsPost: undefined;
  RentalsMyProperties: undefined;
  RentalsEditProperty: { property: any } | { id: string } | undefined;
  RentalsSchedule: { id?: string } | undefined;
  RentalsSaved: undefined;
  RentalsChats: { propertyId?: string } | undefined;
  RentalsChatRoom: { chatId: string; property?: any; otherUser?: any } | undefined;
  RentalsAmenities: { id?: string } | undefined;
  RentalsApply: { id?: string } | undefined;

  // B2B Screens
  B2BMain: undefined;
  B2BSearch: { category?: string; query?: string } | undefined;
  N2UCategories: { categoryId?: string; categoryName?: string } | undefined;
  N2UProduct: { product: any } | undefined;
  B2BProfile: { id: number; business?: any } | undefined;
  MyB2BBusinesses: undefined;
  EditB2BBusiness: { business: any } | undefined;
  MyB2BQuotes: undefined;
  MyB2BChats: undefined;
  B2BChatRoom: { businessId: string; businessName?: string; customerId: string; customerName?: string };
  RazorpayCheckout: { amount: number; bookingId: string };
};

export type MainTabParamList = {
  HomeTab: undefined;
  N2UTab: undefined;
  HelpTab: undefined;
  ServicesTab: undefined;
  ProfileTab: undefined;
  RentalsHome: { activeCategory?: string } | undefined;
  B2BMain: undefined;
  B2BSearch: { category?: string; query?: string } | undefined;
  B2BDashboard: undefined;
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
