import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Register: undefined;
  Login: { redirectTo?: string } | undefined;
  Address: { view?: 'form' | 'overview' } | undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
  Categories: undefined;
  Subcategory: { categoryId: string };
  DeliveryFlow: undefined;
  ServiceForm: { subcategoryId: string; categoryId?: string; preselectedOption?: string };
  ServiceDetail: { subcategoryId: string; optionName?: string; image?: any };
  SubserviceList: { subcategoryId: string };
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
      image?: any;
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
  // initialBooking lets the caller pass the just-created booking directly so
  // LiveTracking can render instantly instead of waiting on a server refetch.
  LiveTracking: { bookingId: string; initialBooking?: any };
  BookingCompleted: { bookingId: string };
  EditProfile: undefined;
  PrivacySafety: undefined;
  TermsOfService: undefined;
  SupportFAQ: undefined;
  Help: undefined;
  LiveChat: undefined;
  CallSupport: undefined;
  InAppCall: { targetId: string; bookingId: string };
  Notifications: undefined;
  Wallet: undefined;
  Services: undefined;
  Cart: undefined;
  Subscriptions: undefined;
  Bookings: undefined;
  ProfileTab: undefined;
  ProductDetail: { productId: string };
  
  // Rentals Flow - Original screens
  RentalsHome: undefined;
  RentalsSearch: { openFilters?: string } | undefined;
  RentalsListing: undefined;
  RentalsPropertyDetail: { id?: string } | undefined;
  RentalsPost: undefined;
  RentalsSchedule: { id?: string } | undefined;
  RentalsSaved: undefined;
  RentalsChats: undefined;
  RentalsChatRoom: { roomId?: string } | undefined;
  RentalsAmenities: { id?: string } | undefined;
  RentalsApply: { id?: string } | undefined;

  // B2B Screens
  B2BTabs: { screen?: string; params?: any } | undefined;
  B2BMain: undefined;
  B2BSearch: { category?: string } | undefined;
  N2UCategories: { categoryId?: string; categoryName?: string } | undefined;
  B2BProfile: { id: number; business?: any } | undefined;
  B2BUserProfile: undefined;
  MyB2BBusinesses: undefined;
  EditB2BBusiness: { business: any } | undefined;
  MyB2BQuotes: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  N2UTab: undefined;
  HelpTab: undefined;
  ServicesTab: undefined;
  ProfileTab: undefined;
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
