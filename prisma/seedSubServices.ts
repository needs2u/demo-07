// One-time migration: promotes the hardcoded per-subcategory option lists in
// customerapp/src/screens/SubserviceListScreen.tsx (SUB_SERVICE_FILTERS /
// SUB_SERVICE_IMAGES) into real, admin-manageable SubService rows.
//
// Safe to re-run: each row's id is deterministic (`${subcategoryId}-${slug}`,
// the same convention the customer app already uses for its synthetic cart
// item ids), so this uses upsert throughout.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// The 'book an advisor' pseudo-option is intentionally excluded — it's a
// generic help/diagnostic entry point, not a real service, and stays
// client-injected in the customer app rather than becoming a managed row.
const SUB_SERVICE_FILTERS: Record<string, string[]> = {
  'electrician': ['Fan Installation', 'Fan Uninstallation', 'Fan Capacitor Replacement', 'Fan Regulator Repair', 'Fan Speed Issue', 'Fan Noise Issue', 'Fan Balancing', 'Fan General Service', 'Switch Board Repair', 'Wiring Repair', 'Light', 'Inverter', 'UPS Repair', 'MCB/Fuse Repair', 'Door Bell Installation', 'Smart Home Setup'],
  'plumber': ['Tap Repair', 'Pipe Leakage Repair', 'Bathroom Plumbing', 'Kitchen Plumbing', 'Water Tank Cleaning', 'Toilet Installation', 'Wash Basin Installation', 'Shower Installation', 'Motor Repair', 'Water Heater Connection'],
  'carpenter': ['Furniture Assembly', 'Door Repair', 'Window Repair', 'Modular Furniture Setup', 'Wardrobe Installation', 'Bed Installation', 'Table Repair', 'Chair Repair', 'Wooden Partition', 'TV Unit Installation', 'Kitchen Cabinet Work', 'Office Furniture Setup', 'Shelf Installation', 'Wooden Polishing'],
  'ac-cooling': ['Installation', 'Uninstallation', 'General Service', 'Deep Cleaning', 'Jet Service', 'Gas Refilling', 'Cooling Issue Repair', 'Water Leakage Repair', 'Compressor Repair', 'PCB Repair', 'Fan Motor Repair', 'Thermostat Repair', 'Remote Setup', 'Annual Maintenance (AMC)'],
  'appliance-repair': ['Washing Machine Repair', 'Refrigerator Repair', 'Microwave Repair', 'TV Repair', 'RO Water Purifier Repair', 'Geyser Repair', 'Chimney Repair', 'Induction Stove Repair', 'Vacuum Cleaner Repair'],
  'chimney-repair': ['Chimney Cleaning', 'Chimney Installation', 'Chimney Uninstallation', 'Chimney Repair', 'Filter Cleaning', 'Filter Replacement', 'Motor Repair'],
  'painting': ['Interior Painting', 'Exterior Painting', 'Wall Putty', 'Texture Painting', 'Waterproof Painting', 'Office Painting', 'Apartment Painting', 'Wood Painting', 'Metal Painting', 'Door Polishing', 'Wall Crack Repair'],
  'welding-fabrication': ['Gate Welding', 'Grill Installation', 'Iron Fabrication', 'Steel Work', 'Window Grill Repair', 'Staircase Fabrication', 'Roofing Structure', 'Industrial Welding', 'Metal Cutting', 'Sheet Work'],
  'cctv-security': ['CCTV Installation', 'CCTV Repair', 'DVR Setup', 'Security Camera Wiring', 'Biometric Setup', 'Smart Lock Installation', 'Video Door Phone Setup', 'Office Surveillance Setup', 'Apartment Security Setup'],
  'internet-network': ['WiFi Installation', 'Router Setup', 'LAN Cable Setup', 'Office Network Setup', 'Internet Troubleshooting', 'Fiber Connection Support', 'Network Maintenance', 'Smart Device Setup'],
  'home-automation': ['Smart Light Setup', 'Smart Switch Installation', 'Alexa Setup', 'Google Home Setup', 'Smart Door Lock Setup', 'Smart Camera Setup'],
  'mobile-computer': ['Mobile Screen Repair', 'Laptop Repair', 'Software Installation', 'Printer Setup', 'PC Assembly', 'Virus Removal', 'Data Recovery', 'OS Installation', 'Hardware Upgrade', 'CCTV Monitor Setup'],
  'mason-tile': ['Tile Installation', 'Marble Work', 'Granite Work', 'Brick Work', 'Cement Repair', 'Wall Construction', 'Flooring Work', 'Bathroom Renovation', 'Kitchen Renovation'],
  'false-ceiling': ['POP Ceiling', 'Gypsum Ceiling', 'Wall Panels', 'Decorative Lighting', 'Interior Partition', 'Modular Interior Setup', 'Office Interior Work'],
  'glass-aluminium': ['Glass Installation', 'Glass Door Repair', 'Aluminium Partition', 'Sliding Window Setup', 'Office Glass Work', 'Balcony Glass Setup'],
  'refrigerator': ['Installation', 'General Service', 'Cooling Issue Repair', 'Gas Refilling', 'Compressor Repair', 'PCB Repair', 'Door Gasket Replacement', 'Water Leakage Repair', 'Thermostat Repair', 'Defrost Issue Repair', 'Deep Cleaning'],
  'washing-machine': ['Top Load Installation', 'Front Load Installation', 'General Service', 'Drum Cleaning', 'Water Leakage Repair', 'Drainage Issue', 'Spin Issue', 'Motor Repair', 'PCB Repair', 'Door Lock Repair', 'Deep Cleaning'],
  'television': ['Wall Mount Installation', 'Uninstallation', 'Screen Repair', 'Display Issue', 'Speaker Repair', 'Motherboard Repair', 'Remote Setup', 'Smart TV Installation', 'HDMI Port Repair', 'Sound Issue'],
  'microwave-oven': ['Installation', 'General Service', 'Heating Issue', 'Magnetron Replacement', 'Door Repair', 'PCB Repair', 'Touch Panel Repair', 'Cleaning Service', 'Timer Repair'],
  'water-purifier': ['Installation', 'Uninstallation', 'General Service', 'Filter Replacement', 'Membrane Replacement', 'Water Leakage Repair', 'Water Quality Check', 'Pump Repair', 'AMC'],
  'geyser': ['Installation', 'General Service', 'Heating Issue', 'Thermostat Repair', 'Heating Element Replacement', 'Water Leakage Repair', 'Switch Repair', 'Safety Inspection'],
  'kitchen-chimney': ['Installation', 'Uninstallation', 'Deep Cleaning', 'Filter Cleaning', 'Filter Replacement', 'Motor Repair', 'Suction Issue Repair', 'PCB Repair', 'General Service'],
  'hob-gas-stove': ['Installation', 'Burner Cleaning', 'Ignition Repair', 'Gas Leakage Check', 'Jet Cleaning', 'Knob Replacement', 'General Service'],
  'dishwasher': ['Installation', 'General Service', 'Water Leakage Repair', 'Drainage Issue', 'Motor Repair', 'Spray Arm Cleaning', 'PCB Repair', 'Deep Cleaning'],
  'ceiling-fan': ['Installation', 'Uninstallation', 'Capacitor Replacement', 'Regulator Repair', 'Speed Issue', 'Noise Issue', 'Balancing', 'General Service'],
  'air-cooler': ['Installation', 'General Service', 'Pump Repair', 'Motor Repair', 'Cooling Pad Replacement', 'Water Leakage Repair', 'Deep Cleaning'],
  'inverter-ups': ['Installation', 'General Service', 'Battery Replacement', 'Backup Issue Repair', 'Wiring Inspection', 'PCB Repair', 'Battery Water Filling', 'AMC'],
  'vacuum-cleaner': ['General Service', 'Motor Repair', 'Filter Replacement', 'Suction Issue Repair', 'Hose Replacement', 'Deep Cleaning'],
  'mixer-grinder': ['General Service', 'Motor Repair', 'Blade Replacement', 'Jar Replacement', 'Switch Repair', 'Wiring Repair'],
  'induction-cooktop': ['General Service', 'Heating Issue', 'PCB Repair', 'Display Repair', 'Power Supply Repair'],
  'coffee-machine': ['Installation', 'General Service', 'Cleaning', 'Pump Repair', 'Boiler Repair', 'Descaling', 'Grinder Repair', 'Steam Wand Repair', 'Water Leakage Repair'],
  'generator': ['Installation', 'General Service', 'Oil Change', 'Battery Replacement', 'Starting Issue Repair', 'Fuel System Repair', 'Alternator Repair', 'AMC'],
  'solar-system': ['Panel Installation', 'Panel Cleaning', 'Inverter Repair', 'Battery Service', 'Wiring Inspection', 'Performance Check', 'Annual Maintenance', 'Fault Diagnosis'],
};

// Sourced from customerapp/src/screens/ServiceFormScreen.tsx's own, separate
// SUB_SERVICE_FILTERS — that file's House Workers entries never had a
// SubserviceListScreen.tsx equivalent, so this is their first migration into
// the database. Unlike the Skilled Professionals list above, these options
// carry no 'book an advisor' pseudo-entry to strip out.
const HOUSE_WORKER_SUB_SERVICES: Record<string, string[]> = {
  'bathroom-cleaning': ['Standard Wipe', 'Deep Scrubbing & Sanitization (+₹50)'],
  'fridge-cleaning': ['Shelves clean only', 'Odor Removal & Sanitization'],
  'packing-unpacking': ['General Items', 'Fragile & Glassware (+₹100)'],
  'utensils': ['Standard Daily Load', 'Heavy Party/Festival Load'],
  'kitchen-prep': ['Vegetarian Prep Only', 'Veg & Non-Veg Allowed'],
  'dusting-wiping': ['High Surface Wiping', 'Full House Deep Dusting'],
  'sweeping-mopping': ['Standard Mopping', 'Disinfectant Floor Scrubbing'],
  'laundry': ['Daily Wear Only', 'Delicate Silks & Wool separator'],
  'ironing-folding': ['Standard Neat Fold', 'Steam Ironing Press (+₹30)'],
  'kitchen-cleaning': ['Platform Slab Polish', 'Heavy Chimney Degreasing'],
  'balcony-cleaning': ['Floor scrubbing', 'Railing dusting & Plant area clean'],
  'hourly-bookings': ['General Cleaning', 'Errands & Outdoor Help'],
};

// Only entries from SUB_SERVICE_IMAGES that are plain hosted URLs (not a
// require()'d local bundled asset, which can't be represented as a runtime
// URL) carry over. Rows without an entry here fall back to the parent
// Subcategory's image, matching today's behavior for any option not already
// in SUB_SERVICE_IMAGES.
const SUB_SERVICE_IMAGE_URLS: Record<string, string> = {
  'electrician-Fan Installation': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Uninstallation': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Capacitor Replacement': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Regulator Repair': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Speed Issue': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Noise Issue': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan Balancing': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'electrician-Fan General Service': 'https://i.pinimg.com/736x/b9/11/44/b911449fa17bf13be4224b9002f3ec41.jpg',
  'Switch Board Repair': 'https://thumbs.dreamstime.com/b/modular-switchboard-electrical-outlet-interchangeable-white-wall-d-render-283816629.jpg',
  'Wiring Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQGIZIosctkqU6a-fYaA3lYBjTSOE3Oo_isMG3eDaJ8CXB0yJ7QRJiRkOQ&s=10',
  'Light': 'https://www.wgcomunicaciones.com/wp-content/uploads/2024/09/17131012086921.jpg',
  'MCB/Fuse Repair': 'https://img.clevup.in/361734/SKU-0173_2-1711633696342.JPG?width=600&format=webp',
  'Door Bell Installation': 'https://thumbs.dreamstime.com/b/closeup-door-bell-switch-isolated-white-background-showing-featuring-simple-design-positioned-wall-home-button-372468906.jpg',
  'Smart Home Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSTyF_mcdfW129krAGCNqKNGF-goF6-sXHzZyA4QMfsww&s=10',
  'Tap Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRlabOMX07bSTGyxN2FCAUUiA414UW27Dg6jZiavTMcEA&s=10',
  'Pipe Leakage Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT6zVL12nexxiBA_jsEEvz06ZF7EW6hftGBXedZqUJ0XQ&s=10',
  'Bathroom Plumbing': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQfBjjKOsKlUeE-cfNfUoinfQtttEFy6f3rWd0CtJ34Xw&s=10',
  'Kitchen Plumbing': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSQ9XypGwJp_nIv7SwsO2bc40QS-o-TI4mkmt8loBRTYw&s=10',
  'Water Tank Cleaning': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT5Oh9NAXX5VCBpmDbtUWWW31jeKemWeOCXSnHSMZkiZw&s=10',
  'Toilet Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRxyO4JwcTcoG5AnuCH06c7FwgulSVl2hCpyZP2-ptWBQ&s=10',
  'Wash Basin Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_fK8iSwPN4ykwOW3zsJi8n8T94sBvF-D9BvymAynjBg&s=10',
  'Shower Installation': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSVJR7nMp7_-yOL0gclee16TtXr1BdT9YzcwwYr-T1t8g&s=10',
  'Motor Repair': 'https://tiimg.tistatic.com/fp/1/008/121/three-phase-submersible-water-pump-motor-repair-service-743.jpg',
  'Water Heater Connection': 'https://thumbs.dreamstime.com/b/laundry-ironing-board-close-up-view-domestic-water-heater-installation-focus-pipes-connections-under-447981762.jpg',
  'Furniture Assembly': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',
  'Door Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',
  'Window Repair': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',
  'Modular Furniture Setup': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-M8v12Uj_h6C6g65wzN7Z655jXn7565576w&s=10',
};

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function seedFrom(catalog: Record<string, string[]>) {
  let created = 0;
  let skippedNoParent = 0;

  for (const subcategoryId of Object.keys(catalog)) {
    const parent = await prisma.subcategory.findUnique({ where: { id: subcategoryId } });
    if (!parent) {
      console.warn(`Skipping "${subcategoryId}" — no matching Subcategory row found.`);
      skippedNoParent++;
      continue;
    }

    const options = catalog[subcategoryId];
    for (let i = 0; i < options.length; i++) {
      const name = options[i];
      const id = `${subcategoryId}-${slugify(name)}`;
      const imageUrl = SUB_SERVICE_IMAGE_URLS[`${subcategoryId}-${name}`] || SUB_SERVICE_IMAGE_URLS[name] || null;

      await prisma.subService.upsert({
        where: { id },
        update: { name, imageUrl, sortOrder: i },
        create: { id, subcategoryId, name, imageUrl, price: null, sortOrder: i },
      });
      created++;
    }
  }

  return { created, skippedNoParent, total: Object.keys(catalog).length };
}

async function main() {
  const skilled = await seedFrom(SUB_SERVICE_FILTERS);
  console.log(`Skilled Professionals: upserted ${skilled.created} sub-services across ${skilled.total - skilled.skippedNoParent} subcategories.`);
  if (skilled.skippedNoParent > 0) {
    console.warn(`${skilled.skippedNoParent} Skilled Professionals key(s) had no matching Subcategory row.`);
  }

  const houseWorkers = await seedFrom(HOUSE_WORKER_SUB_SERVICES);
  console.log(`House Workers: upserted ${houseWorkers.created} sub-services across ${houseWorkers.total - houseWorkers.skippedNoParent} subcategories.`);
  if (houseWorkers.skippedNoParent > 0) {
    console.warn(`${houseWorkers.skippedNoParent} House Workers key(s) had no matching Subcategory row.`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
