import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ProjectFormData, UploadedDrawing } from '../types/bq';
import { PROJECT_TEMPLATES, AHM_LOCATIONS } from '../data/projectTemplates';
import { DrawingUploader } from './DrawingUploader';

interface ProjectInputFormProps {
  formData: ProjectFormData;
  drawings: UploadedDrawing[];
  onFormDataChange: (data: ProjectFormData) => void;
  onDrawingsChange: (drawings: UploadedDrawing[]) => void;
  onSubmit: () => void;
  isLoading: boolean;
  loadingStepText: string;
}

export const ProjectInputForm: React.FC<ProjectInputFormProps> = ({
  formData,
  drawings,
  onFormDataChange,
  onDrawingsChange,
  onSubmit,
  isLoading,
  loadingStepText,
}) => {
  const [showExample, setShowExample] = useState(false);

  const handleClearForm = () => {
    onFormDataChange({
      ...formData,
      projectName: '',
      estimatedBuildingAreaM2: 0,
      description: '',
    });
  };

  const handleFieldChange = (field: keyof ProjectFormData, value: string | number) => {
    onFormDataChange({
      ...formData,
      [field]: value,
    });
  };

  const isDisabled = isLoading || (!formData.description.trim() && drawings.length === 0);
  const isTemplateExample = PROJECT_TEMPLATES.some(
    (t) => t.description === formData.description
  );

  return (
    <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Buat Bill of Quantities
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Standar SNI AHSP PUPR · Fasilitas Pabrik AHM
          </p>
        </div>
        <button
          type="button"
          onClick={handleClearForm}
          className="text-xs text-slate-500 hover:text-slate-900 self-start sm:self-auto cursor-pointer"
        >
          Kosongkan
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
        <div className="sm:col-span-5">
          <label className="text-xs font-medium text-slate-700 block mb-1.5">
            Nama Proyek
          </label>
          <input
            type="text"
            value={formData.projectName}
            onChange={(e) => handleFieldChange('projectName', e.target.value)}
            placeholder="Contoh: Sekat Ruang Kontrol"
            className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900 transition-colors"
          />
        </div>

        <div className="sm:col-span-5">
          <label className="text-xs font-medium text-slate-700 block mb-1.5">
            Lokasi
          </label>
          <select
            value={formData.location}
            onChange={(e) => handleFieldChange('location', e.target.value)}
            className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-xs text-slate-900 focus:outline-none focus:border-slate-900 transition-colors"
          >
            {AHM_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-slate-700 block mb-1.5">
            Luas (m²)
          </label>
          <input
            type="number"
            value={formData.estimatedBuildingAreaM2 || ''}
            onChange={(e) => handleFieldChange('estimatedBuildingAreaM2', Number(e.target.value))}
            placeholder="120"
            className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900 font-mono tabular-nums transition-colors"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-700">
            Lingkup Pekerjaan
          </label>
          <div className="flex items-center gap-3 text-[11px]">
            <button
              type="button"
              onClick={() => setShowExample((prev) => !prev)}
              className="text-slate-600 hover:text-slate-900 underline underline-offset-2 transition-colors cursor-pointer"
            >
              {showExample ? 'Tutup contoh' : 'Contoh penulisan'}
            </button>
            {formData.description && (
              <button
                type="button"
                onClick={() => handleFieldChange('description', '')}
                className="text-slate-400 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Hapus teks
              </button>
            )}
            <span className="text-slate-400 tabular-nums">
              {formData.description.length} karakter
            </span>
          </div>
        </div>

        <textarea
          rows={6}
          value={formData.description}
          onChange={(e) => handleFieldChange('description', e.target.value)}
          placeholder="Jelaskan pekerjaan yang ingin dilakukan, ukuran (panjang, lebar, tinggi), jumlah unit, serta spesifikasi material yang digunakan..."
          className={`w-full bg-white border border-slate-200 rounded-lg p-3 text-xs placeholder-slate-400 focus:outline-none focus:border-slate-900 leading-relaxed transition-colors ${
            isTemplateExample ? 'text-slate-900/40 focus:text-slate-900/65' : 'text-slate-900'
          }`}
        />

        {showExample && (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-700">Contoh penulisan yang disarankan</span>
              <button
                type="button"
                onClick={() => {
                  handleFieldChange('description', PROJECT_TEMPLATES[0].description);
                  setShowExample(false);
                }}
                className="text-xs font-medium text-slate-900 underline underline-offset-2 hover:opacity-75 cursor-pointer"
              >
                Gunakan contoh
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-500 leading-relaxed">
              {PROJECT_TEMPLATES[0].description}
            </pre>
          </div>
        )}
      </div>

      <DrawingUploader
        drawings={drawings}
        onDrawingsChange={onDrawingsChange}
      />

      <div className="pt-1">
        <button
          type="button"
          disabled={isDisabled}
          onClick={onSubmit}
          className={`w-full h-11 px-5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            isDisabled
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
              : 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
          }`}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{loadingStepText || 'Menyusun BQ...'}</span>
            </>
          ) : (
            <span>Buat BQ</span>
          )}
        </button>
      </div>
    </div>
  );
};
