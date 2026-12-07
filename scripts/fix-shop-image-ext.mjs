import mongoose from 'mongoose'

const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nepatronix'
await mongoose.connect(URI)
const col = mongoose.connection.db.collection('shopproducts')
const docs = await col.find({ 'images.url': { $regex: /\.(png|webp)$/i } }).project({ sku: 1, images: 1 }).toArray()
console.log('updating', docs.length)
for (const d of docs) {
  const images = (d.images || []).map((img) => ({
    ...img,
    url: String(img.url || '').replace(/\.(png|webp)$/i, '.jpg'),
  }))
  await col.updateOne({ _id: d._id }, { $set: { images } })
  console.log(d.sku, images.map((i) => i.url).join(', '))
}
const leftover = await col.countDocuments({ 'images.url': { $regex: /\.(png|webp)$/i } })
console.log('leftover', leftover)
await mongoose.disconnect()
