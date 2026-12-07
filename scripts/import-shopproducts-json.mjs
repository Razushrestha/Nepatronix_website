import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'
import mongoose from 'mongoose'

const envPath = resolve(process.cwd(), '.env.local')
if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, 'utf-8')
  Object.assign(
    process.env,
    Object.fromEntries(
      envContent
        .split('\n')
        .filter((line) => line && !line.startsWith('#') && line.includes('='))
        .map((line) => {
          const [key, ...rest] = line.split('=')
          return [key.trim(), rest.join('=').trim().replace(/^"|"$/g, '')]
        })
    )
  )
}

const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nepatronix'
const file = process.argv[2] || '/tmp/shopproducts.json'
const docs = JSON.parse(readFileSync(file, 'utf8'))
await mongoose.connect(URI)
const col = mongoose.connection.db.collection('shopproducts')
let n = 0
for (const raw of docs) {
  const { _id, ...doc } = raw
  if (doc.createdAt) doc.createdAt = new Date(doc.createdAt)
  if (doc.updatedAt) doc.updatedAt = new Date(doc.updatedAt)
  await col.replaceOne({ sku: doc.sku }, { ...doc, createdAt: doc.createdAt || new Date() }, { upsert: true })
  n += 1
}
const published = await col.countDocuments({ status: 'published' })
console.log(`Imported ${n} shop products. Published: ${published}`)
await mongoose.disconnect()
