import { CatalogSize, ExpenseCategory, FulfillmentStatus, PaymentMethod, SizeCategory } from '../types/foliar';

export const KAMPALA_FREE_DELIVERY_THRESHOLD = 500_000;
export const DEFAULT_KAMPALA_DELIVERY_FEE = 10_000;
export const MAX_STANDARD_HEIGHT_CM = 180;

export const SIZE_CATEGORIES: SizeCategory[] = [
  'Portrait / Landscape',
  'Square',
  'Large',
  'Extra-Wide',
  'Large Portrait + Square',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'MTN MoMo',
  'Airtel Money',
  'Cash',
  'Bank Transfer',
];

export const FULFILLMENT_STATUSES: FulfillmentStatus[] = [
  'Pending',
  'In Production',
  'Ready',
  'Delivered',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Wood & Frames',
  'Canvas & Ink',
  'Delivery / Boda',
  'Packaging & Hardware',
  'Marketing',
  'Rent & Utilities',
  'Other',
];

export const KAMPALA_DELIVERY_PRESETS = [10_000, 15_000, 20_000, 25_000, 30_000];

export const CATALOG_SIZES: CatalogSize[] = [
  // Portrait or Landscape (12 sizes)
  { id: 'pl-30x40', widthCm: 30, heightCm: 40, label: '30cm × 40cm', category: 'Portrait / Landscape', price: 40_000 },
  { id: 'pl-40x60', widthCm: 40, heightCm: 60, label: '40cm × 60cm', category: 'Portrait / Landscape', price: 65_000 },
  { id: 'pl-50x70', widthCm: 50, heightCm: 70, label: '50cm × 70cm', category: 'Portrait / Landscape', price: 82_000 },
  { id: 'pl-60x75', widthCm: 60, heightCm: 75, label: '60cm × 75cm', category: 'Portrait / Landscape', price: 92_000 },
  { id: 'pl-60x80', widthCm: 60, heightCm: 80, label: '60cm × 80cm', category: 'Portrait / Landscape', price: 100_000 },
  { id: 'pl-60x90', widthCm: 60, heightCm: 90, label: '60cm × 90cm', category: 'Portrait / Landscape', price: 120_000 },
  { id: 'pl-60x120', widthCm: 60, heightCm: 120, label: '60cm × 120cm', category: 'Portrait / Landscape', price: 150_000 },
  { id: 'pl-70x100', widthCm: 70, heightCm: 100, label: '70cm × 100cm', category: 'Portrait / Landscape', price: 150_000 },
  { id: 'pl-80x100', widthCm: 80, heightCm: 100, label: '80cm × 100cm', category: 'Portrait / Landscape', price: 180_000 },
  { id: 'pl-80x120', widthCm: 80, heightCm: 120, label: '80cm × 120cm', category: 'Portrait / Landscape', price: 220_000 },
  { id: 'pl-90x120', widthCm: 90, heightCm: 120, label: '90cm × 120cm', category: 'Portrait / Landscape', price: 240_000 },
  { id: 'pl-100x120', widthCm: 100, heightCm: 120, label: '100cm × 120cm', category: 'Portrait / Landscape', price: 260_000 },

  // Square Sizes (7 sizes)
  { id: 'sq-30x30', widthCm: 30, heightCm: 30, label: '30cm × 30cm', category: 'Square', price: 35_000, orientationLocked: 'Square' },
  { id: 'sq-40x40', widthCm: 40, heightCm: 40, label: '40cm × 40cm', category: 'Square', price: 60_000, orientationLocked: 'Square' },
  { id: 'sq-50x50', widthCm: 50, heightCm: 50, label: '50cm × 50cm', category: 'Square', price: 70_000, orientationLocked: 'Square' },
  { id: 'sq-60x60', widthCm: 60, heightCm: 60, label: '60cm × 60cm', category: 'Square', price: 85_000, orientationLocked: 'Square' },
  { id: 'sq-80x80', widthCm: 80, heightCm: 80, label: '80cm × 80cm', category: 'Square', price: 180_000, orientationLocked: 'Square' },
  { id: 'sq-100x100', widthCm: 100, heightCm: 100, label: '100cm × 100cm', category: 'Square', price: 250_000, orientationLocked: 'Square' },
  { id: 'sq-120x120', widthCm: 120, heightCm: 120, label: '120cm × 120cm', category: 'Square', price: 300_000, orientationLocked: 'Square' },

  // Large Sizes (6 sizes)
  { id: 'lg-150x100', widthCm: 150, heightCm: 100, label: '150cm × 100cm', category: 'Large', price: 700_000, orientationLocked: 'Landscape' },
  { id: 'lg-180x110', widthCm: 180, heightCm: 110, label: '180cm × 110cm', category: 'Large', price: 900_000, orientationLocked: 'Landscape' },
  { id: 'lg-180x120', widthCm: 180, heightCm: 120, label: '180cm × 120cm', category: 'Large', price: 1_000_000, orientationLocked: 'Landscape' },
  { id: 'lg-200x120', widthCm: 200, heightCm: 120, label: '200cm × 120cm', category: 'Large', price: 1_100_000, orientationLocked: 'Landscape' },
  { id: 'lg-180x150', widthCm: 180, heightCm: 150, label: '180cm × 150cm', category: 'Large', price: 1_200_000, orientationLocked: 'Landscape' },
  { id: 'lg-200x150', widthCm: 200, heightCm: 150, label: '200cm × 150cm', category: 'Large', price: 1_300_000, orientationLocked: 'Landscape' },

  // Extra-Wide Sizes (6 sizes)
  { id: 'xw-240x120', widthCm: 240, heightCm: 120, label: '240cm × 120cm', category: 'Extra-Wide', price: 1_300_000, orientationLocked: 'Landscape' },
  { id: 'xw-240x150', widthCm: 240, heightCm: 150, label: '240cm × 150cm', category: 'Extra-Wide', price: 1_500_000, orientationLocked: 'Landscape' },
  { id: 'xw-300x120', widthCm: 300, heightCm: 120, label: '300cm × 120cm', category: 'Extra-Wide', price: 1_500_000, orientationLocked: 'Landscape' },
  { id: 'xw-240x180', widthCm: 240, heightCm: 180, label: '240cm × 180cm', category: 'Extra-Wide', price: 1_700_000, orientationLocked: 'Landscape' },
  { id: 'xw-300x150', widthCm: 300, heightCm: 150, label: '300cm × 150cm', category: 'Extra-Wide', price: 1_800_000, orientationLocked: 'Landscape' },
  { id: 'xw-300x180', widthCm: 300, heightCm: 180, label: '300cm × 180cm', category: 'Extra-Wide', price: 2_000_000, orientationLocked: 'Landscape' },

  // Large Portrait + Square (5 sizes)
  { id: 'lp-100x150', widthCm: 100, heightCm: 150, label: '100cm × 150cm', category: 'Large Portrait + Square', price: 700_000, orientationLocked: 'Portrait' },
  { id: 'lp-110x180', widthCm: 110, heightCm: 180, label: '110cm × 180cm', category: 'Large Portrait + Square', price: 900_000, orientationLocked: 'Portrait' },
  { id: 'lp-120x180', widthCm: 120, heightCm: 180, label: '120cm × 180cm', category: 'Large Portrait + Square', price: 1_000_000, orientationLocked: 'Portrait' },
  { id: 'lp-150x150', widthCm: 150, heightCm: 150, label: '150cm × 150cm', category: 'Large Portrait + Square', price: 1_000_000, orientationLocked: 'Square' },
  { id: 'lp-180x180', widthCm: 180, heightCm: 180, label: '180cm × 180cm', category: 'Large Portrait + Square', price: 1_400_000, orientationLocked: 'Square' },
];
