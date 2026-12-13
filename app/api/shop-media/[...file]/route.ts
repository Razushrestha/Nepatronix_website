import { createReadStream } from 'fs'
import { stat } from 'fs/promises'
import { extname, join, normalize, sep } from 'path'
import { Readable } from 'stream'

export const runtime = 'nodejs'

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ file: string[] }> }
) {
  const { file } = await params
  const relative = file.join('/')
  if (!relative || relative.includes('..') || relative.includes('\0')) {
    return new Response('Not found', { status: 404 })
  }

  const dir = join(process.cwd(), 'public', 'shop')
  const full = normalize(join(dir, relative))
  if (!full.startsWith(dir + sep) && full !== dir) {
    return new Response('Not found', { status: 404 })
  }

  try {
    const info = await stat(full)
    if (!info.isFile()) return new Response('Not found', { status: 404 })
    const type = MIME[extname(full).toLowerCase()] || 'application/octet-stream'
    const stream = Readable.toWeb(createReadStream(full)) as ReadableStream
    return new Response(stream, {
      headers: {
        'Content-Type': type,
        'Content-Length': String(info.size),
        'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
      },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
