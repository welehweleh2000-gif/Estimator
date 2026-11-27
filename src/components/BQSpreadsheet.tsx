import React, { useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  ChevronDown,
  ChevronRight,
  Sparkles,
  SlidersHorizontal,
  ShieldAlert,
  Share2,
  Check,
} from 'lucide-react';
import { BQProject, BQCategory, BQItem } from '../types/bq';
import { formatRupiah, formatNumber, terbilang } from '../utils/numberFormat';
import { detectSpecialCertifications } from '../utils/certificationDetector';
import { encodeProjectToUrl, copyTextToClipboard } from '../utils/shareLink';

interface BQSpreadsheetProps {
  project: BQProject;
  onProjectUpdate: (updatedProject: BQProject) => void;
  onOpenRefinement: () => void;
  onBackToInput: () => void;
}

export const BQSpreadsheet: React.FC<BQSpreadsheetProps> = ({
  project,
  onProjectUpdate,
  onOpenRefinement,
  onBackToInput,
}) => {
  const [activeTab, setActiveTab] = useState<'rincian' | 'rekap' | 'volume' | 'analisis'>('rincian');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [showAllCoefficients, setShowAllCoefficients] = useState(false);
  const [expandedCoeffItems, setExpandedCoeffItems] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const handleShareLink = async () => {
    try {
      const shareUrl = await encodeProjectToUrl(project);
      window.history.replaceState(null, '', shareUrl.slice(window.location.origin.length));
      const copied = await copyTextToClipboard(shareUrl);
      if (copied) {
        setLinkCopied(true);
        window.setTimeout(() => setLinkCopied(false), 2500);
      }
    } catch (err) {
      console.error('Failed to generate share link:', err);
    }
  };

  const [editingCell, setEditingCell] = useState<{
    catId: string;
    itemId: string;
    field: 'name' | 'unit' | 'volume' | 'unitPrice' | 'volumeFormula' | 'sniCode';
  } | null>(null);
  const [editValue, setEditValue] = useState<string>('');

  const toggleItemCoefficients = (itemId: string) => {
    setExpandedCoeffItems((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const recalculateProject = (
    categories: BQCategory[],
    overhead = project.overheadPercent,
    ppn = project.ppnPercent
  ): BQProject => {
    let grandSubtotal = 0;
    const newCategories = categories.map((cat) => {
      let catSubtotal = 0;
      const items = cat.items.map((it) => {
        const itemTotal = Math.round((Number(it.volume) || 0) * (Number(it.unitPrice) || 0));
        catSubtotal += itemTotal;
        return {
          ...it,
          totalPrice: itemTotal,
        };
      });
      grandSubtotal += catSubtotal;
      return {
        ...cat,
        items,
        subtotal: catSubtotal,
      };
    });

    const overheadAmt = Math.round(grandSubtotal * (overhead / 100));
    const beforeTax = grandSubtotal + overheadAmt;
    const ppnAmt = Math.round(beforeTax * (ppn / 100));
    const grandTotal = beforeTax + ppnAmt;

    return {
      ...project,
      categories: newCategories,
      subtotal: grandSubtotal,
      overheadPercent: overhead,
      ppnPercent: ppn,
      grandTotal,
      updatedAt: new Date().toISOString(),
    };
  };

  const startEdit = (
    catId: string,
    itemId: string,
    field: 'name' | 'unit' | 'volume' | 'unitPrice' | 'volumeFormula' | 'sniCode',
    currentVal: string | number | undefined
  ) => {
    setEditingCell({ catId, itemId, field });
    setEditValue(String(currentVal ?? ''));
  };

  const saveEdit = () => {
    if (!editingCell) return;
    const { catId, itemId, field } = editingCell;

    const newCategories = project.categories.map((cat) => {
      if (cat.id !== catId) return cat;
      const newItems = cat.items.map((item) => {
        if (item.id !== itemId) return item;
        let updatedVal: string | number = editValue;
        if (field === 'volume' || field === 'unitPrice') {
          updatedVal = parseFloat(editValue) || 0;
        }
        return {
          ...item,
          [field]: updatedVal,
        };
      });
      return { ...cat, items: newItems };
    });

    onProjectUpdate(recalculateProject(newCategories));
    setEditingCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      saveEdit();
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const addItem = (catId: string) => {
    const targetCat = project.categories.find((c) => c.id === catId);
    if (!targetCat) return;

    const newItem: BQItem = {
      id: `item-custom-${Date.now()}`,
      itemCode: `${targetCat.code}.${targetCat.items.length + 1}`,
      sniCode: 'SNI PUPR A.4.7.1.10',
      name: 'Item Pekerjaan Baru',
      specification: '',
      unit: 'm2',
      volume: 1,
      volumeFormula: '1.0 x 1.0 = 1.0',
      unitPrice: 0,
      totalPrice: 0,
    };

    const newCategories = project.categories.map((c) =>
      c.id === catId ? { ...c, items: [...c.items, newItem] } : c
    );

    onProjectUpdate(recalculateProject(newCategories));
  };

  const deleteItem = (catId: string, itemId: string) => {
    if (confirmDeleteId !== itemId) {
      setConfirmDeleteId(itemId);
      window.setTimeout(() => {
        setConfirmDeleteId((curr) => (curr === itemId ? null : curr));
      }, 3000);
      return;
    }

    const newCategories = project.categories.map((c) =>
      c.id === catId ? { ...c, items: c.items.filter((it) => it.id !== itemId) } : c
    );
    setConfirmDeleteId(null);
    onProjectUpdate(recalculateProject(newCategories));
  };

  const addCategory = () => {
    const catCode = `DIV-0${project.categories.length + 1}`;
    const newCat: BQCategory = {
      id: `cat-custom-${Date.now()}`,
      code: catCode,
      title: 'PEKERJAAN TAMBAHAN',
      items: [
        {
          id: `item-init-${Date.now()}`,
          itemCode: `${catCode}.1`,
          name: 'Uraian pekerjaan baru',
          unit: 'ls',
          volume: 1,
          volumeFormula: '1 Ls',
          unitPrice: 0,
          totalPrice: 0,
        },
      ],
      subtotal: 0,
    };

    onProjectUpdate(recalculateProject([...project.categories, newCat]));
  };

  const filteredCategories = project.categories.filter((cat) => {
    if (selectedCategoryFilter !== 'all' && cat.id !== selectedCategoryFilter) {
      return false;
    }
    return true;
  });

  const costPerM2 =
    project.estimatedBuildingAreaM2 > 0
      ? Math.round(project.grandTotal / project.estimatedBuildingAreaM2)
      : 0;

  const specialCertifications = detectSpecialCertifications(project);

  return (
    <div className="space-y-5">
      {/* Clean Project Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 min-w-0">
          <button
            type="button"
            onClick={onBackToInput}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer print:hidden"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ubah Input</span>
          </button>

          <h1 className="text-xl font-bold tracking-tight text-slate-900 truncate">
            {project.projectName}
          </h1>

          <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
            <span>{project.location}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{project.estimatedBuildingAreaM2} m²</span>
            <span aria-hidden="true">·</span>
            <span>{project.sniStandard || 'SNI AHSP PUPR 1/2022'}</span>
          </div>
        </div>

        <div className="flex items-baseline gap-6 shrink-0">
          <div className="text-left md:text-right">
            <div className="text-[11px] text-slate-500">Biaya / m²</div>
            <div className="text-sm font-mono font-semibold text-slate-700 tabular-nums">
              {formatRupiah(costPerM2)}
            </div>
          </div>
          <div className="text-left md:text-right">
            <div className="text-[11px] text-slate-500">Grand Total</div>
            <div className="text-lg font-mono font-bold text-emerald-700 tabular-nums">
              {formatRupiah(project.grandTotal)}
            </div>
          </div>
        </div>
      </div>

      {specialCertifications.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-amber-50/70 border border-amber-200/80 text-xs text-amber-950">
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-medium">Potensi Sertifikasi Khusus:</span>
            <span className="text-amber-800">
              {specialCertifications.map((c) => c.title).join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('analisis')}
            className="text-xs font-medium text-amber-900 hover:underline self-start sm:self-auto shrink-0 cursor-pointer print:hidden"
          >
            Lihat kriteria
          </button>
        </div>
      )}

      {/* Tabs & Secondary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {[
            { id: 'rincian', label: 'Rincian' },
            { id: 'rekap', label: 'Rekap' },
            { id: 'volume', label: 'Volume' },
            { id: 'analisis', label: 'Analisis' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShareLink}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              linkCopied
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : 'text-slate-700 bg-white border-slate-200 hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{linkCopied ? 'Link Disalin' : 'Bagikan Link'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenRefinement}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Revisi AI</span>
          </button>
        </div>
      </div>

      {/* TAB 1: RINCIAN */}
      {activeTab === 'rincian' && (
        <div className="space-y-3">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 print:hidden">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari uraian atau kode SNI..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-8.5 bg-white border border-slate-200 rounded-lg pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowAllCoefficients((prev) => !prev)}
                className={`h-8.5 px-3 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showAllCoefficients
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Koefisien SNI</span>
              </button>

              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="h-8.5 bg-white border border-slate-200 text-slate-700 text-xs rounded-lg px-2.5 focus:outline-none focus:border-slate-900"
              >
                <option value="all">Semua Divisi</option>
                {project.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.code} · {cat.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={addCategory}
                className="h-8.5 px-3 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Divisi</span>
              </button>
            </div>
          </div>

          {/* Clean Spreadsheet Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 border-b border-slate-200 font-semibold text-[11px]">
                    <th className="py-2.5 px-3 w-12 text-center">No</th>
                    <th className="py-2.5 px-4 min-w-[260px]">Uraian Pekerjaan</th>
                    <th className="py-2.5 px-3 w-16 text-center">Sat</th>
                    <th className="py-2.5 px-3 w-20 text-right">Volume</th>
                    <th className="py-2.5 px-4 min-w-[220px]">Rumus Volume</th>
                    <th className="py-2.5 px-3 w-28 text-right">Harga Satuan</th>
                    <th className="py-2.5 px-4 w-32 text-right">Jumlah</th>
                    <th className="py-2.5 px-2 w-12 text-center print:hidden"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCategories.map((category) => {
                    const isCollapsed = collapsedCategories[category.id];
                    const items = category.items.filter((item) => {
                      if (!searchQuery) return true;
                      const q = searchQuery.toLowerCase();
                      return (
                        item.name.toLowerCase().includes(q) ||
                        item.itemCode.toLowerCase().includes(q) ||
                        (item.sniCode && item.sniCode.toLowerCase().includes(q)) ||
                        (item.specification && item.specification.toLowerCase().includes(q))
                      );
                    });

                    return (
                      <React.Fragment key={category.id}>
                        {/* Category Header */}
                        <tr className="bg-slate-50/70 border-t border-slate-200">
                          <td colSpan={6} className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => toggleCategoryCollapse(category.id)}
                              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 hover:text-slate-600 cursor-pointer"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-4 h-4 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                              )}
                              <span className="font-mono text-slate-500">{category.code}</span>
                              <span>{category.title}</span>
                              <span className="text-slate-400 font-normal">
                                ({category.items.length})
                              </span>
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(category.subtotal)}
                          </td>
                          <td className="py-2.5 px-2 text-center print:hidden">
                            <button
                              type="button"
                              onClick={() => addItem(category.id)}
                              className="p-1 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
                              title="Tambah item"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>

                        {/* Items */}
                        {!isCollapsed &&
                          items.map((item, idx) => {
                            const hasCoeffs =
                              Array.isArray(item.sniCoefficients) && item.sniCoefficients.length > 0;
                            const isCoeffVisible =
                              showAllCoefficients || Boolean(expandedCoeffItems[item.id]);

                            return (
                              <React.Fragment key={item.id}>
                                <tr className="hover:bg-slate-50/80 transition-colors group align-top">
                                  <td className="py-3 px-3 text-center text-slate-400 tabular-nums">
                                    {idx + 1}
                                  </td>

                                  <td className="py-3 px-4">
                                    {editingCell?.itemId === item.id && editingCell?.field === 'name' ? (
                                      <input
                                        type="text"
                                        autoFocus
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        onBlur={saveEdit}
                                        onKeyDown={handleKeyDown}
                                        className="w-full bg-white border border-slate-900 rounded px-2 py-1 text-xs text-slate-900"
                                      />
                                    ) : (
                                      <div
                                        onClick={() => startEdit(category.id, item.id, 'name', item.name)}
                                        className="font-medium text-slate-900 cursor-pointer hover:text-blue-700"
                                      >
                                        {item.name}
                                      </div>
                                    )}

                                    <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[11px] text-slate-500">
                                      {editingCell?.itemId === item.id && editingCell?.field === 'sniCode' ? (
                                        <input
                                          type="text"
                                          autoFocus
                                          value={editValue}
                                          onChange={(e) => setEditValue(e.target.value)}
                                          onBlur={saveEdit}
                                          onKeyDown={handleKeyDown}
                                          className="bg-white border border-slate-900 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-900"
                                        />
                                      ) : (
                                        <span
                                          onClick={() =>
                                            startEdit(
                                              category.id,
                                              item.id,
                                              'sniCode',
                                              item.sniCode || 'SNI PUPR'
                                            )
                                          }
                                          className="font-mono text-slate-500 hover:text-slate-900 cursor-pointer"
                                          title="Klik untuk ubah kode SNI"
                                        >
                                          {item.sniCode || 'SNI PUPR'}
                                        </span>
                                      )}

                                      {item.specification && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="truncate max-w-[260px]" title={item.specification}>
                                            {item.specification}
                                          </span>
                                        </>
                                      )}

                                      {hasCoeffs && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <button
                                            type="button"
                                            onClick={() => toggleItemCoefficients(item.id)}
                                            className="text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                                          >
                                            {isCoeffVisible
                                              ? 'Tutup koefisien'
                                              : `Koefisien (${item.sniCoefficients!.length})`}
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </td>

                                  <td className="py-3 px-3 text-center text-slate-600">
                                    {editingCell?.itemId === item.id && editingCell?.field === 'unit' ? (
                                      <input
                                        type="text"
                                        autoFocus
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        onBlur={saveEdit}
                                        onKeyDown={handleKeyDown}
                                        className="w-14 bg-white border border-slate-900 rounded px-1 py-0.5 text-center text-xs text-slate-900"
                                      />
                                    ) : (
                                      <span
                                        onClick={() => startEdit(category.id, item.id, 'unit', item.unit)}
                                        className="cursor-pointer hover:text-slate-900"
                                      >
                                        {item.unit}
                                      </span>
                                    )}
                                  </td>

                                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                                    {editingCell?.itemId === item.id && editingCell?.field === 'volume' ? (
                                      <input
                                        type="number"
                                        step="any"
                                        autoFocus
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        onBlur={saveEdit}
                                        onKeyDown={handleKeyDown}
                                        className="w-20 bg-white border border-slate-900 rounded px-1.5 py-0.5 text-right text-xs text-slate-900"
                                      />
                                    ) : (
                                      <span
                                        onClick={() => startEdit(category.id, item.id, 'volume', item.volume)}
                                        className="cursor-pointer hover:text-blue-700"
                                      >
                                        {formatNumber(item.volume, 2)}
                                      </span>
                                    )}
                                  </td>

                                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500 min-w-[220px] max-w-[300px]">
                                    {editingCell?.itemId === item.id &&
                                    editingCell?.field === 'volumeFormula' ? (
                                      <textarea
                                        rows={2}
                                        autoFocus
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        onBlur={saveEdit}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            saveEdit();
                                          } else if (e.key === 'Escape') {
                                            setEditingCell(null);
                                          }
                                        }}
                                        className="w-full bg-white border border-slate-900 rounded px-1.5 py-1 text-xs text-slate-900"
                                      />
                                    ) : (
                                      <div
                                        onClick={() =>
                                          startEdit(
                                            category.id,
                                            item.id,
                                            'volumeFormula',
                                            item.volumeFormula
                                          )
                                        }
                                        className="cursor-pointer hover:text-slate-900 whitespace-normal break-words leading-relaxed"
                                      >
                                        {item.volumeFormula || '-'}
                                      </div>
                                    )}
                                  </td>

                                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                                    {editingCell?.itemId === item.id &&
                                    editingCell?.field === 'unitPrice' ? (
                                      <input
                                        type="number"
                                        autoFocus
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        onBlur={saveEdit}
                                        onKeyDown={handleKeyDown}
                                        className="w-24 bg-white border border-slate-900 rounded px-1.5 py-0.5 text-right text-xs text-slate-900"
                                      />
                                    ) : (
                                      <span
                                        onClick={() =>
                                          startEdit(category.id, item.id, 'unitPrice', item.unitPrice)
                                        }
                                        className="cursor-pointer hover:text-blue-700"
                                      >
                                        {formatNumber(item.unitPrice, 0)}
                                      </span>
                                    )}
                                  </td>

                                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                                    {formatRupiah(item.totalPrice)}
                                  </td>

                                  <td className="py-3 px-2 text-center print:hidden">
                                    <button
                                      type="button"
                                      onClick={() => deleteItem(category.id, item.id)}
                                      className={`p-1 rounded transition-opacity cursor-pointer ${
                                        confirmDeleteId === item.id
                                          ? 'text-red-600 bg-red-50 opacity-100 text-[10px] font-semibold px-1.5'
                                          : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600'
                                      }`}
                                      title="Hapus item"
                                    >
                                      {confirmDeleteId === item.id ? (
                                        'Hapus?'
                                      ) : (
                                        <Trash2 className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </td>
                                </tr>

                                {/* SNI Coefficients Sub-table */}
                                {isCoeffVisible && hasCoeffs && (
                                  <tr className="bg-slate-50/70">
                                    <td></td>
                                    <td colSpan={7} className="py-3 px-4">
                                      <div className="border border-slate-200 bg-white rounded-lg p-3 space-y-2">
                                        <div className="flex items-center justify-between text-[11px]">
                                          <span className="font-semibold text-slate-700">
                                            Koefisien SNI ({item.sniCode || 'AHSP'}) · per 1 {item.unit}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => toggleItemCoefficients(item.id)}
                                            className="text-slate-400 hover:text-slate-900 cursor-pointer"
                                          >
                                            Tutup
                                          </button>
                                        </div>

                                        <div className="overflow-x-auto">
                                          <table className="w-full text-left border-collapse text-[11px]">
                                            <thead>
                                              <tr className="border-b border-slate-200 text-slate-500">
                                                <th className="py-1.5 pr-3 font-medium">Kategori</th>
                                                <th className="py-1.5 pr-3 font-medium">Komponen</th>
                                                <th className="py-1.5 px-2 text-center font-medium">Sat</th>
                                                <th className="py-1.5 px-2 text-right font-medium">Koefisien</th>
                                                <th className="py-1.5 px-2 text-right font-medium">Kebutuhan</th>
                                                <th className="py-1.5 px-2 text-right font-medium">Harga Dasar</th>
                                                <th className="py-1.5 pl-2 text-right font-medium">Subtotal</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                              {item.sniCoefficients!.map((coef, cIdx) => {
                                                const totalNeed =
                                                  (Number(coef.coefficient) || 0) *
                                                  (Number(item.volume) || 0);
                                                return (
                                                  <tr key={cIdx}>
                                                    <td className="py-1.5 pr-3 text-slate-500">
                                                      {coef.category}
                                                    </td>
                                                    <td className="py-1.5 pr-3 text-slate-800">
                                                      {coef.resourceName}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-center text-slate-500">
                                                      {coef.unit}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-700">
                                                      {formatNumber(coef.coefficient, 4)}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right font-mono tabular-nums font-medium text-slate-900">
                                                      {formatNumber(totalNeed, 2)} {coef.unit}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-600">
                                                      {formatNumber(coef.unitRate, 0)}
                                                    </td>
                                                    <td className="py-1.5 pl-2 text-right font-mono tabular-nums font-medium text-slate-900">
                                                      {formatRupiah(
                                                        coef.subtotalPerUnit ||
                                                          Math.round(coef.coefficient * coef.unitRate)
                                                      )}
                                                    </td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Summary */}
            <div className="bg-slate-50/70 p-4 border-t border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-3 text-xs text-slate-600">
                <div className="flex items-center gap-4 flex-wrap">
                  <label className="inline-flex items-center gap-2">
                    <span>Overhead</span>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={project.overheadPercent}
                      onChange={(e) =>
                        onProjectUpdate(
                          recalculateProject(
                            project.categories,
                            Number(e.target.value),
                            project.ppnPercent
                          )
                        )
                      }
                      className="w-14 h-7 bg-white border border-slate-200 rounded px-2 text-slate-900 text-center font-mono tabular-nums"
                    />
                    <span>%</span>
                  </label>

                  <label className="inline-flex items-center gap-2">
                    <span>PPN</span>
                    <select
                      value={project.ppnPercent}
                      onChange={(e) =>
                        onProjectUpdate(
                          recalculateProject(
                            project.categories,
                            project.overheadPercent,
                            Number(e.target.value)
                          )
                        )
                      }
                      className="h-7 bg-white border border-slate-200 rounded px-2 text-slate-900 font-mono tabular-nums"
                    >
                      <option value="11">11%</option>
                      <option value="12">12%</option>
                      <option value="0">0%</option>
                    </select>
                  </label>
                </div>

                <div className="text-[11px] text-slate-500">
                  Terbilang: <span className="italic text-slate-700">{terbilang(project.grandTotal)}</span>
                </div>
              </div>

              <div className="w-full md:w-72 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal Fisik</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatRupiah(project.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Overhead ({project.overheadPercent}%)</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(Math.round(project.subtotal * (project.overheadPercent / 100)))}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>PPN ({project.ppnPercent}%)</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(
                      Math.round(
                        (project.subtotal + project.subtotal * (project.overheadPercent / 100)) *
                          (project.ppnPercent / 100)
                      )
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    {formatRupiah(project.grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REKAP */}
      {activeTab === 'rekap' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200 font-semibold text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">No</th>
                  <th className="py-3 px-4 w-24">Kode</th>
                  <th className="py-3 px-4">Divisi Pekerjaan</th>
                  <th className="py-3 px-4 w-36 text-right">Jumlah</th>
                  <th className="py-3 px-4 w-24 text-right">Bobot</th>
                  <th className="py-3 px-4 w-44">Proporsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {project.categories.map((cat, idx) => {
                  const bobot = project.subtotal > 0 ? (cat.subtotal / project.subtotal) * 100 : 0;
                  return (
                    <tr key={cat.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 text-center text-slate-400 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{cat.code}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{cat.title}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatRupiah(cat.subtotal)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {bobot.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4">
                        <div className="w-full bg-slate-100 rounded-full h-1.5">
                          <div
                            className="bg-slate-900 h-1.5 rounded-full"
                            style={{ width: `${Math.min(bobot, 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50/70 text-xs">
                <tr>
                  <td colSpan={3} className="py-2.5 px-4 text-right text-slate-600 font-medium">
                    Subtotal Fisik
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatRupiah(project.subtotal)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                    100.0%
                  </td>
                  <td />
                </tr>
                <tr>
                  <td colSpan={3} className="py-2 px-4 text-right text-slate-500">
                    Overhead ({project.overheadPercent}%)
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(Math.round(project.subtotal * (project.overheadPercent / 100)))}
                  </td>
                  <td colSpan={2} />
                </tr>
                <tr>
                  <td colSpan={3} className="py-2 px-4 text-right text-slate-500">
                    PPN ({project.ppnPercent}%)
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(
                      Math.round(
                        (project.subtotal + project.subtotal * (project.overheadPercent / 100)) *
                          (project.ppnPercent / 100)
                      )
                    )}
                  </td>
                  <td colSpan={2} />
                </tr>
                <tr className="border-t border-slate-200 text-sm font-bold">
                  <td colSpan={3} className="py-3 px-4 text-right text-slate-900">
                    Grand Total
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {formatRupiah(project.grandTotal)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: VOLUME (QTO) */}
      {activeTab === 'volume' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200 font-semibold text-[11px]">
                  <th className="py-2.5 px-3 w-12 text-center">No</th>
                  <th className="py-2.5 px-4 min-w-[200px]">Uraian Pekerjaan</th>
                  <th className="py-2.5 px-2 w-14 text-center">Sat</th>
                  <th className="py-2.5 px-3 w-16 text-right">P</th>
                  <th className="py-2.5 px-3 w-16 text-right">L</th>
                  <th className="py-2.5 px-3 w-16 text-right">T</th>
                  <th className="py-2.5 px-3 w-16 text-right">Jml</th>
                  <th className="py-2.5 px-4 min-w-[240px]">Rumus</th>
                  <th className="py-2.5 px-4 w-24 text-right">Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {project.categories.flatMap((cat, cIdx) =>
                  cat.items.map((it, iIdx) => {
                    const dim = it.dimensionTakeoff;
                    return (
                      <tr key={it.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 text-center text-slate-400 font-mono tabular-nums">
                          {cIdx + 1}.{iIdx + 1}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {it.name}
                          <div className="text-[11px] font-mono text-slate-400 font-normal">
                            {it.sniCode || 'SNI PUPR'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center text-slate-500">{it.unit}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {dim?.length !== undefined && dim?.length !== null
                            ? formatNumber(Number(dim.length), 2)
                            : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {dim?.width !== undefined && dim?.width !== null
                            ? formatNumber(Number(dim.width), 2)
                            : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {dim?.height !== undefined && dim?.height !== null
                            ? formatNumber(Number(dim.height), 2)
                            : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {dim?.pieces !== undefined && dim?.pieces !== null
                            ? formatNumber(Number(dim.pieces), 2)
                            : '-'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-normal break-words">
                          {it.volumeFormula || '-'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatNumber(it.volume, 2)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ANALISIS */}
      {activeTab === 'analisis' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Ringkasan &amp; Temuan Teknis</h3>

            {project.summaryNotes && (
              <p className="text-xs text-slate-600 leading-relaxed">{project.summaryNotes}</p>
            )}

            {project.keyTakeoffFindings && project.keyTakeoffFindings.length > 0 && (
              <ol className="divide-y divide-slate-100 text-xs text-slate-700">
                {project.keyTakeoffFindings.map((finding, idx) => (
                  <li key={idx} className="py-2.5 flex gap-3">
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{finding}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Ringkasan Anggaran</h3>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Luas Area</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {project.estimatedBuildingAreaM2} m²
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Biaya per m²</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatRupiah(costPerM2)} / m²
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Subtotal Pekerjaan Fisik</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {formatRupiah(project.subtotal)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Estimasi Durasi</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {project.estimatedDurationWeeks || 8} minggu
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Grand Total (incl. Overhead &amp; PPN)</span>
                <span className="font-mono tabular-nums font-bold text-emerald-700">
                  {formatRupiah(project.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Potensi Sertifikasi Pekerjaan Khusus
            </h3>

            {specialCertifications.length === 0 ? (
              <p className="text-xs text-slate-500">
                Tidak terdeteksi pekerjaan yang memerlukan sertifikasi khusus (ketinggian &gt; 2 m, galian &gt; 1,5 m, atau pekerjaan api/pengelasan).
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {specialCertifications.map((cert) => (
                  <div
                    key={cert.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{cert.title}</div>
                      <div className="text-slate-500 mt-0.5">Pemicu: {cert.reason}</div>
                    </div>
                    <div className="font-mono text-[11px] text-amber-800 shrink-0">
                      {cert.criteria}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
