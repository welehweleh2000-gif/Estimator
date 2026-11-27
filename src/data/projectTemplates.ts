export interface ProjectTemplate {
  id: string;
  shortLabel: string;
  title: string;
  type: string;
  location: string;
  area: number;
  description: string;
}

export const AHM_LOCATIONS = [
  'Plant Sunter',
  'Plant Pegangsaan',
  'Plant Pulogadung',
  'Plant Cikarang',
  'Plant Karawang',
  'Plant Deltamas',
];

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'ahm-sekat-ruang-kontrol',
    shortLabel: 'Sekat Ruang Kontrol',
    title: 'Sekat Ruang Kontrol & Pengecatan Area Produksi',
    type: 'Sekat Ruangan & Pengecatan',
    location: 'Plant Cikarang',
    area: 120,
    description: `Renovasi sekat ruang kontrol produksi (120 m²) di Plant Cikarang:
- Bongkar partisi eksisting & proteksi debu (plastic curtain).
- Sekat partisi gypsum 9mm 2 sisi rangka metal stud C75 + rockwool 60 kg/m³ (panjang 36m, tinggi 3.5m), kombinasi kaca tempered 8mm list aluminium.
- 2 unit pintu swing aluminium kaca double leaf (180x215 cm).
- Cat dinding partisi baru & repaint dinding eksisting 180 m² (acrylic anti-debu).
- Plafon gypsum acoustic grid 60x60 cm & cat lantai epoxy coating 500 micron.`,
  },
  {
    id: 'ahm-clean-room-qc',
    shortLabel: 'Clean Room QC',
    title: 'Sekat Clean Room QC & Lantai Epoxy Self-Leveling',
    type: 'Sekat Ruangan & Cat Epoxy',
    location: 'Plant Karawang',
    area: 95,
    description: `Pembangunan ruang QC bertekanan positif (95 m²) di Plant Karawang:
- Sekat sandwich panel PU 50mm + coving aluminium R-50 (keliling 40m, tinggi 3.2m).
- 3 unit pintu hermetic swing (90x215 cm) & 4 unit jendela flush double glass (100x120 cm).
- Grinding lantai beton 120 m² + epoxy self-leveling 1000 micron warna Light Grey.
- Garis marka K3 safety line lebar 10 cm sepanjang 85 meter.
- Plafon walk-on sandwich panel PU 50mm.`,
  },
  {
    id: 'ahm-pengecatan-workshop',
    shortLabel: 'Cat Workshop & K3',
    title: 'Pengecatan Dinding Workshop & Garis Marka K3',
    type: 'Pengecatan Workshop',
    location: 'Plant Sunter',
    area: 450,
    description: `Pengecatan ulang area workshop machining (450 m²) di Plant Sunter:
- Pembersihan oli & debu dinding eksisting 620 m² + perbaikan plamir retak rambut.
- Cat dinding acrylic 1 lapis primer + 2 lapis finish (AHM White & Machine Grey 620 m²).
- Pengecatan 16 titik kolom baja WF & balok crane (zinc chromate + gloss enamel Safety Yellow).
- Marka K3, zebra cross, dan stop line AGV total panjang 240 meter.`,
  },
  {
    id: 'ahm-sekat-hebel-office',
    shortLabel: 'Sekat Bata Ringan',
    title: 'Sekat Dinding Bata Ringan Office & Area Stamping',
    type: 'Sekat Dinding & Pengecatan',
    location: 'Plant Deltamas',
    area: 180,
    description: `Pembuatan sekat permanen pemisah area stamping & office (180 m²) di Plant Deltamas:
- Dinding bata ringan hebel 10 cm (panjang 48m, tinggi 4.0m) + kolom/balok praktis K-175 tiap 3m.
- Plesteran 1:4 & acian dua sisi dinding (360 m²).
- Cat dinding 3 lapis acrylic anti-statis warna off-white.
- 3 unit pintu kusen aluminium 4" kaca laminated 6mm & plafon gypsum metal furring.`,
  },
];
