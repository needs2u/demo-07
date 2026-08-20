export interface Property {
  id: string;
  title: string;
  location: string;
  price: number;
  area: string;
  furnishing: string;
  rating: number;
  bedrooms: number;
  bathrooms: number;
  type: string;
  verified: boolean;
  noBrokerage: boolean;
  images: string[];
  description: string;
  amenities: string[];
  owner: {
    name: string;
    phone: string;
    image: string;
  };
}

export const categories = [
  { id: '₹1', name: 'House', icon: 'Home', color: '#5B3DF5' },
  { id: '₹2', name: 'Apartment', icon: 'Building2', color: '#7C5DFA' },
  { id: '₹3', name: 'PG/Hostel', icon: 'BedDouble', color: '#9B7DFF' },
  { id: '₹4', name: 'Villa', icon: 'Home', color: '#EA580C' },
  { id: '₹5', name: 'Commercial Space', icon: 'Briefcase', color: '#8B5CF6' },
  { id: '₹7', name: 'Warehouse', icon: 'Boxes', color: '#7E69E0' },
  { id: '₹8', name: 'Coworking', icon: 'Laptop', color: '#6D5BD0' },
  { id: '₹9', name: 'Add Property', icon: 'PlusCircle', color: '#2CA01C' },
];

export const featuredProperties: Property[] = [
  {
    id: '₹1',
    title: 'Luxury Villa in Whitefield',
    location: 'Whitefield, Bangalore',
    price: 45000,
    area: '2200 sqft',
    furnishing: 'Fully Furnished',
    rating: 4.8,
    bedrooms: 3,
    bathrooms: 3,
    type: 'Villa',
    verified: true,
    noBrokerage: true,
    images: [
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800',
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800',
    ],
    description: 'Beautiful luxury villa located in the heart of Whitefield with modern amenities, spacious rooms, and a beautiful garden. The property features Italian marble flooring, modular kitchen, and premium fittings throughout.',
    amenities: ['Parking', 'Lift', 'Security', 'Power Backup', 'Water Supply', 'Garden', 'Gym'],
    owner: {
      name: 'Rajesh Kumar',
      phone: '+91 98765 43210',
      image: 'https://randomuser.me/api/portraits/men/32.jpg',
    },
  },
  {
    id: '₹2',
    title: 'Modern 2BHK Apartment',
    location: 'Koramangala, Bangalore',
    price: 28000,
    area: '1100 sqft',
    furnishing: 'Semi Furnished',
    rating: 4.5,
    bedrooms: 2,
    bathrooms: 2,
    type: 'Apartment',
    verified: true,
    noBrokerage: false,
    images: [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800',
    ],
    description: 'Well-maintained 2BHK apartment in the prime location of Koramangala. Close to major IT parks, shopping malls, and restaurants. The apartment comes with a modular kitchen and well-designed interiors.',
    amenities: ['Parking', 'Lift', 'Security', 'Power Backup', 'Water Supply'],
    owner: {
      name: 'Priya Sharma',
      phone: '+91 98765 12345',
      image: 'https://randomuser.me/api/portraits/women/44.jpg',
    },
  },
  {
    id: '₹3',
    title: 'Cozy PG in HSR Layout',
    location: 'HSR Layout, Bangalore',
    price: 8500,
    area: '200 sqft',
    furnishing: 'Fully Furnished',
    rating: 4.2,
    bedrooms: 1,
    bathrooms: 1,
    type: 'PG/Hostel',
    verified: false,
    noBrokerage: true,
    images: [
      'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800',
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=800',
    ],
    description: 'Comfortable PG accommodation with all modern amenities. Ideal for working professionals and students. Includes meals, Wi-Fi, laundry, and housekeeping services.',
    amenities: ['Security', 'Power Backup', 'Water Supply', 'Wi-Fi', 'Meals', 'Hot Water', 'Locker'],
    owner: {
      name: 'Anita Desai',
      phone: '+91 87654 32109',
      image: 'https://randomuser.me/api/portraits/women/65.jpg',
    },
  },
  {
    id: '₹4',
    title: 'Spacious Office in MG Road',
    location: 'MG Road, Bangalore',
    price: 75000,
    area: '3500 sqft',
    furnishing: 'Unfurnished',
    rating: 4.6,
    bedrooms: 0,
    bathrooms: 2,
    type: 'Commercial Space',
    verified: true,
    noBrokerage: false,
    images: [
      'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800',
      'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=800',
    ],
    description: 'Prime commercial office space on MG Road. Ideal for corporates and startups. Excellent connectivity with metro station just 200m away. The space can accommodate up to 50 people.',
    amenities: ['Parking', 'Lift', 'Security', 'Power Backup', 'Water Supply', 'Conference Room'],
    owner: {
      name: 'Vikram Patel',
      phone: '+91 99887 76655',
      image: 'https://randomuser.me/api/portraits/men/75.jpg',
    },
  },
  {
    id: '₹5',
    title: 'Premium 3BHK in Indiranagar',
    location: 'Indiranagar, Bangalore',
    price: 55000,
    area: '1800 sqft',
    furnishing: 'Fully Furnished',
    rating: 4.9,
    bedrooms: 3,
    bathrooms: 2,
    type: 'Apartment',
    verified: true,
    noBrokerage: true,
    images: [
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800',
      'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800',
      'https://images.unsplash.com/photo-1600573472592-401b489a3cdc?w=800',
    ],
    description: 'Stunning premium 3BHK apartment in the vibrant neighbourhood of Indiranagar. Walking distance to 100 Feet Road, pubs, and cafes. Features a balcony with great city views.',
    amenities: ['Parking', 'Lift', 'Security', 'Power Backup', 'Water Supply', 'Swimming Pool', 'Club House'],
    owner: {
      name: 'Deepak Reddy',
      phone: '+91 99001 22334',
      image: 'https://randomuser.me/api/portraits/men/45.jpg',
    },
  },
  {
    id: '₹6',
    title: 'Retail Shop in Jayanagar',
    location: 'Jayanagar, Bangalore',
    price: 35000,
    area: '600 sqft',
    furnishing: 'Unfurnished',
    rating: 4.3,
    bedrooms: 0,
    bathrooms: 1,
    type: 'Commercial Space',
    verified: false,
    noBrokerage: true,
    images: [
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800',
      'https://images.unsplash.com/photo-1528698827591-e19cef51a699?w=800',
    ],
    description: 'Well-located retail shop on the busy main road of Jayanagar 4th Block. High foot traffic area, perfect for retail business, showroom, or restaurant.',
    amenities: ['Parking', 'Security', 'Power Backup', 'Water Supply'],
    owner: {
      name: 'Suresh Gowda',
      phone: '+91 98001 55667',
      image: 'https://randomuser.me/api/portraits/men/52.jpg',
    },
  },
];

export const amenitiesList = [
  { id: '₹1', name: 'Parking', icon: 'Car' },
  { id: '₹2', name: 'Lift', icon: 'ArrowUpCircle' },
  { id: '₹3', name: 'Security', icon: 'Shield' },
  { id: '₹4', name: 'Power Backup', icon: 'Zap' },
  { id: '₹5', name: 'Water Supply', icon: 'Droplet' },
  { id: '₹7', name: 'Gym', icon: 'Dumbbell' },
  { id: '₹9', name: 'Wi-Fi', icon: 'Wifi' },
  { id: '₹12', name: 'Meals', icon: 'Utensils' },
  { id: '₹13', name: 'Hot Water', icon: 'Flame' },
  { id: '₹14', name: 'Locker', icon: 'Lock' },
];

export const filterOptions = {
  budgetRange: { min: 0, max: 100000 },
  propertyTypes: ['House', 'Apartment', 'PG/Hostel', 'Villa', 'Commercial Space', 'Warehouse', 'Coworking', 'Others'],
  bedroomOptions: ['1 RK', '1 BHK', '2 BHK', '3 BHK', '4+ BHK'],
  tenantOptions: ['Family', 'Bachelor Boys', 'Bachelor Girls'],
  parkingOptions: ['2 Wheeler', '4 Wheeler'],
  sharingOptions: ['₹1', '₹2', '₹3', '₹4', '₹5'],
  bathroomOptions: ['Common', 'Attached'],
  furnishingOptions: ['Any', 'Furnished', 'Semi Furnished', 'None'],
  availabilityOptions: ['Immediate', 'Within 7 Days', 'Within 30 Days'],
};

export const promoStats = {
  verifiedHomes: '500+',
  trustedOwners: '1200+',
  noBrokerage: '100%',
};
