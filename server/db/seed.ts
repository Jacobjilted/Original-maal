import { db } from './database.ts';
import { hashPassword, newId, verifyPassword } from '../utils/security.ts';

const STAFF_INITIAL_CREDENTIALS = {
  superAdmin: 'Om#Sup3rAdm!9472xQ',
  storeManager: 'Om#St0reMgr!6835vK',
  contentManager: 'Om#CmsEd1t0r!5294pN',
  customerSupport: 'Om#Supp0rtSp!8316zR',
  sampleCustomer: 'Om#CustDemo!7194mW',
} as const;

const IMG = {
  airpods: '/src/assets/images/hero_original_airpods_1793530181935.jpg',
  cables: '/src/assets/images/hero_original_cables_1793530183618.jpg',
  adapter: '/src/assets/images/hero_original_adapter_1793530184909.jpg',
  toockiAdapterMain: '/src/assets/images/toocki_gan33w_studio_main_1793787319789.jpg',
  toockiAdapterPorts: '/src/assets/images/toocki_gan33w_upright_top_ports_1793787796162.jpg',
  toockiAdapterPouch: '/src/assets/images/toocki_gan33w_pouch_top_ports_1793787796046.jpg',
  powerbank: '/src/assets/images/hero_original_powerbank_1793530186132.jpg',
  speaker: '/src/assets/images/hero_original_speaker_1793530186138.jpg',
  headphonesPortrait: '/src/assets/images/hero_audio_portrait_1793529659037.jpg',
  headphonesCloseup: '/src/assets/images/hero_audio_closeup_1793529659927.jpg',
  workspace: '/src/assets/images/blog_editorial_workspace_1793447915195.jpg',
};

const MODULES = [
  'catalog',
  'inventory',
  'orders',
  'coupons',
  'customers',
  'cms',
  'analytics',
  'support',
  'settings',
  'roles',
];

const STORE_TAGLINE =
  '100% Genuine AirPods, Wireless Bluetooth Headphones, Portable Speakers, Original Power Adapters, Power Banks & Fast-Charging Cables';

const ANNOUNCEMENT_ITEMS = [
  'Complimentary Tracked Express Shipping on Orders Over $75',
  'Use Code WELCOME15 for 15% Off Your First Original Maal Order',
  '100% Genuine Original Audio & Fast-Charging Accessories Guaranteed',
  'Instant WhatsApp Ordering & Support Available 7 Days: +92 315 5768121',
];

interface CatalogSeedActors {
  adminId: string | null;
  contentId: string | null;
  customerId: string | null;
  ord1Id: string | null;
  ord2Id: string | null;
}

function seedOriginalMaalTechCatalog(actors: CatalogSeedActors): void {
  const { adminId, contentId, customerId, ord1Id, ord2Id } = actors;
  const twoDaysAgo = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
  const sixDaysAgo = new Date(Date.now() - 6 * 86400 * 1000).toISOString();

  // 1. Product Categories (4 focused Original Maal departments)
  const catAudio = newId();
  const catSpeakers = newId();
  const catAdapters = newId();
  const catPowerCables = newId();

  const insertCat = db.prepare(
    `INSERT INTO product_categories (id, name, slug, description, image_url, seo_title, meta_description, sort_order, is_active, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
  );
  insertCat.run(
    catAudio,
    'Wireless Earbuds & Headphones',
    'wireless-earbuds-headphones',
    'Original wireless AirPods and ergonomic over-ear Bluetooth headphones engineered for pure studio sound.',
    IMG.airpods,
    'Wireless AirPods & Bluetooth Headphones — Original Maal',
    'Shop original wireless AirPods and Bluetooth ANC headphones at Original Maal.',
    1
  );
  insertCat.run(
    catSpeakers,
    'Bluetooth Speakers',
    'bluetooth-speakers',
    'Original portable wireless Bluetooth speakers with punchy 360-degree acoustic drivers and all-day battery life.',
    IMG.speaker,
    'Original Portable Bluetooth Speakers — Original Maal',
    'Discover original portable Bluetooth speakers with rich bass and water-resistant fabric mesh.',
    2
  );
  insertCat.run(
    catAdapters,
    'Original Power Adapters',
    'original-power-adapters',
    'Certified original USB-C PD and GaN fast-charging wall adapters with smart thermal protection.',
    IMG.adapter,
    'Original Fast-Charge Power Adapters — Original Maal',
    'Shop genuine 20W and 45W USB-C PD original fast-charge wall adapters.',
    3
  );
  insertCat.run(
    catPowerCables,
    'Power Banks & Fast Cables',
    'power-banks-cables',
    'Original slim high-speed portable power banks and ultra-durable braided fast-charging data cables.',
    IMG.powerbank,
    'Original Power Banks & Braided Fast Cables — Original Maal',
    'Explore original fast-charging power banks and reinforced braided USB-C & Lightning cables.',
    4
  );

  // 2. Tags & Attributes
  const tags = [
    '100% Original',
    'Fast Charge PD',
    'Wireless Audio',
    'Bluetooth 5.3',
    'Travel Ready',
    'Best Value',
  ];
  const insertTag = db.prepare(`INSERT INTO product_tags (id, name, slug) VALUES (?, ?, ?)`);
  for (const t of tags) {
    insertTag.run(newId(), t, t.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  }

  const insertAttr = db.prepare(`INSERT INTO product_attributes (id, name, slug, values_json) VALUES (?, ?, ?, ?)`);
  insertAttr.run(newId(), 'Edition', 'edition', JSON.stringify(['ANC MagSafe Case', 'Standard Wireless Case']));
  insertAttr.run(
    newId(),
    'Connector',
    'connector',
    JSON.stringify(['USB-C to Lightning (1.5m)', 'USB-C to USB-C 100W (2m)'])
  );
  insertAttr.run(newId(), 'Wattage', 'wattage', JSON.stringify(['20W USB-C PD Original', '45W Dual USB-C GaN']));
  insertAttr.run(
    newId(),
    'Capacity',
    'capacity',
    JSON.stringify(['10,000mAh 22.5W Slim', '20,000mAh 65W PD Laptop'])
  );
  insertAttr.run(newId(), 'Color', 'color', JSON.stringify(['Frost White', 'Soft Lavender']));

  // 3. The 6 Authentic Original Maal Products
  const pAirpods = newId();
  const pCables = newId();
  const pAdapter = newId();
  const pPowerbank = newId();
  const pSpeaker = newId();
  const pHeadphones = newId();

  const insertProduct = db.prepare(
    `INSERT INTO products (
      id, title, slug, sku, short_description, description, product_type,
      regular_price, sale_price, category_id, tags_json, attributes_json,
      specifications_json, shipping_info, shipping_weight_kg,
      is_featured, is_best_seller, is_new_arrival, is_trending,
      visibility, related_product_ids, upsell_product_ids, cross_sell_product_ids,
      seo_title, meta_description, og_image_url, rating_avg, review_count, sold_count, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );

  const insertImage = db.prepare(
    `INSERT INTO product_images (id, product_id, url, alt_text, is_featured, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insertVar = db.prepare(
    `INSERT INTO product_variations (id, product_id, sku, attributes_json, regular_price, sale_price, stock_quantity, image_url, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const insertInv = db.prepare(
    `INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  );
  const insertInvTx = db.prepare(
    `INSERT INTO inventory_transactions (id, inventory_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
     VALUES (?, ?, ?, ?, 0, ?, 'initial_stock', 'Initial Original Maal catalog stock')`
  );

  const addStock = (prodId: string, varId: string | null, sku: string, qty: number, threshold = 5) => {
    const invId = newId();
    insertInv.run(invId, prodId, varId, sku, qty, threshold);
    insertInvTx.run(newId(), invId, adminId, qty, qty);
  };

  // Product 1: Airpod (Original Pro Wireless AirPods)
  insertProduct.run(
    pAirpods,
    'Original Pro Wireless AirPods',
    'original-pro-wireless-airpods',
    'OM-AUD-AIR2',
    'Original true wireless earbuds with active noise cancellation, spatial stereo clarity, and wireless MagSafe charging case.',
    '<p>Experience effortless instant pairing and rich, balanced acoustic clarity with <strong>Original Pro Wireless AirPods</strong>. Engineered for crystal-clear voice calls, commuting, and workouts with a pocket-sized wireless charging case.</p><ul><li>Active Noise Cancellation + Adaptive Transparency mode</li><li>Up to 30 hours total listening time with MagSafe &amp; USB-C charging case</li><li>Ergonomic silicone ear tips in three sizes for all-day zero-fatigue comfort</li></ul>',
    'variable',
    55.0,
    44.0,
    catAudio,
    JSON.stringify(['100% Original', 'Wireless Audio', 'Bluetooth 5.3']),
    JSON.stringify([{ name: 'Edition', values: ['ANC MagSafe Case', 'Standard Wireless Case'] }]),
    JSON.stringify([
      { label: 'Connectivity', value: 'Bluetooth 5.3 Instant Auto-Pair' },
      { label: 'Noise Control', value: 'Active Noise Cancellation + Transparency Mode' },
      { label: 'Battery Endurance', value: '6 Hours Buds / 30 Hours Total with Case' },
      { label: 'Case Charging', value: 'USB-C Fast Charge & MagSafe Wireless' },
    ]),
    'Factory-sealed original box. Dispatches same day with tracked Cash on Delivery or Bank Transfer.',
    0.18,
    1,
    1,
    1,
    1,
    JSON.stringify([pHeadphones, pAdapter, pCables]),
    JSON.stringify([pHeadphones, pPowerbank]),
    JSON.stringify([pAdapter, pCables]),
    'Original Pro Wireless AirPods | Original Maal',
    'Shop 100% genuine Original Pro Wireless AirPods with ANC and MagSafe charging case at Original Maal.',
    IMG.airpods,
    4.9,
    2,
    68
  );
  insertImage.run(newId(), pAirpods, IMG.airpods, 'Original Pro Wireless AirPods in open wireless charging case', 1, 0);
  const vAir1 = newId();
  const vAir2 = newId();
  insertVar.run(
    vAir1,
    pAirpods,
    'OM-AUD-AIR2-ANC',
    JSON.stringify({ Edition: 'ANC MagSafe Case' }),
    55.0,
    44.0,
    24,
    IMG.airpods
  );
  insertVar.run(
    vAir2,
    pAirpods,
    'OM-AUD-AIR2-STD',
    JSON.stringify({ Edition: 'Standard Wireless Case' }),
    49.0,
    39.0,
    16,
    IMG.airpods
  );
  addStock(pAirpods, vAir1, 'OM-AUD-AIR2-ANC', 24, 5);
  addStock(pAirpods, vAir2, 'OM-AUD-AIR2-STD', 16, 5);

  // Product 2: Cables (Original Braided Fast-Charging Cables)
  insertProduct.run(
    pCables,
    'Original Braided Fast-Charging Cables',
    'original-braided-fast-cables',
    'OM-CHG-CBL1',
    'Reinforced nylon-braided original fast-charge & high-speed sync cables with anodized aluminum connectors.',
    '<p>Built to outlast ordinary plastic cords, <strong>Original Braided Fast-Charging Cables</strong> combine smart E-Marker power delivery chips with tangle-free high-density nylon weave tested to 25,000+ bends.</p><ul><li>Supports fast PD charging up to 100W (USB-C) and 30W high-speed iPhone fast charge</li><li>Precision laser-welded aluminum alloy heads resist fraying and heat buildup</li><li>Stable 480Mbps data transfer for laptops, tablets, AirPods, and smartphones</li></ul>',
    'variable',
    22.0,
    16.0,
    catPowerCables,
    JSON.stringify(['100% Original', 'Fast Charge PD', 'Best Value']),
    JSON.stringify([{ name: 'Connector', values: ['USB-C to Lightning (1.5m)', 'USB-C to USB-C 100W (2m)'] }]),
    JSON.stringify([
      { label: 'Outer Jacket', value: 'High-Density Tangle-Free Braided Nylon' },
      { label: 'Max Power Output', value: 'Up to 100W USB-C Power Delivery (5A E-Marker)' },
      { label: 'Bend Lifespan', value: '25,000+ Flex Cycles Lab Verified' },
      { label: 'Data Rate', value: '480 Mbps High-Speed Sync' },
    ]),
    'Ships in protective retail sleeve with 1-year replacement guarantee.',
    0.12,
    1,
    1,
    0,
    1,
    JSON.stringify([pAdapter, pPowerbank]),
    JSON.stringify([pAdapter]),
    JSON.stringify([pPowerbank, pAirpods]),
    'Original Braided Fast-Charging Cables | Original Maal',
    'Durable nylon-braided USB-C to Lightning and 100W USB-C fast-charging cables at Original Maal.',
    IMG.cables,
    4.9,
    1,
    94
  );
  insertImage.run(
    newId(),
    pCables,
    IMG.cables,
    'Original braided USB-C fast-charging cables with brushed aluminum connectors',
    1,
    0
  );
  const vCab1 = newId();
  const vCab2 = newId();
  insertVar.run(
    vCab1,
    pCables,
    'OM-CHG-CBL1-CL',
    JSON.stringify({ Connector: 'USB-C to Lightning (1.5m)' }),
    22.0,
    16.0,
    38,
    IMG.cables
  );
  insertVar.run(
    vCab2,
    pCables,
    'OM-CHG-CBL1-CC',
    JSON.stringify({ Connector: 'USB-C to USB-C 100W (2m)' }),
    24.0,
    18.0,
    29,
    IMG.cables
  );
  addStock(pCables, vCab1, 'OM-CHG-CBL1-CL', 38, 6);
  addStock(pCables, vCab2, 'OM-CHG-CBL1-CC', 29, 6);

  // Product 3: Adopter original (Original Fast-Charge Power Adapter)
  insertProduct.run(
    pAdapter,
    'Original Fast-Charge Power Adapter',
    'original-fast-power-adapter',
    'OM-CHG-ADP1',
    'Genuine compact USB-C Power Delivery wall adapter with intelligent IC voltage regulation and cool-running GaN efficiency.',
    '<p>Charge your smartphone from 0% to 58% in just 30 minutes without battery degradation. The <strong>Original Fast-Charge Power Adapter</strong> features continuous temperature monitoring, over-voltage protection, and universal 100–240V travel compatibility.</p><ul><li>Genuine PD 3.0 &amp; PPS fast-charge negotiation for iPhone, Samsung Galaxy, iPad, and AirPods</li><li>Zero coil whine and low-temperature trickle mode once battery hits 80%</li><li>Pair with Original Braided Cables for full rated wattage</li></ul>',
    'variable',
    32.0,
    24.0,
    catAdapters,
    JSON.stringify(['100% Original', 'Fast Charge PD', 'Travel Ready']),
    JSON.stringify([{ name: 'Wattage', values: ['20W USB-C PD Original', '45W Dual USB-C GaN'] }]),
    JSON.stringify([
      { label: 'Charging Protocol', value: 'USB-C PD 3.0 / PPS / QC 4+' },
      { label: 'Input Voltage', value: 'AC 100–240V, 50/60Hz Worldwide' },
      { label: 'Safety Protection', value: 'Multi-Stage Over-Current, Surge & Thermal Guard' },
      { label: 'Dimensions', value: 'Ultra-Compact Pocket Brick' },
    ]),
    '100% genuine original adapter tested before dispatch. Covered by hardware warranty.',
    0.15,
    1,
    1,
    1,
    0,
    JSON.stringify([pCables, pPowerbank]),
    JSON.stringify([pPowerbank]),
    JSON.stringify([pCables, pAirpods]),
    'Original Fast-Charge Power Adapter (20W / 45W USB-C) | Original Maal',
    'Buy 100% genuine Original USB-C PD Fast-Charge Power Adapters with battery health protection.',
    IMG.adapter,
    5.0,
    1,
    81
  );
  insertImage.run(newId(), pAdapter, IMG.adapter, 'Original compact USB-C fast-charge wall power adapter', 1, 0);
  const vAdp1 = newId();
  const vAdp2 = newId();
  insertVar.run(
    vAdp1,
    pAdapter,
    'OM-CHG-ADP1-20W',
    JSON.stringify({ Wattage: '20W USB-C PD Original' }),
    32.0,
    24.0,
    32,
    IMG.adapter
  );
  insertVar.run(
    vAdp2,
    pAdapter,
    'OM-CHG-ADP1-45W',
    JSON.stringify({ Wattage: '45W Dual USB-C GaN' }),
    42.0,
    34.0,
    4,
    IMG.adapter
  );
  addStock(pAdapter, vAdp1, 'OM-CHG-ADP1-20W', 32, 5);
  addStock(pAdapter, vAdp2, 'OM-CHG-ADP1-45W', 4, 5); // Low stock alert item

  // Product 4: Power bank original (Original Slim Fast-Charge Power Bank)
  insertProduct.run(
    pPowerbank,
    'Original Slim Fast-Charge Power Bank',
    'original-slim-fast-power-bank',
    'OM-CHG-PBK1',
    'Original airline-safe portable power bank with precision digital LED battery readout and two-way USB-C PD fast charging.',
    '<p>Stay powered through long commutes, load-shedding, and flights with the <strong>Original Slim Fast-Charge Power Bank</strong>. High-density lithium-polymer cells deliver true rated capacity in a sleek matte shell that slips cleanly alongside your phone.</p><ul><li>Precision digital LED percentage display—know exact remaining power at a glance</li><li>Simultaneous multi-device fast charging via bidirectional USB-C PD + USB-A QC ports</li><li>Low-current trickle mode safe for AirPods, Bluetooth headphones, and wearables</li></ul>',
    'variable',
    45.0,
    36.0,
    catPowerCables,
    JSON.stringify(['100% Original', 'Fast Charge PD', 'Travel Ready']),
    JSON.stringify([{ name: 'Capacity', values: ['10,000mAh 22.5W Slim', '20,000mAh 65W PD Laptop'] }]),
    JSON.stringify([
      { label: 'Cell Chemistry', value: 'High-Density Grade-A Lithium Polymer' },
      { label: 'Display', value: 'Smart Digital Percentage LED Indicator' },
      { label: 'Ports', value: 'Dual USB-C In/Out PD + High-Speed USB-A' },
      { label: 'Flight Compliance', value: 'UN38.3 Cabin Carry-On Approved (<100Wh)' },
    ]),
    'Ships pre-charged to 60% storage safety level with braided USB-C cable included.',
    0.26,
    1,
    0,
    1,
    1,
    JSON.stringify([pCables, pAdapter, pAirpods]),
    JSON.stringify([pAdapter]),
    JSON.stringify([pCables]),
    'Original Slim Fast-Charge Power Bank | Original Maal',
    'Shop genuine 10,000mAh and 20,000mAh Original Fast-Charge Power Banks with LED display.',
    IMG.powerbank,
    4.9,
    1,
    53
  );
  insertImage.run(
    newId(),
    pPowerbank,
    IMG.powerbank,
    'Original slim portable fast-charge power bank with digital LED battery display',
    1,
    0
  );
  const vPb1 = newId();
  const vPb2 = newId();
  insertVar.run(
    vPb1,
    pPowerbank,
    'OM-CHG-PBK1-10K',
    JSON.stringify({ Capacity: '10,000mAh 22.5W Slim' }),
    45.0,
    36.0,
    21,
    IMG.powerbank
  );
  insertVar.run(
    vPb2,
    pPowerbank,
    'OM-CHG-PBK1-20K',
    JSON.stringify({ Capacity: '20,000mAh 65W PD Laptop' }),
    58.0,
    46.0,
    12,
    IMG.powerbank
  );
  addStock(pPowerbank, vPb1, 'OM-CHG-PBK1-10K', 21, 5);
  addStock(pPowerbank, vPb2, 'OM-CHG-PBK1-20K', 12, 5);

  // Product 5: Speaker original (Original Portable Bluetooth Speaker)
  insertProduct.run(
    pSpeaker,
    'Original Portable Bluetooth Speaker',
    'original-portable-bluetooth-speaker',
    'OM-AUD-SPK1',
    'Original wireless Bluetooth 5.3 speaker wrapped in acoustic woven mesh with dual passive bass radiators and 18-hour playtime.',
    '<p>Fill your room, studio desk, or outdoor gathering with rich, distortion-free sound. The <strong>Original Portable Bluetooth Speaker</strong> pairs dual full-range neodymium drivers with deep passive bass radiators in a splash-resistant cylindrical body.</p><ul><li>True Wireless Stereo (TWS) mode lets you link two speakers for left/right stereo stage</li><li>IPX6 water- and dust-resistant acoustic fabric weave</li><li>18 hours continuous playback on a single USB-C fast recharge</li></ul>',
    'simple',
    59.0,
    48.0,
    catSpeakers,
    JSON.stringify(['100% Original', 'Wireless Audio', 'Bluetooth 5.3', 'Travel Ready']),
    JSON.stringify([]),
    JSON.stringify([
      { label: 'Acoustic Output', value: '24W Dual Neodymium Drivers + Passive Bass Radiators' },
      { label: 'Wireless Standard', value: 'Bluetooth 5.3 + True Wireless Stereo (TWS) Link' },
      { label: 'Weather Rating', value: 'IPX6 Splash & Dust Resistant' },
      { label: 'Playtime', value: 'Up to 18 Hours via USB-C Recharge' },
    ]),
    'Includes USB-C charging cord, woven carry lanyard, and Original Maal warranty card.',
    0.54,
    1,
    1,
    1,
    1,
    JSON.stringify([pHeadphones, pAirpods, pPowerbank]),
    JSON.stringify([pPowerbank]),
    JSON.stringify([pCables, pAdapter]),
    'Original Portable Bluetooth Speaker | Original Maal',
    'Shop the Original Portable Bluetooth 5.3 Speaker with 360-degree sound and 18-hour battery life.',
    IMG.speaker,
    4.9,
    1,
    47
  );
  insertImage.run(
    newId(),
    pSpeaker,
    IMG.speaker,
    'Original portable wireless Bluetooth speaker with woven acoustic fabric mesh',
    1,
    0
  );
  addStock(pSpeaker, null, 'OM-AUD-SPK1', 19, 5);

  // Product 6: Blue tooth headphone original (Original Wireless Bluetooth Headphones)
  insertProduct.run(
    pHeadphones,
    'Original Wireless Bluetooth Headphones',
    'original-wireless-bluetooth-headphones',
    'OM-AUD-BTH1',
    'Sleek ergonomic over-ear original Bluetooth headphones with plush memory-protein earcups, deep bass, and 45-hour battery.',
    '<p>Our <strong>Original Wireless Bluetooth Headphones</strong> offer a sleek and ergonomic design, ensuring maximum comfort throughout long listening sessions. Enjoy complete freedom of movement with lossless-grade 40mm dynamic drivers, multipoint device switching, and cloud-soft ear cushions.</p><ul><li>40mm custom composite dynamic drivers for crisp vocals and punchy, controlled bass</li><li>45-hour wireless battery life; 10-minute USB-C quick top-up gives 6 hours of music</li><li>Featherweight foldable headband + built-in ENC microphone for clear calls</li></ul>',
    'variable',
    49.0,
    38.0,
    catAudio,
    JSON.stringify(['100% Original', 'Wireless Audio', 'Bluetooth 5.3', 'Best Value']),
    JSON.stringify([{ name: 'Color', values: ['Frost White', 'Soft Lavender'] }]),
    JSON.stringify([
      { label: 'Driver Unit', value: '40mm High-Resolution Composite Dynamic' },
      { label: 'Battery Endurance', value: '45 Hours Wireless + 3.5mm / USB-C Wired Mode' },
      { label: 'Wireless Chipset', value: 'Bluetooth 5.3 Low-Latency Multipoint' },
      { label: 'Cushions', value: 'Breathable Memory-Protein Over-Ear Pads' },
    ]),
    'Ships same business day with USB-C charging cable and protective carry pouch.',
    0.32,
    1,
    1,
    0,
    1,
    JSON.stringify([pAirpods, pSpeaker]),
    JSON.stringify([pAirpods, pPowerbank]),
    JSON.stringify([pAdapter, pCables]),
    'Original Wireless Bluetooth Headphones | Original Maal',
    'Ergonomic over-ear Original Wireless Bluetooth Headphones with 45-hour battery and pure studio sound.',
    IMG.headphonesPortrait,
    5.0,
    2,
    76
  );
  insertImage.run(
    newId(),
    pHeadphones,
    IMG.headphonesCloseup,
    'Original Wireless Bluetooth Headphones close-up studio view',
    1,
    0
  );
  insertImage.run(
    newId(),
    pHeadphones,
    IMG.headphonesPortrait,
    'Original Wireless Bluetooth Headphones lifestyle studio portrait',
    0,
    1
  );
  const vHead1 = newId();
  const vHead2 = newId();
  insertVar.run(
    vHead1,
    pHeadphones,
    'OM-AUD-BTH1-WHT',
    JSON.stringify({ Color: 'Frost White' }),
    49.0,
    38.0,
    22,
    IMG.headphonesCloseup
  );
  insertVar.run(
    vHead2,
    pHeadphones,
    'OM-AUD-BTH1-LAV',
    JSON.stringify({ Color: 'Soft Lavender' }),
    49.0,
    38.0,
    3,
    IMG.headphonesPortrait
  );
  addStock(pHeadphones, vHead1, 'OM-AUD-BTH1-WHT', 22, 5);
  addStock(pHeadphones, vHead2, 'OM-AUD-BTH1-LAV', 3, 5); // Low stock alert item

  // 4. Verified Product Reviews
  const insertReview = db.prepare(
    `INSERT INTO product_reviews (id, product_id, user_id, reviewer_name, rating, title, comment, is_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
  );
  insertReview.run(
    newId(),
    pAirpods,
    customerId,
    'Claire Bennett',
    5,
    '100% genuine AirPods — instant pop-up pairing and crisp ANC',
    'Verified the serial and tested ANC on my morning commute. Mic clarity on WhatsApp and Zoom calls is spotless.'
  );
  insertReview.run(
    newId(),
    pAirpods,
    null,
    'Usman Tariq — Software Engineer',
    5,
    'Battery lasts days and MagSafe case snaps right onto my charger',
    'Delivered fast via COD and sealed properly. Easily the most reliable place to buy original audio gear.'
  );
  insertReview.run(
    newId(),
    pHeadphones,
    customerId,
    'Claire Bennett',
    5,
    'Zero ear pressure even after 5 hours of music and calls',
    'Super lightweight, clean bass without muddiness, and I only charge them once a week.'
  );
  insertReview.run(
    newId(),
    pHeadphones,
    null,
    'Hamza Raza — Video Editor',
    5,
    'Sleek pastel finish and rock-solid Bluetooth multipoint',
    'Switches effortlessly between my laptop timeline and phone calls.'
  );
  insertReview.run(
    newId(),
    pAdapter,
    null,
    'Ayesha Siddiqui — Product Designer',
    5,
    'Finally a genuine adapter that stays cool while fast charging',
    'Paired the 20W Original Adapter with the braided cable—charges my phone to 60% in half an hour without heating up.'
  );
  insertReview.run(
    newId(),
    pPowerbank,
    null,
    'Bilal Khan — Consultant',
    5,
    'Slim enough for a pocket and the exact % LED screen is a lifesaver',
    'Took it on two domestic flights last week and topped up both my phone and AirPods three times.'
  );
  insertReview.run(
    newId(),
    pSpeaker,
    null,
    'Sara Mahmood — Creative Lead',
    5,
    'Surprising punch and clarity from such a clean compact speaker',
    'Looks great on the studio shelf and easily fills the living room at 60% volume.'
  );
  insertReview.run(
    newId(),
    pCables,
    null,
    'Zain Ali — Developer',
    5,
    'Thick braided weave feels indestructible',
    'Ordered both the USB-C to Lightning and 100W USB-C cables. Fast-charge indicator triggers immediately.'
  );

  // 5. Populate Demo Order Items (if demo orders exist)
  const insertOrderItem = db.prepare(
    `INSERT INTO order_items (id, order_id, product_id, variation_id, product_title, variation_label, sku, unit_price, quantity, line_total, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  if (ord1Id) {
    insertOrderItem.run(
      newId(),
      ord1Id,
      pAirpods,
      vAir1,
      'Original Pro Wireless AirPods',
      'Edition: ANC MagSafe Case',
      'OM-AUD-AIR2-ANC',
      44.0,
      1,
      44.0,
      IMG.airpods
    );
    insertOrderItem.run(
      newId(),
      ord1Id,
      pHeadphones,
      vHead1,
      'Original Wireless Bluetooth Headphones',
      'Color: Frost White',
      'OM-AUD-BTH1-WHT',
      38.0,
      1,
      38.0,
      IMG.headphonesCloseup
    );
    db.prepare(
      `UPDATE orders
       SET subtotal = 82.0, discount_total = 12.3, shipping_fee = 0.0, tax_amount = 5.75, grand_total = 75.45,
           payment_method = 'cod', payment_status = 'pending'
       WHERE id = ?`
    ).run(ord1Id);
    db.prepare(`UPDATE payments SET gateway_code = 'cod', amount = 75.45 WHERE order_id = ?`).run(ord1Id);
  }

  if (ord2Id) {
    insertOrderItem.run(
      newId(),
      ord2Id,
      pPowerbank,
      vPb1,
      'Original Slim Fast-Charge Power Bank',
      'Capacity: 10,000mAh 22.5W Slim',
      'OM-CHG-PBK1-10K',
      36.0,
      1,
      36.0,
      IMG.powerbank
    );
    insertOrderItem.run(
      newId(),
      ord2Id,
      pAdapter,
      vAdp1,
      'Original Fast-Charge Power Adapter',
      'Wattage: 20W USB-C PD Original',
      'OM-CHG-ADP1-20W',
      24.0,
      1,
      24.0,
      IMG.adapter
    );
    insertOrderItem.run(
      newId(),
      ord2Id,
      pCables,
      vCab1,
      'Original Braided Fast-Charging Cables',
      'Connector: USB-C to Lightning (1.5m)',
      'OM-CHG-CBL1-CL',
      16.0,
      1,
      16.0,
      IMG.cables
    );
    db.prepare(
      `UPDATE orders
       SET subtotal = 76.0, discount_total = 0.0, shipping_fee = 0.0, tax_amount = 6.27, grand_total = 82.27,
           payment_method = 'bank_transfer', payment_status = 'paid'
       WHERE id = ?`
    ).run(ord2Id);
    db.prepare(`UPDATE payments SET gateway_code = 'bank_transfer', amount = 82.27 WHERE order_id = ?`).run(ord2Id);
  }

  if (customerId) {
    db.prepare(`UPDATE user_profiles SET total_spent = 157.72, orders_count = 2 WHERE user_id = ?`).run(customerId);
  }

  // 6. Built-in CMS: Tech & Audio Blog Categories, Tags & Posts
  const bCatAudio = newId();
  const bCatCharging = newId();
  const bCatGuides = newId();
  const insertPostCat = db.prepare(`INSERT INTO post_categories (id, name, slug, description) VALUES (?, ?, ?, ?)`);
  insertPostCat.run(
    bCatAudio,
    'Wireless Audio',
    'wireless-audio-guide',
    'Deep dives into original AirPods, Bluetooth 5.3 headphones, and portable acoustic engineering.'
  );
  insertPostCat.run(
    bCatCharging,
    'Fast Charging & Power',
    'fast-charging-power',
    'How USB-C Power Delivery, GaN adapters, and smart E-Marker cables protect smartphone battery health.'
  );
  insertPostCat.run(
    bCatGuides,
    'Buyer Authenticity Guides',
    'authenticity-guides',
    'How to spot genuine original accessories vs knockoff chargers and cables.'
  );

  const insertPostTag = db.prepare(`INSERT INTO post_tags (id, name, slug) VALUES (?, ?, ?)`);
  for (const bt of ['AirPods', 'Fast Charging', 'Bluetooth Speakers', 'Power Banks', 'Battery Health']) {
    insertPostTag.run(newId(), bt, bt.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  }

  const insertPost = db.prepare(
    `INSERT INTO posts (
      id, title, slug, excerpt, content_html, featured_image_url, featured_image_alt,
      category_id, tags_json, author_id, author_name, status, published_at,
      seo_title, meta_description, og_image_url, view_count, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, 1)`
  );

  insertPost.run(
    newId(),
    'Why Genuine USB-C PD Adapters & Braided Cables Save Your Phone Battery',
    'why-genuine-pd-adapters-protect-battery-health',
    'Cheap uncertified charging bricks cause voltage ripple and heat spikes. Here is how original PD negotiation keeps battery health above 95%.',
    `<h2>Heat Is the Real Enemy of Lithium-Ion Longevity</h2>
    <p>Uncertified wall chargers skip programmable power supply (PPS) negotiation, pushing unstable voltage that overheats your phone’s charging IC. Switching to the <a href="/product/original-fast-power-adapter">Original Fast-Charge Power Adapter</a> paired with <a href="/product/original-braided-fast-cables">Original Braided Fast-Charging Cables</a> delivers rapid 0–58% top-ups in 30 minutes while stepping down current smoothly above 80%.</p>
    <ul>
      <li><strong>Smart Thermal Guard:</strong> Monitors internal brick temperature hundreds of times per second.</li>
      <li><strong>Reinforced E-Marker Chip:</strong> Prevents cord resistance drops across 1.5m and 2m lengths.</li>
    </ul>`,
    IMG.adapter,
    'Original USB-C PD fast-charge wall adapter in pastel studio lighting',
    bCatCharging,
    JSON.stringify(['Fast Charging', 'Battery Health']),
    contentId,
    'Original Maal Editorial',
    sixDaysAgo,
    'Why Genuine USB-C PD Adapters Protect Battery Health | Original Maal Journal',
    'Learn how original USB-C PD fast adapters and braided E-Marker cables protect smartphone battery health.',
    IMG.adapter,
    312
  );

  insertPost.run(
    newId(),
    'AirPods vs Over-Ear Bluetooth Headphones: Picking Your Daily Sound Setup',
    'airpods-vs-bluetooth-headphones-daily-guide',
    'When pocketable MagSafe earbuds win on the move—and when 40mm plush over-ear drivers take over at your desk.',
    `<h2>Two Ways to Go Completely Wire-Free</h2>
    <p>For workouts, quick calls, and pocket portability, <a href="/product/original-pro-wireless-airpods">Original Pro Wireless AirPods</a> give you instant ANC isolation in a featherweight MagSafe case. For long editing sessions, flights, or deep focus, <a href="/product/original-wireless-bluetooth-headphones">Original Wireless Bluetooth Headphones</a> wrap your ears in breathable memory-protein cushions with 45 hours of stamina.</p>`,
    IMG.headphonesPortrait,
    'Studio portrait wearing Original Wireless Bluetooth Headphones',
    bCatAudio,
    JSON.stringify(['AirPods', 'Wireless Audio']),
    contentId,
    'Original Maal Editorial',
    twoDaysAgo,
    'AirPods vs Over-Ear Bluetooth Headphones Guide | Original Maal Journal',
    'Compare Original Pro Wireless AirPods and Original Wireless Bluetooth Headphones for commute and studio use.',
    IMG.headphonesPortrait,
    248
  );

  insertPost.run(
    newId(),
    'Choosing the Right Original Power Bank & Portable Speaker for Travel',
    'choosing-original-power-bank-and-bluetooth-speaker',
    'From 10,000mAh pocket backups to 20,000mAh PD laptop packs and IPX6 wireless speakers built for road trips.',
    `<h2>True Rated Capacity Without the Bulk</h2>
    <p>Many generic battery packs advertise inflated numbers while delivering half the charge. Our <a href="/product/original-slim-fast-power-bank">Original Slim Fast-Charge Power Bank</a> uses Grade-A lithium-polymer cells with an exact 1%–100% LED readout—and pairs effortlessly with the <a href="/product/original-portable-bluetooth-speaker">Original Portable Bluetooth Speaker</a> for weekend trips.</p>`,
    IMG.powerbank,
    'Original Slim Fast-Charge Power Bank with digital LED battery display',
    bCatGuides,
    JSON.stringify(['Power Banks', 'Bluetooth Speakers']),
    contentId,
    'Original Maal Editorial',
    twoDaysAgo,
    'Original Power Bank & Bluetooth Speaker Travel Guide | Original Maal Journal',
    'How to pick the right airline-approved original power bank and portable wireless speaker.',
    IMG.powerbank,
    189
  );

  // 7. Media Library Seed
  const insertMedia = db.prepare(
    `INSERT INTO media_library (id, file_name, file_url, storage_path, mime_type, size_bytes, alt_text, caption, uploaded_by)
     VALUES (?, ?, ?, 'seed:asset', 'image/jpeg', 245000, ?, ?, ?)`
  );
  insertMedia.run(newId(), 'original_airpods.jpg', IMG.airpods, 'Original Pro Wireless AirPods', 'Studio product shot', contentId);
  insertMedia.run(newId(), 'original_cables.jpg', IMG.cables, 'Original Braided Fast Cables', 'Braided USB-C & Lightning cables', contentId);
  insertMedia.run(newId(), 'original_adapter.jpg', IMG.adapter, 'Original Fast Power Adapter', 'USB-C PD compact wall charger', contentId);
  insertMedia.run(newId(), 'original_powerbank.jpg', IMG.powerbank, 'Original Slim Power Bank', 'Digital LED fast power bank', contentId);
  insertMedia.run(newId(), 'original_speaker.jpg', IMG.speaker, 'Original Bluetooth Speaker', 'Portable acoustic mesh speaker', contentId);
  insertMedia.run(newId(), 'original_headphones.jpg', IMG.headphonesPortrait, 'Original Bluetooth Headphones', 'Pastel studio hero portrait', contentId);

  // 8. Low-Stock Admin Notification
  db.prepare(
    `INSERT INTO notifications (id, recipient_user_id, audience, type, title, body, link_url, channels_dispatched, is_read)
     VALUES (?, NULL, 'admin', 'low_stock', 'Low Stock Alert — 2 Original SKUs Below Threshold', 'Original Bluetooth Headphones Soft Lavender (3 left) and 45W Dual USB-C Adapter (4 left) are below restock threshold.', '/admin/inventory', '{"in_app":"delivered"}', 0)`
  ).run(newId());

  // 9. Ensure Merchant's Toocki Original Fast-Charge Power Adapter (Price: 3000)
  ensureToockiAdapterProduct({ adminId, contentId });
}

function ensureToockiAdapterProduct(actors: { adminId: string | null; contentId: string | null }): void {
  const toockiTitle = 'Toocki Original GaN 33W Digital Display Adapter';
  const toockiShortDesc =
    '100% genuine white Toocki GaN 33W fast-charging wall adapter with live LED digital wattage display (33W PD), dual USB-A (20W Max) + Type-C (30W Max) ports, 4.88mm KR 2-pin plug, and sealed Toocki retail pouch.';
  const toockiDescription = `<p>Charge smarter and faster with the <strong>Toocki Original GaN 33W Digital Display Power Adapter</strong> (<em>Designed by Toocki — Shenzhen Toocki Network Technology Co., Ltd.</em>). Engineered with next-generation Gallium Nitride (GaN) semiconductors inside an elongated diamond-textured pure-white shell with a champagne-bronze mirror faceplate, it delivers cool, high-efficiency power with live wattage visibility.</p>
    <ul>
      <li><strong>Real-Time LED Digital Wattage Display:</strong> Integrated glowing <code>33W PD</code> digital readout on the lower mirror faceplate lets you verify live fast-charging wattage and Power Delivery status at a glance.</li>
      <li><strong>GaN 33W Dual-Port Fast Output:</strong> Features an orange-tongued <strong>Type-C port (30W Max. PD)</strong> and <strong>USB-A port (20W Max. QC)</strong> to fast-charge iPhones, Samsung Galaxy, Android flagships, iPads, AirPods, and power banks.</li>
      <li><strong>Snug-Fit 4.88mm KR 2-Pin Plug:</strong> Precision 4.88mm round pins ensure a firm, non-slip connection in wall sockets with universal AC 100–240V surge and thermal protection.</li>
      <li><strong>100% Authentic Sealed Packaging:</strong> Ships factory-sealed in the original frosted-white &amp; orange Toocki retail zipper pouch with RoHS &amp; CE safety compliance.</li>
    </ul>`;

  const toockiSpecsJson = JSON.stringify([
    { label: 'Brand', value: 'Toocki (Shenzhen Toocki Network Technology Co., Ltd.)' },
    { label: 'Architecture & Total Power', value: 'GaN (Gallium Nitride) 33W Smart Fast Charger' },
    { label: 'Type-C Output', value: '30W Max. Power Delivery (PD 3.0 / PPS)' },
    { label: 'USB-A Output', value: '20W Max. Quick Charge (QC 3.0 / SCP / FCP)' },
    { label: 'Digital Display', value: 'Built-In Real-Time LED Wattage & PD Readout (33W PD)' },
    { label: 'Plug Standard', value: 'KR 2-Pin Round Plug (4.88mm Snug-Fit Pins, AC 100–240V)' },
    { label: 'Design & Packaging', value: 'White Diamond-Grip Body, Champagne Mirror Faceplate & Sealed Toocki Pouch' },
  ]);

  const toockiTagsJson = JSON.stringify(['100% Original', 'Toocki', 'GaN 33W', 'Digital Display', 'Fast Charge PD']);
  const toockiSeoTitle = 'Toocki Original GaN 33W Digital Display Adapter | Original Maal';
  const toockiMetaDesc =
    'Shop the 100% genuine white Toocki GaN 33W Digital Display Fast-Charge Adapter (Type-C 30W Max + USB-A 20W Max, KR 4.88mm Plug) at Original Maal.';

  const seedToockiImagesAndMedia = (productId: string) => {
    const insertImg = db.prepare(
      `INSERT INTO product_images (id, product_id, url, alt_text, is_featured, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertImg.run(
      newId(),
      productId,
      IMG.toockiAdapterMain,
      'White Toocki Original GaN 33W Digital Display Fast-Charge Power Adapter on pastel icy-blue studio pedestal',
      1,
      0
    );
    insertImg.run(
      newId(),
      productId,
      IMG.toockiAdapterPorts,
      'Upright close-up of white Toocki GaN 33W Adapter showing USB-A port, Type-C port, and glowing 33W PD LED digital display',
      0,
      1
    );
    insertImg.run(
      newId(),
      productId,
      IMG.toockiAdapterPouch,
      'White Toocki GaN 33W Digital Display Power Adapter alongside authentic Toocki white and orange retail zipper pouch',
      0,
      2
    );

    const insertMedia = db.prepare(
      `INSERT INTO media_library (id, file_name, file_url, storage_path, mime_type, size_bytes, alt_text, caption, uploaded_by)
       VALUES (?, ?, ?, 'merchant:toocki', 'image/jpeg', 265000, ?, ?, ?)`
    );
    insertMedia.run(
      newId(),
      'toocki_gan33w_studio_main.jpg',
      IMG.toockiAdapterMain,
      'White Toocki GaN 33W Digital Display Power Adapter studio shot',
      'Toocki GaN 33W Adapter — Main Studio View',
      actors.contentId || actors.adminId
    );
    insertMedia.run(
      newId(),
      'toocki_gan33w_upright_top_ports.jpg',
      IMG.toockiAdapterPorts,
      'White Toocki GaN 33W Adapter standing upright with USB-A, Type-C, and 33W PD LED display on top',
      'Toocki GaN 33W Adapter — Upright Top-Port & LED Display View',
      actors.contentId || actors.adminId
    );
    insertMedia.run(
      newId(),
      'toocki_gan33w_pouch_top_ports.jpg',
      IMG.toockiAdapterPouch,
      'White Toocki GaN 33W Digital Display Adapter (top ports) beside sealed retail pouch',
      'Toocki GaN 33W Adapter — Retail Pouch Presentation',
      actors.contentId || actors.adminId
    );
  };

  db.exec(`
    CREATE TABLE IF NOT EXISTS _app_migrations (
      key TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const toockiMigKey = 'toocki_white_top_ports_v1';
  const existing = db
    .prepare(`SELECT id, og_image_url FROM products WHERE slug = 'toocki-fast-charge-adapter' LIMIT 1`)
    .get() as { id: string; og_image_url: string | null } | undefined;

  if (existing) {
    const alreadyMigrated = db.prepare(`SELECT 1 FROM _app_migrations WHERE key = ?`).get(toockiMigKey);
    if (!alreadyMigrated) {
      const existingImages = db
        .prepare(`SELECT url FROM product_images WHERE product_id = ? ORDER BY sort_order ASC`)
        .all(existing.id) as Array<{ url: string }>;
      const hasLegacyBrokenImage =
        existingImages.some((row) => row.url.includes('toocki_adapter_')) ||
        Boolean(existing.og_image_url && existing.og_image_url.includes('toocki_adapter_'));

      if (hasLegacyBrokenImage) {
        db.prepare(
          `UPDATE products
           SET title = ?,
               short_description = ?,
               description = ?,
               tags_json = ?,
               specifications_json = ?,
               seo_title = ?,
               meta_description = ?,
               og_image_url = ?,
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          toockiTitle,
          toockiShortDesc,
          toockiDescription,
          toockiTagsJson,
          toockiSpecsJson,
          toockiSeoTitle,
          toockiMetaDesc,
          IMG.toockiAdapterMain,
          existing.id
        );

        db.prepare(
          `UPDATE product_reviews
           SET title = 'Live 33W PD digital display & genuine sealed Toocki pouch',
               comment = 'Received the white Toocki GaN 33W adapter in the sealed orange-and-white Toocki pouch via COD. Love seeing the live 33W PD LED wattage readout light up on the front while fast-charging my phone without any heat.'
           WHERE product_id = ? AND reviewer_name = 'Kamran Sheikh — Verified Buyer'`
        ).run(existing.id);

        db.prepare(`DELETE FROM product_images WHERE product_id = ?`).run(existing.id);
        db.prepare(`DELETE FROM media_library WHERE storage_path = 'merchant:toocki'`).run();
        seedToockiImagesAndMedia(existing.id);
      }

      db.prepare(`INSERT OR IGNORE INTO _app_migrations (key) VALUES (?)`).run(toockiMigKey);
    }
    return;
  }

  const adapterCategory =
    (db
      .prepare(`SELECT id FROM product_categories WHERE slug = 'original-power-adapters' LIMIT 1`)
      .get() as { id: string } | undefined) ||
    (db
      .prepare(`SELECT id FROM product_categories WHERE is_active = 1 ORDER BY sort_order ASC LIMIT 1`)
      .get() as { id: string } | undefined);

  const cablesProd = db
    .prepare(`SELECT id FROM products WHERE slug = 'original-braided-fast-cables' LIMIT 1`)
    .get() as { id: string } | undefined;
  const powerbankProd = db
    .prepare(`SELECT id FROM products WHERE slug = 'original-slim-fast-power-bank' LIMIT 1`)
    .get() as { id: string } | undefined;
  const airpodsProd = db
    .prepare(`SELECT id FROM products WHERE slug = 'original-pro-wireless-airpods' LIMIT 1`)
    .get() as { id: string } | undefined;
  const origAdapterProd = db
    .prepare(`SELECT id FROM products WHERE slug = 'original-fast-power-adapter' LIMIT 1`)
    .get() as { id: string } | undefined;

  const relatedIds = [cablesProd?.id, powerbankProd?.id, origAdapterProd?.id].filter(Boolean) as string[];
  const upsellIds = [powerbankProd?.id, airpodsProd?.id].filter(Boolean) as string[];
  const crossSellIds = [cablesProd?.id, airpodsProd?.id].filter(Boolean) as string[];

  const pToocki = newId();

  db.prepare(
    `INSERT INTO products (
      id, title, slug, sku, short_description, description, product_type,
      regular_price, sale_price, category_id, tags_json, attributes_json,
      specifications_json, shipping_info, shipping_weight_kg,
      is_featured, is_best_seller, is_new_arrival, is_trending,
      visibility, related_product_ids, upsell_product_ids, cross_sell_product_ids,
      seo_title, meta_description, og_image_url, rating_avg, review_count, sold_count, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, 'simple', ?, NULL, ?, ?, '[]', ?, ?, 0.14, 1, 1, 1, 1, 'published', ?, ?, ?, ?, ?, ?, 5.0, 1, 18, 0)`
  ).run(
    pToocki,
    toockiTitle,
    'toocki-fast-charge-adapter',
    'OM-CHG-TCK1',
    toockiShortDesc,
    toockiDescription,
    3000,
    adapterCategory?.id || null,
    toockiTagsJson,
    toockiSpecsJson,
    'Factory-sealed in genuine Toocki retail pouch. Same-day dispatch via Cash on Delivery (COD) or Direct Bank Transfer.',
    JSON.stringify(relatedIds),
    JSON.stringify(upsellIds),
    JSON.stringify(crossSellIds),
    toockiSeoTitle,
    toockiMetaDesc,
    IMG.toockiAdapterMain
  );

  seedToockiImagesAndMedia(pToocki);

  const invId = newId();
  db.prepare(
    `INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold)
     VALUES (?, ?, NULL, 'OM-CHG-TCK1', 30, 0, 5)`
  ).run(invId, pToocki);

  db.prepare(
    `INSERT INTO inventory_transactions (id, inventory_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
     VALUES (?, ?, ?, 30, 0, 30, 'initial_stock', 'Initial Toocki GaN 33W Adapter stock')`
  ).run(newId(), invId, actors.adminId);

  db.prepare(
    `INSERT INTO product_reviews (id, product_id, user_id, reviewer_name, rating, title, comment, is_verified)
     VALUES (?, ?, NULL, 'Kamran Sheikh — Verified Buyer', 5, 'Live 33W PD digital display & genuine sealed Toocki pouch', 'Received the white Toocki GaN 33W adapter in the sealed orange-and-white Toocki pouch via COD. Love seeing the live 33W PD LED wattage readout light up on the front while fast-charging my phone without any heat.', 1)`
  ).run(newId(), pToocki);
}

function rebrandExistingDatabaseToOriginalMaal(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _app_migrations (
      key TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const tx = db.transaction(() => {
    db.prepare(`UPDATE store_settings SET store_name = 'Original Maal' WHERE store_name = 'Verve Market'`).run();
    db.prepare(`UPDATE store_settings SET business_email = 'concierge@originalmaal.com' WHERE business_email = 'concierge@vervemarket.store'`).run();
    db.prepare(
      `UPDATE store_settings
       SET social_links = REPLACE(social_links, 'vervemarket', 'originalmaal'),
           email_templates = REPLACE(email_templates, 'Verve Market', 'Original Maal')
       WHERE id = 1`
    ).run();

    db.prepare(
      `UPDATE pages
       SET content_html = REPLACE(REPLACE(content_html, 'Verve Market', 'Original Maal'), 'vervemarket.store', 'originalmaal.com'),
           seo_title = REPLACE(seo_title, 'Verve Market', 'Original Maal'),
           meta_description = REPLACE(meta_description, 'Verve Market', 'Original Maal')`
    ).run();

    db.prepare(`UPDATE coupons SET description = REPLACE(description, 'Verve Market', 'Original Maal')`).run();
    const existingOriginal25 = db.prepare(`SELECT id FROM coupons WHERE code = 'ORIGINAL25'`).get();
    if (!existingOriginal25) {
      db.prepare(`UPDATE coupons SET code = 'ORIGINAL25' WHERE code = 'VERVE25'`).run();
    }

    db.prepare(
      `UPDATE payment_gateway_settings
       SET merchant_id = REPLACE(REPLACE(merchant_id, 'VERVE', 'ORIGINALMAAL'), 'verve', 'originalmaal'),
           public_key = REPLACE(public_key, 'verve', 'originalmaal'),
           instructions = REPLACE(instructions, 'Verve Market', 'Original Maal')`
    ).run();

    db.prepare(`UPDATE payments SET provider_transaction_id = REPLACE(provider_transaction_id, 'Verve', 'OriginalMaal')`).run();

    const demoEmailSwaps: Array<[string, string]> = [
      ['admin@vervemarket.store', 'admin@originalmaal.com'],
      ['manager@vervemarket.store', 'manager@originalmaal.com'],
      ['editor@vervemarket.store', 'editor@originalmaal.com'],
      ['support@vervemarket.store', 'support@originalmaal.com'],
    ];
    for (const [oldEmail, newEmail] of demoEmailSwaps) {
      const targetExists = db.prepare(`SELECT id FROM users WHERE email = ?`).get(newEmail);
      if (!targetExists) {
        db.prepare(`UPDATE users SET email = ? WHERE email = ?`).run(newEmail, oldEmail);
      }
    }

    // Rotate any legacy demo passwords to strong unique credentials (stateless-container-safe:
    // only updates if the row still has its old demo password, preserving any custom password changes)
    const credentialRotations: Array<[string, string, string]> = [
      ['admin@originalmaal.com', 'Admin@123', STAFF_INITIAL_CREDENTIALS.superAdmin],
      ['manager@originalmaal.com', 'Manager@123', STAFF_INITIAL_CREDENTIALS.storeManager],
      ['editor@originalmaal.com', 'Editor@123', STAFF_INITIAL_CREDENTIALS.contentManager],
      ['support@originalmaal.com', 'Support@123', STAFF_INITIAL_CREDENTIALS.customerSupport],
      ['claire@example.com', 'Customer@123', STAFF_INITIAL_CREDENTIALS.sampleCustomer],
    ];
    for (const [email, legacyPwd, strongPwd] of credentialRotations) {
      const userRow = db
        .prepare(`SELECT id, password_hash FROM users WHERE lower(email) = ?`)
        .get(email) as { id: string; password_hash: string | null } | undefined;
      if (userRow?.password_hash && verifyPassword(legacyPwd, userRow.password_hash)) {
        db.prepare(
          `UPDATE users
           SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL
           WHERE id = ?`
        ).run(hashPassword(strongPwd), userRow.id);
      }
    }

    // Ensure +92 315 5768121 phone/WhatsApp and COD/Bank Transfer active gateways
    const migKey = 'original_maal_phone_and_offline_gateways_v1';
    const alreadyApplied = db.prepare(`SELECT 1 FROM _app_migrations WHERE key = ?`).get(migKey);
    const currentSettings = db.prepare(`SELECT contact_phone FROM store_settings WHERE id = 1`).get() as
      | { contact_phone?: string }
      | undefined;
    const stillHasOldPlaceholderPhone = Boolean(
      currentSettings?.contact_phone && currentSettings.contact_phone.includes('415')
    );
    if (!alreadyApplied && stillHasOldPlaceholderPhone) {
      db.prepare(
        `UPDATE store_settings
         SET contact_phone = '+92 315 5768121',
             whatsapp_number = '923155768121',
             whatsapp_cloud_enabled = 0,
             updated_at = datetime('now')
         WHERE id = 1`
      ).run();

      db.prepare(
        `UPDATE pages
         SET content_html = REPLACE(content_html, '+1 (415) 890-4420 (Mon–Sun, 8:00 AM – 8:00 PM PT)', '+92 315 5768121 (Available 7 Days a Week)'),
             updated_at = datetime('now')
         WHERE content_html LIKE '%415%'`
      ).run();
      db.prepare(
        `UPDATE pages
         SET content_html = REPLACE(content_html, '+1 (415) 890-4420', '+92 315 5768121')
         WHERE content_html LIKE '%415%'`
      ).run();

      db.prepare(`UPDATE users SET phone = '+92 315 5768121' WHERE email = 'admin@originalmaal.com'`).run();

      db.prepare(`UPDATE payment_gateway_settings SET is_enabled = 1, sort_order = 1, updated_at = datetime('now') WHERE gateway_code = 'cod'`).run();
      db.prepare(`UPDATE payment_gateway_settings SET is_enabled = 1, sort_order = 2, updated_at = datetime('now') WHERE gateway_code = 'bank_transfer'`).run();
      db.prepare(`UPDATE payment_gateway_settings SET is_enabled = 0, sort_order = 3, updated_at = datetime('now') WHERE gateway_code = 'stripe'`).run();
      db.prepare(`UPDATE payment_gateway_settings SET is_enabled = 0, sort_order = 4, updated_at = datetime('now') WHERE gateway_code = 'paypal'`).run();
      db.prepare(`UPDATE payment_gateway_settings SET is_enabled = 0, sort_order = 5, updated_at = datetime('now') WHERE gateway_code = 'razorpay'`).run();

      db.prepare(`INSERT INTO _app_migrations (key) VALUES (?)`).run(migKey);
    }

    // Idempotent catalog migration: replace legacy watches/lamps/bags/apparel demo catalog
    // with the 6 authentic Original Maal tech & audio products (and sync to Supabase via outbox).
    const legacyProductFound = db
      .prepare(
        `SELECT 1 FROM products WHERE slug IN (
          'aethel-nv1-studio-anc-headphones',
          'chronos-titanium-hybrid-smartwatch',
          'solstice-cordless-brass-opal-lamp',
          'kinto-ceramic-borosilicate-pourover-set',
          'atelier-merino-wool-tailored-overshirt',
          'nomad-full-grain-leather-weekender',
          'botanical-recovery-serum-ceramide-duo'
        ) LIMIT 1`
      )
      .get();

    if (legacyProductFound) {
      const adminRow = db
        .prepare(`SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' LIMIT 1`)
        .get() as { id: string } | undefined;
      const contentRow = db
        .prepare(`SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'content_manager' LIMIT 1`)
        .get() as { id: string } | undefined;
      const customerRow = db
        .prepare(`SELECT id FROM users WHERE email = 'claire@example.com' LIMIT 1`)
        .get() as { id: string } | undefined;
      const ord1Row = db
        .prepare(`SELECT id FROM orders WHERE order_number = 'VM-20261029-4108' AND is_demo = 1 LIMIT 1`)
        .get() as { id: string } | undefined;
      const ord2Row = db
        .prepare(`SELECT id FROM orders WHERE order_number = 'VM-20261025-3912' AND is_demo = 1 LIMIT 1`)
        .get() as { id: string } | undefined;

      // Update store tagline, announcements, free shipping threshold & coupon minimums
      db.prepare(
        `UPDATE store_settings
         SET tagline = ?,
             announcement_bar_items = ?,
             updated_at = datetime('now')
         WHERE id = 1`
      ).run(STORE_TAGLINE, JSON.stringify(ANNOUNCEMENT_ITEMS));

      db.prepare(
        `UPDATE shipping_methods
         SET description = 'Tracked insured courier delivery (Free over $75)',
             base_fee = 6.0,
             free_shipping_threshold = 75.0
         WHERE code = 'standard'`
      ).run();

      db.prepare(
        `UPDATE coupons
         SET description = '15% off your first Original Maal order (min $25)',
             min_purchase_amount = 25
         WHERE code = 'WELCOME15'`
      ).run();
      db.prepare(
        `UPDATE coupons
         SET description = '$25 instant savings on Original Maal bundle orders of $100+',
             min_purchase_amount = 100
         WHERE code = 'ORIGINAL25'`
      ).run();

      // Update About & Policy pages to reflect Original Maal's genuine audio & charging catalog
      db.prepare(
        `UPDATE pages
         SET content_html = ?,
             seo_title = 'About Original Maal — 100% Genuine Audio & Charging Accessories',
             meta_description = 'Learn how Original Maal delivers 100% genuine AirPods, Bluetooth headphones, wireless speakers, original adapters, power banks, and braided cables.',
             updated_at = datetime('now')
         WHERE slug = 'about-us' AND is_demo = 1`
      ).run(
        `<h2>100% Genuine Tech Accessories — Zero Compromises</h2>
        <p><strong>Original Maal</strong> was founded with a straightforward promise: every pair of AirPods, wireless Bluetooth headphone, portable speaker, power bank, fast-charge wall adapter, and braided cable we ship is verified genuine and tested for performance.</p>
        <h3>Our Three Commitments</h3>
        <ul>
          <li><strong>Verified Original Hardware:</strong> Safe PD voltage regulation, true battery capacity, and crisp acoustic drivers—never cheap knockoffs that overheat your devices.</li>
          <li><strong>Fast Tracked Fulfillment:</strong> Same-day dispatch with Cash on Delivery (COD), Direct Bank Transfer, and live 7-stage courier tracking.</li>
          <li><strong>Direct WhatsApp Support:</strong> Message our product specialists anytime on WhatsApp (+92 315 5768121) for compatibility checks or instant ordering.</li>
        </ul>`
      );

      db.prepare(
        `UPDATE pages
         SET content_html = REPLACE(REPLACE(content_html, '$12.00 (Free over $150)', '$6.00 (Free over $75)'), 'size exchange', 'replacement'),
             updated_at = datetime('now')
         WHERE slug IN ('shipping-policy', 'return-and-refund-policy') AND is_demo = 1`
      ).run();

      // Unlink any real customer order_items pointing to legacy demo products, and clear demo order_items
      db.prepare(
        `UPDATE order_items
         SET product_id = NULL, variation_id = NULL
         WHERE product_id IN (SELECT id FROM products WHERE is_demo = 1)
           AND order_id NOT IN (SELECT id FROM orders WHERE is_demo = 1)`
      ).run();
      db.prepare(`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE is_demo = 1)`).run();

      // Delete legacy demo catalog & CMS records in strict child-first order so every outbox trigger fires
      db.prepare(
        `DELETE FROM inventory_transactions
         WHERE inventory_id IN (
           SELECT id FROM inventory WHERE product_id IN (SELECT id FROM products WHERE is_demo = 1)
         )`
      ).run();
      db.prepare(`DELETE FROM inventory WHERE product_id IN (SELECT id FROM products WHERE is_demo = 1)`).run();
      db.prepare(`DELETE FROM product_reviews WHERE product_id IN (SELECT id FROM products WHERE is_demo = 1)`).run();
      db.prepare(`DELETE FROM product_images WHERE product_id IN (SELECT id FROM products WHERE is_demo = 1)`).run();
      db.prepare(`DELETE FROM product_variations WHERE product_id IN (SELECT id FROM products WHERE is_demo = 1)`).run();
      db.prepare(`DELETE FROM products WHERE is_demo = 1`).run();
      db.prepare(`DELETE FROM product_categories WHERE is_demo = 1`).run();
      db.prepare(`DELETE FROM product_tags`).run();
      db.prepare(`DELETE FROM product_attributes`).run();

      db.prepare(`DELETE FROM posts WHERE is_demo = 1`).run();
      db.prepare(`DELETE FROM post_categories WHERE slug IN ('industrial-design', 'acoustics-tech', 'living-rituals')`).run();
      db.prepare(`DELETE FROM post_tags`).run();
      db.prepare(`DELETE FROM media_library WHERE storage_path = 'seed:asset'`).run();
      db.prepare(`DELETE FROM notifications WHERE type = 'low_stock'`).run();

      // Seed the 6 requested Original Maal products, categories, reviews, journal & media
      seedOriginalMaalTechCatalog({
        adminId: adminRow?.id || null,
        contentId: contentRow?.id || adminRow?.id || null,
        customerId: customerRow?.id || null,
        ord1Id: ord1Row?.id || null,
        ord2Id: ord2Row?.id || null,
      });
    }

    // Ensure the merchant's Toocki Original Fast-Charge Power Adapter (price 3000) is present
    // in existing databases and synced to Supabase PostgreSQL via outbox triggers.
    const staffAdmin = db
      .prepare(`SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' LIMIT 1`)
      .get() as { id: string } | undefined;
    const staffEditor = db
      .prepare(`SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'content_manager' LIMIT 1`)
      .get() as { id: string } | undefined;
    ensureToockiAdapterProduct({
      adminId: staffAdmin?.id || null,
      contentId: staffEditor?.id || staffAdmin?.id || null,
    });
  });

  tx();
}

export function seedInitialDatabase(): void {
  const existingRoles = db.prepare(`SELECT COUNT(*) AS count FROM roles`).get() as { count: number };
  if (existingRoles.count > 0) {
    rebrandExistingDatabaseToOriginalMaal();
    return;
  }

  const runSeed = db.transaction(() => {
    // 1. Seed 7 System Roles & Permissions
    const roleDefinitions: Array<{
      id: string;
      slug: string;
      name: string;
      description: string;
      grants: Record<string, [number, number, number, number]>;
    }> = [
      {
        id: newId(),
        slug: 'super_admin',
        name: 'Super Admin',
        description: 'Unrestricted administrative access across store, RBAC, gateways, and audit logs.',
        grants: Object.fromEntries(MODULES.map((m) => [m, [1, 1, 1, 1]])),
      },
      {
        id: newId(),
        slug: 'store_manager',
        name: 'Store Manager',
        description: 'Full operational control over catalog, inventory, orders, coupons, customers, and analytics.',
        grants: {
          catalog: [1, 1, 1, 1],
          inventory: [1, 1, 1, 0],
          orders: [1, 1, 1, 0],
          coupons: [1, 1, 1, 1],
          customers: [1, 1, 1, 0],
          cms: [1, 1, 1, 0],
          analytics: [1, 0, 0, 0],
          support: [1, 1, 1, 0],
          settings: [1, 0, 1, 0],
          roles: [1, 0, 0, 0],
        },
      },
      {
        id: newId(),
        slug: 'product_manager',
        name: 'Product Manager',
        description: 'Manages products, variations, categories, tags, media, and stock levels.',
        grants: {
          catalog: [1, 1, 1, 1],
          inventory: [1, 1, 1, 0],
          coupons: [1, 1, 1, 0],
          cms: [1, 0, 0, 0],
          analytics: [1, 0, 0, 0],
        },
      },
      {
        id: newId(),
        slug: 'order_manager',
        name: 'Order Manager',
        description: 'Processes orders, shipments, tracking updates, invoices, and customer refunds.',
        grants: {
          orders: [1, 1, 1, 0],
          inventory: [1, 0, 1, 0],
          customers: [1, 0, 1, 0],
          support: [1, 1, 1, 0],
        },
      },
      {
        id: newId(),
        slug: 'content_manager',
        name: 'Content Manager',
        description: 'Manages Tiptap blog posts, categories, website pages, media library, and SEO.',
        grants: {
          cms: [1, 1, 1, 1],
          catalog: [1, 0, 0, 0],
        },
      },
      {
        id: newId(),
        slug: 'customer_support',
        name: 'Customer Support',
        description: 'Handles support inbox tickets, customer inquiries, and order status lookups.',
        grants: {
          support: [1, 1, 1, 0],
          orders: [1, 0, 0, 0],
          customers: [1, 0, 1, 0],
        },
      },
      {
        id: newId(),
        slug: 'customer',
        name: 'Customer',
        description: 'Registered store customer with isolated access to own orders, tracking, and tickets.',
        grants: {},
      },
    ];

    const insertRole = db.prepare(
      `INSERT INTO roles (id, slug, name, description, is_system) VALUES (?, ?, ?, ?, 1)`
    );
    const insertPerm = db.prepare(
      `INSERT INTO permissions (id, role_id, module, can_view, can_create, can_edit, can_delete)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const roleMap: Record<string, string> = {};
    for (const r of roleDefinitions) {
      roleMap[r.slug] = r.id;
      insertRole.run(r.id, r.slug, r.name, r.description);
      for (const mod of MODULES) {
        const g = r.grants[mod] || [0, 0, 0, 0];
        insertPerm.run(newId(), r.id, mod, g[0], g[1], g[2], g[3]);
      }
    }

    // 2. Store Settings & Payment Gateways
    db.prepare(
      `INSERT INTO store_settings (
        id, store_name, tagline, business_email, contact_phone, whatsapp_number,
        whatsapp_cloud_enabled, store_address, currency_code, currency_symbol,
        timezone, tax_rate_percent, announcement_bar_items, social_links, email_templates, robots_txt
      ) VALUES (1, ?, ?, ?, ?, ?, 0, ?, 'USD', '$', 'America/Los_Angeles', 8.25, ?, ?, ?, ?)`
    ).run(
      'Original Maal',
      STORE_TAGLINE,
      'concierge@originalmaal.com',
      '+92 315 5768121',
      '923155768121',
      'Original Maal Flagship Fulfillment Hub',
      JSON.stringify(ANNOUNCEMENT_ITEMS),
      JSON.stringify({
        instagram: 'https://instagram.com/originalmaal',
        twitter: 'https://x.com/originalmaal',
        linkedin: 'https://linkedin.com/company/originalmaal',
        youtube: 'https://youtube.com/@originalmaal',
      }),
      JSON.stringify({
        order_confirmation: {
          subject: 'Order Confirmed — {{order_number}} | Original Maal',
          body: 'Hi {{customer_name}}, thank you for your order {{order_number}} totaling {{order_total}}. Track real-time fulfillment anytime in your Customer Portal.',
        },
        account_activation: {
          subject: 'Activate Your Original Maal Customer Account',
          body: 'Welcome {{customer_name}}! Your recent order created an Original Maal account. Complete your secure one-click password setup using your private activation link.',
        },
        shipment_dispatched: {
          subject: 'Your Order {{order_number}} Has Shipped!',
          body: 'Great news! Your package is on the move via {{carrier}} (Tracking: {{tracking_number}}).',
        },
      }),
      `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /account/\nDisallow: /checkout/\nSitemap: /sitemap.xml`
    );

    const gateways = [
      {
        code: 'cod',
        name: 'Cash on Delivery (COD)',
        desc: 'Pay in cash upon doorstep inspection and delivery.',
        enabled: 1,
        mode: 'live',
        merchantId: '',
        publicKey: '',
        envSecret: '',
        instructions: 'Please keep exact amount ready for our courier partner upon arrival.',
        sort: 1,
      },
      {
        code: 'bank_transfer',
        name: 'Direct Wire / Bank Transfer',
        desc: 'Settle via direct bank transfer using your order number as payment reference.',
        enabled: 1,
        mode: 'live',
        merchantId: 'ORIGINALMAAL-BANK',
        publicKey: '',
        envSecret: '',
        instructions:
          'Beneficiary: Original Maal | Include your Order Number in the transfer reference and share your receipt on WhatsApp (+92 315 5768121) for instant verification.',
        sort: 2,
      },
      {
        code: 'stripe',
        name: 'Credit / Debit Card (Stripe Hosted)',
        desc: 'Pay securely with Visa, Mastercard, American Express, or Apple Pay via tokenized Stripe Checkout.',
        enabled: 0,
        mode: 'test',
        merchantId: 'acct_originalmaal_flagship',
        publicKey: 'pk_test_originalmaal_configurable',
        envSecret: 'STRIPE_SECRET_KEY',
        instructions: 'Redirects to a tokenized hosted payment session. Raw card data never touches our servers.',
        sort: 3,
      },
      {
        code: 'paypal',
        name: 'PayPal Express Checkout',
        desc: 'Fast buyer-protected checkout using your PayPal balance or linked bank card.',
        enabled: 0,
        mode: 'test',
        merchantId: 'ORIGINALMAAL-PAYPAL-MERCHANT',
        publicKey: 'sb-originalmaal-paypal-client',
        envSecret: 'PAYPAL_CLIENT_SECRET',
        instructions: 'Authorize payment securely via PayPal Buyer Protection.',
        sort: 4,
      },
      {
        code: 'razorpay',
        name: 'Razorpay Global Cards & Wallets',
        desc: 'International cards, netbanking, and instant wallet checkout via Razorpay.',
        enabled: 0,
        mode: 'test',
        merchantId: 'rzp_merchant_originalmaal',
        publicKey: 'rzp_test_originalmaal_public',
        envSecret: 'RAZORPAY_KEY_SECRET',
        instructions: 'Tokenized checkout verified via server-side HMAC signature.',
        sort: 5,
      },
    ];

    const insertGateway = db.prepare(
      `INSERT INTO payment_gateway_settings
        (id, gateway_code, display_name, description, is_enabled, mode, merchant_id, public_key, env_secret_key_name, instructions, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const g of gateways) {
      insertGateway.run(
        newId(),
        g.code,
        g.name,
        g.desc,
        g.enabled,
        g.mode,
        g.merchantId,
        g.publicKey,
        g.envSecret,
        g.instructions,
        g.sort
      );
    }

    // 3. Shipping Methods
    const shipStandardId = newId();
    const shipExpressId = newId();
    const shipIntlId = newId();
    const insertShip = db.prepare(
      `INSERT INTO shipping_methods (id, name, code, description, base_fee, free_shipping_threshold, estimated_days_min, estimated_days_max, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    insertShip.run(
      shipStandardId,
      'Standard Insured Courier',
      'standard',
      'Tracked insured courier delivery (Free over $75)',
      6.0,
      75.0,
      2,
      4
    );
    insertShip.run(
      shipExpressId,
      'Priority Air Express',
      'express',
      'Expedited 1–2 business day air courier with signature confirmation',
      14.0,
      150.0,
      1,
      2
    );
    insertShip.run(
      shipIntlId,
      'International DHL Worldwide',
      'international',
      'Customs-cleared global priority air delivery',
      28.0,
      300.0,
      4,
      7
    );

    // 4. Demo Staff & Customer Accounts
    const adminId = newId();
    const managerId = newId();
    const contentId = newId();
    const supportId = newId();
    const customerId = newId();

    const insertUser = db.prepare(
      `INSERT INTO users (id, email, password_hash, phone, role_id, status, is_demo)
       VALUES (?, ?, ?, ?, ?, 'active', 1)`
    );
    const insertProfile = db.prepare(
      `INSERT INTO user_profiles (id, user_id, full_name, default_billing_address, default_shipping_address, internal_notes, total_spent, orders_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    insertUser.run(adminId, 'admin@originalmaal.com', hashPassword(STAFF_INITIAL_CREDENTIALS.superAdmin), '+92 315 5768121', roleMap.super_admin);
    insertProfile.run(newId(), adminId, 'Elena Vance (Super Admin)', '{}', '{}', 'Founding Administrator', 0, 0);

    insertUser.run(managerId, 'manager@originalmaal.com', hashPassword(STAFF_INITIAL_CREDENTIALS.storeManager), '+92 315 5768121', roleMap.store_manager);
    insertProfile.run(newId(), managerId, 'Marcus Sterling (Store Manager)', '{}', '{}', 'Operations Lead', 0, 0);

    insertUser.run(contentId, 'editor@originalmaal.com', hashPassword(STAFF_INITIAL_CREDENTIALS.contentManager), '+92 315 5768121', roleMap.content_manager);
    insertProfile.run(newId(), contentId, 'Nadia Lin (Editorial Lead)', '{}', '{}', 'CMS & SEO Lead', 0, 0);

    insertUser.run(supportId, 'support@originalmaal.com', hashPassword(STAFF_INITIAL_CREDENTIALS.customerSupport), '+92 315 5768121', roleMap.customer_support);
    insertProfile.run(newId(), supportId, 'Devon Brooks (Concierge)', '{}', '{}', 'Customer Experience', 0, 0);

    const sampleAddress = JSON.stringify({
      fullName: 'Claire Bennett',
      line1: '742 Evergreen Terrace, Apt 4B',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94107',
      country: 'United States',
    });
    insertUser.run(customerId, 'claire@example.com', hashPassword(STAFF_INITIAL_CREDENTIALS.sampleCustomer), '+1 415 555 0198', roleMap.customer);
    insertProfile.run(
      newId(),
      customerId,
      'Claire Bennett',
      sampleAddress,
      sampleAddress,
      'VIP repeat customer — prefers express courier.',
      157.72,
      2
    );

    // 5. Coupons
    const insertCoupon = db.prepare(
      `INSERT INTO coupons (
        id, code, description, discount_type, discount_value,
        min_purchase_amount, max_discount_amount, starts_at, expires_at,
        usage_limit, per_customer_limit, used_count, is_active, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
    );
    insertCoupon.run(
      newId(),
      'WELCOME15',
      '15% off your first Original Maal order (min $25)',
      'percentage',
      15,
      25,
      75,
      '2025-01-01T00:00:00Z',
      '2028-12-31T23:59:59Z',
      500,
      2,
      1
    );
    insertCoupon.run(
      newId(),
      'ORIGINAL25',
      '$25 instant savings on Original Maal bundle orders of $100+',
      'fixed',
      25,
      100,
      null,
      '2025-01-01T00:00:00Z',
      '2028-12-31T23:59:59Z',
      250,
      3,
      0
    );
    insertCoupon.run(
      newId(),
      'FREESHIP',
      'Complimentary insured shipping on any order total',
      'free_shipping',
      0,
      0,
      null,
      '2025-01-01T00:00:00Z',
      '2028-12-31T23:59:59Z',
      1000,
      5,
      0
    );

    // 6. Sample Live Demo Orders (items populated by seedOriginalMaalTechCatalog)
    const ord1 = newId();
    const ord2 = newId();
    const twoDaysAgo = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
    const sixDaysAgo = new Date(Date.now() - 6 * 86400 * 1000).toISOString();
    const threeDaysAhead = new Date(Date.now() + 3 * 86400 * 1000).toISOString();

    db.prepare(
      `INSERT INTO orders (
        id, order_number, user_id, customer_email, customer_phone, customer_name,
        status, payment_status, payment_method, subtotal, discount_total, coupon_code,
        shipping_method_id, shipping_method_name, shipping_fee, tax_amount, grand_total,
        currency, billing_address, shipping_address, customer_notes, internal_notes, source, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'shipped', 'pending', 'cod', 82.0, 12.3, 'WELCOME15', ?, 'Priority Air Express', 0.0, 5.75, 75.45, 'USD', ?, ?, ?, ?, 'web', 1, ?, ?)`
    ).run(
      ord1,
      'VM-20261029-4108',
      customerId,
      'claire@example.com',
      '+1 415 555 0198',
      'Claire Bennett',
      shipExpressId,
      sampleAddress,
      sampleAddress,
      'Please call on arrival for COD payment.',
      'Demo VIP order — Priority air courier dispatched.',
      twoDaysAgo,
      twoDaysAgo
    );

    const insertHist = db.prepare(
      `INSERT INTO order_status_history (id, order_id, status, note, is_customer_visible, changed_by, created_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    );
    insertHist.run(newId(), ord1, 'confirmed', 'Order placed via Cash on Delivery.', adminId, twoDaysAgo);
    insertHist.run(newId(), ord1, 'processing', 'Original serials verified at fulfillment hub.', adminId, twoDaysAgo);
    insertHist.run(newId(), ord1, 'packed', 'Quality inspected and sealed for transit.', adminId, twoDaysAgo);
    insertHist.run(newId(), ord1, 'shipped', 'Handed over to FedEx Priority Air (Tracking #FX-884920149US).', adminId, twoDaysAgo);

    db.prepare(
      `INSERT INTO payments (id, order_id, gateway_code, provider_transaction_id, amount, currency, status, mode, webhook_verified, created_at)
       VALUES (?, ?, 'cod', 'COD-OriginalMaal-4108', 75.45, 'USD', 'pending', 'live', 1, ?)`
    ).run(newId(), ord1, twoDaysAgo);

    const ship1 = newId();
    db.prepare(
      `INSERT INTO shipments (id, order_id, shipping_provider, tracking_number, tracking_url, dispatched_at, estimated_delivery_date, status)
       VALUES (?, ?, 'FedEx Priority Air', 'FX-884920149US', 'https://www.fedex.com/fedextrack/?trknbr=FX-884920149US', ?, ?, 'in_transit')`
    ).run(ship1, ord1, twoDaysAgo, threeDaysAhead);

    db.prepare(
      `INSERT INTO tracking_events (id, shipment_id, order_id, status_label, location, description, event_timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(newId(), ship1, ord1, 'Departed Regional Sort Hub', 'Oakland, CA', 'Package scanned onto priority air shuttle.', twoDaysAgo);

    db.prepare(
      `INSERT INTO orders (
        id, order_number, user_id, customer_email, customer_phone, customer_name,
        status, payment_status, payment_method, subtotal, discount_total, coupon_code,
        shipping_method_id, shipping_method_name, shipping_fee, tax_amount, grand_total,
        currency, billing_address, shipping_address, customer_notes, internal_notes, source, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'delivered', 'paid', 'bank_transfer', 76.0, 0, NULL, ?, 'Standard Insured Courier', 0, 6.27, 82.27, 'USD', ?, ?, '', 'Delivered on schedule', 'web', 1, ?, ?)`
    ).run(
      ord2,
      'VM-20261025-3912',
      customerId,
      'claire@example.com',
      '+1 415 555 0198',
      'Claire Bennett',
      shipStandardId,
      sampleAddress,
      sampleAddress,
      sixDaysAgo,
      twoDaysAgo
    );
    insertHist.run(newId(), ord2, 'confirmed', 'Direct Bank Transfer receipt verified.', adminId, sixDaysAgo);
    insertHist.run(newId(), ord2, 'delivered', 'Delivered and signed at front desk.', adminId, twoDaysAgo);
    db.prepare(
      `INSERT INTO payments (id, order_id, gateway_code, provider_transaction_id, amount, currency, status, mode, webhook_verified, created_at)
       VALUES (?, ?, 'bank_transfer', 'BANK-OriginalMaal-3912', 82.27, 'USD', 'captured', 'live', 1, ?)`
    ).run(newId(), ord2, sixDaysAgo);

    // 7. Seed 6 Authentic Original Maal Tech Products, Categories, Reviews, CMS Journal & Media
    seedOriginalMaalTechCatalog({
      adminId,
      contentId,
      customerId,
      ord1Id: ord1,
      ord2Id: ord2,
    });

    // 8. Seed 7 Static CMS Pages
    const insertPage = db.prepare(
      `INSERT INTO pages (id, title, slug, content_html, featured_image_url, template, status, seo_title, meta_description, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 'published', ?, ?, 1)`
    );

    insertPage.run(
      newId(),
      'About Us',
      'about-us',
      `<h2>100% Genuine Tech Accessories — Zero Compromises</h2>
      <p><strong>Original Maal</strong> was founded with a straightforward promise: every pair of AirPods, wireless Bluetooth headphone, portable speaker, power bank, fast-charge wall adapter, and braided cable we ship is verified genuine and tested for performance.</p>
      <h3>Our Three Commitments</h3>
      <ul>
        <li><strong>Verified Original Hardware:</strong> Safe PD voltage regulation, true battery capacity, and crisp acoustic drivers—never cheap knockoffs that overheat your devices.</li>
        <li><strong>Fast Tracked Fulfillment:</strong> Same-day dispatch with Cash on Delivery (COD), Direct Bank Transfer, and live 7-stage courier tracking.</li>
        <li><strong>Direct WhatsApp Support:</strong> Message our product specialists anytime on WhatsApp (+92 315 5768121) for compatibility checks or instant ordering.</li>
      </ul>`,
      IMG.workspace,
      'default',
      'About Original Maal — 100% Genuine Audio & Charging Accessories',
      'Learn how Original Maal delivers 100% genuine AirPods, Bluetooth headphones, wireless speakers, original adapters, power banks, and braided cables.'
    );

    insertPage.run(
      newId(),
      'Contact Us',
      'contact-us',
      `<h2>Speak With Our Support Team</h2>
      <p>Our product specialists respond to all compatibility, order, and wholesale inquiries promptly 7 days a week.</p>
      <ul>
        <li><strong>Support Email:</strong> concierge@originalmaal.com</li>
        <li><strong>Direct Phone &amp; WhatsApp:</strong> +92 315 5768121 (Available 7 Days a Week)</li>
      </ul>`,
      '',
      'contact',
      'Contact Original Maal — WhatsApp & Customer Support',
      'Reach Original Maal via phone (+92 315 5768121), WhatsApp, or direct support ticket.'
    );

    insertPage.run(
      newId(),
      'Shipping Policy',
      'shipping-policy',
      `<h2>Fast, Insured &amp; Tracked Delivery</h2>
      <p>Orders placed before 3:00 PM dispatch the same business day with protective sealed packaging.</p>
      <table>
        <thead><tr><th>Service Tier</th><th>Estimated Transit</th><th>Rate</th></tr></thead>
        <tbody>
          <tr><td>Standard Insured Courier</td><td>2–4 Business Days</td><td>$6.00 (Free over $75)</td></tr>
          <tr><td>Priority Air Express</td><td>1–2 Business Days</td><td>$14.00 (Free over $150)</td></tr>
          <tr><td>International DHL Worldwide</td><td>4–7 Business Days</td><td>$28.00 (Free over $300)</td></tr>
        </tbody>
      </table>`,
      '',
      'policy',
      'Shipping Policy & Delivery Timeframes | Original Maal',
      'Same-day dispatch and insured courier shipping rates at Original Maal.'
    );

    insertPage.run(
      newId(),
      'Return and Refund Policy',
      'return-and-refund-policy',
      `<h2>30-Day Replacement &amp; Hassle-Free Returns</h2>
      <p>We stand behind every original accessory we ship. If an item arrives damaged or isn’t compatible with your setup, initiate a return or replacement within 30 days of delivery through your Customer Portal or WhatsApp.</p>
      <ul>
        <li>Items must be in original undamaged condition with box and accessories.</li>
        <li>Approved refunds and replacements are processed within 3–5 business days of inspection.</li>
        <li>All original adapters, power banks, speakers, headphones, and AirPods include hardware warranty coverage.</li>
      </ul>`,
      '',
      'policy',
      'Return & Refund Policy | Original Maal',
      '30-day hassle-free returns and hardware replacement warranty at Original Maal.'
    );

    insertPage.run(
      newId(),
      'Privacy Policy',
      'privacy-policy',
      `<h2>Privacy &amp; Data Protection</h2>
      <p>Original Maal respects your digital privacy. We collect only the contact, shipping, and order records strictly necessary to fulfill purchases and support your account.</p>
      <ul>
        <li><strong>Safe Checkout:</strong> Choose Cash on Delivery (COD) or Direct Bank Transfer with complete peace of mind.</li>
        <li><strong>Account Isolation:</strong> Strict backend authorization ensures only you can view your orders, invoices, and support tickets.</li>
      </ul>`,
      '',
      'policy',
      'Privacy Policy | Original Maal',
      'How Original Maal safeguards customer data and order privacy.'
    );

    insertPage.run(
      newId(),
      'Terms and Conditions',
      'terms-and-conditions',
      `<h2>Terms of Service</h2>
      <p>By accessing or placing an order on Original Maal, you agree to accurate billing/shipping representation, applicable taxes, and our published fulfillment and warranty terms.</p>
      <p>All product photography, descriptions, and editorial articles remain the intellectual property of Original Maal.</p>`,
      '',
      'policy',
      'Terms and Conditions | Original Maal',
      'Terms of use, order acceptance, and warranty policies for Original Maal.'
    );

    insertPage.run(
      newId(),
      'Frequently Asked Questions',
      'faq',
      `<h2>Frequently Asked Questions</h2>
      <h3>Are all AirPods, adapters, cables, and power banks 100% original?</h3>
      <p>Yes! Every item at Original Maal is verified genuine hardware tested for safe fast-charging protocols and clean audio performance.</p>
      <h3>Do I need to create an account before checking out?</h3>
      <p>No! Check out as a guest with Cash on Delivery or Bank Transfer in seconds. We also send a one-click Customer Portal link so you can track your delivery anytime.</p>
      <h3>Can I inquire or order directly over WhatsApp?</h3>
      <p>Yes—tap the WhatsApp button on any product page or message us directly at <strong>+92 315 5768121</strong>.</p>`,
      '',
      'faq',
      'Frequently Asked Questions | Original Maal',
      'Answers to common questions on product authenticity, Cash on Delivery, WhatsApp ordering, and warranty.'
    );

    // 9. Sample Customer Support Ticket & Customer Notification
    const tktId = newId();
    db.prepare(
      `INSERT INTO customer_tickets (id, ticket_number, user_id, customer_email, customer_name, order_id, order_number, category, subject, status, priority, created_at)
       VALUES (?, 'TKT-48210', ?, 'claire@example.com', 'Claire Bennett', ?, 'VM-20261029-4108', 'shipping', 'Courier call request before delivery', 'in_progress', 'normal', ?)`
    ).run(tktId, customerId, ord1, twoDaysAgo);

    db.prepare(
      `INSERT INTO ticket_messages (id, ticket_id, sender_user_id, sender_role, sender_name, message, attachments_json, created_at)
       VALUES (?, ?, ?, 'customer', 'Claire Bennett', 'Hi team! Could the rider call my number 10 minutes before arriving with VM-20261029-4108?', '[]', ?)`
    ).run(newId(), tktId, customerId, twoDaysAgo);

    db.prepare(
      `INSERT INTO ticket_messages (id, ticket_id, sender_user_id, sender_role, sender_name, message, attachments_json, created_at)
       VALUES (?, ?, ?, 'admin', 'Devon Brooks (Concierge)', 'Hi Claire! We have noted your call-on-arrival instruction on tracking #FX-884920149US.', '[]', ?)`
    ).run(newId(), tktId, supportId, twoDaysAgo);

    db.prepare(
      `INSERT INTO notifications (id, recipient_user_id, audience, type, title, body, link_url, channels_dispatched, is_read)
       VALUES (?, ?, 'customer', 'shipment_dispatched', 'Order VM-20261029-4108 Shipped', 'Your Original AirPods & Bluetooth Headphones order is in transit (FX-884920149US).', '/account/orders/VM-20261029-4108', '{"in_app":"delivered","email":"logged_template_ready"}', 0)`
    ).run(newId(), customerId);
  });

  runSeed();
}
