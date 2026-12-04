/** Four gray levels keep the line artwork legible and fit four pixels in a byte.
 * Each PNG scanline starts with filter 0. Padding bits on the right stay clear. */
export function packGrayTile(rgba: Uint8ClampedArray, width: number, height: number) {
  const stride = 1 + Math.ceil(width / 4)
  const rows = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const ink = rgba[i+1] // Assets use pale green strokes on near-black paper.
      const level = Math.min(3, Math.floor((ink + 25) / 70))
      rows[y * stride + 1 + (x >> 2)] |= level << (6 - 2 * (x & 3))
    }
  }
  return rows
}

function crc32(data: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(name: string, data: Uint8Array) {
  const result = new Uint8Array(12 + data.length)
  const words = new DataView(result.buffer)
  words.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) result[4+i] = name.charCodeAt(i)
  result.set(data, 8)
  words.setUint32(8 + data.length, crc32(result.subarray(4, 8 + data.length)))
  return result
}

/** Even Hub accepts PNG bytes. Encoding directly as 2-bit grayscale avoids
 * sending an RGBA canvas and reuses the host's native zlib compressor. */
export async function grayPNG(rows: Uint8Array<ArrayBuffer>, width: number, height: number) {
  const header = new Uint8Array(13)
  const words = new DataView(header.buffer)
  words.setUint32(0, width)
  words.setUint32(4, height)
  header[8] = 2
  const compressed = new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))
  const data = new Uint8Array(await new Response(compressed).arrayBuffer())
  const parts = [new Uint8Array([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', data), chunk('IEND', new Uint8Array())]
  const result = new Uint8Array(parts.reduce((n, part) => n + part.length, 0))
  let offset = 0
  for (const part of parts) { result.set(part, offset); offset += part.length }
  return result
}
