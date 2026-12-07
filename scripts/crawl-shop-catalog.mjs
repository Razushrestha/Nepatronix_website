/**
 * Import data/components_price_stock_v5.csv, crawl Wikimedia/Wikipedia
 * for images + extra description, merge specs, upsert ShopProduct docs.
 *
 * Usage: npm run seed:shop:catalog
 */

import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync } from 'fs'
import { resolve, extname } from 'path'
import mongoose from 'mongoose'

const envPath = resolve(process.cwd(), '.env.local')
if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, 'utf-8')
  const envVars = Object.fromEntries(
    envContent
      .split('\n')
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => {
        const [key, ...rest] = line.split('=')
        return [key.trim(), rest.join('=').trim().replace(/^"|"$/g, '')]
      })
  )
  Object.assign(process.env, envVars)
}

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nepatronix'
const UA = 'NepatronixShopCatalog/1.0 (https://nepatronix.org; info@nepatronix.org)'
const IMG_DIR = resolve(process.cwd(), 'public/shop')
mkdirSync(IMG_DIR, { recursive: true })

const CSV_PATH = resolve(process.cwd(), 'data/components_price_stock_v5.csv')

function slugify(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

function skuFrom(sn, name) {
  const base = slugify(name).replace(/-/g, '').toUpperCase().slice(0, 12)
  return `NPX-${String(sn).padStart(3, '0')}-${base}`
}

function categoryOf(name, desc) {
  const t = `${name} ${desc}`.toLowerCase()
  if (/arduino|esp32/.test(t)) return 'boards'
  if (/ultrasonic|rain|moisture|ir sensor|pir|dht|mq|ldr|sensor/.test(t)) return 'sensors'
  if (/relay|display|i2c|traffic|buzzer|switch/.test(t)) return 'modules'
  if (/motor|servo|l298|driver/.test(t)) return 'motors'
  if (/jumper|cable|adapter|battery|lipo|holder/.test(t)) return 'cables'
  if (/iron|solder|glue|screw|breadboard|matrix|wire roll/.test(t)) return 'tools'
  if (/led|capacitor|transistor/.test(t)) return 'other'
  return 'other'
}

const SPECS = {
  'Arduino Uno (IC)': [
    'Microcontroller: ATmega328P',
    'Operating voltage: 5V',
    'Input voltage: 7–12V recommended',
    'Digital I/O: 14 (6 PWM)',
    'Analog inputs: 6',
    'Clock: 16 MHz',
    'USB: Type-B programming port',
  ],
  'Arduino Cable': ['Connector: USB-A to USB-B', 'Use: Program / power Arduino Uno', 'Length: typically 30–50 cm'],
  ESP32: [
    'SoC: ESP32 (Xtensa dual-core)',
    'Wireless: Wi-Fi 802.11 b/g/n + Bluetooth',
    'Logic: 3.3V',
    'USB: UART programming (usually Type-C or Micro-USB)',
  ],
  'Soldering iron (60Watt)': ['Power: 60W', 'Supply: 220–240V AC', 'Use: Through-hole soldering'],
  'Matrix Board (Small)': ['Type: Perforated protoboard', 'Pitch: 2.54 mm'],
  'Soldering wire': ['Type: Rosin-core solder', 'Typical diameter: 0.8–1.0 mm'],
  'Transistor (BC547)': ['Type: NPN BJT', 'Package: TO-92', 'Vceo: 45V', 'Ic max: 100 mA'],
  'Relay 2 way': ['Channels: 2', 'Coil: 5V DC', 'Contacts: typically 10A @ 250VAC'],
  'Relay 4 way': ['Channels: 4', 'Coil: 5V DC', 'Opto-isolated control inputs'],
  'Relay 1 way': ['Channels: 1', 'Coil: 5V DC', 'Arduino-compatible module'],
  'Buzzer 5v DC': ['Type: Active buzzer', 'Voltage: 5V DC'],
  'BO Motor': ['Type: Battery-operated geared DC motor', 'Typical voltage: 3–6V'],
  'Ultrasonic Sensor': ['Model: HC-SR04', 'Range: 2–400 cm', 'Voltage: 5V', 'Trigger/Echo digital pins'],
  'Rain sensor': ['Type: Rain detection module', 'Output: Analog + digital', 'Voltage: 3.3–5V'],
  'Moisture sensor': ['Type: Soil moisture probe + comparator', 'Output: Analog + digital', 'Voltage: 3.3–5V'],
  'Traffic light module': ['LEDs: Red, yellow, green', 'Voltage: 5V'],
  'IR sensor': ['Type: IR obstacle avoidance', 'Output: Digital', 'Voltage: 3.3–5V'],
  'Jumper wire M-M': ['Type: Male–male Dupont', 'Pitch: 2.54 mm'],
  'Jumper wire M-F': ['Type: Male–female Dupont', 'Pitch: 2.54 mm'],
  'Jumper wire F-F': ['Type: Female–female Dupont', 'Pitch: 2.54 mm'],
  'White led': ['Size: 5 mm', 'Colour: White', 'Vf: ~3.0–3.2V', 'Use with series resistor'],
  'Green led': ['Size: 5 mm', 'Colour: Green', 'Vf: ~2.0–2.2V'],
  'Red led': ['Size: 5 mm', 'Colour: Red', 'Vf: ~1.8–2.2V'],
  'RGB led': ['Size: 5 mm', 'Type: RGB (common cathode/anode varies)'],
  'Breadboard small': ['Type: Solderless breadboard', 'Tie-points: ~400'],
  'Capacitor mix set': ['Type: Assorted ceramic/electrolytic kit'],
  'Power adapter 5v/1amp': ['Output: 5V DC 1A', 'Use: Arduino / module supply'],
  'I2C 16*2 display': ['Display: 16×2 LCD', 'Interface: I2C backpack (PCF8574)', 'Voltage: 5V', 'Address: typically 0x27 / 0x3F'],
  'Screw driver set': ['Type: Mini precision screwdriver set'],
  'PIR sensor': ['Model: HC-SR501', 'Detection: Passive infrared motion', 'Voltage: 4.5–20V (module 5V typical)', 'Range: ~3–7 m'],
  'Glue Gun (big) 80W': ['Power: 80W', 'Type: Hot-melt glue gun'],
  'Glue stick (big)': ['Type: Large-diameter hot glue stick'],
  'DHT Sensor': ['Model: DHT11', 'Measures: Temperature + humidity', 'Voltage: 3.3–5V', 'Temp range: 0–50°C', 'Humidity: 20–90% RH'],
  'MQ2 sensor': ['Gas: LPG, smoke, methane, hydrogen', 'Voltage: 5V', 'Output: Analog + digital'],
  'MQ3 sensor': ['Gas: Alcohol vapour', 'Voltage: 5V', 'Output: Analog + digital'],
  'On/OFF switch': ['Type: Toggle / rocker on-off'],
  'DPDT switch': ['Poles: Double pole double throw'],
  'Servo motor plastic gear': ['Type: SG90-class micro servo', 'Voltage: 4.8–6V', 'Gear: Plastic', 'Control: PWM'],
  'LDR sensor': ['Type: Light-dependent resistor / LDR module', 'Output: Analog (and digital on modules)'],
  'L298 motor driver': ['IC: L298N dual H-bridge', 'Channels: 2 DC motors or 1 stepper', 'Motor voltage: up to ~12–35V (board dependent)', 'Logic: 5V'],
  'Battery holder 2cell series': ['Cells: 2 in series', 'Typical: AA'],
  'Battery holder 3 cell series': ['Cells: 3 in series', 'Typical: AA'],
  'Lipo chargeable battery': ['Chemistry: LiPo rechargeable', 'Handle with a matching charger only'],
  'Lipo charger 4 cell': ['Type: 4-cell LiPo charger', 'Use: Charge matching LiPo packs only'],
}

const SEARCH = {
  'Arduino Uno (IC)': { wiki: 'Arduino Uno', commons: 'Arduino Uno R3 board' },
  'Arduino Cable': { wiki: 'USB', commons: 'USB Type-A to Type-B cable', alts: ['USB printer cable'] },
  ESP32: { wiki: 'ESP32', commons: 'ESP32 DevKitC', alts: ['ESP32 development board'] },
  'Soldering iron (60Watt)': { wiki: 'Soldering iron', commons: 'soldering iron', alts: ['Weller soldering iron'] },
  'Matrix Board (Small)': { wiki: 'Perfboard', commons: 'perfboard', alts: ['stripboard', 'veroboard'] },
  'Soldering wire': { wiki: 'Solder', commons: 'solder spool', alts: ['rosin core solder wire'] },
  'Transistor (BC547)': { wiki: 'Bipolar junction transistor', commons: 'TO-92 transistor', alts: ['BC547'] },
  'Relay 2 way': { wiki: 'Relay', commons: 'two channel relay module', alts: ['relay module Arduino', 'Songle relay'] },
  'Relay 4 way': { wiki: 'Relay', commons: 'four channel relay module', alts: ['4-channel relay'] },
  'Relay 1 way': { wiki: 'Relay', commons: 'single channel relay module', alts: ['5V relay module'] },
  'Buzzer 5v DC': { wiki: 'Buzzer', commons: 'piezo buzzer', alts: ['electronic buzzer'] },
  'BO Motor': { wiki: 'Geared motor', commons: 'TT motor', alts: ['DC gear motor', 'hobby DC motor'] },
  'Ultrasonic Sensor': { wiki: 'Ultrasonic transducer', commons: 'HC-SR04', alts: ['ultrasonic distance sensor'] },
  'Rain sensor': { wiki: 'Rain sensor', commons: 'rain sensor module', alts: ['rain drop sensor'] },
  'Moisture sensor': { wiki: 'Soil moisture sensor', commons: 'soil moisture sensor', alts: ['hygrometer probe'] },
  'Traffic light module': { wiki: 'Traffic light', commons: 'LED traffic light', alts: ['miniature traffic light'] },
  'IR sensor': { wiki: 'Infrared sensor', commons: 'IR proximity sensor', alts: ['obstacle avoidance sensor'] },
  'Jumper wire M-M': { wiki: 'Jump wire', commons: 'jumper wires', alts: ['Dupont wires breadboard'] },
  'Jumper wire M-F': { wiki: 'Jump wire', commons: 'jumper cable breadboard', alts: ['Dupont connector wires'] },
  'Jumper wire F-F': { wiki: 'Jump wire', commons: 'ribbon jumper wires', alts: ['female jumper wire'] },
  'White led': { wiki: 'Light-emitting diode', commons: '5mm white LED', alts: ['white LED diode'] },
  'Green led': { wiki: 'Light-emitting diode', commons: 'green LED 5mm', alts: ['green light emitting diode'] },
  'Red led': { wiki: 'Light-emitting diode', commons: 'red LED 5mm', alts: ['red light emitting diode'] },
  'RGB led': { wiki: 'LED', commons: 'RGB LED', alts: ['tricolor LED'] },
  'Breadboard small': { wiki: 'Breadboard', commons: 'solderless breadboard', alts: ['prototype breadboard'] },
  'Capacitor mix set': { wiki: 'Capacitor', commons: 'electrolytic capacitors', alts: ['ceramic capacitors assortment'] },
  'Power adapter 5v/1amp': { wiki: 'AC adapter', commons: 'wall wart power supply', alts: ['DC power adapter'] },
  'I2C 16*2 display': { wiki: 'Hitachi HD44780 LCD controller', commons: '16x2 LCD display', alts: ['character LCD Arduino'] },
  'Screw driver set': { wiki: 'Screwdriver', commons: 'precision screwdriver set', alts: ['jeweler screwdriver'] },
  'PIR sensor': { wiki: 'Passive infrared sensor', commons: 'PIR motion sensor', alts: ['HC-SR501'] },
  'Glue Gun (big) 80W': { wiki: 'Hot glue gun', commons: 'hot glue gun', alts: ['glue gun'] },
  'Glue stick (big)': { wiki: 'Hot-melt adhesive', commons: 'hot glue sticks', alts: ['glue stick'] },
  'DHT Sensor': { wiki: 'DHT11', commons: 'DHT11', alts: ['DHT22 sensor'] },
  'MQ2 sensor': { wiki: 'MQ-2', commons: 'MQ-2 sensor', alts: ['gas sensor module'] },
  'MQ3 sensor': { wiki: 'Alcohol sensor', commons: 'MQ-3', alts: ['alcohol gas sensor'] },
  'On/OFF switch': { wiki: 'Toggle switch', commons: 'toggle switch', alts: ['rocker switch'] },
  'DPDT switch': { wiki: 'Double pole, double throw', commons: 'DPDT toggle switch', alts: ['slide switch DPDT'] },
  'Servo motor plastic gear': { wiki: 'Servomotor', commons: 'hobby servo', alts: ['SG90 servo'] },
  'LDR sensor': { wiki: 'Photoresistor', commons: 'photoresistor LDR', alts: ['light dependent resistor'] },
  'L298 motor driver': { wiki: 'H-bridge', commons: 'L298N', alts: ['motor driver board'] },
  'Battery holder 2cell series': { wiki: 'Battery holder', commons: '2 AA battery holder', alts: ['AA battery box'] },
  'Battery holder 3 cell series': { wiki: 'Battery holder', commons: '3 AA battery holder', alts: ['triple AA holder'] },
  'Lipo chargeable battery': { wiki: 'Lithium polymer battery', commons: 'LiPo battery', alts: ['lithium polymer pack'] },
  'Lipo charger 4 cell': { wiki: 'Battery charger', commons: 'LiPo charger', alts: ['balance charger'] },
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  const rows = []
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue
    const parts = []
    let cur = ''
    let q = false
    for (const ch of line) {
      if (ch === '"') q = !q
      else if (ch === ',' && !q) {
        parts.push(cur)
        cur = ''
      } else cur += ch
    }
    parts.push(cur)
    rows.push({
      sn: parts[0]?.trim(),
      name: parts[1]?.trim(),
      description: parts[2]?.trim(),
      priceNpr: Number(parts[3]),
      stock: Number(parts[4]),
    })
  }
  return rows
}

async function wikiJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
  if (!res.ok) return null
  return res.json()
}

async function fetchWikiSummary(title) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
  const data = await wikiJson(url)
  if (!data) return { extract: '', image: null }
  const extract = data.extract ? String(data.extract).slice(0, 900) : ''
  const image = data.originalimage?.source || data.thumbnail?.source || null
  const mimeOk = image && !/\.svg(\?|$)/i.test(image)
  return { extract, image: mimeOk ? image : null }
}

async function fetchCommonsImage(query) {
  const api = new URL('https://commons.wikimedia.org/w/api.php')
  api.searchParams.set('action', 'query')
  api.searchParams.set('format', 'json')
  api.searchParams.set('generator', 'search')
  api.searchParams.set('gsrnamespace', '6')
  api.searchParams.set('gsrlimit', '12')
  api.searchParams.set('gsrsearch', `${query} filetype:bitmap`)
  api.searchParams.set('prop', 'imageinfo')
  api.searchParams.set('iiprop', 'url|mime|size')
  api.searchParams.set('iiurlwidth', '900')
  const data = await wikiJson(api.toString())
  const pages = data?.query?.pages
  if (!pages) return null
  const skip = /logo|icon|flag|diagram|schematic|circuit.?symbol|coat of arms|svg/i
  const files = Object.values(pages)
    .map((p) => ({ title: p.title || '', ii: p.imageinfo?.[0] }))
    .filter(({ title, ii }) => ii && /^image\/(jpeg|png|webp)$/i.test(ii.mime || '') && !skip.test(title) && (ii.size || 0) > 4000)
    .sort((a, b) => (b.ii.width || 0) - (a.ii.width || 0))
  return files[0]?.ii?.thumburl || files[0]?.ii?.url || null
}

async function resolveImage(search) {
  const queries = [search.commons, ...(search.alts || [])].filter(Boolean)
  for (const q of queries) {
    const url = await fetchCommonsImage(q)
    await sleep(180)
    if (url) return url
  }
  return null
}

async function downloadImage(url, sku) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) return null
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 800) return null
  const mime = res.headers.get('content-type') || ''
  const ext = mime.includes('png') ? '.png' : mime.includes('webp') ? '.webp' : extname(new URL(url).pathname).slice(0, 5) || '.jpg'
  const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext.toLowerCase()) ? ext : '.jpg'
  const filename = `${sku}${safeExt.toLowerCase()}`
  writeFileSync(resolve(IMG_DIR, filename), buf)
  return `/shop/${filename}`
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function main() {
  if (!existsSync(CSV_PATH)) throw new Error(`Missing ${CSV_PATH}`)
  const rows = parseCsv(readFileSync(CSV_PATH, 'utf8'))
  console.log(`CSV rows: ${rows.length}`)

  await mongoose.connect(MONGODB_URI)
  const col = mongoose.connection.db.collection('shopproducts')

  const keepSkus = []
  for (const row of rows) {
    const sku = skuFrom(row.sn, row.name)
    keepSkus.push(sku)
    const cat = categoryOf(row.name, row.description)
    const search = SEARCH[row.name] || { wiki: row.name, commons: row.name }
    process.stdout.write(`→ ${sku} ${row.name} ... `)

    const existingImg = readdirSync(IMG_DIR).find((f) => f.startsWith(`${sku}.`))
    let imagePath = existingImg ? `/shop/${existingImg}` : '/shop-placeholder.svg'
    let extra = ''
    try {
      const wiki = await fetchWikiSummary(search.wiki)
      extra = wiki.extract || ''
      if (imagePath === '/shop-placeholder.svg') {
        await sleep(180)
        let imgUrl = await resolveImage(search)
        if (!imgUrl && wiki.image) imgUrl = wiki.image
        if (imgUrl) {
          const saved = await downloadImage(imgUrl, sku)
          if (saved) imagePath = saved
        }
      }
    } catch (err) {
      console.log(`crawl warn: ${err.message}`)
    }

    const specs = (SPECS[row.name] || []).join('\n')
    const description = [row.description, extra].filter(Boolean).join('\n\n')
    const uniqueSlug = `${slugify(row.name) || slugify(sku)}-${String(row.sn).padStart(3, '0')}`
    const now = new Date()
    const existing = await col.findOne({ sku })
    const frontImage = { url: imagePath, alt: `${row.name} front`, caption: '' }
    const backImage = existing?.backImage?.url ? existing.backImage : undefined
    const images = [frontImage, backImage].filter((img) => img?.url)
    await col.updateOne(
      { sku },
      {
        $set: {
          sku,
          name: row.name,
          slug: uniqueSlug,
          category: cat,
          shortDescription: row.description,
          description,
          specifications: specs,
          priceNpr: row.priceNpr,
          stock: row.stock,
          unit: 'piece',
          frontImage,
          ...(backImage ? { backImage } : {}),
          images,
          featured: Number(row.sn) <= 3 || /sensor|kit|esp32|arduino uno/i.test(row.name),
          status: 'published',
          lowStockAlert: 5,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    )
    console.log(imagePath === '/shop-placeholder.svg' ? 'no photo' : imagePath)
  }

  const archived = await col.updateMany(
    { sku: { $nin: keepSkus }, status: 'published' },
    { $set: { status: 'archived', updatedAt: new Date() } }
  )
  const published = await col.countDocuments({ status: 'published' })
  await mongoose.disconnect()
  console.log(`\n✅ Published: ${published}. Archived old samples: ${archived.modifiedCount}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
