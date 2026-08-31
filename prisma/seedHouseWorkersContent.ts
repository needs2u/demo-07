import prisma from '../src/prismaClient';

// Populates the admin-editable rich-content fields (whatsIncluded, whatsNotIncluded,
// whyChooseUs, trustSafety) for the House Workers subcategories. These rows were
// created with these fields empty, so the customer app's HouseWorkerDetailsScreen
// fell back to hardcoded, category-guessed content that no longer even matched
// correctly once these subcategory ids became UUIDs. Content here is idempotent
// (plain update by id) and fully editable afterward via the admin "Manage
// Sub-Categories" dialog (isFourCategory gate).

const WHY_CHOOSE_US = [
  'Trained & Verified Professionals',
  'Safe & Eco-Friendly Cleaning Products',
  '100% Satisfaction Guarantee',
  'On-time Arrival & Prompt Servicing',
];

const TRUST_SAFETY = [
  'Background Verified Workers',
  'Damage Protection Assured',
  'Secure & Encrypted Payments',
  'Satisfaction Guarantee',
];

interface Content {
  id: string;
  name?: string; // set only to fix a data typo
  whatsIncluded: string[];
  whatsNotIncluded: string[];
}

const DATA: Content[] = [
  {
    id: '8ecc9840-6982-4c8f-a2b9-81ab156e249c', // Sweeping & Mopping
    whatsIncluded: ['Sweeping all floors', 'Wet mopping with cleaning solution', 'Corner & skirting dust removal', 'Doormat & threshold cleaning'],
    whatsNotIncluded: ['Furniture shifting', 'Deep stain/scrub removal', 'Carpet or rug cleaning', 'Outdoor/balcony areas'],
  },
  {
    id: '3bab3f36-a8cd-4052-a4e5-a4e70ff10032', // Ironing & Folding
    whatsIncluded: ['Ironing of daily wear clothes', 'Folding & stacking clothes', 'Ironing bedsheets & linens', 'Basic garment inspection for damage'],
    whatsNotIncluded: ['Dry cleaning', 'Stain removal', 'Delicate/silk fabric special care', 'Curtains & heavy drapes'],
  },
  {
    id: '43bf8ba9-7461-4dc0-b8cb-da63c5bb1d7c', // Maid Service
    whatsIncluded: ['General housekeeping & tidying', 'Sweeping & mopping all rooms', 'Dusting furniture & surfaces', 'Kitchen & bathroom basic cleaning', 'Bed making'],
    whatsNotIncluded: ['Deep cleaning services', 'Cooking', 'Childcare/pet care', 'Laundry & ironing (booked separately)'],
  },
  {
    id: '39c59a70-6eb3-4775-9d59-a5c25feb6339', // Adult Care
    whatsIncluded: ['Mobility & walking support', 'Medication reminders', 'Companionship & conversation', 'Light meal assistance', 'Basic hygiene assistance'],
    whatsNotIncluded: ['Medical/nursing procedures', 'Administering injections', 'Physiotherapy', 'Overnight care (unless pre-arranged)'],
  },
  {
    id: 'e630237d-4f90-443b-a2dd-75daac32c1a0', // Kitchen Cabinet Cleaning & Organizing
    whatsIncluded: ['Cabinet interior & exterior wiping', 'Shelf lining check', 'Organizing utensils & containers', 'Removing expired/unused items (with consent)'],
    whatsNotIncluded: ['Cabinet repair or hardware fixing', 'Pest treatment', 'Deep grease removal on old stains', 'Replacing shelf liners'],
  },
  {
    id: '307bc2a3-ae63-4f2e-af79-5ece7bc53dc6', // Car Cleaning
    whatsIncluded: ['Exterior wash & wipe down', 'Interior vacuuming', 'Dashboard & console wiping', 'Window & mirror cleaning'],
    whatsNotIncluded: ['Engine bay cleaning', 'Polishing & waxing', 'Deep stain/upholstery shampoo', 'Denting/painting'],
  },
  {
    id: 'd69007ce-9b4f-40ed-9909-adcc20a15935', // After-Party Cleaning
    whatsIncluded: ['Trash & waste removal', 'Floor sweeping & mopping', 'Wiping tables & surfaces', 'Dishwashing & kitchen tidy-up'],
    whatsNotIncluded: ['Furniture damage repair', 'Deep carpet/upholstery cleaning', 'Outdoor decoration removal', 'Pest control'],
  },
  {
    id: '00b5a20f-f5f9-4543-b86a-6d930e7add32', // Window Cleaning
    whatsIncluded: ['Glass pane cleaning (inside)', 'Window frame & sill wiping', 'Mesh/grille dusting', 'Streak-free finish'],
    whatsNotIncluded: ['Exterior high-rise/exterior-only access windows', 'Broken glass repair', 'Curtain/blind cleaning', 'Balcony grille deep scrubbing'],
  },
  {
    id: '225f355b-9528-4dcf-b16c-366fc27c0532', // Fan Cleaning (fixing "Fan CLeaning" typo)
    name: 'Fan Cleaning',
    whatsIncluded: ['Ceiling & exhaust fan blade cleaning', 'Dust removal from fan body', 'Regulator & switch wiping', 'Blade wipe-down for shine'],
    whatsNotIncluded: ['Electrical repair or rewiring', 'Fan installation/removal', 'Motor servicing', 'Wall/exhaust duct cleaning'],
  },
  {
    id: 'dcbf9d78-2ba9-4d46-81c5-dd96c25b4b35', // Fridge Cleaning
    whatsIncluded: ['Interior shelf & drawer cleaning', 'Door gasket wiping', 'Exterior surface cleaning', 'Odor freshening wipe-down'],
    whatsNotIncluded: ['Defrosting service for freezer ice build-up', 'Appliance repair', 'Compressor/coil servicing', 'Food disposal beyond basic clearing'],
  },
  {
    id: '36784bf7-e208-4384-b9b9-02201e414e02', // Wardrobe Cleaning & Organizing
    whatsIncluded: ['Wiping shelves & drawers', 'Folding & arranging clothes', 'Organizing by category', 'Removing dust & cobwebs'],
    whatsNotIncluded: ['Laundry or dry cleaning', 'Pest/moth treatment', 'Wardrobe repair', 'Storage box purchase'],
  },
  {
    id: '8a5f87dc-6f7b-4bcd-ad58-857b34f92c83', // Pest Control
    whatsIncluded: ['Spraying common pest-prone areas', 'Cockroach & ant treatment', 'Basic crack & crevice treatment', 'Safety briefing post-treatment'],
    whatsNotIncluded: ['Termite/wood-borer treatment', 'Rodent trapping', 'Fumigation of entire premises', 'Bed bug specialized treatment'],
  },
  {
    id: '9c939393-afb9-42e3-a267-a35a4decf321', // Packing
    whatsIncluded: ['Packing clothes, kitchenware & fragile items', 'Labeling boxes by room', 'Bubble wrap for fragile items', 'Basic inventory list'],
    whatsNotIncluded: ['Furniture dismantling', 'Vehicle/transport arrangement', 'Insurance for packed items', 'Packing hazardous materials'],
  },
  {
    id: '16321aec-9821-4a7d-b180-1aceaec8d472', // Unpacking
    whatsIncluded: ['Unboxing & sorting items by room', 'Placing items in designated spots', 'Basic wardrobe/kitchen arrangement', 'Packing waste disposal'],
    whatsNotIncluded: ['Furniture assembly', 'Electronics setup & wiring', 'Wall mounting/drilling', 'Deep cleaning of new space'],
  },
  {
    id: '73269244-3abc-4406-85f0-b39d47c23658', // Sofa & Upholstery Cleaning
    whatsIncluded: ['Vacuuming & dust removal', 'Stain spot treatment', 'Fabric shampoo cleaning', 'Deodorizing'],
    whatsNotIncluded: ['Leather-specific conditioning treatment', 'Structural/frame repair', 'Cushion refilling', 'Fire/water damage restoration'],
  },
  {
    id: '03180dcb-d83d-4590-80d0-bb854f9d3543', // Mattress Cleaning
    whatsIncluded: ['Vacuuming & dust mite removal', 'Stain spot treatment', 'Sanitizing spray treatment', 'Sun-airing recommendation'],
    whatsNotIncluded: ['Deep steam cleaning of memory foam', 'Mattress repair/reshaping', 'Waterproofing treatment', 'Bed bug specialized fumigation'],
  },
  {
    id: 'ec1396f0-d9a9-4028-a5b9-466c04debc1d', // Full House Cleaning
    whatsIncluded: ['All rooms sweeping & mopping', 'Kitchen & bathroom deep cleaning', 'Dusting all surfaces & furniture', 'Cobweb removal', 'Trash disposal'],
    whatsNotIncluded: ['Wall painting touch-ups', 'Pest control', 'Exterior/terrace cleaning', 'Deep carpet shampooing'],
  },
  {
    id: '6274bcdb-616b-44ad-963a-3812991f376f', // Kitchen Cleaning
    whatsIncluded: ['Countertop & sink cleaning', 'Stovetop & chimney exterior wiping', 'Cabinet exterior cleaning', 'Floor sweeping & mopping'],
    whatsNotIncluded: ['Chimney duct deep degreasing', 'Appliance internal servicing', 'Pest control', 'Grouting/tile repair'],
  },
  {
    id: '984d41ce-ca59-412e-9859-72b5c01b7d22', // Dusting & Wiping
    whatsIncluded: ['Furniture & shelf dusting', 'Wall-hanging & frame wiping', 'Electronics surface dusting (dry)', 'Windowsill & ledge cleaning'],
    whatsNotIncluded: ['Floor mopping', 'Deep cleaning of upholstery', 'Ceiling fan/light fixture cleaning', 'Wet cleaning of electronics'],
  },
  {
    id: 'e214e6a6-7a44-45fb-ad9d-be0e6ca285de', // Baby Care
    whatsIncluded: ['Feeding assistance', 'Diaper changing', 'Naptime supervision', 'Playtime & story engagement'],
    whatsNotIncluded: ['Medical care or medication administration', 'Overnight care (unless pre-arranged)', 'Cooking baby food from scratch', 'Transport of the child'],
  },
  {
    id: '68f281ed-e2cf-464b-999f-64e2e40a61cf', // Food Preparation
    whatsIncluded: ['Basic meal cooking as per request', 'Chopping & prep work', 'Kitchen cleanup after cooking', 'Simple menu suggestions'],
    whatsNotIncluded: ['Specialty/catering-scale cooking', 'Grocery shopping (unless arranged)', 'Bartending/alcohol service', 'Baking specialty desserts'],
  },
  {
    id: 'f9683d97-c89b-4fc9-a8e2-cd67c24f3dc2', // Balcony Cleaning
    whatsIncluded: ['Floor sweeping & mopping', 'Railing & grille wiping', 'Plant pot area tidy-up', 'Cobweb & dust removal'],
    whatsNotIncluded: ['Exterior wall cleaning', 'Waterproofing treatment', 'Furniture repair', 'Pest control for plants'],
  },
  {
    id: '74458984-bfb8-4d08-845e-5cf56d009d72', // Bathroom Cleaning
    whatsIncluded: ['Tile & floor scrubbing', 'Toilet & washbasin sanitizing', 'Mirror & fitting cleaning', 'Drain area cleaning'],
    whatsNotIncluded: ['Grout re-sealing', 'Plumbing repair', 'Mold remediation for severe cases', 'Exhaust fan servicing'],
  },
  {
    id: '8754681d-b508-46e0-9101-cea34a79415b', // Utensil Cleaning
    whatsIncluded: ['Washing dishes, pots & pans', 'Drying & stacking utensils', 'Sink area cleaning', 'Basic degreasing'],
    whatsNotIncluded: ['Dishwasher installation/repair', 'Silverware polishing', 'Deep-baked stain removal on old cookware', 'Utensil replacement'],
  },
  {
    id: '3f728ff8-b2e4-481d-9890-39ef30bd4cf4', // Laundry
    whatsIncluded: ['Washing & rinsing clothes', 'Drying (machine or line)', 'Basic folding', 'Sorting by color/fabric'],
    whatsNotIncluded: ['Dry cleaning', 'Stain removal for delicate fabrics', 'Ironing (booked separately)', 'Tailoring/repairs'],
  },
  {
    id: 'd4d37448-fe47-4004-a994-87f5a25859fd', // Carpet & Rug Cleaning
    whatsIncluded: ['Vacuuming & dust removal', 'Stain spot treatment', 'Shampoo cleaning', 'Deodorizing'],
    whatsNotIncluded: ['Antique/handwoven rug specialized care', 'Structural repair/fringe restoration', 'Waterproofing treatment', 'Fire/water damage restoration'],
  },
  {
    id: '3ef66524-2c10-4b0e-9d88-cec9f9ea747e', // Water Tank Cleaning
    whatsIncluded: ['Tank draining & scrubbing', 'Sediment & sludge removal', 'Disinfection', 'Refilling'],
    whatsNotIncluded: ['Tank structural repair', 'Leak sealing', 'Plumbing pipe replacement', 'Water quality lab testing'],
  },
  {
    id: 'af42fa4c-8d4f-4724-9727-9fcd49c5a300', // Curtain Dry Cleaning
    whatsIncluded: ['Curtain removal & rehanging', 'Dry cleaning of fabric', 'Dust & odor removal', 'Ironing/pressing'],
    whatsNotIncluded: ['Curtain rod repair', 'Fabric repair/stitching', 'Blinds cleaning', 'Delicate embroidery specialized care'],
  },
  {
    id: '82e49c3a-df2b-4d86-8b53-7d3581362fd8', // Move-In / Move-Out Cleaning
    whatsIncluded: ['Full-home sweeping & mopping', 'Kitchen & bathroom deep cleaning', 'Cabinet & shelf wipe-down', 'Cobweb & dust removal'],
    whatsNotIncluded: ['Wall painting/patching', 'Pest control', 'Furniture moving', 'Appliance repair'],
  },
  {
    id: '5f0d1f59-dcb2-430a-8643-7edc9eaebd7b', // Underground Water Tank Cleaning
    whatsIncluded: ['Tank draining & scrubbing', 'Sediment & sludge removal', 'Disinfection & sanitizing', 'Refilling'],
    whatsNotIncluded: ['Tank structural/crack repair', 'Waterproofing treatment', 'Motor/pump servicing', 'Water quality lab testing'],
  },
];

async function main() {
  let updated = 0;
  for (const item of DATA) {
    await prisma.subcategory.update({
      where: { id: item.id },
      data: {
        ...(item.name ? { name: item.name } : {}),
        whatsIncluded: item.whatsIncluded,
        whatsNotIncluded: item.whatsNotIncluded,
        whyChooseUs: WHY_CHOOSE_US,
        trustSafety: TRUST_SAFETY,
      },
    });
    updated++;
  }
  console.log(`House Workers: updated rich content for ${updated} subcategories.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
