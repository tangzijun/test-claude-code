import OcrClient, { RecognizeGeneralRequest } from "@alicloud/ocr-api20210707";
import * as $OpenApi from "@alicloud/openapi-client";
import * as $Util from "@alicloud/tea-util";
import { Readable } from "node:stream";
import type JSZip from "jszip";
import { transcribeAudioViaAliyun } from "@/lib/speech/aliyun-flash-recognizer";

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp"]);

/**
 * Extract text content from any supported file.
 * - Images: uses Alibaba Cloud OCR to extract text
 * - PDF/DOCX/PPTX: uses local parsing libraries
 */
export async function extractText(
  fileName: string,
  mediaType: string,
  buffer: Buffer,
  sourceUrl?: string
): Promise<string | null> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  console.log(`[document-extractor] extractText called: fileName="${fileName}" mediaType="${mediaType}" ext="${ext}" bufferSize=${buffer.length}`);

  if (mediaType.toLowerCase().startsWith("audio/")) {
    console.log(`[document-extractor] dispatching to transcribeAudioViaAliyun (mediaType=${mediaType})`);
    return transcribeAudioViaAliyun({
      fileName,
      mediaType,
      buffer,
      ossUrl: sourceUrl,
    });
  }

  if (IMAGE_EXTENSIONS.has(ext)) {
    console.log(`[document-extractor] dispatching to extractImage (ext=${ext})`);
    return extractImage(mediaType, buffer);
  }

  switch (ext) {
    case "pdf":
      console.log(`[document-extractor] dispatching to extractPdf`);
      return extractPdf(buffer);
    case "doc":
      console.log(`[document-extractor] dispatching to extractDoc`);
      return extractDoc(buffer);
    case "docx":
      console.log(`[document-extractor] dispatching to extractDocx`);
      return extractDocx(buffer);
    case "pptx":
      console.log(`[document-extractor] dispatching to extractPptx`);
      return extractPptx(buffer);
    case "xlsx":
      console.log(`[document-extractor] dispatching to extractExcel`);
      return extractExcel(buffer);
    case "xls":
      console.log(`[document-extractor] .xls not supported, returning null`);
      return null;
    case "txt":
    case "md":
    case "json":
      console.log(`[document-extractor] plain text file (ext=${ext}), reading as UTF-8`);
      return buffer.toString("utf-8").trim() || null;
    default:
      console.log(`[document-extractor] unsupported ext="${ext}", returning null`);
      return null;
  }
}

function createOcrClient(): OcrClient {
  const config = new $OpenApi.Config({
    accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID!,
    accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET!,
    endpoint: "ocr-api.cn-hangzhou.aliyuncs.com",
  });
  return new OcrClient(config);
}

/**
 * Send a buffer (image or PDF) to Aliyun OCR and return recognized text.
 * RecognizeGeneral supports images and PDF files.
 */
async function ocrBuffer(buffer: Buffer): Promise<string> {
  const client = createOcrClient();
  const stream = Readable.from(buffer);

  const request = new RecognizeGeneralRequest({
    body: stream,
  });

  const runtime = new $Util.RuntimeOptions({});
  const response = await client.recognizeGeneralWithOptions(request, runtime);

  if (!response.body?.data) {
    return "";
  }

  const result = JSON.parse(response.body.data);

  if (result.content) {
    return result.content.trim();
  }

  if (result.prism_wordsInfo && Array.isArray(result.prism_wordsInfo)) {
    return result.prism_wordsInfo
      .map((item: { word: string }) => item.word)
      .join("\n")
      .trim();
  }

  return "";
}

async function extractImage(
  _mediaType: string,
  buffer: Buffer
): Promise<string> {
  return ocrBuffer(buffer);
}

/** Minimum character count to consider pdf-parse extraction successful. */
const PDF_TEXT_MIN_LENGTH = 20;

/** Max pages to OCR to avoid excessive API calls on large scanned PDFs. */
const OCR_MAX_PAGES = 20;

async function extractPdf(buffer: Buffer): Promise<string> {
  // 1. Try text-layer extraction first (fast, works for native PDFs)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfParse = require("pdf-parse/lib/pdf-parse") as (
    buf: Buffer
  ) => Promise<{ text: string }>;
  const result = await pdfParse(buffer);
  const text = result.text.trim();

  if (text.length >= PDF_TEXT_MIN_LENGTH) {
    console.log(`[document-extractor] pdf-parse extracted ${text.length} chars, using text layer`);
    return text;
  }

  // 2. Text layer is empty/too short — likely a scanned PDF.
  //    Convert each page to PNG via mupdf, then OCR each image.
  console.log(`[document-extractor] pdf-parse only got ${text.length} chars, falling back to page-by-page OCR`);
  try {
    const ocrText = await ocrPdfPages(buffer);
    if (ocrText) {
      console.log(`[document-extractor] PDF OCR extracted ${ocrText.length} chars from scanned pages`);
      return ocrText;
    }
    console.log(`[document-extractor] PDF OCR returned empty`);
  } catch (err) {
    console.error(`[document-extractor] PDF OCR failed:`, err);
  }

  // Return whatever pdf-parse got (could be empty)
  return text;
}

/**
 * Convert PDF pages to PNG images via mupdf (WASM), then OCR each page.
 */
async function ocrPdfPages(buffer: Buffer): Promise<string> {
  const mupdf = await import("mupdf");
  const doc = mupdf.Document.openDocument(buffer, "application/pdf");
  const pageCount = doc.countPages();
  const pagesToOcr = Math.min(pageCount, OCR_MAX_PAGES);

  console.log(`[document-extractor] PDF has ${pageCount} pages, will OCR ${pagesToOcr} pages`);

  const pageTexts: string[] = [];

  for (let i = 0; i < pagesToOcr; i++) {
    try {
      const page = doc.loadPage(i);
      // Render at 150 DPI (150/72 ≈ 2.08x) for good OCR quality
      const scale = 150 / 72;
      const pixmap = page.toPixmap(
        mupdf.Matrix.scale(scale, scale),
        mupdf.ColorSpace.DeviceRGB,
        false,
        true
      );
      const pngBuffer = pixmap.asPNG();

      console.log(`[document-extractor] page ${i + 1}/${pagesToOcr}: rendered PNG (${pngBuffer.length} bytes), sending to OCR`);
      const pageText = await ocrBuffer(Buffer.from(pngBuffer));
      if (pageText) {
        pageTexts.push(pageText);
        console.log(`[document-extractor] page ${i + 1}/${pagesToOcr}: OCR got ${pageText.length} chars`);
      } else {
        console.log(`[document-extractor] page ${i + 1}/${pagesToOcr}: OCR returned empty`);
      }
    } catch (err) {
      console.error(`[document-extractor] page ${i + 1}/${pagesToOcr}: OCR failed:`, err);
    }
  }

  if (pagesToOcr < pageCount) {
    pageTexts.push(`\n[... 共 ${pageCount} 页，仅识别前 ${pagesToOcr} 页]`);
  }

  return pageTexts.join("\n\n").trim();
}

async function extractDoc(buffer: Buffer): Promise<string> {
  const WordExtractor = (await import("word-extractor")).default;
  const extractor = new WordExtractor();
  const doc = await extractor.extract(buffer);
  return doc.getBody().trim();
}

async function extractDocx(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.default.extractRawText({ buffer });
  return result.value.trim();
}

async function extractPptx(buffer: Buffer): Promise<string> {
  // Valid PPTX is a ZIP archive — magic bytes must be PK (0x50 0x4B).
  // Encrypted/password-protected PPTX uses CFBF format (magic: D0 CF 11 E0).
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4B) {
    console.warn("[document-extractor] PPTX is not a ZIP archive (possibly encrypted) — skipping");
    return "";
  }

  // Try JSZip first (requires valid End of Central Directory record).
  const JSZip = (await import("jszip")).default;
  try {
    const zip = await JSZip.loadAsync(buffer);
    return extractPptxFromZip(zip);
  } catch {
    // JSZip failed (missing/corrupted EOCD — common in WPS-generated PPTX).
    // Fall back to a forward-scan parser that reads local file headers directly
    // without needing the Central Directory.
    console.warn("[document-extractor] JSZip EOCD lookup failed, trying forward-scan fallback");
    return extractPptxForwardScan(buffer);
  }
}

/** Extract slide text from a successfully-parsed JSZip archive. */
async function extractPptxFromZip(zip: JSZip): Promise<string> {
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)/)?.[1] ?? "0");
      const numB = parseInt(b.match(/slide(\d+)/)?.[1] ?? "0");
      return numA - numB;
    });

  const texts: string[] = [];
  for (const slideFile of slideFiles) {
    const xml = await zip.files[slideFile].async("text");
    const matches = xml.match(/<a:t>([^<]*)<\/a:t>/g);
    if (matches) {
      const slideText = matches
        .map((m) => m.replace(/<\/?a:t>/g, "").trim())
        .filter(Boolean)
        .join(" ");
      if (slideText) texts.push(slideText);
    }
  }
  return texts.join("\n\n").trim();
}

/**
 * Forward-scan ZIP parser.
 * Scans the buffer for local file headers (PK\x03\x04) without relying on
 * the Central Directory. Works even when the EOCD is missing or corrupted.
 *
 * ZIP Local File Header layout (all integers little-endian):
 *   +0   4  signature  50 4B 03 04
 *   +4   2  version needed
 *   +6   2  general purpose bit flag
 *   +8   2  compression method  (0=stored, 8=deflated)
 *   +10  2  last mod time
 *   +12  2  last mod date
 *   +14  4  CRC-32
 *   +18  4  compressed size   (0xFFFF_FFFF ⇒ see ZIP64 extra)
 *   +22  4  uncompressed size
 *   +26  2  file name length
 *   +28  2  extra field length
 *   +30  n  file name
 *   +30+n m extra field
 *   data…
 */
async function extractPptxForwardScan(buffer: Buffer): Promise<string> {
  const { inflateRawSync } = await import("node:zlib");
  const LOCAL_SIG = 0x04034b50; // little-endian 50 4B 03 04
  const slideEntries: { slideNum: number; xml: string }[] = [];

  let pos = 0;
  while (pos <= buffer.length - 30) {
    if (buffer.readUInt32LE(pos) !== LOCAL_SIG) {
      pos++;
      continue;
    }

    const flags = buffer.readUInt16LE(pos + 6);
    const method = buffer.readUInt16LE(pos + 8);
    let compressedSize = buffer.readUInt32LE(pos + 18);
    const fileNameLen = buffer.readUInt16LE(pos + 26);
    const extraLen = buffer.readUInt16LE(pos + 28);

    const dataStart = pos + 30 + fileNameLen + extraLen;
    if (dataStart > buffer.length) break;

    const fileName = buffer.subarray(pos + 30, pos + 30 + fileNameLen).toString("utf8");

    // If bit 3 of flags is set, sizes are in a trailing data descriptor — skip.
    const hasDataDescriptor = (flags & 0x08) !== 0;

    // If compressedSize is ZIP64 marker, try reading from extra field.
    if (compressedSize === 0xffffffff) {
      // Look for ZIP64 extra field (tag 0x0001)
      let extraPos = pos + 30 + fileNameLen;
      const extraEnd = extraPos + extraLen;
      while (extraPos + 4 <= extraEnd) {
        const tag = buffer.readUInt16LE(extraPos);
        const size = buffer.readUInt16LE(extraPos + 2);
        if (tag === 0x0001 && extraPos + 4 + 8 <= extraEnd) {
          compressedSize = Number(buffer.readBigUInt64LE(extraPos + 4));
          break;
        }
        extraPos += 4 + size;
      }
    }

    const dataEnd = dataStart + compressedSize;

    if (
      !hasDataDescriptor &&
      compressedSize > 0 &&
      compressedSize < 0xffffffff &&
      dataEnd <= buffer.length &&
      /^ppt\/slides\/slide(\d+)\.xml$/.test(fileName)
    ) {
      const slideNum = parseInt(fileName.match(/slide(\d+)/)?.[1] ?? "0");
      const compressed = buffer.subarray(dataStart, dataEnd);
      try {
        let xml: string;
        if (method === 0) {
          xml = compressed.toString("utf8");
        } else if (method === 8) {
          xml = inflateRawSync(compressed).toString("utf8");
        } else {
          pos = dataEnd;
          continue;
        }
        const matches = xml.match(/<a:t>([^<]*)<\/a:t>/g);
        if (matches) {
          const slideText = matches
            .map((m) => m.replace(/<\/?a:t>/g, "").trim())
            .filter(Boolean)
            .join(" ");
          if (slideText) slideEntries.push({ slideNum, xml: slideText });
        }
      } catch {
        // Decompression failed for this entry — skip
      }
      pos = dataEnd;
    } else if (!hasDataDescriptor && compressedSize > 0 && dataEnd <= buffer.length) {
      pos = dataEnd;
    } else {
      pos++;
    }
  }

  return slideEntries
    .sort((a, b) => a.slideNum - b.slideNum)
    .map((e) => e.xml)
    .join("\n\n")
    .trim();
}

const EXCEL_MAX_CHARS = 100_000;

async function extractExcel(buffer: Buffer): Promise<string | null> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const parts: string[] = [];
  let totalChars = 0;
  let truncated = false;

  for (const sheet of workbook.worksheets) {
    if (truncated) break;
    const rows: string[] = [];
    sheet.eachRow((row) => {
      if (truncated) return;
      const cells: string[] = [];
      for (let col = 1; col <= (row.cellCount || 0); col++) {
        const cell = row.getCell(col);
        cells.push(cellToString(cell));
      }
      const line = cells.join(",");
      totalChars += line.length + 1;
      if (totalChars > EXCEL_MAX_CHARS) {
        truncated = true;
        return;
      }
      rows.push(line);
    });
    if (rows.length > 0) {
      parts.push(`=== Sheet: ${sheet.name} ===\n${rows.join("\n")}`);
    }
  }

  if (parts.length === 0) return null;
  let result = parts.join("\n\n");
  if (truncated) result += "\n[... truncated]";
  return result;
}

function cellToString(cell: import("exceljs").Cell): string {
  const val = cell.value;
  if (val == null) return "";

  // Formula cell — use the computed result
  if (typeof val === "object" && "result" in val) {
    const r = val.result;
    if (r instanceof Date) return r.toISOString().slice(0, 10);
    return r != null ? String(r) : "";
  }

  // Rich text
  if (typeof val === "object" && "richText" in val) {
    return val.richText.map((rt: { text: string }) => rt.text).join("");
  }

  if (val instanceof Date) return val.toISOString().slice(0, 10);

  // Escape commas in CSV values
  const s = String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
