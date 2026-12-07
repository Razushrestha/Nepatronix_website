import mongoose from 'mongoose'

const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nepatronix'
await mongoose.connect(URI)
const col = mongoose.connection.db.collection('shopproducts')
const docs = await col.find({}).project({ sku: 1, images: 1, frontImage: 1, backImage: 1 }).toArray()
let n = 0
for (const d of docs) {
  const listed = Array.isArray(d.images) ? d.images.filter((i) => i?.url) : []
  const frontImage = d.frontImage?.url ? d.frontImage : listed[0]
  const backImage = d.backImage?.url
    ? d.backImage
    : listed[1]?.url && listed[1].url !== frontImage?.url
      ? listed[1]
      : d.backImage
  const images = [frontImage, backImage].filter((i) => i?.url)
  const set = { images }
  if (frontImage?.url) set.frontImage = { url: frontImage.url, alt: frontImage.alt || `${d.sku} front`, caption: frontImage.caption || '' }
  if (backImage?.url) set.backImage = { url: backImage.url, alt: backImage.alt || `${d.sku} back`, caption: backImage.caption || '' }
  await col.updateOne({ _id: d._id }, { $set: set })
  n += 1
}
console.log('updated', n)
await mongoose.disconnect()
