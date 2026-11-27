import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';

interface AIRefinementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitRefinement: (instruction: string) => void;
  isLoading: boolean;
}

const QUICK_PROMPTS = [
  'Ganti partisi gypsum ke sandwich panel PU 50mm',
  'Tambah marka K3 safety line sepanjang 60 m',
  'Ubah epoxy lantai ke self-leveling 1000 micron',
  'Tambah insulasi rockwool pada rongga sekat',
];

export const AIRefinementModal: React.FC<AIRefinementModalProps> = ({
  isOpen,
  onClose,
  onSubmitRefinement,
  isLoading,
}) => {
  const [instruction, setInstruction] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruction.trim() || isLoading) return;
    onSubmitRefinement(instruction);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">Revisi BQ</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <textarea
              rows={4}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Tuliskan perubahan material, ukuran, atau item yang ingin ditambahkan..."
              className="w-full bg-white border border-slate-200 rounded-lg p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setInstruction(p)}
                className="text-[11px] px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-400 transition-colors text-left cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLoading || !instruction.trim()}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Memperbarui...</span>
                </>
              ) : (
                <span>Terapkan Revisi</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
