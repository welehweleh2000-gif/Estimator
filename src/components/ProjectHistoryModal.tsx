import React from 'react';
import { X, Trash2, Download, ArrowRight } from 'lucide-react';
import { BQProject } from '../types/bq';
import { formatRupiah } from '../utils/numberFormat';
import { exportBQToExcel } from '../utils/excelExport';

interface ProjectHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedProjects: BQProject[];
  onLoadProject: (project: BQProject) => void;
  onDeleteProject: (id: string) => void;
}

export const ProjectHistoryModal: React.FC<ProjectHistoryModalProps> = ({
  isOpen,
  onClose,
  savedProjects,
  onLoadProject,
  onDeleteProject,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-5 shadow-xl space-y-4 max-h-[82vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">Riwayat Proyek</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {savedProjects.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              Belum ada proyek tersimpan.
            </div>
          ) : (
            savedProjects.map((p) => (
              <div
                key={p.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {p.projectName}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                    <span className="tabular-nums">{p.estimatedBuildingAreaM2} m²</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[220px]">{p.location || 'Indonesia'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(p.updatedAt || p.createdAt).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                  <div className="text-xs font-mono font-semibold text-emerald-700 tabular-nums pt-0.5">
                    {formatRupiah(p.grandTotal)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => exportBQToExcel(p)}
                    className="p-2 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Unduh Excel"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLoadProject(p);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Buka</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
