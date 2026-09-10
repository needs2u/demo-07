// Removed unused mock categories and featuredProperties

export const amenitiesList = [
  { id: '1', name: 'Parking', icon: 'car' },
  { id: '2', name: 'Lift', icon: 'arrow-up-circle' },
  { id: '3', name: 'Security', icon: 'shield-checkmark' },
  { id: '4', name: 'Power Backup', icon: 'flash' },
  { id: '5', name: 'Water Supply', icon: 'water' },
  { id: '7', name: 'Gym', icon: 'fitness' },
  { id: '9', name: 'Wi-Fi', icon: 'wifi' },
  { id: '12', name: 'Meals', icon: 'restaurant' },
  { id: '13', name: 'Hot Water', icon: 'thermometer' },
  { id: '14', name: 'Locker', icon: 'lock-closed' },
];

export const filterOptions = {
  budgetRange: { min: 0, max: 100000 },
  propertyTypes: ['House', 'Apartment', 'PG/Hostel', 'Villa', 'Commercial Space', 'Warehouse', 'Coworking', 'Others'],
  bedroomOptions: ['1 RK', '1 BHK', '2 BHK', '3 BHK', '4+ BHK'],
  tenantOptions: ['Family', 'Bachelor Boys', 'Bachelor Girls'],
  parkingOptions: ['2 Wheeler', '4 Wheeler'],
  sharingOptions: ['1', '2', '3', '4', '5'],
  bathroomOptions: ['Common', 'Attached'],
  // Must match the strings RentalsSearchScreen.jsx's filter logic actually
  // recognizes ('furnished'/'semi furnished'/'unfurnished') — 'None' used
  // to be here instead of 'Unfurnished', so selecting it visually
  // activated the chip but matched none of the filter branches, silently
  // filtering nothing.
  furnishingOptions: ['Any', 'Furnished', 'Semi Furnished', 'Unfurnished'],
  availabilityOptions: ['Immediate', 'Within 7 Days', 'Within 30 Days '],
};
