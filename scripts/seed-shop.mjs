/**
 * Idempotent sample catalog for Nepatronix Shop.
 * Upserts by SKU. Does not delete products you added in admin.
 *
 * Usage: npm run seed:shop
 */

import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'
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

const products = [
  {
    sku: 'NPX-ARD-UNO',
    name: 'Arduino Uno R3',
    slug: 'arduino-uno-r3',
    category: 'boards',
    priceNpr: 1850,
    stock: 40,
    unit: 'piece',
    featured: true,
    shortDescription: 'ATmega328P development board for IoT and robotics labs.',
    description: 'USB-programmable Uno-compatible board used in Nepatronix Level 1 kits.',
    datasheetUrl: '',
    frontImage: { url: '/shop-placeholder.svg', alt: 'Arduino Uno R3 front', caption: '' },
    images: [{ url: '/shop-placeholder.svg', alt: 'Arduino Uno R3 front', caption: '' }],
    status: 'published',
  },
  {
    sku: 'NPX-ARD-NANO',
    name: 'Arduino Nano',
    slug: 'arduino-nano',
    category: 'boards',
    priceNpr: 950,
    stock: 55,
    unit: 'piece',
    featured: false,
    shortDescription: 'Compact Nano board for breadboard prototyping.',
    description: 'Ideal for compact STEM projects and wearable prototypes.',
    status: 'published',
  },
  {
    sku: 'NPX-ESP32',
    name: 'ESP32 DevKit',
    slug: 'esp32-devkit',
    category: 'boards',
    priceNpr: 1450,
    stock: 30,
    unit: 'piece',
    featured: true,
    shortDescription: 'Wi-Fi + Bluetooth MCU for IoT projects.',
    description: 'Used in Nepatronix IoT connectivity modules and school labs.',
    status: 'published',
  },
  {
    sku: 'NPX-DHT11',
    name: 'DHT11 Temperature & Humidity Sensor',
    slug: 'dht11-sensor',
    category: 'sensors',
    priceNpr: 180,
    stock: 80,
    unit: 'piece',
    shortDescription: 'Basic temperature and humidity sensor for climate projects.',
    status: 'published',
  },
  {
    sku: 'NPX-ULT-HCSR04',
    name: 'HC-SR04 Ultrasonic Sensor',
    slug: 'hc-sr04-ultrasonic',
    category: 'sensors',
    priceNpr: 220,
    stock: 70,
    unit: 'piece',
    shortDescription: 'Distance sensor for obstacle-avoidance robots.',
    status: 'published',
  },
  {
    sku: 'NPX-SERVO-SG90',
    name: 'SG90 Micro Servo',
    slug: 'sg90-micro-servo',
    category: 'motors',
    priceNpr: 350,
    stock: 60,
    unit: 'piece',
    shortDescription: '9g servo for robotic arms and steering.',
    status: 'published',
  },
  {
    sku: 'NPX-KIT-IOT',
    name: 'IoT Starter Kit',
    slug: 'iot-starter-kit',
    category: 'kits',
    priceNpr: 6500,
    stock: 12,
    unit: 'kit',
    featured: true,
    shortDescription: 'Board, sensors, jumper wires, and breadboard for Level 1 IoT.',
    description: 'Designed for Nepatronix STEM classrooms. Pickup at Kupondole, Lalitpur.',
    status: 'published',
  },
  {
    sku: 'NPX-BB-830',
    name: '830-point Breadboard',
    slug: 'breadboard-830',
    category: 'tools',
    priceNpr: 250,
    stock: 45,
    unit: 'piece',
    shortDescription: 'Solderless breadboard for classroom prototyping.',
    status: 'published',
  },
  {
    sku: 'NPX-JMP-M2M',
    name: 'Jumper Wire Pack (M-M)',
    slug: 'jumper-wire-m-m',
    category: 'cables',
    priceNpr: 150,
    stock: 90,
    unit: 'pack',
    shortDescription: 'Male-to-male jumper pack for breadboard circuits.',
    status: 'published',
  },
]

async function main() {
  await mongoose.connect(MONGODB_URI)
  const col = mongoose.connection.db.collection('shopproducts')
  await col.createIndex({ sku: 1 }, { unique: true })
  await col.createIndex({ slug: 1 }, { unique: true })

  let upserted = 0
  for (const p of products) {
    const now = new Date()
    const res = await col.updateOne(
      { sku: p.sku },
      {
        $set: {
          ...p,
          images: p.images?.length
            ? p.images
            : [{ url: '/shop-placeholder.svg', alt: p.name, caption: '' }],
          lowStockAlert: 5,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    )
    if (res.upsertedCount || res.modifiedCount) upserted += 1
    console.log(`  ${p.sku}  ${p.name}`)
  }

  const count = await col.countDocuments({ status: 'published' })
  await mongoose.disconnect()
  console.log(`\n✅ Shop catalog ready. Published products: ${count} (touched ${upserted} this run)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
