import ExcelJS from 'exceljs';
import { BQProject } from '../types/bq';
import { detectSpecialCertifications } from './certificationDetector';

function toRoman(num: number): string {
  const romans: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, Math.floor(num));
  let result = '';
  for (const [val, sym] of romans) {
    while (n >= val) {
      result += sym;
      n -= val;
    }
  }
  return result;
}

function estimateRowHeight(text: string, charsPerLine = 54, lineHeight = 13.5, minHeight = 20): number {
  if (!text) return minHeight;
  const paragraphs = text.split('\n');
  let totalLines = 0;
  for (const p of paragraphs) {
    totalLines += Math.max(1, Math.ceil(p.length / charsPerLine));
  }
  return Math.max(minHeight, totalLines * lineHeight + 6);
}

const THIN_BORDER: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FF000000' } };
const MEDIUM_BORDER: Partial<ExcelJS.Border> = { style: 'medium', color: { argb: 'FF000000' } };

const ALL_THIN_BORDERS: Partial<ExcelJS.Borders> = {
  top: THIN_BORDER,
  left: THIN_BORDER,
  bottom: THIN_BORDER,
  right: THIN_BORDER,
};

export async function exportBQToExcel(project: BQProject) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EstimatorAI';
  wb.created = new Date();

  // =========================================================
  // SHEET 1: BILL OF QUANTITY (Format Formal PDF AHM)
  // =========================================================
  const ws = wb.addWorksheet('BILL OF QUANTITY', {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.45,
        bottom: 0.45,
        header: 0.2,
        footer: 0.2,
      },
    },
    views: [{ showGridLines: true }],
  });

  ws.columns = [
    { key: 'no', width: 6.5 },
    { key: 'jenis', width: 54 },
    { key: 'satuan', width: 10 },
    { key: 'volume', width: 11 },
    { key: 'hargaSatuan', width: 17 },
    { key: 'jumlah', width: 17 },
    { key: 'subTotal', width: 17 },
  ];

  // Top Header Block (matching AHM PDF with PNG logo)
  let logoAdded = false;
  try {
    const res = await fetch('/assets/aistudio/image_d8ee14e7.png');
    if (res.ok) {
      const arrayBuffer = await res.arrayBuffer();
      const imageId = wb.addImage({
        buffer: arrayBuffer,
        extension: 'png',
      });
      ws.addImage(imageId, {
        tl: { col: 1.05, row: 0.15 },
        ext: { width: 150, height: 52 },
      });
      logoAdded = true;
    }
  } catch {
    // fallback to text below if image fetch fails
  }

  if (!logoAdded) {
    ws.mergeCells('B1:B2');
    const ahmCell = ws.getCell('B1');
    ahmCell.value = 'AHM';
    ahmCell.font = { name: 'Arial', size: 22, bold: true, italic: true, color: { argb: 'FFCC0000' } };
    ahmCell.alignment = { vertical: 'bottom', horizontal: 'left' };

    const ptCell = ws.getCell('B3');
    ptCell.value = 'PT Astra Honda Motor';
    ptCell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF000000' } };
    ptCell.alignment = { vertical: 'top', horizontal: 'left' };
  }

  ws.mergeCells('C1:E1');
  const titleCell = ws.getCell('C1');
  titleCell.value = 'Bill of Quantity';
  titleCell.font = { name: 'Times New Roman', size: 10.5, bold: true, underline: true };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

  ws.getCell('C2').value = 'Pekerjaan';
  ws.getCell('C2').font = { name: 'Times New Roman', size: 10, bold: true };
  ws.mergeCells('D2:G2');
  ws.getCell('D2').value = `: ${project.projectName || '-'}`;
  ws.getCell('D2').font = { name: 'Times New Roman', size: 10, bold: true };
  ws.getCell('D2').alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

  ws.getCell('C3').value = 'Lokasi';
  ws.getCell('C3').font = { name: 'Times New Roman', size: 10, bold: true };
  ws.mergeCells('D3:G3');
  ws.getCell('D3').value = `: ${project.location || '-'}`;
  ws.getCell('D3').font = { name: 'Times New Roman', size: 10 };

  ws.getCell('C4').value = 'Budget ID';
  ws.getCell('C4').font = { name: 'Times New Roman', size: 10, bold: true };
  ws.mergeCells('D4:G4');
  ws.getCell('D4').value = ':';
  ws.getCell('D4').font = { name: 'Times New Roman', size: 10 };

  ws.getRow(1).height = 18;
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 17;
  ws.getRow(4).height = 17;
  ws.getRow(5).height = 8;

  // Table Header (Row 6)
  const headerRowNum = 6;
  const headerRow = ws.getRow(headerRowNum);
  headerRow.values = [
    'No.',
    'Jenis Pekerjaan',
    'Satuan',
    'Volume',
    'Harga Satuan\n(Rp.)',
    'Jumlah\n(Rp.)',
    'Sub. Total\n(Rp.)',
  ];
  headerRow.height = 28;

  for (let c = 1; c <= 7; c++) {
    const cell = headerRow.getCell(c);
    cell.font = { name: 'Times New Roman', size: 9.5, bold: true, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBEBEB' } };
    cell.border = {
      top: MEDIUM_BORDER,
      bottom: MEDIUM_BORDER,
      left: THIN_BORDER,
      right: THIN_BORDER,
    };
  }

  let currentRow = headerRowNum + 1;
  const categorySubtotalRefs: string[] = [];

  project.categories.forEach((cat, catIdx) => {
    const catRowNum = currentRow;
    const catRow = ws.getRow(catRowNum);

    catRow.getCell(1).value = toRoman(catIdx + 1);
    catRow.getCell(2).value = cat.title;
    catRow.height = estimateRowHeight(cat.title, 52, 13.5, 19);

    for (let c = 1; c <= 7; c++) {
      const cell = catRow.getCell(c);
      cell.font = { name: 'Times New Roman', size: 9.5, bold: true, color: { argb: 'FF000000' } };
      cell.border = ALL_THIN_BORDERS;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
      if (c === 1) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (c === 2) {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      } else if (c === 7) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
    }

    currentRow++;

    const firstItemRow = currentRow;
    cat.items.forEach((item, itemIdx) => {
      const itemRow = ws.getRow(currentRow);
      const descriptionText = item.specification
        ? `${item.name}\n${item.specification}`
        : item.name;

      const vol = Number(item.volume) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      const itemTotal = Math.round(vol * unitPrice);

      itemRow.getCell(1).value = itemIdx + 1;
      itemRow.getCell(2).value = descriptionText;
      itemRow.getCell(3).value = item.unit || '-';
      itemRow.getCell(4).value = vol;
      itemRow.getCell(5).value = unitPrice;
      itemRow.getCell(6).value = { formula: `D${currentRow}*E${currentRow}`, result: itemTotal };
      itemRow.getCell(7).value = null;

      itemRow.height = estimateRowHeight(descriptionText, 54, 13, 19);

      for (let c = 1; c <= 7; c++) {
        const cell = itemRow.getCell(c);
        cell.font = { name: 'Times New Roman', size: 9, color: { argb: 'FF000000' } };
        cell.border = ALL_THIN_BORDERS;
        if (c === 1 || c === 3) {
          cell.alignment = { vertical: 'top', horizontal: 'center' };
        } else if (c === 2) {
          cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
        } else {
          cell.alignment = { vertical: 'top', horizontal: 'right' };
        }
      }

      itemRow.getCell(4).numFmt = '#,##0.00';
      itemRow.getCell(5).numFmt = '#,##0';
      itemRow.getCell(6).numFmt = '#,##0';
      itemRow.getCell(7).numFmt = '#,##0';

      currentRow++;
    });

    const lastItemRow = currentRow - 1;
    const catSubtotalCell = ws.getCell(`G${catRowNum}`);
    if (cat.items.length > 0) {
      catSubtotalCell.value = {
        formula: `SUM(F${firstItemRow}:F${lastItemRow})`,
        result: cat.subtotal,
      };
    } else {
      catSubtotalCell.value = 0;
    }
    catSubtotalCell.numFmt = '#,##0';
    categorySubtotalRefs.push(`G${catRowNum}`);
  });

  // Blank bordered separator row at bottom of table (matching PDF)
  const spacerRow = ws.getRow(currentRow);
  spacerRow.height = 15;
  for (let c = 1; c <= 7; c++) {
    spacerRow.getCell(c).border = {
      top: THIN_BORDER,
      bottom: THIN_BORDER,
      left: THIN_BORDER,
      right: THIN_BORDER,
    };
  }
  currentRow++;

  // Summary Rows (Col F = Label, Col G = Value)
  const sumFormula = categorySubtotalRefs.length > 0 ? categorySubtotalRefs.join('+') : '0';
  const subtotalFisik = project.subtotal || 0;
  const overheadPct = Number(project.overheadPercent) || 0;
  const ppnPct = Number(project.ppnPercent) || 0;
  const overheadVal = Math.round(subtotalFisik * (overheadPct / 100));
  const ppnVal = Math.round((subtotalFisik + overheadVal) * (ppnPct / 100));
  const grandTotalVal = subtotalFisik + overheadVal + ppnVal;
  const roundedVal = Math.round(grandTotalVal / 1000) * 1000;

  const addSummaryRow = (label: string, valueOrFormula: ExcelJS.CellValue, bold = true) => {
    const row = ws.getRow(currentRow);
    row.height = 18;
    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.font = { name: 'Times New Roman', size: 9.5, bold };
      cell.border = ALL_THIN_BORDERS;
    }
    row.getCell(6).value = label;
    row.getCell(6).alignment = { vertical: 'middle', horizontal: 'left' };
    row.getCell(7).value = valueOrFormula;
    row.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' };
    row.getCell(7).numFmt = '#,##0';
    const rowRef = currentRow;
    currentRow++;
    return rowRef;
  };

  if (overheadPct > 0 || ppnPct > 0) {
    const subRow = addSummaryRow('Sub Total', { formula: sumFormula, result: subtotalFisik }, false);
    const ovhRow = addSummaryRow(
      `Overhead (${overheadPct}%)`,
      { formula: `ROUND(G${subRow}*${overheadPct / 100},0)`, result: overheadVal },
      false
    );
    const ppnRow = addSummaryRow(
      `PPN (${ppnPct}%)`,
      { formula: `ROUND((G${subRow}+G${ovhRow})*${ppnPct / 100},0)`, result: ppnVal },
      false
    );
    const totRow = addSummaryRow(
      'Total',
      { formula: `G${subRow}+G${ovhRow}+G${ppnRow}`, result: grandTotalVal },
      true
    );
    addSummaryRow('Dibulatkan', { formula: `ROUND(G${totRow},-3)`, result: roundedVal }, true);
  } else {
    const totRow = addSummaryRow('Total', { formula: sumFormula, result: subtotalFisik }, true);
    addSummaryRow('Dibulatkan', { formula: `ROUND(G${totRow},-3)`, result: roundedVal }, true);
  }

  // Gap before signature block
  ws.getRow(currentRow).height = 14;
  currentRow++;

  // Signature Block (Cols E, F, G — equal 17-char width per box) & Certification Notes (Cols A to C)
  const specialCertifications = detectSpecialCertifications(project);
  const sigStart = currentRow;

  if (specialCertifications.length > 0) {
    ws.getCell(`A${sigStart}`).value = 'Potensi Sertifikasi Khusus:';
    ws.getCell(`A${sigStart}`).font = { name: 'Times New Roman', size: 8.5, bold: true };
    ws.mergeCells(`A${sigStart}:C${sigStart}`);

    specialCertifications.forEach((cert, idx) => {
      const r = sigStart + 1 + idx;
      ws.mergeCells(`A${r}:C${r}`);
      const c = ws.getCell(`A${r}`);
      c.value = `- ${cert.title} (${cert.criteria})`;
      c.font = { name: 'Times New Roman', size: 8.5 };
      c.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    });
  }

  const sigHeaderText = `EHS-GA Operational ${project.location || 'AHM'}`;
  ws.mergeCells(`E${sigStart}:G${sigStart}`);
  const sigHeader = ws.getCell(`E${sigStart}`);
  sigHeader.value = sigHeaderText;
  sigHeader.font = { name: 'Times New Roman', size: 9.5, bold: true };
  sigHeader.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  sigHeader.border = ALL_THIN_BORDERS;
  ws.getCell(`F${sigStart}`).border = ALL_THIN_BORDERS;
  ws.getCell(`G${sigStart}`).border = ALL_THIN_BORDERS;
  ws.getRow(sigStart).height = estimateRowHeight(sigHeaderText, 44, 13, 20);
  currentRow++;

  // "Dibuat | Dibuat | Disetujui" (equal-width boxes in E, F, G)
  const sigRoleRow = currentRow;
  const roles: [string, string][] = [
    ['E', 'Dibuat'],
    ['F', 'Dibuat'],
    ['G', 'Disetujui'],
  ];
  for (const [col, label] of roles) {
    const cell = ws.getCell(`${col}${sigRoleRow}`);
    cell.value = label;
    cell.font = { name: 'Times New Roman', size: 9 };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = ALL_THIN_BORDERS;
  }
  ws.getRow(sigRoleRow).height = 17;
  currentRow++;

  // Blank signature space (4 rows x 15pt = 60pt tall for proportional square-like boxes)
  for (let i = 0; i < 4; i++) {
    const r = currentRow;
    ws.getRow(r).height = 15;
    for (const col of ['E', 'F', 'G']) {
      ws.getCell(`${col}${r}`).border = { left: THIN_BORDER, right: THIN_BORDER };
    }
    currentRow++;
  }

  // Name row
  const sigNameRow = currentRow;
  ws.getRow(sigNameRow).height = 18;
  for (const col of ['E', 'F', 'G']) {
    const cell = ws.getCell(`${col}${sigNameRow}`);
    cell.value = '( .................. )';
    cell.font = { name: 'Times New Roman', size: 9 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', shrinkToFit: true };
    cell.border = ALL_THIN_BORDERS;
  }
  currentRow++;

  // Form Code Footer (matching bottom of PDF)
  const formFooterRow = currentRow;
  ws.getRow(formFooterRow).height = 16;
  ws.getCell(`A${formFooterRow}`).value = 'FGA - ESY - 020';
  ws.getCell(`A${formFooterRow}`).font = { name: 'Times New Roman', size: 8, bold: true };
  ws.getCell(`E${formFooterRow}`).value = 'Rev. 00';
  ws.getCell(`E${formFooterRow}`).font = { name: 'Times New Roman', size: 8, bold: true };

  // =========================================================
  // SHEET 2: BUKU UKUR VOLUME (QTO)
  // =========================================================
  const wsVol = wb.addWorksheet('VOLUME (QTO)');
  wsVol.columns = [
    { key: 'no', width: 7 },
    { key: 'sni', width: 20 },
    { key: 'uraian', width: 42 },
    { key: 'sat', width: 9 },
    { key: 'p', width: 10 },
    { key: 'l', width: 10 },
    { key: 't', width: 10 },
    { key: 'jml', width: 10 },
    { key: 'rumus', width: 44 },
    { key: 'vol', width: 13 },
  ];

  const volHeader = wsVol.getRow(1);
  volHeader.values = ['No', 'Kode SNI', 'Uraian Pekerjaan', 'Satuan', 'P (m)', 'L (m)', 'T (m)', 'Jml', 'Rumus Volume', 'Volume'];
  volHeader.height = 24;
  for (let c = 1; c <= 10; c++) {
    const cell = volHeader.getCell(c);
    cell.font = { name: 'Arial', size: 9.5, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBEBEB' } };
    cell.border = ALL_THIN_BORDERS;
  }

  let volRowIdx = 2;
  project.categories.forEach((cat, cIdx) => {
    cat.items.forEach((item, iIdx) => {
      const dim = item.dimensionTakeoff;
      const r = wsVol.getRow(volRowIdx);
      const roundDim = (val: unknown) =>
        val !== undefined && val !== null && val !== ''
          ? Math.round((Number(val) + Number.EPSILON) * 100) / 100
          : '';
      r.values = [
        `${cIdx + 1}.${iIdx + 1}`,
        item.sniCode || 'SNI PUPR',
        item.name,
        item.unit,
        roundDim(dim?.length),
        roundDim(dim?.width),
        roundDim(dim?.height),
        roundDim(dim?.pieces),
        item.volumeFormula || '-',
        Math.round(((Number(item.volume) || 0) + Number.EPSILON) * 100) / 100,
      ];
      r.height = estimateRowHeight(item.volumeFormula || item.name, 42, 13, 19);
      for (let c = 1; c <= 10; c++) {
        const cell = r.getCell(c);
        cell.font = { name: 'Arial', size: 9 };
        cell.border = ALL_THIN_BORDERS;
        cell.alignment = {
          vertical: 'top',
          horizontal: c === 1 || c === 4 ? 'center' : (c >= 5 && c <= 8) || c === 10 ? 'right' : 'left',
          wrapText: true,
        };
      }
      for (let c = 5; c <= 8; c++) {
        r.getCell(c).numFmt = '#,##0.##';
      }
      r.getCell(10).numFmt = '#,##0.00';
      volRowIdx++;
    });
  });

  // =========================================================
  // SHEET 3: KOEFISIEN SNI (AHSP)
  // =========================================================
  const wsCoef = wb.addWorksheet('KOEFISIEN SNI');
  wsCoef.columns = [
    { key: 'no', width: 7 },
    { key: 'sni', width: 20 },
    { key: 'uraian', width: 38 },
    { key: 'kategori', width: 15 },
    { key: 'komponen', width: 30 },
    { key: 'sat', width: 10 },
    { key: 'koef', width: 13 },
    { key: 'kebutuhan', width: 15 },
    { key: 'harga', width: 16 },
    { key: 'subtotal', width: 16 },
  ];

  const coefHeader = wsCoef.getRow(1);
  coefHeader.values = [
    'No',
    'Kode SNI',
    'Uraian Pekerjaan',
    'Kategori',
    'Komponen',
    'Satuan',
    'Koefisien',
    'Kebutuhan',
    'Harga Dasar',
    'Subtotal / Sat',
  ];
  coefHeader.height = 24;
  for (let c = 1; c <= 10; c++) {
    const cell = coefHeader.getCell(c);
    cell.font = { name: 'Arial', size: 9.5, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBEBEB' } };
    cell.border = ALL_THIN_BORDERS;
  }

  let coefRowIdx = 2;
  let coefNo = 1;
  project.categories.forEach((cat) => {
    cat.items.forEach((item) => {
      if (Array.isArray(item.sniCoefficients)) {
        item.sniCoefficients.forEach((coef) => {
          const r = wsCoef.getRow(coefRowIdx);
          const totalNeed = Number(((Number(coef.coefficient) || 0) * (Number(item.volume) || 0)).toFixed(4));
          r.values = [
            coefNo++,
            item.sniCode || 'SNI PUPR',
            item.name,
            coef.category,
            coef.resourceName,
            coef.unit,
            Number(coef.coefficient) || 0,
            totalNeed,
            Number(coef.unitRate) || 0,
            coef.subtotalPerUnit || Math.round((Number(coef.coefficient) || 0) * (Number(coef.unitRate) || 0)),
          ];
          r.height = 18;
          for (let c = 1; c <= 10; c++) {
            const cell = r.getCell(c);
            cell.font = { name: 'Arial', size: 9 };
            cell.border = ALL_THIN_BORDERS;
            cell.alignment = {
              vertical: 'middle',
              horizontal: c === 1 || c === 6 ? 'center' : c >= 7 ? 'right' : 'left',
              wrapText: true,
            };
          }
          r.getCell(7).numFmt = '0.0000';
          r.getCell(8).numFmt = '#,##0.00';
          r.getCell(9).numFmt = '#,##0';
          r.getCell(10).numFmt = '#,##0';
          coefRowIdx++;
        });
      }
    });
  });

  // Write and trigger download in browser
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = (project.projectName || 'BQ_AHM')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 35);
  link.href = url;
  link.download = `BQ_${safeTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
