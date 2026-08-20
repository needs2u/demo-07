import { Category, Subcategory, Worker, Booking, Transaction } from '../types';

export const SERVICE_IMAGES: Record<string, any> = {
  // Appliance & Electrical (withnobg local assets)
  geyser: require('../../assets/withnobg/geyser.png'),
  kitchen_chimney: require('../../assets/withnobg/kitchenchimney.png'),
  dishwasher: require('../../assets/withnobg/dishwasher.png'),
  ceiling_fan: require('../../assets/withnobg/fan.png'),
  air_cooler: require('../../assets/withnobg/fanclean.png'),
  inverter_ups: require('../../assets/withnobg/ups.png'),
  vacuum_cleaner: require('../../assets/withnobg/vaccum.png'),
  mixer_grinder: require('../../assets/withnobg/mixer.png'),
  induction_cooktop: require('../../assets/withnobg/induction.png'),
  coffee_machine: require('../../assets/withnobg/coffie.png'),
  generator: require('../../assets/withnobg/generator.png'),
  solar_system: require('../../assets/withnobg/solar.png'),
  refrigerator: require('../../assets/withnobg/fridgeclean.png'),
  washing_machine: require('../../assets/withnobg/washmachine.png'),
  television: require('../../assets/withnobg/tv.png'),
  microwave_oven: require('../../assets/withnobg/oven.png'),
  water_purifier: require('../../assets/withnobg/waterpurifier.png'),
  hob_gas_stove: require('../../assets/withnobg/stove.png'),

  hourly_bookings: require('../../assets/n2pics/householdhelper.png'),
  babysitter: require('../../assets/withnobg/babycare.png'),
  adult_care: require('../../assets/withnobg/adultcare.png'),
  bathroom_cleaning: require('../../assets/n2pics/bathcleaning.png'),
  fridge_cleaning: require('../../assets/n2pics/fridgeclean.png'),
  packing_unpacking: require('../../assets/n2pics/packunpack.png'),
  utensils: require('../../assets/n2pics/utensilscleaning.png'),
  kitchen_prep: require('../../assets/n2pics/cook.png'),
  dusting_wiping: require('../../assets/n2pics/dustingwipping.png'),
  sweeping_mopping: require('../../assets/n2pics/mopping.png'),
  pre_party_clean: require('../../assets/n2pics/pre-partyclean.png'),
  wardrobe_cleaning: require('../../assets/n2pics/wardore.png'),
  after_party_clean: require('../../assets/n2pics/afterpartyclean.png'),
  ironing_folding: require('../../assets/n2pics/ironing.png'),
  window_cleaning: require('../../assets/n2pics/windowclean.png'),
  laundry: require('../../assets/n2pics/laundary.png'),
  kitchen_cleaning: require('../../assets/n2pics/kitclean.png'),
  balcony_cleaning: require('../../assets/n2pics/balconyclean.png'),
  fan_cleaning: require('../../assets/n2pics/fanclean.png'),

  // Skilled Professionals
  electrician: require('../../assets/n2pics/electrian.png'),
  plumber: require('../../assets/n2pics/plumber.png'),
  carpenter: require('../../assets/n2pics/carpenter.png'),
  ac_cooling: require('../../assets/n2pics/ac.png'),
  appliance_repair: require('../../assets/n2pics/homeappliances.png'),
  painting: require('../../assets/n2pics/painter.png'),
  welding_fabrication: require('../../assets/n2pics/welding.png'),
  internet_network: require('../../assets/n2pics/internetrepair.png'),
  mobile_computer: require('../../assets/n2pics/mobilerepair.png'),
  false_ceiling: require('../../assets/n2pics/flasecealing.png'),
  glass_aluminium: require('../../assets/n2pics/glasswork.png'),

  // Delivery & Logistics
  delivery_bike: require('../../assets/n2pics/bike.png'),
  delivery_auto: require('../../assets/n2pics/auto.png'),
  delivery_trolley: require('../../assets/n2pics/8ft.png'),

  // Daily Workers
  construction_labor: require('../../assets/n2pics/constructionhelper.png'),
  loading_unloading: require('../../assets/n2pics/loadunload.png'),
  warehouse_worker: require('../../assets/n2pics/warehousehelper.png'),
  farm_worker: require('../../assets/n2pics/farmhelper.png'),
  event_setup: require('../../assets/n2pics/eventhelper.png'),
  coolie: require('../../assets/n2pics/loadunload.png'),
  factory_helper: require('../../assets/n2pics/factoryhelper.png'),
  roadside_helper: require('../../assets/n2pics/scooty.png'),
  packers_helper: require('../../assets/n2pics/loadunload.png'),

  // Newly Added Specific House Workers Images
  car_cleaning: require('../../assets/n2pics/carwash.png'),
  cabinet_cleaning: require('../../assets/n2pics/kitcabnitclean.png'),
  plant_care: require('../../assets/n2pics/plantcare.png'),

  // Newly Added Skilled Professionals Images
  cctv_security: require('../../assets/n2pics/cc.png'),
  home_automation: require('../../assets/n2pics/homeappliances.png'),
  mason_tile: require('../../assets/n2pics/construction.png'),
  chimney_repair: require('../../assets/n2pics/homeappliances.png'),

  // B2B Services Mapping
  b2b_pharmaceuticals: require('../../assets/picsn/b2b_pharmaceuticals.png'),
  b2b_electronics: require('../../assets/picsn/b2b_electronics.png'),
  b2b_textiles: require('../../assets/picsn/b2b_textiles.png'),
  b2b_agriculture: require('../../assets/picsn/b2b_agriculture.png'),
  b2b_machinery: require('../../assets/picsn/b2b_machinery.png'),
  b2b_furniture: require('../../assets/picsn/b2b_furniture.png'),
  b2b_solar_renewable: require('../../assets/picsn/b2b_solar_renewable.png'),
  b2b_medical_equipment: require('../../assets/picsn/b2b_medical_equipment.png'),
  b2b_jewellery: require('../../assets/picsn/b2b_jewellery.png'),
  b2b_toys: require('../../assets/picsn/b2b_toys.png'),
  b2b_packaging: require('../../assets/withnobg/packunpack.png'),
  b2b_food_processing: require('../../assets/picsn/b2b_food_processing.png'),
  b2b_software_ai: require('../../assets/withnobg/mobilerepair.png'),
  b2b_healthcare: require('../../assets/picsn/b2b_healthcare.png'),
  b2b_medical_coding_bpo: require('../../assets/picsn/b2b_medical_coding_bpo.png'),
  b2b_logistics_freight: require('../../assets/n2pics/delivery.png'),
  b2b_legal_ca: require('../../assets/picsn/b2b_legal_ca.png'),
  b2b_education_training: require('../../assets/picsn/b2b_education_training.png'),

  // Rentals Services Mapping
  rental_house: { uri: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80' },
  rental_apartment: { uri: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=400&q=80' },
  rental_pg: { uri: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80' },
  rental_pg_hostel: { uri: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80' },
  rental_commercial: { uri: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=400&q=80' },
  rental_commercial_space: { uri: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=400&q=80' },
  rental_warehouse: { uri: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=400&q=80' },
  rental_coworking: { uri: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&w=400&q=80' },

  // Apartment & Community Services Mapping
  apt_security: require('../../assets/picsn/apt_security.png'),
  apt_pest_control: require('../../assets/picsn/apt_pest_control.png'),
  apt_care: require('../../assets/picsn/apt_care.png'),
  apt_lift: require('../../assets/picsn/apt_lift.png'),
};

export const MOCK_CATEGORIES: Category[] = [
  {
    id: 'house-workers',
    title: 'House Helpers',
    subtitle: 'Maid, Cook, Babysitter & more',
    icon: 'Home',
    image: 'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?q=80&w=300&auto=format&fit=crop',
    servicesCount: '20+ Services'
  },
  {
    id: 'skilled-professionals',
    title: 'Skilled Professionals',
    subtitle: 'Electrician, Plumber, Carpenter',
    icon: 'Wrench',
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=300&auto=format&fit=crop',
    servicesCount: '15+ Services'
  },
  {
    id: 'daily-workers',
    title: 'Daily Helpers',
    subtitle: 'Find daily labour for any work',
    icon: 'Users',
    image: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?q=80&w=300&auto=format&fit=crop',
    servicesCount: '10+ Services'
  },
  {
    id: 'apartment-community',
    title: 'Apartment & Community',
    subtitle: 'Maintenance & Security',
    icon: 'Building2',
    image: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?q=80&w=300&auto=format&fit=crop',
    servicesCount: '15+ Services'
  },
  {
    id: 'rentals',
    title: 'Rentals',
    subtitle: 'Find rental properties & accommodations',
    icon: 'Home',
    image: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?q=80&w=300&auto=format&fit=crop',
    servicesCount: '10+ Properties'
  },
  {
    id: 'delivery-logistics',
    title: 'Delivery & Logistics',
    subtitle: 'Delivery, Parcel, Transport',
    icon: 'Truck',
    image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=300&auto=format&fit=crop',
    servicesCount: '5+ Vehicles'
  },
  {
    id: 'b2b',
    title: 'B2B',
    subtitle: 'Business to Business Solutions',
    icon: 'Briefcase',
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=300&auto=format&fit=crop',
    servicesCount: '12+ Categories'
  }
];

const RAW_MOCK_SUBCATEGORIES: Subcategory[] = [
  // Daily Workers subcategories
  { id: 'coolie', categoryId: 'daily-workers', name: 'Coolie', description: 'Heavy lifting at railway stations, markets, or homes', icon: 'Luggage', imageKey: 'coolie' },
  { id: 'construction-labor', categoryId: 'daily-workers', name: 'Construction Labor', description: 'Helpers for site mixing, brick carrying, excavation', icon: 'Hammer', imageKey: 'construction_labor' },
  { id: 'loading-unloading', categoryId: 'daily-workers', name: 'Loading/Unloading', description: 'Helpers for shifting, truck loading, warehouse stacking', icon: 'PackageOpen', imageKey: 'loading_unloading' },
  { id: 'warehouse-worker', categoryId: 'daily-workers', name: 'Warehouse Worker', description: 'Sorting, packaging, and inventory management', icon: 'Boxes', imageKey: 'warehouse_worker' },
  { id: 'factory-helper', categoryId: 'daily-workers', name: 'Factory Helper', description: 'General helpers for production lines & machinery upkeep', icon: 'Factory', imageKey: 'factory_helper' },
  { id: 'farm-worker', categoryId: 'daily-workers', name: 'Farm Worker', description: 'Sowing, weeding, and general farm tasks', icon: 'Leaf', imageKey: 'farm_worker' },
  { id: 'event-setup', categoryId: 'daily-workers', name: 'Event Setup Helper', description: 'Setting up tents, chairs, lighting, and sound stages', icon: 'PartyPopper', imageKey: 'event_setup' },
  { id: 'roadside-helper', categoryId: 'daily-workers', name: 'Roadside Helper', description: 'Immediate assistance for local loading or minor tasks', icon: 'HelpCircle', imageKey: 'roadside_helper' },
  { id: 'packers-helper', categoryId: 'daily-workers', name: 'Packers Helper', description: 'Wrapping, bubble-wrapping, and carton box loading', icon: 'Package', imageKey: 'packers_helper' },

  // House Workers subcategories
  { id: 'hourly-bookings', categoryId: 'house-workers', name: 'General Service', description: 'Book house assistance by the hour', icon: 'Clock', imageKey: 'hourly_bookings' },
  { id: 'babysitter', categoryId: 'house-workers', name: 'Babysitter', description: 'Caring and experienced babysitters for child care', icon: 'Heart', imageKey: 'babysitter' },
  { id: 'adult-care', categoryId: 'house-workers', name: 'Adult Care', description: 'Compassionate elder care and personal support services', icon: 'Heart', imageKey: 'adult_care' },
  { id: 'bathroom-cleaning', categoryId: 'house-workers', name: 'Bathroom Cleaning', description: 'Deep scrubbing and sanitization of toilets & bathrooms', icon: 'Trash2', imageKey: 'bathroom_cleaning' },
  { id: 'fridge-cleaning', categoryId: 'house-workers', name: 'Fridge Cleaning', description: 'Complete shelves cleaning, defogging and sanitization', icon: 'Sparkles', imageKey: 'fridge_cleaning' },
  { id: 'packing-unpacking', categoryId: 'house-workers', name: 'Packing or Unpacking', description: 'Careful item sorting, box packing, and unpacking', icon: 'Luggage', imageKey: 'packing_unpacking' },
  { id: 'utensils', categoryId: 'house-workers', name: 'Utensils', description: 'Washing, scrubbing and drying of kitchen utensils', icon: 'ChefHat', imageKey: 'utensils' },
  { id: 'kitchen-prep', categoryId: 'house-workers', name: 'Kitchen Prep', description: 'Vegetable chopping, kneading, and ingredient preparations', icon: 'ChefHat', imageKey: 'kitchen_prep' },
  { id: 'dusting-wiping', categoryId: 'house-workers', name: 'Dusting & Wiping', description: 'Dusting furniture, electronics, shelves, and tabletops', icon: 'Sparkles', imageKey: 'dusting_wiping' },
  { id: 'sweeping-mopping', categoryId: 'house-workers', name: 'Sweeping & Mopping', description: 'Floor sweeping, mopping, and vacuuming support', icon: 'Sparkles', imageKey: 'sweeping_mopping' },
  { id: 'pre-party-clean', categoryId: 'house-workers', name: 'Pre-Party Express Clean', description: 'Quick setup, dining prep, and preemptive tidying', icon: 'Sparkles', imageKey: 'pre_party_clean' },
  { id: 'wardrobe-cleaning', categoryId: 'house-workers', name: 'Complete Wardrobe Cleaning', description: 'Folding clothes, decluttering, and closet organization', icon: 'Shirt', imageKey: 'wardrobe_cleaning' },
  { id: 'after-party-clean', categoryId: 'house-workers', name: 'After-Party Express Clean', description: 'Disposal of cups, plates, sweeping, and post-party clean', icon: 'Sparkles', imageKey: 'after_party_clean' },
  { id: 'ironing-folding', categoryId: 'house-workers', name: 'Ironing & Folding', description: 'Professional pressing, crease removal, and neat folding', icon: 'Shirt', imageKey: 'ironing_folding' },
  { id: 'window-cleaning', categoryId: 'house-workers', name: 'Window Cleaning', description: 'Glass scrubbing, mesh washing, and frame wiping', icon: 'Sparkles', imageKey: 'window_cleaning' },
  { id: 'laundry', categoryId: 'house-workers', name: 'Laundry', description: 'Washing machine operations, drying, and sorting clothes', icon: 'WashingMachine', imageKey: 'laundry' },
  { id: 'kitchen-cleaning', categoryId: 'house-workers', name: 'Kitchen Cleaning', description: 'Deep kitchen slab, chimney degreasing, and platform wash', icon: 'ChefHat', imageKey: 'kitchen_cleaning' },
  { id: 'balcony-cleaning', categoryId: 'house-workers', name: 'Balcony Cleaning', description: 'Floor scrubbing, railing dusting, and plant area clean', icon: 'Sprout', imageKey: 'balcony_cleaning' },
  { id: 'fan-cleaning', categoryId: 'house-workers', name: 'Fan Cleaning', description: 'Deep blades dust removal and motor body wiping', icon: 'Zap', imageKey: 'fan_cleaning' },
  { id: 'cabinet-cleaning', categoryId: 'house-workers', name: 'Kitchen Cabinet Cleaning', description: 'Internal drawers decluttering and drawer sheet lining', icon: 'ChefHat', imageKey: 'cabinet_cleaning' },
  { id: 'plant-care', categoryId: 'house-workers', name: 'Plant Care', description: 'Watering, weeding, plant trimming, and soil nurturing', icon: 'Sprout', imageKey: 'plant_care' },
  { id: 'car-cleaning', categoryId: 'house-workers', name: 'Car Surface Cleaning', description: 'Exterior wash, tire polishing, and dashboard wiping', icon: 'Car', imageKey: 'car_cleaning' },

  // Skilled Professionals
  { id: 'electrician', categoryId: 'skilled-professionals', name: 'Electrician Services', description: 'Fan installation, switchboard repair, safety inspection & more', icon: 'Zap', imageKey: 'electrician' },
  { id: 'plumber', categoryId: 'skilled-professionals', name: 'Plumbing Services', description: 'Tap repair, leak check, water tanks, drainage & more', icon: 'Droplet', imageKey: 'plumber' },
  { id: 'carpenter', categoryId: 'skilled-professionals', name: 'Carpenter Services', description: 'Furniture assembly, window repairs, modular setups & more', icon: 'Hammer', imageKey: 'carpenter' },
  { id: 'ac-cooling', categoryId: 'skilled-professionals', name: 'AC & Cooling Services', description: 'Installation, gas filling, deep cleaning, repair & more', icon: 'Wind', imageKey: 'ac_cooling' },
  { id: 'appliance-repair', categoryId: 'skilled-professionals', name: 'Appliance Repair Services', description: 'Washing machine, fridge, TV, geyser repair & more', icon: 'Smartphone', imageKey: 'appliance_repair' },
  { id: 'chimney-repair', categoryId: 'skilled-professionals', name: 'Chimney Repair Services', description: 'Kitchen chimney cleaning, filter replacement, motor repair & installation', icon: 'Flame', imageKey: 'chimney_repair' },
  { id: 'painting', categoryId: 'skilled-professionals', name: 'Painting Services', description: 'Interior/exterior paint, wall putty, waterproofing & more', icon: 'Paintbrush', imageKey: 'painting' },
  { id: 'welding-fabrication', categoryId: 'skilled-professionals', name: 'Welding & Fabrication', description: 'Gate welding, grill install, staircase & steel works', icon: 'Flame', imageKey: 'welding_fabrication' },
  { id: 'cctv-security', categoryId: 'skilled-professionals', name: 'CCTV & Security Services', description: 'CCTV setup, smart locks, biometric systems & more', icon: 'Camera', imageKey: 'cctv_security' },
  { id: 'internet-network', categoryId: 'skilled-professionals', name: 'Internet & Network Services', description: 'WiFi install, router setup, LAN wiring, fiber & more', icon: 'Wifi', imageKey: 'internet_network' },
  { id: 'home-automation', categoryId: 'skilled-professionals', name: 'Home Automation Services', description: 'Smart lighting, smart switch, Alexa setup & consultation', icon: 'Cpu', imageKey: 'home_automation' },
  { id: 'mobile-computer', categoryId: 'skilled-professionals', name: 'Mobile & Computer Repair', description: 'Laptop repairs, OS install, virus removal, printer setups', icon: 'Laptop', imageKey: 'mobile_computer' },
  { id: 'mason-tile', categoryId: 'skilled-professionals', name: 'Mason & Tile Work', description: 'Tiles, granite, marble works, bathroom/kitchen renovation', icon: 'Grid', imageKey: 'mason_tile' },
  { id: 'false-ceiling', categoryId: 'skilled-professionals', name: 'False Ceiling & Interior Work', description: 'POP, Gypsum ceilings, decorative lighting & partitions', icon: 'LayoutGrid', imageKey: 'false_ceiling' },
  { id: 'glass-aluminium', categoryId: 'skilled-professionals', name: 'Glass & Aluminium Work', description: 'Glass install, aluminium partition, sliding window setup', icon: 'Box', imageKey: 'glass_aluminium' },
  { id: 'refrigerator', categoryId: 'skilled-professionals', name: 'Refrigerator', description: 'Cooling issues, gas refilling, compressor repair', icon: 'Smartphone', imageKey: 'refrigerator' },
  { id: 'washing-machine', categoryId: 'skilled-professionals', name: 'Washing Machine', description: 'Drum cleaning, drainage, spin issue & motor repair', icon: 'Smartphone', imageKey: 'washing_machine' },
  { id: 'television', categoryId: 'skilled-professionals', name: 'Television', description: 'Wall mount, display issue, motherboard & speaker repair', icon: 'Tv', imageKey: 'television' },
  { id: 'microwave-oven', categoryId: 'skilled-professionals', name: 'Microwave Oven', description: 'Heating issues, magnetron replacement, PCB repair', icon: 'Smartphone', imageKey: 'microwave_oven' },
  { id: 'water-purifier', categoryId: 'skilled-professionals', name: 'Water Purifier (RO)', description: 'Filter replacement, membrane & pump repair', icon: 'Droplet', imageKey: 'water_purifier' },
  { id: 'geyser', categoryId: 'skilled-professionals', name: 'Geyser', description: 'Heating element, thermostat repair & installation', icon: 'Flame', imageKey: 'geyser' },
  { id: 'kitchen-chimney', categoryId: 'skilled-professionals', name: 'Kitchen Chimney', description: 'Filter cleaning, replacement, motor repair & installation', icon: 'Flame', imageKey: 'kitchen_chimney' },
  { id: 'hob-gas-stove', categoryId: 'skilled-professionals', name: 'Hob / Gas Stove', description: 'Ignition repair, gas leakage check & burner cleaning', icon: 'Flame', imageKey: 'hob_gas_stove' },
  { id: 'dishwasher', categoryId: 'skilled-professionals', name: 'Dishwasher', description: 'Drainage issues, deep cleaning & motor repair', icon: 'Smartphone', imageKey: 'dishwasher' },
  { id: 'ceiling-fan', categoryId: 'skilled-professionals', name: 'Ceiling Fan', description: 'Installation, regulator repair, capacitor & balancing', icon: 'Zap', imageKey: 'ceiling_fan' },
  { id: 'air-cooler', categoryId: 'skilled-professionals', name: 'Air Cooler', description: 'Pump, motor repair & cooling pad replacement', icon: 'Wind', imageKey: 'air_cooler' },
  { id: 'inverter-ups', categoryId: 'skilled-professionals', name: 'Inverter & UPS', description: 'Battery replacement, backup issue repair & installation', icon: 'Cpu', imageKey: 'inverter_ups' },
  { id: 'vacuum-cleaner', categoryId: 'skilled-professionals', name: 'Vacuum Cleaner', description: 'Motor repair, filter replacement & suction issues', icon: 'Smartphone', imageKey: 'vacuum_cleaner' },
  { id: 'mixer-grinder', categoryId: 'skilled-professionals', name: 'Mixer Grinder', description: 'Blade, jar replacement, switch & motor repair', icon: 'Cpu', imageKey: 'mixer_grinder' },
  { id: 'induction-cooktop', categoryId: 'skilled-professionals', name: 'Induction Cooktop', description: 'Heating issues, display repair & power supply repair', icon: 'Zap', imageKey: 'induction_cooktop' },
  { id: 'coffee-machine', categoryId: 'skilled-professionals', name: 'Coffee Machine', description: 'Descaling, boiler repair, general service & pump repair', icon: 'Cpu', imageKey: 'coffee_machine' },
  { id: 'generator', categoryId: 'skilled-professionals', name: 'Generator', description: 'Starting issues, oil change & battery replacement', icon: 'Cpu', imageKey: 'generator' },
  { id: 'solar-system', categoryId: 'skilled-professionals', name: 'Solar System', description: 'Panel installation, performance checks & cleaning', icon: 'Sun', imageKey: 'solar_system' },

  // Delivery & Logistics
  { id: 'delivery-bike', categoryId: 'delivery-logistics', name: 'Bike Delivery', description: 'Fast, secure deliveries for packages under 20 kg', icon: 'Bike', imageKey: 'delivery_bike' },
  { id: 'delivery-auto', categoryId: 'delivery-logistics', name: 'Auto Delivery', description: 'Perfect for larger household loads between 20-70 kg', icon: 'Car', imageKey: 'delivery_auto' },
  { id: 'delivery-trolley', categoryId: 'delivery-logistics', name: 'Mini Trolley Delivery', description: 'Heavy logistics and commercial cargo shifting above 100 kg', icon: 'Truck', imageKey: 'delivery_trolley' },

  // Apartment & Community
  { id: 'apt-maid', categoryId: 'apartment-community', name: 'Maid Services', description: 'Regular house cleaning and dusting services for apartments', icon: 'Home', imageKey: 'hourly_bookings' },
  { id: 'apt-housekeeping', categoryId: 'apartment-community', name: 'Housekeeping Staff', description: 'Professional housekeeping and cleaning personnel', icon: 'Sparkles', imageKey: 'sweeping_mopping' },
  { id: 'apt-security', categoryId: 'apartment-community', name: 'Security Guards', description: 'Trained and reliable apartment block security guards', icon: 'Shield', imageKey: 'cctv_security' },
  { id: 'apt-plumbing', categoryId: 'apartment-community', name: 'Plumbing Services', description: 'Tap fixes, leakage check, and drainage maintenance', icon: 'Droplet', imageKey: 'plumber' },
  { id: 'apt-electrician', categoryId: 'apartment-community', name: 'Electrician Services', description: 'Switchboard wiring, fuse checks, and utility power support', icon: 'Zap', imageKey: 'electrician' },
  { id: 'apt-ac', categoryId: 'apartment-community', name: 'AC Repair', description: 'AC general cleaning, filter cleanup and cooling repair', icon: 'Wind', imageKey: 'ac_cooling' },
  { id: 'apt-pest-control', categoryId: 'apartment-community', name: 'Pest Control', description: 'Spraying, sanitizing and insect control treatments', icon: 'Bug', imageKey: 'pre_party_clean' },
  { id: 'apt-laundry', categoryId: 'apartment-community', name: 'Laundry Pickup & Delivery', description: 'Convenient apartment doorstep laundry wash & folding', icon: 'WashingMachine', imageKey: 'laundry' },
  { id: 'apt-car-wash', categoryId: 'apartment-community', name: 'Car Wash Services', description: 'Exterior washing and deep interior vacuuming at parking', icon: 'Car', imageKey: 'car_cleaning' },
  { id: 'apt-care', categoryId: 'apartment-community', name: 'Babysitter & Elder Care', description: 'Dedicated personal care for infants and senior citizens', icon: 'Heart', imageKey: 'wardrobe_cleaning' },
  { id: 'apt-lift', categoryId: 'apartment-community', name: 'Lift Maintenance', description: 'Scheduled elevator inspection, grease servicing and repair', icon: 'ArrowUpDown', imageKey: 'mason_tile' },

  // B2B subcategories
  { id: 'b2b-pharmaceuticals', categoryId: 'b2b', name: 'Pharmaceuticals', description: 'Chemical, medicine, and pharmaceutical solutions', icon: 'FlaskConical', imageKey: 'b2b_pharmaceuticals' },
  { id: 'b2b-electronics', categoryId: 'b2b', name: 'Electronics', description: 'Electronic parts, consumer electronics, and chips', icon: 'Cpu', imageKey: 'b2b_electronics' },
  { id: 'b2b-textiles', categoryId: 'b2b', name: 'Textiles', description: 'Fabrics, clothing items, and textile manufacturing', icon: 'Shirt', imageKey: 'b2b_textiles' },
  { id: 'b2b-agriculture', categoryId: 'b2b', name: 'Agriculture', description: 'Farm products, agricultural equipment, and feeds', icon: 'Leaf', imageKey: 'b2b_agriculture' },
  { id: 'b2b-machinery', categoryId: 'b2b', name: 'Machinery', description: 'Heavy machinery, spare parts, and industrial equipment', icon: 'Wrench', imageKey: 'b2b_machinery' },
  { id: 'b2b-furniture', categoryId: 'b2b', name: 'Furniture', description: 'Office and home furniture wholesale and manufacture', icon: 'Armchair', imageKey: 'b2b_furniture' },
  { id: 'b2b-solar-renewable', categoryId: 'b2b', name: 'Solar & Renewable', description: 'Solar panels, wind energy, and green tech', icon: 'Sun', imageKey: 'b2b_solar_renewable' },
  { id: 'b2b-medical-equipment', categoryId: 'b2b', name: 'Medical Equipment', description: 'Surgical tools, hospital gear, and imaging systems', icon: 'Stethoscope', imageKey: 'b2b_medical_equipment' },
  { id: 'b2b-jewellery', categoryId: 'b2b', name: 'Jewellery', description: 'Gold, silver, gems, and fashion accessories', icon: 'Gem', imageKey: 'b2b_jewellery' },
  { id: 'b2b-toys', categoryId: 'b2b', name: 'Toys', description: 'Kids toys, board games, and educational kits', icon: 'Gamepad2', imageKey: 'b2b_toys' },
  { id: 'b2b-packaging', categoryId: 'b2b', name: 'Packaging', description: 'Cardboard boxes, custom tape, bubble wrap, and cartons', icon: 'Package', imageKey: 'b2b_packaging' },
  { id: 'b2b-food-processing', categoryId: 'b2b', name: 'Food Processing', description: 'Packaged foods, raw materials, and processing tech', icon: 'Utensils', imageKey: 'b2b_food_processing' },
  { id: 'b2b-software-ai', categoryId: 'b2b', name: 'Software & AI', description: 'Custom software systems, AI integration, and development', icon: 'Code', imageKey: 'b2b_software_ai' },
  { id: 'b2b-healthcare', categoryId: 'b2b', name: 'Healthcare', description: 'Hospital systems, clinic operations, and wellness services', icon: 'HeartPulse', imageKey: 'b2b_healthcare' },
  { id: 'b2b-medical-coding-bpo', categoryId: 'b2b', name: 'Medical Coding / BPO', description: 'Healthcare billing, BPO services, and transcription', icon: 'Headphones', imageKey: 'b2b_medical_coding_bpo' },
  { id: 'b2b-logistics-freight', categoryId: 'b2b', name: 'Logistics & Freight', description: 'Global shipping, storage, warehousing, and freight', icon: 'Truck', imageKey: 'b2b_logistics_freight' },
  { id: 'b2b-legal-ca', categoryId: 'b2b', name: 'Legal & CA', description: 'Company registration, audit support, tax filing, and laws', icon: 'Scale', imageKey: 'b2b_legal_ca' },
  { id: 'b2b-education-training', categoryId: 'b2b', name: 'Education & Training', description: 'Staff development, online courses, and corporate training', icon: 'GraduationCap', imageKey: 'b2b_education_training' },
];

export const MOCK_SUBCATEGORIES: Subcategory[] = RAW_MOCK_SUBCATEGORIES.map(s => ({ ...s, price: 1 }));

export const MOCK_WORKERS: Record<string, Worker[]> = {
  coolie: [
    {
      id: 'worker-ramesh',
      name: 'Ramesh Kumar',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150&auto=format&fit=crop',
      rating: 4.6,
      reviewsCount: 120,
      pricePerDay: 500,
      pricePerHour: 70,
      distance: '2.1 km away',
      availability: 'Available',
      experienceYears: 5,
      jobsCompleted: 320,
      memberSince: '₹2022',
      about: 'I have 5 years of experience in loading, unloading, shifting and other works. I am punctual and dedicated to delivering manual help with maximum care.',
      skills: ['Loading', 'Unloading', 'Shifting', 'Packing'],
      profession: 'Coolie',
      phoneNumber: '+91 98765 43210',
    },
    {
      id: 'worker-suresh',
      name: 'Suresh Yadav',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150&auto=format&fit=crop',
      rating: 4.5,
      reviewsCount: 98,
      pricePerDay: 450,
      pricePerHour: 60,
      distance: '2.5 km away',
      availability: 'Available',
      experienceYears: 4,
      jobsCompleted: 210,
      memberSince: '₹2023',
      about: 'Specialist in heavy lifting and railway luggage assistance. Available all days and can work during night shifts as well.',
      skills: ['Heavy Lifting', 'Luggage Transport', 'Stair Shifting'],
      profession: 'Coolie',
      phoneNumber: '+91 98765 43211',
    },
    {
      id: 'worker-mahesh',
      name: 'Mahesh Singh',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=150&auto=format&fit=crop',
      rating: 4.7,
      reviewsCount: 156,
      pricePerDay: 550,
      pricePerHour: 80,
      distance: '2.4 km away',
      availability: 'Available',
      experienceYears: 6,
      jobsCompleted: 440,
      memberSince: '₹2021',
      about: 'Professional packer and mover helper with 6 years of flawless service record. Fluent in Telugu, Hindi and English.',
      skills: ['Office Relocation', 'Fragile Packaging', 'Appliance Shifting'],
      profession: 'Coolie',
      phoneNumber: '+91 98765 43212',
    },
    {
      id: 'worker-vijay',
      name: 'Vijay Paswan',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=150&auto=format&fit=crop',
      rating: 4.4,
      reviewsCount: 78,
      pricePerDay: 500,
      pricePerHour: 70,
      distance: '2.6 km away',
      availability: 'Available',
      experienceYears: 3,
      jobsCompleted: 130,
      memberSince: '₹2024',
      about: 'Hardworking daily helper ready for warehouse lifting, heavy cargo, and house relocation support.',
      skills: ['Cart Stacking', 'Loading', 'Vehicle Packing'],
      profession: 'Coolie',
      phoneNumber: '+91 98765 43213',
    },
  ],
  'construction-labor': [
    {
      id: 'worker-harpal',
      name: 'Harpal Singh',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?q=80&w=150&auto=format&fit=crop',
      rating: 4.8,
      reviewsCount: 142,
      pricePerDay: 600,
      pricePerHour: 90,
      distance: '1.8 km away',
      availability: 'Available',
      experienceYears: 8,
      jobsCompleted: 512,
      memberSince: '₹2020',
      about: 'Expert concrete mixer and foundation laborer. Experienced in scaffolding setup and safe material logistics.',
      skills: ['Concrete Mixing', 'Scaffolding', 'Excavation', 'Masonry Help'],
      profession: 'Construction Labor',
      phoneNumber: '+91 98765 43214',
    },
  ],
};

// Default workers for subcategories that don't have explicit lists, to prevent empty screens
export const getWorkersForSubcategory = (subcategoryId: string): Worker[] => {
  const getCleanProfessionName = (id: string) => {
    switch (id) {
      case 'apt-maid': return 'Maid Services';
      case 'apt-housekeeping': return 'Housekeeping Staff';
      case 'apt-security': return 'Security Guards';
      case 'apt-plumbing': return 'Plumbing Services';
      case 'apt-electrician': return 'Electrician Services';
      case 'apt-ac': return 'AC Repair';
      case 'apt-pest-control': return 'Pest Control';
      case 'apt-laundry': return 'Laundry Pickup & Delivery';
      case 'apt-car-wash': return 'Car Wash Services';
      case 'apt-care': return 'Babysitter & Elder Care';
      case 'apt-lift': return 'Lift Maintenance';
      default: return id.replace('-', ' ').toUpperCase();
    }
  };

  return MOCK_WORKERS[subcategoryId] || [
    {
      id: `worker-gen-1-${subcategoryId}`,
      name: 'Rajesh Sharma',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150&auto=format&fit=crop',
      rating: 4.6,
      reviewsCount: 45,
      pricePerDay: 500,
      pricePerHour: 70,
      distance: '1.5 km away',
      availability: 'Available',
      experienceYears: 4,
      jobsCompleted: 98,
      memberSince: '₹2023',
      about: 'Experienced helper dedicated to client satisfaction and quality work.',
      skills: ['General Repair', 'Maintenance', 'Heavy Lifting'],
      profession: getCleanProfessionName(subcategoryId),
      phoneNumber: '+91 98765 11111',
    },
    {
      id: `worker-gen-2-${subcategoryId}`,
      name: 'Anil Kumar',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150&auto=format&fit=crop',
      rating: 4.3,
      reviewsCount: 32,
      pricePerDay: 480,
      pricePerHour: 65,
      distance: '3.2 km away',
      availability: 'Available',
      experienceYears: 2,
      jobsCompleted: 64,
      memberSince: '₹2024',
      about: 'Punctual and hardworking. Specialized in standard service support.',
      skills: ['Quick Setup', 'Cleaning', 'Logistics'],
      profession: getCleanProfessionName(subcategoryId),
      phoneNumber: '+91 98765 22222',
    }
  ];
};

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-1',
    title: 'Wallet Top Up',
    amount: 1500,
    type: 'credit',
    date: '16 May, 2026',
    status: 'Success',
  },
  {
    id: 'tx-2',
    title: 'Paid for Coolie Service',
    amount: 500,
    type: 'debit',
    date: '14 May, 2026',
    status: 'Success',
  },
  {
    id: 'tx-3',
    title: 'Refund - Cancelled Booking',
    amount: 250,
    type: 'credit',
    date: '10 May, 2026',
    status: 'Success',
  },
];

export const INITIAL_BOOKINGS: Booking[] = [
  {
    id: 'BK123456',
    serviceName: 'Coolie',
    worker: {
      id: 'worker-ramesh',
      name: 'Ramesh Kumar',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150&auto=format&fit=crop',
      rating: 4.6,
      reviewsCount: 120,
      pricePerDay: 500,
      pricePerHour: 70,
      distance: '2.1 km away',
      availability: 'Available',
      experienceYears: 5,
      jobsCompleted: 320,
      memberSince: '₹2022',
      about: 'I have 5 years of experience in loading, unloading, shifting and other works.',
      skills: ['Loading', 'Unloading', 'Shifting', 'Packing'],
      profession: 'Coolie',
      phoneNumber: '+91 98765 43210',
    },
    date: '21 May, 2024',
    time: '10:00 AM',
    address: '1-100/1, Madhapur, Hyderabad, Telangana',
    durationHours: 8,
    amount: 500,
    paymentMethod: 'UPI',
    status: 'Ongoing',
    etaMinutes: 12,
  },
];

export const SUB_SERVICES_METADATA: Record<string, {
  rating: string;
  reviews: string;
  duration: string;
  price: string;
  image: any;
  iconName: string;
  iconColor: string;
  iconBg: string;
}> = {
  // Skilled Professionals
  electrician: {
    rating: '4.8',
    reviews: '12K',
    duration: '1.5 - 2 Hours',
    price: '299',
    image: require('../../assets/n2pics/electrian.png'),
    iconName: 'Zap',
    iconColor: '#7C3AED',
    iconBg: '#F3E8FF'
  },
  plumber: {
    rating: '4.8',
    reviews: '9K',
    duration: '1 - 2 Hours',
    price: '349',
    image: require('../../assets/n2pics/plumber.png'),
    iconName: 'Droplet',
    iconColor: '#063970',
    iconBg: '#DBEAFE'
  },
  carpenter: {
    rating: '4.9',
    reviews: '8K',
    duration: '2 - 3 Hours',
    price: '399',
    image: require('../../assets/n2pics/carpenter.png'),
    iconName: 'Hammer',
    iconColor: '#EA580C',
    iconBg: '#FFEDD5'
  },
  'ac-cooling': {
    rating: '4.7',
    reviews: '7K',
    duration: '1 - 2 Hours',
    price: '399',
    image: require('../../assets/n2pics/ac.png'),
    iconName: 'Snowflake',
    iconColor: '#06B6D4',
    iconBg: '#ECFEFF'
  },
  'appliance-repair': {
    rating: '4.8',
    reviews: '6K',
    duration: '1 - 2 Hours',
    price: '249',
    image: require('../../assets/n2pics/homeappliances.png'),
    iconName: 'Settings',
    iconColor: '#6366F1',
    iconBg: '#EEF2FF'
  },
  painting: {
    rating: '4.9',
    reviews: '5K',
    duration: '3 - 4 Hours',
    price: '499',
    image: require('../../assets/n2pics/painter.png'),
    iconName: 'Paintbrush',
    iconColor: '#2ea01b',
    iconBg: '#ECFDF5'
  },
  'welding-fabrication': {
    rating: '4.7',
    reviews: '3K',
    duration: '2 - 3 Hours',
    price: '349',
    image: require('../../assets/n2pics/welding.png'),
    iconName: 'Flame',
    iconColor: '#EF4444',
    iconBg: '#FEF2F2'
  },
  'cctv-security': {
    rating: '4.8',
    reviews: '4K',
    duration: '2 - 4 Hours',
    price: '599',
    image: require('../../assets/n2pics/cc.png'),
    iconName: 'Camera',
    iconColor: '#475569',
    iconBg: '#F1F5F9'
  },
  'internet-network': {
    rating: '4.7',
    reviews: '2K',
    duration: '1 - 2 Hours',
    price: '199',
    image: require('../../assets/n2pics/internetrepair.png'),
    iconName: 'Wifi',
    iconColor: '#0D9488',
    iconBg: '#F0FDFA'
  },
  'home-automation': {
    rating: '4.9',
    reviews: '1K',
    duration: '2 - 3 Hours',
    price: '799',
    image: require('../../assets/n2pics/homeappliances.png'),
    iconName: 'Cpu',
    iconColor: '#8B5CF6',
    iconBg: '#F5F3FF'
  },
  'mobile-computer': {
    rating: '4.8',
    reviews: '6K',
    duration: '1 - 3 Hours',
    price: '299',
    image: require('../../assets/n2pics/mobilerepair.png'),
    iconName: 'Laptop',
    iconColor: '#DB2777',
    iconBg: '#FDF2F8'
  },
  'mason-tile': {
    rating: '4.6',
    reviews: '2K',
    duration: '4 - 8 Hours',
    price: '699',
    image: require('../../assets/n2pics/construction.png'),
    iconName: 'Grid',
    iconColor: '#D97706',
    iconBg: '#FEF3C7'
  },
  'false-ceiling': {
    rating: '4.9',
    reviews: '1K',
    duration: '6 - 12 Hours',
    price: '999',
    image: require('../../assets/n2pics/flasecealing.png'),
    iconName: 'LayoutGrid',
    iconColor: '#0891B2',
    iconBg: '#ECFEFF'
  },
  'glass-aluminium': {
    rating: '4.7',
    reviews: '2K',
    duration: '3 - 5 Hours',
    price: '499',
    image: require('../../assets/n2pics/glasswork.png'),
    iconName: 'Box',
    iconColor: '#0284C7',
    iconBg: '#F0F9FF'
  },

  // Appliance Repairs — Skilled Professionals
  refrigerator: {
    rating: '4.8',
    reviews: '6K',
    duration: '1 - 2 Hours',
    price: '349',
    image: require('../../assets/withnobg/fridgeclean.png'),
    iconName: 'Thermometer',
    iconColor: '#0284C7',
    iconBg: '#E0F2FE'
  },
  'washing-machine': {
    rating: '4.8',
    reviews: '5K',
    duration: '1 - 2 Hours',
    price: '299',
    image: require('../../assets/withnobg/washmachine.png'),
    iconName: 'WashingMachine',
    iconColor: '#0891B2',
    iconBg: '#ECFEFF'
  },
  television: {
    rating: '4.7',
    reviews: '4K',
    duration: '1 - 2 Hours',
    price: '349',
    image: require('../../assets/withnobg/tv.png'),
    iconName: 'Tv',
    iconColor: '#4F46E5',
    iconBg: '#EEF2FF'
  },
  'microwave-oven': {
    rating: '4.7',
    reviews: '3K',
    duration: '1 - 2 Hours',
    price: '249',
    image: require('../../assets/withnobg/oven.png'),
    iconName: 'Zap',
    iconColor: '#EA580C',
    iconBg: '#FFEDD5'
  },
  'water-purifier': {
    rating: '4.9',
    reviews: '7K',
    duration: '1 - 2 Hours',
    price: '299',
    image: require('../../assets/withnobg/waterpurifier.png'),
    iconName: 'Droplet',
    iconColor: '#0D9488',
    iconBg: '#F0FDFA'
  },
  geyser: {
    rating: '4.8',
    reviews: '5K',
    duration: '1 - 2 Hours',
    price: '299',
    image: require('../../assets/withnobg/geyser.png'),
    iconName: 'Flame',
    iconColor: '#DC2626',
    iconBg: '#FEF2F2'
  },
  'kitchen-chimney': {
    rating: '4.8',
    reviews: '4K',
    duration: '1 - 2 Hours',
    price: '349',
    image: require('../../assets/withnobg/kitchenchimney.png'),
    iconName: 'Flame',
    iconColor: '#B45309',
    iconBg: '#FEF3C7'
  },
  'hob-gas-stove': {
    rating: '4.7',
    reviews: '3K',
    duration: '1 Hour',
    price: '199',
    image: require('../../assets/withnobg/stove.png'),
    iconName: 'Flame',
    iconColor: '#EA580C',
    iconBg: '#FFEDD5'
  },
  dishwasher: {
    rating: '4.8',
    reviews: '2K',
    duration: '1 - 2 Hours',
    price: '349',
    image: require('../../assets/withnobg/dishwasher.png'),
    iconName: 'Sparkles',
    iconColor: '#0891B2',
    iconBg: '#ECFEFF'
  },
  'ceiling-fan': {
    rating: '4.8',
    reviews: '8K',
    duration: '1 Hour',
    price: '199',
    image: require('../../assets/withnobg/fan.png'),
    iconName: 'Wind',
    iconColor: '#0EA5E9',
    iconBg: '#E0F2FE'
  },
  'air-cooler': {
    rating: '4.7',
    reviews: '3K',
    duration: '1 - 2 Hours',
    price: '249',
    image: require('../../assets/withnobg/fanclean.png'),
    iconName: 'Wind',
    iconColor: '#06B6D4',
    iconBg: '#ECFEFF'
  },
  'inverter-ups': {
    rating: '4.8',
    reviews: '4K',
    duration: '1 - 2 Hours',
    price: '349',
    image: require('../../assets/withnobg/ups.png'),
    iconName: 'BatteryCharging',
    iconColor: '#16A34A',
    iconBg: '#DCFCE7'
  },
  'vacuum-cleaner': {
    rating: '4.7',
    reviews: '2K',
    duration: '1 Hour',
    price: '199',
    image: require('../../assets/withnobg/vaccum.png'),
    iconName: 'Zap',
    iconColor: '#6366F1',
    iconBg: '#EEF2FF'
  },
  'mixer-grinder': {
    rating: '4.8',
    reviews: '4K',
    duration: '1 Hour',
    price: '199',
    image: require('../../assets/withnobg/mixer.png'),
    iconName: 'Settings',
    iconColor: '#7C3AED',
    iconBg: '#F3E8FF'
  },
  'induction-cooktop': {
    rating: '4.7',
    reviews: '2K',
    duration: '1 Hour',
    price: '249',
    image: require('../../assets/withnobg/induction.png'),
    iconName: 'Zap',
    iconColor: '#D97706',
    iconBg: '#FEF3C7'
  },
  'coffee-machine': {
    rating: '4.8',
    reviews: '3K',
    duration: '1 - 2 Hours',
    price: '349',
    image: require('../../assets/withnobg/coffie.png'),
    iconName: 'Coffee',
    iconColor: '#92400E',
    iconBg: '#FEF3C7'
  },
  generator: {
    rating: '4.7',
    reviews: '2K',
    duration: '2 - 3 Hours',
    price: '499',
    image: require('../../assets/withnobg/generator.png'),
    iconName: 'Cpu',
    iconColor: '#475569',
    iconBg: '#F1F5F9'
  },
  'solar-system': {
    rating: '4.9',
    reviews: '1K',
    duration: '3 - 5 Hours',
    price: '799',
    image: require('../../assets/withnobg/solar.png'),
    iconName: 'Sun',
    iconColor: '#CA8A04',
    iconBg: '#FEF9C3'
  },

  // House Workers
  'hourly-bookings': {
    rating: '4.8',
    reviews: '15K',
    duration: '1 Hour',
    price: '149',
    image: require('../../assets/n2pics/householdhelper.png'),
    iconName: 'Clock',
    iconColor: '#063970',
    iconBg: '#DBEAFE'
  },
  'bathroom-cleaning': {
    rating: '4.8',
    reviews: '11K',
    duration: '1.5 - 2 Hours',
    price: '299',
    image: require('../../assets/n2pics/bathcleaning.png'),
    iconName: 'Trash2',
    iconColor: '#E11D48',
    iconBg: '#FFE4E6'
  },
  'fridge-cleaning': {
    rating: '4.7',
    reviews: '5K',
    duration: '1 Hour',
    price: '199',
    image: require('../../assets/n2pics/fridgeclean.png'),
    iconName: 'Sparkles',
    iconColor: '#0D9488',
    iconBg: '#F0FDFA'
  },
  'packing-unpacking': {
    rating: '4.9',
    reviews: '4K',
    duration: '2 - 4 Hours',
    price: '499',
    image: require('../../assets/n2pics/packunpack.png'),
    iconName: 'Luggage',
    iconColor: '#D97706',
    iconBg: '#FEF3C7'
  },
  utensils: {
    rating: '4.8',
    reviews: '12K',
    duration: '1 Hour',
    price: '149',
    image: require('../../assets/n2pics/utensilscleaning.png'),
    iconName: 'ChefHat',
    iconColor: '#7C3AED',
    iconBg: '#F3E8FF'
  },
  'kitchen-prep': {
    rating: '4.8',
    reviews: '8K',
    duration: '1.5 Hours',
    price: '199',
    image: require('../../assets/n2pics/cook.png'),
    iconName: 'ChefHat',
    iconColor: '#EA580C',
    iconBg: '#FFEDD5'
  },
  'dusting-wiping': {
    rating: '4.7',
    reviews: '9K',
    duration: '1 - 2 Hours',
    price: '179',
    image: require('../../assets/n2pics/dustingwipping.png'),
    iconName: 'Sparkles',
    iconColor: '#063970',
    iconBg: '#DBEAFE'
  },
  'sweeping-mopping': {
    rating: '4.8',
    reviews: '14K',
    duration: '1 Hour',
    price: '149',
    image: require('../../assets/n2pics/mopping.png'),
    iconName: 'Sparkles',
    iconColor: '#16A34A',
    iconBg: '#DCFCE7'
  },
  'pre-party-clean': {
    rating: '4.9',
    reviews: '3K',
    duration: '2 Hours',
    price: '349',
    image: require('../../assets/n2pics/pre-partyclean.png'),
    iconName: 'Sparkles',
    iconColor: '#DB2777',
    iconBg: '#FCE7F3'
  },
  'wardrobe-cleaning': {
    rating: '4.8',
    reviews: '4K',
    duration: '1.5 - 2.5 Hours',
    price: '249',
    image: require('../../assets/n2pics/wardore.png'),
    iconName: 'Shirt',
    iconColor: '#6366F1',
    iconBg: '#EEF2FF'
  },
  'after-party-clean': {
    rating: '4.8',
    reviews: '5K',
    duration: '2 Hours',
    price: '399',
    image: require('../../assets/n2pics/afterpartyclean.png'),
    iconName: 'Sparkles',
    iconColor: '#E11D48',
    iconBg: '#FFE4E6'
  },
  'ironing-folding': {
    rating: '4.9',
    reviews: '7K',
    duration: '1 Hour',
    price: '₹99',
    image: require('../../assets/n2pics/ironing.png'),
    iconName: 'Shirt',
    iconColor: '#4f46e5',
    iconBg: '#EEF2FF'
  },
  'window-cleaning': {
    rating: '4.7',
    reviews: '4K',
    duration: '1.5 Hours',
    price: '199',
    image: require('../../assets/n2pics/windowclean.png'),
    iconName: 'Sparkles',
    iconColor: '#0ea5e9',
    iconBg: '#E0F2FE'
  },
  laundry: {
    rating: '4.8',
    reviews: '8K',
    duration: '1 - 2 Hours',
    price: '149',
    image: require('../../assets/n2pics/laundary.png'),
    iconName: 'WashingMachine',
    iconColor: '#063970',
    iconBg: '#DBEAFE'
  },
  'kitchen-cleaning': {
    rating: '4.9',
    reviews: '6K',
    duration: '2 - 3 Hours',
    price: '399',
    image: require('../../assets/n2pics/kitclean.png'),
    iconName: 'ChefHat',
    iconColor: '#EA580C',
    iconBg: '#FFEDD5'
  },
  'balcony-cleaning': {
    rating: '4.8',
    reviews: '3K',
    duration: '1 Hour',
    price: '149',
    image: require('../../assets/n2pics/balconyclean.png'),
    iconName: 'Sprout',
    iconColor: '#16A34A',
    iconBg: '#DCFCE7'
  },
  'fan-cleaning': {
    rating: '4.8',
    reviews: '9K',
    duration: '1 Hour',
    price: '129',
    image: require('../../assets/n2pics/fanclean.png'),
    iconName: 'Zap',
    iconColor: '#EAB308',
    iconBg: '#FEF9C3'
  },
  'cabinet-cleaning': {
    rating: '4.8',
    reviews: '2K',
    duration: '2 Hours',
    price: '299',
    image: require('../../assets/n2pics/kitcabnitclean.png'),
    iconName: 'ChefHat',
    iconColor: '#EA580C',
    iconBg: '#FFEDD5'
  },
  'plant-care': {
    rating: '4.7',
    reviews: '1K',
    duration: '1 - 2 Hours',
    price: '149',
    image: require('../../assets/n2pics/plantcare.png'),
    iconName: 'Sprout',
    iconColor: '#16A34A',
    iconBg: '#DCFCE7'
  },
  'car-cleaning': {
    rating: '4.8',
    reviews: '5K',
    duration: '1 Hour',
    price: '199',
    image: require('../../assets/n2pics/carwash.png'),
    iconName: 'Car',
    iconColor: '#063970',
    iconBg: '#DBEAFE'
  },

  // Daily Workers
  coolie: {
    rating: '4.6',
    reviews: '3K',
    duration: 'Per Day / Hour',
    price: '500',
    image: require('../../assets/n2pics/loadunload.png'),
    iconName: 'Luggage',
    iconColor: '#B45309',
    iconBg: '#FEF3C7'
  },
  'construction-labor': {
    rating: '4.8',
    reviews: '5K',
    duration: 'Per Day',
    price: '600',
    image: require('../../assets/n2pics/constructionhelper.png'),
    iconName: 'Hammer',
    iconColor: '#C2410C',
    iconBg: '#FFEDD5'
  },
  'loading-unloading': {
    rating: '4.7',
    reviews: '4K',
    duration: 'Per Shifting',
    price: '400',
    image: require('../../assets/n2pics/loadunload.png'),
    iconName: 'PackageOpen',
    iconColor: '#0284C7',
    iconBg: '#E0F2FE'
  },
  'warehouse-worker': {
    rating: '4.8',
    reviews: '2K',
    duration: 'Per Shift',
    price: '550',
    image: require('../../assets/n2pics/warehousehelper.png'),
    iconName: 'Boxes',
    iconColor: '#4F46E5',
    iconBg: '#EEF2FF'
  },
  'factory-helper': {
    rating: '4.5',
    reviews: '2K',
    duration: 'Per Shift',
    price: '500',
    image: require('../../assets/n2pics/factoryhelper.png'),
    iconName: 'Factory',
    iconColor: '#475569',
    iconBg: '#F1F5F9'
  },
  'farm-worker': {
    rating: '4.8',
    reviews: '1K',
    duration: 'Per Day',
    price: '450',
    image: require('../../assets/n2pics/farmhelper.png'),
    iconName: 'Leaf',
    iconColor: '#15803D',
    iconBg: '#DCFCE7'
  },
  'event-setup': {
    rating: '4.9',
    reviews: '2K',
    duration: 'Per Event',
    price: '600',
    image: require('../../assets/n2pics/eventhelper.png'),
    iconName: 'PartyPopper',
    iconColor: '#DB2777',
    iconBg: '#FCE7F3'
  },
  'roadside-helper': {
    rating: '4.4',
    reviews: '1K',
    duration: 'Per Task',
    price: '300',
    image: require('../../assets/n2pics/scooty.png'),
    iconName: 'HelpCircle',
    iconColor: '#0D9488',
    iconBg: '#F0FDFA'
  },
  'packers-helper': {
    rating: '4.7',
    reviews: '3K',
    duration: 'Per Job',
    price: '500',
    image: require('../../assets/n2pics/loadunload.png'),
    iconName: 'Package',
    iconColor: '#D97706',
    iconBg: '#FEF3C7'
  },

  // Delivery & Logistics
  'delivery-bike': {
    rating: '4.8',
    reviews: '15K',
    duration: 'Within 30 mins',
    price: '₹49',
    image: require('../../assets/n2pics/bike.png'),
    iconName: 'Bike',
    iconColor: '#059669',
    iconBg: '#D1FAE5'
  },
  'delivery-auto': {
    rating: '4.7',
    reviews: '8K',
    duration: 'Within 45 mins',
    price: '199',
    image: require('../../assets/n2pics/auto.png'),
    iconName: 'Car',
    iconColor: '#D97706',
    iconBg: '#FEF3C7'
  },
  'delivery-trolley': {
    rating: '4.9',
    reviews: '10K',
    duration: 'Within 1 hour',
    price: '799',
    image: require('../../assets/n2pics/8ft.png'),
    iconName: 'Truck',
    iconColor: '#4F46E5',
    iconBg: '#EEF2FF'
  },

  // Apartment & Community
  'apt-maid': {
    rating: '4.8',
    reviews: '9K',
    duration: 'Daily Shift',
    price: '299',
    image: require('../../assets/n2pics/householdhelper.png'),
    iconName: 'Home',
    iconColor: '#DB2777',
    iconBg: '#FCE7F3'
  },
  'apt-housekeeping': {
    rating: '4.7',
    reviews: '5K',
    duration: 'Daily Shift',
    price: '349',
    image: require('../../assets/n2pics/mopping.png'),
    iconName: 'Sparkles',
    iconColor: '#16A34A',
    iconBg: '#DCFCE7'
  },
  'apt-security': {
    rating: '4.9',
    reviews: '6K',
    duration: '12 Hours Shift',
    price: '599',
    image: require('../../assets/picsn/apt_security.png'),
    iconName: 'Shield',
    iconColor: '#475569',
    iconBg: '#F1F5F9'
  },
  'apt-plumbing': {
    rating: '4.8',
    reviews: '4K',
    duration: 'Within 2 Hours',
    price: '249',
    image: require('../../assets/n2pics/plumber.png'),
    iconName: 'Droplet',
    iconColor: '#0284C7',
    iconBg: '#E0F2FE'
  },
  'apt-electrician': {
    rating: '4.8',
    reviews: '5K',
    duration: 'Within 2 Hours',
    price: '249',
    image: require('../../assets/n2pics/electrian.png'),
    iconName: 'Zap',
    iconColor: '#CA8A04',
    iconBg: '#FEF9C3'
  },
  'apt-ac': {
    rating: '4.7',
    reviews: '3K',
    duration: 'Within 2 Hours',
    price: '399',
    image: require('../../assets/n2pics/ac.png'),
    iconName: 'Wind',
    iconColor: '#083281',
    iconBg: '#DBEAFE'
  },
  'apt-pest-control': {
    rating: '4.8',
    reviews: '2K',
    duration: '2 - 3 Hours',
    price: '499',
    image: require('../../assets/picsn/apt_pest_control.png'),
    iconName: 'Bug',
    iconColor: '#EA580C',
    iconBg: '#FFEDD5'
  },
  'apt-laundry': {
    rating: '4.8',
    reviews: '4K',
    duration: '24 Hours Delivery',
    price: '199',
    image: require('../../assets/n2pics/laundary.png'),
    iconName: 'WashingMachine',
    iconColor: '#063970',
    iconBg: '#DBEAFE'
  },
  'apt-car-wash': {
    rating: '4.7',
    reviews: '3K',
    duration: '1 Hour',
    price: '149',
    image: require('../../assets/n2pics/carwash.png'),
    iconName: 'Car',
    iconColor: '#059669',
    iconBg: '#D1FAE5'
  },
  'apt-care': {
    rating: '4.9',
    reviews: '2K',
    duration: 'Per Shift',
    price: '499',
    image: require('../../assets/picsn/apt_care.png'),
    iconName: 'Heart',
    iconColor: '#E11D48',
    iconBg: '#FFE4E6'
  },
  'apt-lift': {
    rating: '4.8',
    reviews: '1K',
    duration: 'Monthly Maintenance',
    price: '999',
    image: require('../../assets/picsn/apt_lift.png'),
    iconName: 'ArrowUpDown',
    iconColor: '#4F46E5',
    iconBg: '#EEF2FF'
  }
};

export const CATEGORIES_LIST = [
  {
    id: 'daily-workers',
    title: 'Daily Helpers',
    subtitle: 'Hire verified daily labor for lifting, shifting, event help & farms',
    image: require('../../assets/n2pics/dailymain.png'),
    accent: '#ea580c',
    servicesCount: '35+ Services',
  },
  {
    id: 'house-workers',
    title: 'House Helpers',
    subtitle: 'Trusted cleaners, house maids, cooks & personal caregivers',
    image: require('../../assets/n2pics/homecleaning.png'),
    accent: '#db2777',
    servicesCount: '20+ Services',
  },
  {
    id: 'skilled-professionals',
    title: 'Skilled Professionals',
    subtitle: 'Certified electricians, plumbers, carpenters & painters',
    image: require('../../assets/n2pics/proffesinals.png'),
    accent: '#ca8a04',
    servicesCount: '45+ Services',
  },
  {
    id: 'delivery-logistics',
    title: 'Delivery & Logistics',
    subtitle: 'Instant parcel courier, loaders & shifting transport trucks',
    image: require('../../assets/n2pics/delivery.png'),
    accent: '#063970',
    servicesCount: '25+ Services',
  },
  {
    id: 'apartment-community',
    title: 'Apartment & Community',
    subtitle: 'Gate keepers, societies security, housekeeping & maintenance',
    image: require('../../assets/n2pics/householdhelper.png'),
    accent: '#4f46e5',
    servicesCount: '15+ Services',
  },
];
