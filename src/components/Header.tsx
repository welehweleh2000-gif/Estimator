import React from 'react';
import { Download } from 'lucide-react';
import { BQProject } from '../types/bq';
import { exportBQToExcel } from '../utils/excelExport';

interface HeaderProps {
  currentProject: BQProject | null;
  savedCount: number;
  onNewProject: () => void;
  onOpenHistory: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentProject,
  savedCount,
  onNewProject,
  onOpenHistory,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={onNewProject}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity"
        >
          EstimatorAI
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={onNewProject}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              !currentProject ? 'text-slate-900 font-semibold' : 'hover:text-slate-900'
            }`}
          >
            Buat BQ
          </button>
          <button
            type="button"
            onClick={onOpenHistory}
            className="whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors tabular-nums"
          >
            Riwayat{savedCount > 0 ? ` (${savedCount})` : ''}
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          {currentProject ? (
            <button
              type="button"
              onClick={() => exportBQToExcel(currentProject)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Excel</span>
            </button>
          ) : (
            <div className="w-24 hidden sm:block" aria-hidden="true" />
          )}
        </div>
      </div>
    </header>
  );
};
