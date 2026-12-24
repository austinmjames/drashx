// Minimal ZIP writer for Word and EPUB packages (#193, #195). Deterministic output, no dependency.
// Paths are planned by the caller and always ASCII; sizes stay far below the ZIP64 limits.
import { crc32, deflateRawSync } from "node:zlib";

export type ZipEntry = { path: string; data: string | Uint8Array; store?: boolean };

const DOS_DATE = 0x0021; // 1980-01-01, so the same book always produces the same bytes.

export function writeZip(entries: readonly ZipEntry[]): Buffer {
  const local: Buffer[] = [], central: Buffer[] = [];
  const seen = new Set<string>();
  let offset = 0;
  for (const entry of entries) {
    if (!/^[\x21-\x7e]+$/.test(entry.path) || entry.path.startsWith("/") || entry.path.split("/").includes("..") || seen.has(entry.path)) throw new Error("Invalid package path.");
    seen.add(entry.path);
    const name = Buffer.from(entry.path, "ascii");
    const raw = typeof entry.data === "string" ? Buffer.from(entry.data, "utf8") : Buffer.from(entry.data);
    const body = entry.store ? raw : deflateRawSync(raw);
    const method = entry.store ? 0 : 8;
    const crc = crc32(raw);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(method, 8); head.writeUInt16LE(DOS_DATE, 12);
    head.writeUInt32LE(crc, 14); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(name.length, 26);
    local.push(head, name, body);
    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50, 0); row.writeUInt16LE(20, 4); row.writeUInt16LE(20, 6); row.writeUInt16LE(method, 10); row.writeUInt16LE(DOS_DATE, 14);
    row.writeUInt32LE(crc, 16); row.writeUInt32LE(body.length, 20); row.writeUInt32LE(raw.length, 24); row.writeUInt16LE(name.length, 28); row.writeUInt32LE(offset, 42);
    central.push(row, name);
    offset += head.length + name.length + body.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, directory, end]);
}
