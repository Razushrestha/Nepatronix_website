export const SHOP_BRAND = {
  crimson: '#C1121F',
  crimsonHover: '#A30F19',
  ink: '#020617',
  navy: '#0a3d62',
  paper: '#FFFFFF',
  muted: '#64748b',
} as const

export const SHOP_CATEGORIES = [
  { value: 'boards', label: 'Boards' },
  { value: 'sensors', label: 'Sensors' },
  { value: 'modules', label: 'Modules' },
  { value: 'motors', label: 'Motors & drivers' },
  { value: 'kits', label: 'Kits' },
  { value: 'tools', label: 'Tools' },
  { value: 'cables', label: 'Cables & connectors' },
  { value: 'other', label: 'Other' },
] as const

export type ShopCategory = (typeof SHOP_CATEGORIES)[number]['value']

export const SHOP_PRODUCT_STATUSES = [
  { value: 'draft', label: 'Draft', color: 'slate' },
  { value: 'published', label: 'Published', color: 'green' },
  { value: 'archived', label: 'Archived', color: 'red' },
] as const

export const SHOP_ORDER_STATUSES = [
  { value: 'pending_payment', label: 'Pending payment', color: 'yellow' },
  { value: 'paid', label: 'Paid', color: 'green' },
  { value: 'packed', label: 'Packed', color: 'blue' },
  { value: 'picked_up', label: 'Dispatched / Out for delivery', color: 'purple' },
  { value: 'delivered', label: 'Delivered', color: 'green' },
  { value: 'cancelled', label: 'Cancelled', color: 'red' },
] as const

export const CSV_TEMPLATE_HEADERS = [
  'sku',
  'name',
  'category',
  'price_npr',
  'stock',
  'status',
  'short_description',
  'image_url_front',
  'image_url_back',
  'datasheet_url',
] as const

export function formatNpr(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0
  return `NPR ${n.toLocaleString('en-IN', { maximumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`
}

/** Turn a SKU into a readable product name when the name field is still empty. */
export function humanizeSku(sku: string): string {
  const known: Record<string, string> = {
    'NPX-ARD-UNO': 'Arduino Uno R3',
    'NPX-ARD-NANO': 'Arduino Nano',
    'NPX-ESP32': 'ESP32 DevKit',
    'NPX-DHT11': 'DHT11 Temperature & Humidity Sensor',
    'NPX-ULT-HCSR04': 'HC-SR04 Ultrasonic Sensor',
    'NPX-SERVO-SG90': 'SG90 Micro Servo',
    'NPX-KIT-IOT': 'IoT Starter Kit',
    'NPX-BB-830': '830-point Breadboard',
    'NPX-JMP-M2M': 'Jumper Wire Pack (M-M)',
  }
  const key = String(sku || '').trim().toUpperCase()
  if (known[key]) return known[key]
  return key
    .replace(/^NPX-?/i, '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ')
    .trim()
}

export function slugifyShop(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function makeOrderId(): string {
  const d = new Date()
  const y = String(d.getFullYear()).slice(-2)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `NPX-${y}${m}${day}-${rand}`
}
