const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
const RGB = 2
const CHANNELS = 3
const FILTER_UP = 2
const SHORTEST_RUN = 4
const LONGEST_RUN = 258
const END_OF_BLOCK = 256
const ONE_PIXEL_BACK = 0b01000
const DISTANCE_BITS = 5
const FIXED_BLOCK = 0b011
const LENGTH_BASES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
const ADLER_MODULUS = 65521
const ADLER_BATCH = 3800

const reverseBits = (value: number, length: number) => {
  let reversed = 0
  for (let bit = 0; bit < length; bit += 1) reversed |= ((value >> bit) & 1) << (length - 1 - bit)

  return reversed
}

const fixedCodeOf = (symbol: number): readonly [number, number] => {
  if (symbol < 144) return [0x30 + symbol, 8]
  if (symbol < 256) return [0x190 + symbol - 144, 9]
  if (symbol < 280) return [symbol - 256, 7]

  return [0xc0 + symbol - 280, 8]
}

const CODES = Array.from({ length: 286 }, (_, symbol) => fixedCodeOf(symbol))
const CODE_BITS = Uint16Array.from(CODES, ([code, length]) => reverseBits(code, length))
const CODE_LENGTHS = Uint8Array.from(CODES, ([, length]) => length)
const LENGTH_CODES = Uint8Array.from({ length: LONGEST_RUN + 1 }, (_, length) => Math.max(0, LENGTH_BASES.findLastIndex(base => base <= length)))

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1

  return value
})

const checkCrc = (bytes: Uint8Array) => {
  const table = CRC_TABLE
  const size = bytes.length
  let crc = 0xffffffff
  for (let at = 0; at < size; at += 1) crc = table[(crc ^ bytes[at]!) & 255]! ^ (crc >>> 8)

  return ~crc >>> 0
}

const checkAdler = (bytes: Uint8Array) => {
  const modulus = ADLER_MODULUS
  const batch = ADLER_BATCH
  const size = bytes.length
  let low = 1, high = 0
  for (let at = 0; at < size; ) {
    const end = at + batch < size ? at + batch : size
    for (; at < end; at += 1) {
      low += bytes[at]!
      high += low
    }
    low %= modulus
    high %= modulus
  }

  return ((high << 16) | low) >>> 0
}

const toWord = (value: number) => [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]

const RUN_BITS = Uint32Array.from({ length: LONGEST_RUN + 1 }, (_, run) => {
  const code = LENGTH_CODES[run]!
  const symbol = END_OF_BLOCK + 1 + code
  const symbolBits = CODE_LENGTHS[symbol]!

  return CODE_BITS[symbol]! | (Math.max(0, run - LENGTH_BASES[code]!) << symbolBits) | (ONE_PIXEL_BACK << (symbolBits + LENGTH_BITS[code]!))
})
const RUN_LENGTHS = Uint8Array.from({ length: LONGEST_RUN + 1 }, (_, run) => CODE_LENGTHS[END_OF_BLOCK + 1 + LENGTH_CODES[run]!]! + LENGTH_BITS[LENGTH_CODES[run]!]! + DISTANCE_BITS)

const deflateRuns = (bytes: Uint8Array) => {
  const codeBits = CODE_BITS, codeLengths = CODE_LENGTHS, runBits = RUN_BITS, runLengths = RUN_LENGTHS
  const back = CHANNELS, shortest = SHORTEST_RUN, longest = LONGEST_RUN
  const total = bytes.length
  const packed = new Uint8Array(Math.ceil(total * 1.2) + 32)
  packed[0] = 0x78
  packed[1] = 0x01
  let size = 2, held = FIXED_BLOCK, heldBits = 3

  for (let at = 0; at < total; ) {
    let run = 0
    if (at >= back) while (run < longest && at + run < total && bytes[at + run] === bytes[at + run - back]) run += 1

    if (run < shortest) {
      const byte = bytes[at]!
      held |= codeBits[byte]! << heldBits
      heldBits += codeLengths[byte]!
      at += 1
    } else {
      held |= runBits[run]! << heldBits
      heldBits += runLengths[run]!
      at += run
    }
    while (heldBits >= 8) {
      packed[size] = held & 255
      size += 1
      held >>>= 8
      heldBits -= 8
    }
  }
  heldBits += codeLengths[END_OF_BLOCK]!
  for (; heldBits > 0; heldBits -= 8) {
    packed[size] = held & 255
    size += 1
    held >>>= 8
  }
  packed.set(toWord(checkAdler(bytes)), size)

  return packed.subarray(0, size + 4)
}

const chunkOf = (name: string, content: ArrayLike<number>) => {
  const chunk = new Uint8Array(content.length + 12)
  chunk.set(toWord(content.length))
  chunk.set([...name].map(letter => letter.charCodeAt(0)), 4)
  chunk.set(content, 8)
  chunk.set(toWord(checkCrc(chunk.subarray(4, content.length + 8))), content.length + 8)

  return chunk
}

export const encodePng = (paints: Int32Array, width: number): Uint8Array => {
  const height = paints.length / width
  const channels = CHANNELS
  const lineSize = width * channels + 1
  const lines = new Uint8Array(lineSize * height)
  for (let y = 0, at = 0; y < height; y += 1) {
    lines[y * lineSize] = FILTER_UP
    for (let x = 0, to = y * lineSize + 1; x < width; x += 1, at += 1, to += channels) {
      const paint = paints[at]!
      const above = y === 0 ? 0 : paints[at - width]!
      if (paint === above) continue

      lines[to] = (paint >> 16) - (above >> 16)
      lines[to + 1] = ((paint >> 8) & 255) - ((above >> 8) & 255)
      lines[to + 2] = (paint & 255) - (above & 255)
    }
  }
  const chunks = [chunkOf('IHDR', [...toWord(width), ...toWord(height), 8, RGB, 0, 0, 0]), chunkOf('IDAT', deflateRuns(lines)), chunkOf('IEND', [])]
  const png = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, SIGNATURE.length))
  png.set(SIGNATURE)
  chunks.reduce((at, chunk) => {
    png.set(chunk, at)

    return at + chunk.length
  }, SIGNATURE.length)

  return png
}
