import assert from 'node:assert/strict'
import test from 'node:test'
import { inflateSync, crc32 } from 'node:zlib'
import { grayPNG, packGrayTile } from '../src/tile.ts'

test('four gray levels round trip through a PNG with padded rows', async () => {
  const width = 5, height = 2
  const grays = [0, 70, 140, 255, 70, 255, 140, 70, 0, 255]
  const rgba = Uint8ClampedArray.from(grays.flatMap(g => [g, g, g, 255]))
  const rows = packGrayTile(rgba, width, height)
  assert.deepEqual([...rows], [0, 0x1b, 0x40, 0, 0xe4, 0xc0])
  const png = Buffer.from(await grayPNG(rows, width, height))
  assert.deepEqual([...png.subarray(0, 8)], [137,80,78,71,13,10,26,10])
  const chunks = new Map()
  for (let p = 8; p < png.length;) {
    const length = png.readUInt32BE(p)
    const type = png.toString('ascii', p+4, p+8)
    chunks.set(type, png.subarray(p+8, p+8+length))
    assert.equal(crc32(png.subarray(p+4, p+8+length)), png.readUInt32BE(p+8+length))
    p += length + 12
  }
  const header = chunks.get('IHDR')
  assert.equal(header.readUInt32BE(0), width)
  assert.equal(header.readUInt32BE(4), height)
  assert.deepEqual([...header.subarray(8)], [2, 0, 0, 0, 0])
  assert.deepEqual([...inflateSync(chunks.get('IDAT'))], [...rows])
  assert.equal(chunks.get('IEND').length, 0)
})
