type ZipEntry = {
  compression: number
  compressedSize: number
  offset: number
}

function findEndOfCentralDirectory(bytes: Uint8Array) {
  const minimum = Math.max(0, bytes.length - 65557)
  for (let offset = bytes.length - 22; offset >= minimum; offset -= 1) {
    if (
      bytes[offset] === 0x50 && bytes[offset + 1] === 0x4b &&
      bytes[offset + 2] === 0x05 && bytes[offset + 3] === 0x06
    ) return offset
  }
  throw new Error("ZIP 中央目录不存在")
}

function listCentralEntries(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const end = findEndOfCentralDirectory(bytes)
  const count = view.getUint16(end + 10, true)
  let offset = view.getUint32(end + 16, true)
  const entries = new Map<string, ZipEntry>()

  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("ZIP 中央目录损坏")
    const compression = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const localOffset = view.getUint32(offset + 42, true)
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength))
    entries.set(name, { compression, compressedSize, offset: localOffset })
    offset += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

function listLocalEntries(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const entries = new Map<string, ZipEntry>()
  let offset = 0

  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const flags = view.getUint16(offset + 6, true)
    if (flags & 0x08) throw new Error("ZIP 本地文件头缺少压缩尺寸")
    const compression = view.getUint16(offset + 8, true)
    const compressedSize = view.getUint32(offset + 18, true)
    const nameLength = view.getUint16(offset + 26, true)
    const extraLength = view.getUint16(offset + 28, true)
    const dataOffset = offset + 30 + nameLength + extraLength
    if (dataOffset + compressedSize > bytes.length) throw new Error("ZIP 本地文件数据不完整")
    const name = new TextDecoder().decode(bytes.subarray(offset + 30, offset + 30 + nameLength))
    entries.set(name, { compression, compressedSize, offset })
    offset = dataOffset + compressedSize
  }

  if (!entries.size) throw new Error("ZIP 本地文件头不存在")
  return entries
}

function listEntries(buffer: ArrayBuffer) {
  try {
    return listCentralEntries(buffer)
  } catch {
    // DYN files are padded to the cipher block size by the original backend.
    // That can damage only the final EOCD fields; local headers and data remain
    // complete, which is also how the legacy Lua ZipLoader reads these files.
    return listLocalEntries(buffer)
  }
}

async function inflateRaw(data: Uint8Array) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))
  return new Response(stream).arrayBuffer()
}

export async function readZipEntry(buffer: ArrayBuffer, name: string) {
  const entry = listEntries(buffer).get(name)
  if (!entry) throw new Error(`ZIP 中不存在 ${name}`)
  const view = new DataView(buffer)
  if (view.getUint32(entry.offset, true) !== 0x04034b50) throw new Error(`ZIP 项 ${name} 的本地文件头损坏`)
  const nameLength = view.getUint16(entry.offset + 26, true)
  const extraLength = view.getUint16(entry.offset + 28, true)
  const start = entry.offset + 30 + nameLength + extraLength
  const compressed = new Uint8Array(buffer, start, entry.compressedSize)
  if (entry.compression === 0) return compressed.slice().buffer
  if (entry.compression === 8) return inflateRaw(compressed)
  throw new Error(`ZIP 项 ${name} 使用了不支持的压缩方式 ${entry.compression}`)
}

const fetchCache = new Map<string, Promise<ArrayBuffer>>()

export function fetchBuffer(url: string) {
  let promise = fetchCache.get(url)
  if (!promise) {
    promise = fetch(url).then(response => {
      if (!response.ok) throw new Error(`无法读取 ${url}`)
      return response.arrayBuffer()
    })
    fetchCache.set(url, promise)
  }
  return promise
}
