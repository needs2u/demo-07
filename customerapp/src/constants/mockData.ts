// Image asset lookup only. All category/subcategory/worker/booking data is
// loaded dynamically from the backend (see src/store/useStore.ts) — there is
// no mock/fallback dataset in this app.
export const SERVICE_IMAGES: Record<string, any> = {
  hourly_bookings: require('../../assets/withnobg/householdhelper.png'),
  bathroom_cleaning: require('../../assets/withnobg/bathcleaning.png'),
  fridge_cleaning: require('../../assets/withnobg/fridgeclean.png'),
  packing_unpacking: require('../../assets/withnobg/packunpack.png'),
  utensils: require('../../assets/withnobg/utensilscleaning.png'),
  kitchen_prep: require('../../assets/withnobg/cook.png'),
  dusting_wiping: require('../../assets/withnobg/dustingwipping.png'),
  sweeping_mopping: require('../../assets/withnobg/mopping.png'),
  pre_party_clean: require('../../assets/withnobg/pre-partyclean.png'),
  wardrobe_cleaning: require('../../assets/withnobg/wardore.png'),
  after_party_clean: require('../../assets/withnobg/afterpartyclean.png'),
  ironing_folding: require('../../assets/withnobg/ironing.png'),
  window_cleaning: require('../../assets/withnobg/windowclean.png'),
  laundry: require('../../assets/withnobg/laundary.png'),
  kitchen_cleaning: require('../../assets/withnobg/kitclean.png'),
  balcony_cleaning: require('../../assets/withnobg/balconyclean.png'),
  fan_cleaning: require('../../assets/withnobg/fanclean.png'),

  // Skilled Professionals
  electrician: require('../../assets/withnobg/electrian.png'),
  plumber: require('../../assets/withnobg/plumber.png'),
  carpenter: require('../../assets/withnobg/carpenter.png'),
  ac_cooling: require('../../assets/n2pics/ac.png'),
  appliance_repair: require('../../assets/withnobg/appli.png'),
  painting: require('../../assets/n2pics/painter.png'),
  welding_fabrication: require('../../assets/withnobg/welding.png'),
  internet_network: require('../../assets/n2pics/internetrepair.png'),
  mobile_computer: require('../../assets/n2pics/mobilerepair.png'),
  false_ceiling: require('../../assets/n2pics/flasecealing.png'),
  glass_aluminium: require('../../assets/n2pics/glasswork.png'),

  // Individual Skilled Professionals Appliances
  refrigerator: require('../../assets/withnobg/frifront.png'),
  washing_machine: require('../../assets/withnobg/washmachine.png'),
  television: require('../../assets/withnobg/tv.png'),
  microwave_oven: require('../../assets/withnobg/oven.png'),
  water_purifier: require('../../assets/withnobg/waterpurifier.png'),
  geyser: require('../../assets/withnobg/geyser.png'),
  hob_gas_stove: require('../../assets/withnobg/stove.png'),
  dishwasher: require('../../assets/withnobg/dishwasher.png'),
  ceiling_fan: require('../../assets/withnobg/fanladder.png'),
  inverter_ups: require('../../assets/withnobg/ups.png'),
  vacuum_cleaner: require('../../assets/withnobg/vaccum.png'),
  mixer_grinder: require('../../assets/withnobg/mixer.png'),
  induction_cooktop: require('../../assets/withnobg/induction.png'),
  coffee_machine: require('../../assets/withnobg/coffie.png'),
  generator: require('../../assets/withnobg/generator.png'),
  solar_system: require('../../assets/withnobg/solar.png'),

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
  factory_helper: require('../../assets/withnobg/machine.png'),
  roadside_helper: require('../../assets/n2pics/scooty.png'),
  packers_helper: require('../../assets/n2pics/loadunload.png'),

  // Newly Added Specific House Workers Images
  car_cleaning: require('../../assets/withnobg/carwash.png'),
  cabinet_cleaning: require('../../assets/withnobg/kitcabnitclean.png'),
  plant_care: require('../../assets/withnobg/plantcare.png'),
  babysitter: require('../../assets/withnobg/babycare.png'),
  adult_care: require('../../assets/withnobg/adultcare.png'),

  // Newly Added Skilled Professionals Images
  cctv_security: require('../../assets/withnobg/cc.png'),
  home_automation: require('../../assets/withnobg/homeauto.png'),
  mason_tile: require('../../assets/withnobg/construction.png'),
  chimney_repair: require('../../assets/withnobg/kitchenchimney.png'),

  // B2B Services Mapping
  b2b_pharmaceuticals: require('../../assets/withnobg/pharma.png'),
  b2b_electronics: require('../../assets/withnobg/ele.png'),
  b2b_textiles: require('../../assets/withnobg/textile.png'),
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
  apt_security: require('../../assets/withnobg/security.png'),
  apt_pest_control: require('../../assets/withnobg/pestfull.png'),
  apt_care: require('../../assets/withnobg/babycare.png'),
  apt_lift: require('../../assets/withnobg/lift.png'),
};
