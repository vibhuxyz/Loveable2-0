import { deflateSync } from "node:zlib";

const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const GRAYSCALE_COLOR_TYPE = 0;
const BIT_DEPTH = 8;
const FILTER_NONE = 0;
const CHUNK_OVERHEAD_BYTES = 12;
const CRC_TABLE_SIZE = 256;
const CRC_POLYNOMIAL = 0xedb88320;
const CRC_INITIAL = 0xffffffff;

const CRC_TABLE: readonly number[] = Array.from({ length: CRC_TABLE_SIZE }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? CRC_POLYNOMIAL ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = CRC_INITIAL;
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ CRC_INITIAL) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + CHUNK_OVERHEAD_BYTES);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

export interface GrayscaleGradientInput {
  readonly width: number;
  readonly height: number;
  readonly topGray: number;
  readonly bottomGray: number;
}

export function encodeGrayscaleGradientPng(input: GrayscaleGradientInput): Uint8Array {
  const { width, height, topGray, bottomGray } = input;
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header.set([BIT_DEPTH, GRAYSCALE_COLOR_TYPE, 0, 0, 0], 8);

  const rowBytes = width + 1;
  const raw = new Uint8Array(rowBytes * height);
  for (let row = 0; row < height; row += 1) {
    const gray = Math.round(topGray + ((bottomGray - topGray) * row) / Math.max(1, height - 1));
    raw.fill(gray, row * rowBytes + 1, (row + 1) * rowBytes);
    raw[row * rowBytes] = FILTER_NONE;
  }

  const parts = [PNG_SIGNATURE, chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
