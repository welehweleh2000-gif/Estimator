import React, { useRef, useState } from 'react';
import { Upload, X, ZoomIn, AlertCircle } from 'lucide-react';
import { UploadedDrawing } from '../types/bq';
import { createFloorPlanDrawingBase64, createFoundationDetailDrawingBase64 } from '../utils/sampleDrawings';

interface DrawingUploaderProps {
  drawings: UploadedDrawing[];
  onDrawingsChange: (drawings: UploadedDrawing[]) => void;
}

const TAG_OPTIONS: { value: UploadedDrawing['tag']; label: string }[] = [
  { value: 'denah', label: 'Denah' },
  { value: 'struktur', label: 'Partisi / Struktur' },
  { value: 'potongan', label: 'Potongan' },
  { value: 'mep', label: 'MEP' },
  { value: 'sketsa', label: 'Sketsa' },
  { value: 'foto', label: 'Foto' },
];

async function convertSvgDataUrlToPng(dataUrl: string): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 1000;
        canvas.height = img.naturalHeight || 700;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          resolve({ dataUrl: pngUrl, mimeType: 'image/png' });
          return;
        }
      } catch {
        // fallback below
      }
      resolve({ dataUrl, mimeType: 'image/svg+xml' });
    };
    img.onerror = () => resolve({ dataUrl, mimeType: 'image/svg+xml' });
    img.src = dataUrl;
  });
}

async function optimizeRasterDataUrl(
  dataUrl: string,
  mimeType: string
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 2048;
        const w = img.naturalWidth || 1000;
        const h = img.naturalHeight || 700;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const targetW = Math.round(w * scale);
        const targetH = Math.round(h * scale);

        // Keep original lossless PNG/WEBP/JPEG if dimensions <= 2048 and payload < 1.8MB
        if (scale === 1 && dataUrl.length < 1_800_000) {
          resolve({ dataUrl, mimeType });
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outMime = mimeType === 'image/png' && targetW * targetH <= 2_000_000 ? 'image/png' : 'image/jpeg';
          const compressed =
            outMime === 'image/png'
              ? canvas.toDataURL('image/png')
              : canvas.toDataURL('image/jpeg', 0.9);
          resolve({ dataUrl: compressed, mimeType: outMime });
          return;
        }
      } catch {
        // fallback below
      }
      resolve({ dataUrl, mimeType });
    };
    img.onerror = () => resolve({ dataUrl, mimeType });
    img.src = dataUrl;
  });
}

export const DrawingUploader: React.FC<DrawingUploaderProps> = ({
  drawings,
  onDrawingsChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedPreview, setSelectedPreview] = useState<UploadedDrawing | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);

    const fileArray = Array.from(files);
    const validFiles = fileArray.filter((f) => f.type.startsWith('image/'));
    if (validFiles.length < fileArray.length) {
      setUploadError('Hanya file gambar (JPG, PNG, WEBP, SVG) yang didukung.');
    }
    if (validFiles.length === 0) return;

    const loadedDrawings = await Promise.all(
      validFiles.map(
        (file) =>
          new Promise<UploadedDrawing>((resolve) => {
            const reader = new FileReader();
            reader.onload = async (e) => {
              let base64 = e.target?.result as string;
              let mimeType = file.type;

              if (mimeType === 'image/svg+xml') {
                const converted = await convertSvgDataUrlToPng(base64);
                base64 = converted.dataUrl;
                mimeType = converted.mimeType;
              } else {
                const optimized = await optimizeRasterDataUrl(base64, mimeType);
                base64 = optimized.dataUrl;
                mimeType = optimized.mimeType;
              }

              let initialTag: UploadedDrawing['tag'] = 'denah';
              const lowerName = file.name.toLowerCase();
              if (
                lowerName.includes('struktur') ||
                lowerName.includes('partisi') ||
                lowerName.includes('sekat') ||
                lowerName.includes('pondasi')
              ) {
                initialTag = 'struktur';
              } else if (lowerName.includes('potongan') || lowerName.includes('tampak')) {
                initialTag = 'potongan';
              } else if (lowerName.includes('listrik') || lowerName.includes('pipa') || lowerName.includes('mep')) {
                initialTag = 'mep';
              } else if (lowerName.includes('foto')) {
                initialTag = 'foto';
              }

              resolve({
                id: `draw-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                name: file.name,
                size: file.size,
                type: mimeType,
                previewUrl: base64,
                base64: base64,
                tag: initialTag,
              });
            };
            reader.readAsDataURL(file);
          })
      )
    );

    onDrawingsChange([...drawings, ...loadedDrawings]);
  };

  const removeDrawing = (id: string) => {
    onDrawingsChange(drawings.filter((d) => d.id !== id));
    if (selectedPreview?.id === id) {
      setSelectedPreview(null);
    }
  };

  const updateTag = (id: string, tag: UploadedDrawing['tag']) => {
    onDrawingsChange(
      drawings.map((d) => (d.id === id ? { ...d, tag } : d))
    );
  };

  const loadSampleDrawings = async () => {
    setUploadError(null);
    const sample1 = createFloorPlanDrawingBase64();
    const sample2 = createFoundationDetailDrawingBase64();

    const [png1, png2] = await Promise.all([
      convertSvgDataUrlToPng(sample1.base64),
      convertSvgDataUrlToPng(sample2.base64),
    ]);

    const d1: UploadedDrawing = {
      id: `draw-sample-1`,
      name: sample1.name.replace('.svg', '.png'),
      size: 4500,
      type: png1.mimeType,
      previewUrl: png1.dataUrl,
      base64: png1.dataUrl,
      tag: 'denah',
    };

    const d2: UploadedDrawing = {
      id: `draw-sample-2`,
      name: sample2.name.replace('.svg', '.png'),
      size: 3200,
      type: png2.mimeType,
      previewUrl: png2.dataUrl,
      base64: png2.dataUrl,
      tag: 'struktur',
    };

    onDrawingsChange([...drawings, d1, d2]);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700">
          Gambar Kerja <span className="text-slate-400 font-normal">(opsional)</span>
        </label>

        {drawings.length === 0 ? (
          <button
            type="button"
            onClick={loadSampleDrawings}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 underline underline-offset-2 transition-colors cursor-pointer"
          >
            Muat contoh gambar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onDrawingsChange([])}
            className="text-xs text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
          >
            Hapus semua
          </button>
        )}
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`border border-dashed rounded-lg px-4 py-4 text-center cursor-pointer transition-colors ${
          isDragging
            ? 'border-slate-900 bg-slate-100'
            : 'border-slate-300 hover:border-slate-400 bg-slate-50/70'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png, image/jpeg, image/webp, image/svg+xml"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="flex items-center justify-center gap-2.5 text-xs text-slate-600">
          <Upload className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            Tarik gambar denah/sketsa ke sini atau <span className="font-medium text-slate-900 underline underline-offset-2">pilih file</span>
          </span>
          <span className="text-slate-400 hidden sm:inline">· PNG, JPG, WEBP</span>
        </div>
      </div>

      {drawings.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          {drawings.map((draw) => (
            <div
              key={draw.id}
              className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col"
            >
              <div
                className="h-24 bg-slate-950 relative overflow-hidden flex items-center justify-center cursor-pointer"
                onClick={() => setSelectedPreview(draw)}
              >
                <img
                  src={draw.previewUrl}
                  alt={draw.name}
                  className="w-full h-full object-contain p-1"
                />
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="p-1.5 rounded-full bg-white text-slate-900">
                    <ZoomIn className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>

              <div className="p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-medium text-slate-800 truncate" title={draw.name}>
                    {draw.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeDrawing(draw.id)}
                    className="text-slate-400 hover:text-red-600 p-0.5 rounded transition-colors cursor-pointer"
                    title="Hapus"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <select
                  value={draw.tag || 'denah'}
                  onChange={(e) => updateTag(draw.id, e.target.value as UploadedDrawing['tag'])}
                  className="text-[11px] bg-slate-50 border border-slate-200 text-slate-700 rounded px-2 py-1 focus:outline-none focus:border-slate-900 w-full"
                >
                  {TAG_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedPreview(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {selectedPreview.name}
              </div>
              <button
                type="button"
                onClick={() => setSelectedPreview(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-950">
              <img
                src={selectedPreview.previewUrl}
                alt={selectedPreview.name}
                className="max-h-[70vh] object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
