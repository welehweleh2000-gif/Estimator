export function formatRupiah(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(val: number, decimals: number = 2): string {
  if (isNaN(val) || val === null || val === undefined) return '0';
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((Number(val) + Number.EPSILON) * factor) / factor;
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : decimals,
  }).format(rounded);
}

// Convert numbers to Indonesian words (Terbilang)
export function terbilang(n: number): string {
  const bilangan = [
    '', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima',
    'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'
  ];

  const roundN = Math.floor(Math.abs(n));
  if (roundN === 0) return 'Nol Rupiah';

  function konversi(num: number): string {
    if (num < 12) {
      return bilangan[num];
    } else if (num < 20) {
      return konversi(num - 10) + ' Belas';
    } else if (num < 100) {
      const sisa = num % 10;
      return konversi(Math.floor(num / 10)) + ' Puluh' + (sisa > 0 ? ' ' + konversi(sisa) : '');
    } else if (num < 200) {
      return 'Seratus' + (num - 100 > 0 ? ' ' + konversi(num - 100) : '');
    } else if (num < 1000) {
      const sisa = num % 100;
      return konversi(Math.floor(num / 100)) + ' Ratus' + (sisa > 0 ? ' ' + konversi(sisa) : '');
    } else if (num < 2000) {
      return 'Seribu' + (num - 1000 > 0 ? ' ' + konversi(num - 1000) : '');
    } else if (num < 1000000) {
      const sisa = num % 1000;
      return konversi(Math.floor(num / 1000)) + ' Ribu' + (sisa > 0 ? ' ' + konversi(sisa) : '');
    } else if (num < 1000000000) {
      const sisa = num % 1000000;
      return konversi(Math.floor(num / 1000000)) + ' Juta' + (sisa > 0 ? ' ' + konversi(sisa) : '');
    } else if (num < 1000000000000) {
      const sisa = num % 1000000000;
      return konversi(Math.floor(num / 1000000000)) + ' Milyar' + (sisa > 0 ? ' ' + konversi(sisa) : '');
    } else if (num < 1000000000000000) {
      const sisa = num % 1000000000000;
      return konversi(Math.floor(num / 1000000000000)) + ' Triliun' + (sisa > 0 ? ' ' + konversi(sisa) : '');
    }
    return '';
  }

  const hasil = konversi(roundN).trim();
  return (n < 0 ? 'Minus ' : '') + hasil + ' Rupiah';
}
