import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// Increase body parser limit for architectural drawing uploads (base64)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const port = process.env.PORT || 3000;

// Initialize server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Helper: sleep
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Helper: detect transient overload/demand/rate-limit errors (503, 429, UNAVAILABLE)
function isTransientModelError(err: any): { isTransient: boolean; statusCode: number; cleanMessage: string } {
  const rawMessage = String(err?.message || err || '');
  const status = Number(err?.status || err?.code || 0);

  let parsedMsg = rawMessage;
  let parsedCode = status;
  try {
    const jsonMatch = rawMessage.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.error?.code) parsedCode = Number(parsed.error.code);
      if (parsed?.error?.message) parsedMsg = String(parsed.error.message);
    }
  } catch {
    // Ignore JSON parse errors
  }

  const lower = (rawMessage + ' ' + parsedMsg).toLowerCase();
  const is503 =
    parsedCode === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded');
  const is429 =
    parsedCode === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota');

  return {
    isTransient: is503 || is429,
    statusCode: is503 ? 503 : is429 ? 429 : status || 500,
    cleanMessage: parsedMsg,
  };
}

// Execute generateContentStream with idle-chunk timeout (never kills actively streaming responses) + fallback
async function generateBQWithResilience(
  contentsParts: any[],
  systemInstruction: string,
  schema: any,
  onProgress?: (msg: string) => void
) {
  const modelAttempts: {
    model: string;
    thinkingLevel: ThinkingLevel;
    delayBeforeMs: number;
    idleTimeoutMs: number;
    hardTimeoutMs: number;
  }[] = [
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayBeforeMs: 0, idleTimeoutMs: 25000, hardTimeoutMs: 120000 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.HIGH, delayBeforeMs: 400, idleTimeoutMs: 45000, hardTimeoutMs: 120000 },
  ];

  let lastError: any = null;

  for (let i = 0; i < modelAttempts.length; i++) {
    const { model, thinkingLevel, delayBeforeMs, idleTimeoutMs, hardTimeoutMs } = modelAttempts[i];
    if (delayBeforeMs > 0) {
      await sleep(delayBeforeMs);
    }

    try {
      const fullText = await new Promise<string>(async (resolve, reject) => {
        let settled = false;
        let idleTimer: ReturnType<typeof setTimeout> | null = null;
        let hardTimer: ReturnType<typeof setTimeout> | null = null;

        const cleanup = () => {
          if (idleTimer) clearTimeout(idleTimer);
          if (hardTimer) clearTimeout(hardTimer);
        };

        const fail = (err: Error) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        };

        const resetIdleTimer = () => {
          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = setTimeout(() => {
            fail(new Error(`Timeout (idle ${idleTimeoutMs}ms) pada ${model}`));
          }, idleTimeoutMs);
        };

        hardTimer = setTimeout(() => {
          fail(new Error(`Timeout (max ${hardTimeoutMs}ms) pada ${model}`));
        }, hardTimeoutMs);

        resetIdleTimer();

        try {
          const stream = await ai.models.generateContentStream({
            model,
            contents: { parts: contentsParts },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: schema,
              thinkingConfig: { thinkingLevel },
            },
          });

          let textAcc = '';
          let lastNotifyLen = 0;
          for await (const chunk of stream) {
            if (settled) break;
            resetIdleTimer();
            const t = chunk.text || '';
            if (t) {
              textAcc += t;
              if (onProgress && textAcc.length - lastNotifyLen >= 700) {
                lastNotifyLen = textAcc.length;
                const approxItems = (textAcc.match(/"itemCode"/g) || []).length;
                if (approxItems > 0) {
                  onProgress(`Menyusun rincian BQ & analisa SNI (${approxItems} item)...`);
                } else {
                  onProgress('Menyusun struktur divisi & volume QTO...');
                }
              }
            }
          }

          if (!settled) {
            settled = true;
            cleanup();
            resolve(textAcc);
          }
        } catch (err: any) {
          fail(err instanceof Error ? err : new Error(String(err)));
        }
      });

      if (fullText && fullText.trim()) {
        return { text: fullText, usedModel: model };
      }
      throw new Error('Model mengembalikan respons kosong.');
    } catch (err: any) {
      lastError = err;
      const msg = String(err?.message || err || '').toLowerCase();
      const { isTransient } = isTransientModelError(err);
      const isTimeout = msg.includes('timeout');
      console.warn(`[Attempt ${i + 1}/${modelAttempts.length}] Model ${model} failed:`, err?.message || err);
      if (!isTransient && !isTimeout) {
        throw err;
      }
    }
  }

  throw lastError;
}

// JSON Schema for structured BQ output based on SNI PUPR
const bqResponseSchema = {
  type: Type.OBJECT,
  properties: {
    projectName: { type: Type.STRING },
    projectType: { type: Type.STRING },
    location: { type: Type.STRING },
    sniStandard: {
      type: Type.STRING,
      description: 'Standar acuan SNI AHSP PUPR, misal: SNI AHSP Permen PUPR No. 1/2022 Bidang Cipta Karya',
    },
    estimatedBuildingAreaM2: { type: Type.NUMBER },
    estimatedDurationWeeks: { type: Type.NUMBER },
    summaryNotes: {
      type: Type.STRING,
      description:
        'Ringkasan analisis AI terhadap gambar kerja dan deskripsi proyek renovasi/sekat/pengecatan di lingkungan Pabrik PT Astra Honda Motor (AHM) berbasis SNI PUPR.',
    },
    categories: {
      type: Type.ARRAY,
      description: 'Daftar divisi/kategori WBS pekerjaan BQ berbasis SNI PUPR',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          code: { type: Type.STRING, description: 'Contoh: DIV-01, DIV-02' },
          title: {
            type: Type.STRING,
            description: 'Contoh: PEKERJAAN SEKAT PARTISI RUANGAN (SNI PUPR), PEKERJAAN PENGECATAN (SNI PUPR)',
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                itemCode: { type: Type.STRING, description: 'Contoh: 1.1, 2.3' },
                sniCode: {
                  type: Type.STRING,
                  description:
                    'Kode analisa resmi SNI AHSP PUPR, contoh: SNI PUPR A.4.7.1.10, SNI PUPR A.4.5.2.14, SNI PUPR A.4.4.1.3, SNI PUPR A.4.7.1.16',
                },
                name: { type: Type.STRING, description: 'Uraian pekerjaan spesifik dengan standar SNI PUPR' },
                specification: { type: Type.STRING, description: 'Spesifikasi teknis material standar industri pabrik AHM' },
                unit: { type: Type.STRING, description: 'm1, m2, m3, kg, bh, ttk, ls' },
                volume: { type: Type.NUMBER, description: 'Nilai kuantitas volume bersih hasil QTO' },
                volumeFormula: {
                  type: Type.STRING,
                  description:
                    'Rumus matematis lengkap dan transparan tanpa disingkat (misal: Panjang sekat 36.0m x Tinggi 3.5m - Bukaan pintu (2 x 1.8m x 2.15m) = 126.0 - 7.74 = 118.26 m2)',
                },
                dimensionTakeoff: {
                  type: Type.OBJECT,
                  description: 'Rincian dimensi matematis',
                  properties: {
                    length: { type: Type.NUMBER },
                    width: { type: Type.NUMBER },
                    height: { type: Type.NUMBER },
                    pieces: { type: Type.NUMBER },
                    factorNotes: { type: Type.STRING },
                  },
                },
                sniCoefficients: {
                  type: Type.ARRAY,
                  description:
                    'Rincian 2-4 komponen utama koefisien analisa SNI AHSP PUPR per 1 satuan pekerjaan (Tenaga Kerja + Bahan/Peralatan)',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: {
                        type: Type.STRING,
                        description: "Harus salah satu dari: 'Tenaga Kerja', 'Bahan', atau 'Peralatan'",
                      },
                      resourceName: {
                        type: Type.STRING,
                        description: 'Nama komponen, misal: Pekerja, Tukang, Mandor, Cat Tembok Emulsi, Gypsum Board 9mm',
                      },
                      unit: { type: Type.STRING, description: 'OH, kg, ltr, lbr, btg, m2, set, ls' },
                      coefficient: { type: Type.NUMBER, description: 'Koefisien indeks SNI PUPR per 1 satuan item' },
                      unitRate: { type: Type.NUMBER, description: 'Harga dasar upah/bahan/alat dalam Rupiah' },
                      subtotalPerUnit: { type: Type.NUMBER, description: 'coefficient dikali unitRate' },
                    },
                    required: ['category', 'resourceName', 'unit', 'coefficient', 'unitRate'],
                  },
                },
                unitPrice: {
                  type: Type.NUMBER,
                  description: 'Estimasi Harga Satuan Pekerjaan (HSP) standar AHSP SNI PUPR (Rupiah)',
                },
                totalPrice: { type: Type.NUMBER, description: 'Volume dikali unitPrice' },
                notes: { type: Type.STRING, description: 'Catatan singkat standar SNI PUPR atau K3 AHM' },
              },
              required: [
                'id',
                'itemCode',
                'sniCode',
                'name',
                'unit',
                'volume',
                'volumeFormula',
                'sniCoefficients',
                'unitPrice',
              ],
            },
          },
        },
        required: ['id', 'code', 'title', 'items'],
      },
    },
    keyTakeoffFindings: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Poin temuan penting perhitungan QTO dan penerapan standar teknis SNI PUPR di pabrik AHM',
    },
    specialCertifications: {
      type: Type.ARRAY,
      description: 'Daftar potensi sertifikasi pekerjaan khusus K3 EHS yang diperlukan berdasarkan lingkup pekerjaan',
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: "Harus salah satu dari: 'ketinggian', 'ruang_terbatas', atau 'welder'",
          },
          title: {
            type: Type.STRING,
            description: 'Nama sertifikasi, misal: Sertifikasi Ketinggian, Sertifikasi Ruang Terbatas, Sertifikasi Welder',
          },
          criteria: {
            type: Type.STRING,
            description: 'Kriteria pemicu: Pekerjaan tinggi > 2 meter / Galian > 1,5 meter / Pekerjaan api & pengelasan',
          },
          reason: {
            type: Type.STRING,
            description: 'Item atau kondisi proyek spesifik yang memicu kewajiban sertifikasi tersebut',
          },
        },
        required: ['id', 'title', 'criteria', 'reason'],
      },
    },
  },
  required: ['projectName', 'location', 'sniStandard', 'estimatedBuildingAreaM2', 'summaryNotes', 'categories'],
};

interface BQJobRecord {
  id: string;
  status: 'running' | 'done' | 'error';
  message: string;
  createdAt: number;
  result?: { success: true; data: any; modelUsed: string };
  error?: string;
  code?: number;
}

const bqJobs = new Map<string, BQJobRecord>();

function pruneOldBQJobs() {
  const cutoff = Date.now() - 15 * 60 * 1000;
  for (const [id, job] of bqJobs.entries()) {
    if (job.createdAt < cutoff) {
      bqJobs.delete(id);
    }
  }
}

async function runBQGeneration(
  body: any,
  onProgress?: (msg: string) => void
): Promise<{ success: true; data: any; modelUsed: string }> {
  const { description, projectDetails, images = [], refinementInstruction, currentBQ } = body;

  const systemInstruction = `Anda adalah Senior Industrial Quantity Surveyor (QS) dan Cost Estimator bersertifikat yang bertugas menyusun BQ (Bill of Quantities) & RAB proyek fasilitas di PT Astra Honda Motor (AHM) — dengan lokasi pabrik di Plant 1 Sunter, Plant 2 Pegangsaan, Plant 3 Cikarang (MM2100), Plant 4 Karawang (KIIC), atau Plant 5 Deltamas (GIIC).

PRINSIP UTAMA KETELITIAN, KELENGKAPAN & AUDIT-GRADE WBS (WAJIB DIPATUHI):
1. TARGET KELENGKAPAN: Hasilkan BQ secara LENGKAP & MENDETAIL (wajib 12–18+ item spesifik yang tersebar ke dalam divisi WBS DIV-01 s/d DIV-06 sesuai lingkup proyek). DILARANG meringkas menjadi hanya 4–8 item! Jaga agar teks 'specification' dan 'notes' padat/ringkas (1 kalimat pendek) supaya SELURUH item pekerjaan dan divisi dapat termuat utuh tanpa terpotong.
2. AUDIT KELENGKAPAN LINGKUP (ZERO OMISSION):
   - Periksa SETIAP kalimat dan kata kunci pada deskripsi proyek pengguna serta SETIAP objek pada foto/gambar kerja terlampir.
   - Jika pengguna meminta pekerjaan PENGECATAN (cat tembok, cat plafond, cat besi/pagar, epoxy lantai, marka K3), WAJIB buat divisi **DIV-05 PEKERJAAN PENGECATAN & FINISHING** dengan item terpisah (cat dasar/primer + cat penutup plafond dan/atau dinding sesuai permintaan). JANGAN PERNAH melewatkan item pengecatan!
   - Jika terlihat pada foto/gambar atau disebut di deskripsi adanya unit **AC (AC Cassette, AC Split, Ducting, Grille/Diffuser)** maupun **MEP lainnya (Lampu LED/TL, Sprinkler, Smoke Detector, CCTV, Stop Kontak, Kabel Tray)**:
     * DILARANG menggabungkan Lampu, AC, Sprinkler, dan Smoke Detector menjadi satu baris "1 ls"!
     * WAJIB buatkan divisi **DIV-03 PEKERJAAN PENANGANAN MEP & AREA AC** dengan item terpisah untuk SETIAP jenis utilitas yang ada:
       a. Proteksi khusus & cleaning unit AC eksisting selama pekerjaan berlangsung (unit).
       b. Pekerjaan pelepasan sementara panel/grille AC, modifikasi rangka & perapihan lubang plafond area AC + pemasangan kembali, rekoneksi & test commissioning AC (unit).
       c. Pembuatan **Manhole / Access Panel Maintenance Plafond (60x60 cm)** di area AC/MEP (bh).
       d. Item tersendiri per titik untuk Lampu (ttk), Sprinkler (ttk), Smoke Detector (ttk), CCTV (ttk) — jangan ada satu pun utilitas yang disebut/terlihat lalu terlewat!
3. STRUKTUR DIVISI WBS STANDAR AHM:
   * **DIV-01 PEKERJAAN PERSIAPAN, PROTEKSI AREA & K3 EHS**:
     - Proteksi area produksi/kantor/mesin/meja/lantai (m2), barikade & rambu K3 EHS (ls/m1), sewa & pasang scaffolding jika tinggi > 2m (set), mobilisasi/demobilisasi (atau uitzet & bowplank m1 untuk proyek sipil/pagar).
   * **DIV-02 PEKERJAAN BONGKARAN, GALIAN & PEMBUANGAN PUING** (jika renovasi/penggantian):
     - Pembongkaran material eksisting (misal bongkar plafond/partisi/pagar eksisting m2/m1) atau galian tanah, urugan pasir & lantai kerja untuk proyek sipil/pagar.
     - Pembuangan puing/brangkal/tanah galian keluar area pabrik AHM (disposal m3/rit).
   * **DIV-03 PEKERJAAN PENANGANAN MEP & AREA AC** (jika ada AC, lampu, sprinkler, smoke detector, atau instalasi MEP):
     - Rinci terpisah untuk Proteksi & Cleaning AC, Bongkar-Pasang Panel/Lubang Rangka Area AC + Commissioning, Manhole 60x60cm, Titik Lampu, Titik Sprinkler, dan Titik Smoke Detector.
   * **DIV-04 PEKERJAAN KONSTRUKSI UTAMA (PLAFOND / SEKAT PARTISI / SIPIL & PAGAR)**:
     - Untuk Plafond: wajib pecah terpisah (a) Rangka hollow galvanis 40x40 & 20x40 + penggantung (m2), (b) Pemasangan lembaran Gypsum/GRC + compound sambungan (m2), dan (c) Pemasangan list profil / shadowline keliling dinding (m1).
     - Untuk Sekat/Partisi: rangka metal stud/hollow (m2), papan partisi 2 sisi (m2), insulasi rockwool (m2), kusen/pintu (unit), sealant & compound (m1/m2).
     - Untuk Sipil & Pagar: pondasi batu kali 1:4 (m3), pondasi telapak & sloof (beton m3, pembesian kg, bekisting m2), kolom beton precast (bh), panel pagar beton precast (lbr/m2), grouting nat & caping.
   * **DIV-05 PEKERJAAN PENGECATAN & FINISHING**:
     - Plamir/persiapan permukaan atau cat dasar alkali resisting primer (m2), cat penutup plafond 2-3 lapis (m2), cat penutup dinding / eksterior / epoxy / marka K3 sesuai lingkup (m2/m1).
   * **DIV-06 PEKERJAAN PEMBERSIHAN AKHIR & SERAH TERIMA**:
     - General cleaning menyeluruh pasca konstruksi, pelepasan proteksi, dan serah terima ke tim Facility/GA AHM.

STANDAR WAJIB SUMBER PEKERJAAN & KOEFISIEN SNI PUPR:
- Seluruh uraian pekerjaan, koefisien, dan metode perhitungan HARUS BERDASARKAN STANDAR SNI AHSP KEMENTERIAN PUPR (Permen PUPR No. 1/2022 Bidang Cipta Karya / Bangunan Gedung).
- SETIAP ITEM WAJIB MENYERTAKAN:
  1. 'sniCode': Kode Analisa SNI PUPR yang relevan dan akurat (misal: SNI PUPR A.2.2.1, A.2.3.1, A.3.2.1, A.4.1.1, A.4.2.1, A.4.4.2, A.4.5.1, A.4.7.1).
  2. 'sniCoefficients': Rincian 2-4 komponen utama koefisien AHSP SNI PUPR per 1 satuan item pekerjaan (kombinasi 'Tenaga Kerja' seperti Pekerja, Tukang, Mandor dan 'Bahan'/'Peralatan' utama). Pastikan penjumlahan (coefficient x unitRate) konsisten dan realistis dengan 'unitPrice' HSP wilayah industri Jabodetabek / Jawa Barat (dalam Rupiah).
  3. 'volumeFormula': Rumus matematis perhitungan volume yang lengkap, transparan, dan akurat (misal luas plafond = p x l, keliling list = 2 x (p + l), jumlah unit AC/lampu/sprinkler, jumlah bentang & kolom pagar, volume galian, volume beton & kg besi tulangan).
  4. 'dimensionTakeoff': Isi field length, width, height, pieces, factorNotes secara konsisten dengan volumeFormula.
- Jika pengguna menyebutkan spesifikasi tidak lazim (misal gypsum 4 mm padahal standar gypsum board adalah 9 mm / 12 mm dan tebal 4 mm lazimnya GRC/kalsiboard, atau jarak bentang pagar panel 2,8 m dibanding standar pabrikasi umum 2,4 m), tetap ikuti deskripsi pengguna sekaligus berikan catatan rekomendasi teknis QS pada kolom 'notes' dan 'keyTakeoffFindings'.

EVALUASI POTENSI SERTIFIKASI PEKERJAAN KHUSUS (EHS AHM):
Periksa seluruh item pekerjaan dan isi field 'specialCertifications' hanya jika syarat berikut terpenuhi:
1. id='ketinggian', title='Sertifikasi Ketinggian', criteria='Pekerjaan tinggi > 2 meter' -> jika ada pekerjaan dengan ketinggian > 2 meter (misal pagar tinggi 3m, sekat tinggi > 2m, plafon tinggi > 2m, cat dinding/plafond tinggi, scaffolding).
2. id='ruang_terbatas', title='Sertifikasi Ruang Terbatas', criteria='Galian > 1,5 meter' -> jika ada pekerjaan galian atau pengeboran tanah lebih dari 1,5 meter (misal galian dalam > 1,5m, strauss pile, bore pile, sumuran, pit/ground tank).
3. id='welder', title='Sertifikasi Welder', criteria='Pekerjaan api / pengelasan' -> jika ada pekerjaan api, pengelasan, hot work, atau fabrikasi/penyambungan baja dengan las.`;

  const contentsParts: any[] = [];

  if (Array.isArray(images) && images.length > 0) {
    for (const img of images) {
      if (img.base64 && img.mimeType) {
        const supportedMime = ['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif'];
        const mime = supportedMime.includes(img.mimeType) ? img.mimeType : 'image/png';
        if (img.mimeType === 'image/svg+xml' && img.base64.includes('PHN2Zy')) {
          continue;
        }
        contentsParts.push({
          inlineData: {
            mimeType: mime,
            data: img.base64.replace(/^data:[^;]+;base64,/, ''),
          },
        });
      }
    }
  }

  let promptText = `PROYEK: ${projectDetails?.projectName || 'Proyek Renovasi Pabrik AHM'}\n`;
  if (projectDetails?.projectType) promptText += `Tipe Pekerjaan: ${projectDetails.projectType}\n`;
  if (projectDetails?.location) promptText += `Lokasi Pabrik AHM: ${projectDetails.location}\n`;
  if (projectDetails?.buildingArea) promptText += `Luas Area Proyek: ${projectDetails.buildingArea} m²\n`;

  if (description) {
    promptText += `\nDESKRIPSI & SPESIFIKASI PROYEK:\n${description}\n`;
  }

  if (contentsParts.length > 0) {
    promptText += `\nTerdapat ${contentsParts.length} file gambar kerja/foto lokasi proyek terlampir. Lakukan inspeksi visual secara menyeluruh terhadap gambar/foto tersebut: identifikasi material eksisting, setiap elemen MEP yang menempel (AC cassette/split/diffuser/grille, lampu LED/TL, smoke detector, sprinkler, CCTV, kabel), kondisi dinding/lantai/mesin/perabot di bawahnya yang butuh proteksi, estimasi ketinggian kerja (kebutuhan scaffolding), dimensi/skala, dan semua pekerjaan pendukung yang diperlukan agar perhitungan volume BQ benar-benar lengkap dan akurat.\n`;
  }

  if (refinementInstruction && currentBQ) {
    const compactBQ = {
      projectName: currentBQ.projectName,
      location: currentBQ.location,
      estimatedBuildingAreaM2: currentBQ.estimatedBuildingAreaM2,
      summaryNotes: currentBQ.summaryNotes,
      categories: Array.isArray(currentBQ.categories)
        ? currentBQ.categories.map((cat: any) => ({
            id: cat.id,
            code: cat.code,
            title: cat.title,
            items: Array.isArray(cat.items)
              ? cat.items.map((it: any) => ({
                  id: it.id,
                  itemCode: it.itemCode,
                  sniCode: it.sniCode,
                  name: it.name,
                  specification: it.specification,
                  unit: it.unit,
                  volume: it.volume,
                  volumeFormula: it.volumeFormula,
                  dimensionTakeoff: it.dimensionTakeoff,
                  unitPrice: it.unitPrice,
                  notes: it.notes,
                }))
              : [],
          }))
        : [],
    };
    const serializedBQ = JSON.stringify(compactBQ);
    promptText += `\nINSTRUKSI PERUBAHAN / PENYESUAIAN:\n${refinementInstruction}\n`;
    promptText += `\nDATA BQ SEBELUMNYA (Perbarui sesuai instruksi di atas, pertahankan item yang relevan dan lengkapi sniCoefficients untuk setiap item):\n${serializedBQ}\n`;
  } else {
    promptText += `\nTUGAS: Buatkan Bill of Quantities (BQ) & Analisa SNI AHSP PUPR lengkap berstandar Audit-Grade (WAJIB 12-18+ item spesifik di seluruh divisi DIV-01 s/d DIV-06 yang relevan). PASTIKAN tidak ada satu pun lingkup di deskripsi maupun objek MEP di gambar/foto yang terlewat (sertakan item terpisah untuk: proteksi area, scaffolding, bongkaran, pembuangan puing/disposal, proteksi & cleaning AC, bongkar-pasang/perapihan lubang plafond area AC, manhole akses, lampu, sprinkler, smoke detector, rangka plafond, gypsum board, list profil, cat dasar/plamir, cat plafond & dinding, serta general cleaning). Isi 2-4 komponen sniCoefficients per item dan jaga keterangan tetap padat agar seluruh item muat lengkap dalam JSON sesuai schema.`;
  }

  contentsParts.push({ text: promptText });

  const { text: responseText, usedModel } = await generateBQWithResilience(
    contentsParts,
    systemInstruction,
    bqResponseSchema,
    onProgress
  );

  if (!responseText) {
    throw new Error('Tidak ada output yang dihasilkan oleh AI.');
  }

  const bqData = JSON.parse(responseText);

  let grandTotal = 0;
  bqData.sniStandard = bqData.sniStandard || 'SNI AHSP Permen PUPR No. 1/2022 (Bidang Bangunan Gedung)';
  if (Array.isArray(bqData.categories)) {
    bqData.categories.forEach((cat: any, cIdx: number) => {
      cat.id = cat.id || `cat-${cIdx + 1}`;
      cat.code = cat.code || `DIV-0${cIdx + 1}`;
      let categoryTotal = 0;
      if (Array.isArray(cat.items)) {
        cat.items.forEach((item: any, iIdx: number) => {
          item.id = item.id || `item-${cIdx + 1}-${iIdx + 1}`;
          item.itemCode = item.itemCode || `${cIdx + 1}.${iIdx + 1}`;
          item.sniCode = item.sniCode || `SNI PUPR A.4.7.1 / A.4.5.2`;
          item.volume = Math.round(((Number(item.volume) || 0) + Number.EPSILON) * 1000) / 1000;
          if (item.dimensionTakeoff && typeof item.dimensionTakeoff === 'object') {
            (['length', 'width', 'height', 'pieces'] as const).forEach((k) => {
              if (item.dimensionTakeoff[k] !== undefined && item.dimensionTakeoff[k] !== null) {
                item.dimensionTakeoff[k] =
                  Math.round((Number(item.dimensionTakeoff[k]) + Number.EPSILON) * 1000) / 1000;
              }
            });
          }

          if (Array.isArray(item.sniCoefficients)) {
            item.sniCoefficients = item.sniCoefficients.map((coef: any) => {
              const c = Number(coef.coefficient) || 0;
              const r = Number(coef.unitRate) || 0;
              return {
                category: coef.category === 'Bahan' || coef.category === 'Peralatan' ? coef.category : 'Tenaga Kerja',
                resourceName: coef.resourceName || 'Komponen Analisa',
                unit: coef.unit || 'ls',
                coefficient: c,
                unitRate: r,
                subtotalPerUnit: Math.round(c * r),
              };
            });
          }

          item.unitPrice = Number(item.unitPrice) || 0;
          item.totalPrice = Math.round(item.volume * item.unitPrice);
          categoryTotal += item.totalPrice;
        });
      }
      cat.subtotal = categoryTotal;
      grandTotal += categoryTotal;
    });
  }
  bqData.subtotal = grandTotal;

  return { success: true, data: bqData, modelUsed: usedModel };
}

function formatBQError(error: any): { error: string; code: number } {
  const { isTransient, statusCode, cleanMessage } = isTransientModelError(error);
  if (statusCode === 503 || isTransient) {
    return {
      error:
        'Server AI sedang mengalami lonjakan trafik sementara (503 High Demand). Silakan tunggu beberapa detik lalu klik Coba Lagi.',
      code: statusCode,
    };
  }
  return {
    error: cleanMessage || 'Gagal memproses pembuatan BQ dengan AI.',
    code: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
  };
}

// Async Job Endpoints (zero proxy timeout & zero chunk-buffering issues)
app.post('/api/bq-jobs', (req, res) => {
  const { description, images = [], refinementInstruction } = req.body || {};

  if (!description && (!images || images.length === 0) && !refinementInstruction) {
    return res.status(400).json({ error: 'Harap sediakan deskripsi proyek atau unggah gambar kerja/foto.' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY belum terkonfigurasi di server. Periksa panel Settings > Secrets di AI Studio.',
    });
  }

  pruneOldBQJobs();

  const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const job: BQJobRecord = {
    id: jobId,
    status: 'running',
    message: 'Menganalisis lingkup pekerjaan & dokumen gambar...',
    createdAt: Date.now(),
  };
  bqJobs.set(jobId, job);

  let hasStreamProgress = false;
  const stepSchedule: { delayMs: number; message: string }[] = [
    { delayMs: 3500, message: 'Mengidentifikasi WBS, bongkaran & pekerjaan MEP...' },
    { delayMs: 9000, message: 'Menghitung volume QTO & koefisien SNI AHSP PUPR...' },
    { delayMs: 18000, message: 'Menyusun analisa harga satuan & sertifikasi K3 EHS...' },
    { delayMs: 30000, message: 'Memfinalisasi rincian BQ lengkap siap audit...' },
  ];

  const timers = stepSchedule.map((step) =>
    setTimeout(() => {
      const current = bqJobs.get(jobId);
      if (current && current.status === 'running' && !hasStreamProgress) {
        current.message = step.message;
      }
    }, step.delayMs)
  );

  runBQGeneration(req.body, (msg) => {
    hasStreamProgress = true;
    const current = bqJobs.get(jobId);
    if (current && current.status === 'running') {
      current.message = msg;
    }
  })
    .then((result) => {
      timers.forEach(clearTimeout);
      const current = bqJobs.get(jobId);
      if (current) {
        current.status = 'done';
        current.message = 'Selesai';
        current.result = result;
      }
    })
    .catch((err) => {
      timers.forEach(clearTimeout);
      console.error('Error in BQ job:', err);
      const formatted = formatBQError(err);
      const current = bqJobs.get(jobId);
      if (current) {
        current.status = 'error';
        current.error = formatted.error;
        current.code = formatted.code;
      }
    });

  res.status(202).json({
    success: true,
    jobId,
    status: job.status,
    message: job.message,
  });
});

app.get('/api/bq-jobs/:jobId', (req, res) => {
  const job = bqJobs.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ error: 'Job tidak ditemukan atau sudah kedaluwarsa.' });
  }

  if (job.status === 'done' && job.result) {
    return res.json({
      status: 'done',
      ...job.result,
    });
  }

  if (job.status === 'error') {
    return res.json({
      status: 'error',
      error: job.error || 'Gagal memproses pembuatan BQ.',
      code: job.code || 500,
    });
  }

  return res.json({
    status: 'running',
    message: job.message,
  });
});

// Direct API Endpoint (supports optional NDJSON keep-alive streaming on fallback)
app.post('/api/generate-bq', async (req, res) => {
  const wantsStream = req.headers['x-stream-progress'] === '1';
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const sendStreamLine = (obj: any) => {
    if (wantsStream && !res.writableEnded) {
      res.write(`${JSON.stringify(obj)}\n`);
    }
  };

  try {
    const { description, images = [], refinementInstruction } = req.body || {};

    if (!description && (!images || images.length === 0) && !refinementInstruction) {
      return res.status(400).json({ error: 'Harap sediakan deskripsi proyek atau unggah gambar kerja/foto.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY belum terkonfigurasi di server. Periksa panel Settings > Secrets di AI Studio.',
      });
    }

    if (wantsStream) {
      res.status(200);
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      sendStreamLine({ type: 'progress', message: 'Memproses ulang BQ dengan AI...' });
      heartbeatTimer = setInterval(() => {
        sendStreamLine({ type: 'progress', message: 'Menyusun rincian BQ & analisa SNI...' });
      }, 3000);
    }

    const payload = await runBQGeneration(req.body, (msg) => {
      sendStreamLine({ type: 'progress', message: msg });
    });

    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }

    if (wantsStream) {
      sendStreamLine({ type: 'result', ...payload });
      res.end();
    } else {
      res.json(payload);
    }
  } catch (error: any) {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    console.error('Error generating BQ:', error);
    const errPayload = formatBQError(error);
    if (wantsStream) {
      sendStreamLine({ type: 'error', ...errPayload });
      res.end();
    } else {
      res.status(errPayload.code).json(errPayload);
    }
  }
});

// Setup Vite in development or static serving in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(port), '0.0.0.0', () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

startServer();
