export interface Category {
  id: string;
  title: string;
  subtitle: string;
  icon: string; // Name of Lucide icon
  image?: any; // Optional illustration path (remote URL or require)
  servicesCount?: string;
}

export interface Subcategory {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  icon: string;
  imageKey?: string;
  price?: number;
  discount?: number;
  discountType?: 'percent' | 'flat';
  strikeoutPrice?: number;
  // The rating and review count admin entered for the card (e.g. 4.2, "10k").
  displayRating?: number | null;
  displayReviews?: string | null;
  gstRate?: number;
  gstType?: 'percent' | 'flat';
  convenienceRate?: number;
  convenienceType?: 'percent' | 'flat';
  insuranceFee?: number;
  insuranceType?: 'percent' | 'flat';
  platformFee?: number;
  platformFeeType?: 'percent' | 'flat';
  visitationFee?: number;
  chargesType?: 'Inclusive' | 'Exclusive';
  estimatedTime?: string;
  quantity?: number;
  whatsIncluded?: string[];
  whatsNotIncluded?: string[];
  whyChooseUs?: string[];
  trustSafety?: string[];
  images?: string[];
  isTrending?: boolean;
  active?: boolean;
  // Set only on trending/recommended cards that stand for a sub-service:
  // the real parent Subcategory id, and the sub-service's name.
  subcategoryId?: string;
  selectedOption?: string;
}

export interface Worker {
  id: string;
  name: string;
  avatar: string;
  rating: number;
  reviewsCount: number;
  pricePerDay: number;
  pricePerHour: number;
  distance: string; // e.g. "2.1 km away"
  availability: 'Available' | 'Busy' | 'Offline';
  experienceYears: number;
  jobsCompleted: number;
  memberSince: string;
  about: string;
  skills: string[];
  profession: string;
  phoneNumber: string;
  subcategories?: any[];
  lat?: number;
  lng?: number;
}

export interface Booking {
  id: string;
  serviceName: string;
  worker: Worker;
  workerId?: any;
  subcategoryId?: any;
  date: string;
  time: string;
  address: string;
  durationHours: number;
  amount: number;
  totalAmount?: number;
  estimatedPrice?: number;
  baseAmount?: number;
  gstAmount?: number;
  convenienceFee?: number;
  insuranceFee?: number;
  platformFee?: number;
  visitationFee?: number;
  discountAmount?: number;
  couponCode?: string | null;
  coinsUsed?: number;
  dropAddress?: string | null;
  notes?: string | null;
  quantity?: number;
  chargesType?: 'Inclusive' | 'Exclusive';
  priorityFee?: number;
  codFee?: number;
  // Charge for paying by wallet / UPI / card (admin: Settings > Payments).
  paymentFee?: number;
  // Discount for paying by wallet; already taken off the total.
  walletDiscount?: number;
  paymentMethod: string;
  // 'Advance Paid' when advanceAmount was paid online while booking and
  // payAfterService is paid to the partner after the service.
  paymentStatus?: string;
  advanceAmount?: number;
  payAfterService?: number;
  status: 'Pending' | 'Assigned' | 'Accepted' | 'Enroute' | 'Arrived' | 'InProgress' | 'Ongoing' | 'PaymentPending' | 'Completed' | 'Cancelled' | 'Expired';
  rating?: number;
  review?: string;
  cancelReason?: string;
  startOtp?: string;
  etaMinutes?: number;
  startedAt?: string;
  beforeImage?: string;
  afterImage?: string;
  lat?: number;
  lng?: number;
  // A delivery's drop-off point; lat/lng above is then its pickup.
  dropLat?: number | null;
  dropLng?: number | null;
  subServicePreference?: string | null;
  createdAt?: string;
  // Rentals property-visit bookings only — null for regular service bookings
  propertyId?: any;
  propertyOwnerId?: any;
}

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: 'credit' | 'debit';
  date: string;
  status: 'Success' | 'Pending' | 'Failed';
}
