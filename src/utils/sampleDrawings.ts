// Generates high quality SVG architectural/industrial working drawings for Pabrik AHM renovation & partitioning

export function createFloorPlanDrawingBase64(): { name: string; mimeType: string; base64: string } {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700" width="1000" height="700" style="background:#090d16; font-family: monospace;">
    <!-- Title Block Border -->
    <rect x="20" y="20" width="960" height="660" fill="none" stroke="#e11d48" stroke-width="2"/>
    
    <!-- Factory Title Cartouche / Kop Gambar -->
    <rect x="680" y="500" width="300" height="180" fill="#0f172a" stroke="#e11d48" stroke-width="1.5"/>
    <text x="695" y="525" fill="#ef4444" font-size="14" font-weight="bold">PT ASTRA HONDA MOTOR (AHM)</text>
    <text x="695" y="545" fill="#38bdf8" font-size="12" font-weight="bold">FASILITAS PABRIK PLANT 3 - CIKARANG</text>
    <text x="695" y="565" fill="#94a3b8" font-size="11">PROYEK: SEKAT RUANG KONTROL &amp; PENGECATAN</text>
    <text x="695" y="585" fill="#f59e0b" font-size="11">STANDAR: SNI AHSP PUPR PERMEN 1/2022</text>
    <text x="695" y="605" fill="#cbd5e1" font-size="11">SKALA: 1 : 100 | DIMENSI: METER</text>
    <text x="695" y="625" fill="#cbd5e1" font-size="11">LUAS AREA RENOVASI: 120.00 m²</text>
    <text x="695" y="650" fill="#10b981" font-size="11" font-weight="bold">K3 FACILITY &amp; MAINTENANCE DEPT</text>

    <!-- Dimension Lines Top (Horizontal Grid) -->
    <line x1="120" y1="70" x2="620" y2="70" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4"/>
    <line x1="120" y1="60" x2="120" y2="80" stroke="#f59e0b" stroke-width="1.5"/>
    <line x1="370" y1="60" x2="370" y2="80" stroke="#f59e0b" stroke-width="1.5"/>
    <line x1="620" y1="60" x2="620" y2="80" stroke="#f59e0b" stroke-width="1.5"/>
    <text x="245" y="62" fill="#f59e0b" font-size="12" text-anchor="middle">6.00 m (Sekat R. Kontrol)</text>
    <text x="495" y="62" fill="#f59e0b" font-size="12" text-anchor="middle">6.00 m (Sekat R. Meeting)</text>
    <text x="370" y="45" fill="#fbbf24" font-size="13" font-weight="bold" text-anchor="middle">TOTAL PANJANG SEKAT = 12.00 M</text>

    <!-- Dimension Lines Left (Vertical Grid) -->
    <line x1="70" y1="100" x2="70" y2="580" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4"/>
    <line x1="60" y1="100" x2="80" y2="100" stroke="#f59e0b" stroke-width="1.5"/>
    <line x1="60" y1="340" x2="80" y2="340" stroke="#f59e0b" stroke-width="1.5"/>
    <line x1="60" y1="580" x2="80" y2="580" stroke="#f59e0b" stroke-width="1.5"/>
    <text x="45" y="220" fill="#f59e0b" font-size="12" text-anchor="middle" transform="rotate(-90 45,220)">6.00 m</text>
    <text x="45" y="460" fill="#f59e0b" font-size="12" text-anchor="middle" transform="rotate(-90 45,460)">4.00 m</text>

    <!-- Outer Perimeter (Factory Workshop Bays) -->
    <rect x="120" y="100" width="500" height="480" fill="#131c2e" stroke="#475569" stroke-width="3"/>
    
    <!-- Floor Painting (Epoxy Coating Green Industrial AHM K3) -->
    <rect x="120" y="100" width="500" height="240" fill="#064e3b" fill-opacity="0.35" stroke="#10b981" stroke-width="1"/>
    <text x="370" y="125" fill="#34d399" font-size="12" font-weight="bold" text-anchor="middle">AREA PENGECATAN EPOXY LANTAI (SNI PUPR A.4.7.1.16)</text>
    <text x="370" y="142" fill="#a7f3d0" font-size="11" text-anchor="middle">Tebal 500-1000 Micron | Warna K3 Green Industrial AHM</text>

    <!-- New Partition Wall: Ruang Kontrol Sub-Line (Partisi Gypsum Metal Stud) -->
    <rect x="120" y="160" width="250" height="180" fill="#1e293b" stroke="#38bdf8" stroke-width="3"/>
    <text x="245" y="240" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle">RUANG KONTROL SUB-LINE</text>
    <text x="245" y="260" fill="#38bdf8" font-size="11" text-anchor="middle">Sekat Gypsum 2 Sisi (P=6m, L=4.5m)</text>
    <text x="245" y="278" fill="#cbd5e1" font-size="10" text-anchor="middle">SNI PUPR A.4.5.2.14 + Rockwool</text>

    <!-- Glass View Window into Assembly Line -->
    <line x1="120" y1="210" x2="120" y2="290" stroke="#38bdf8" stroke-width="6"/>
    <text x="135" y="255" fill="#38bdf8" font-size="9" transform="rotate(-90 135,255)">KACA TEMPERED 8mm</text>

    <!-- New Partition Wall: Ruang Meeting K3 & Supervisor -->
    <rect x="370" y="160" width="250" height="180" fill="#1e293b" stroke="#38bdf8" stroke-width="3"/>
    <text x="495" y="240" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle">RUANG SUPERVISOR &amp; MEETING</text>
    <text x="495" y="260" fill="#38bdf8" font-size="11" text-anchor="middle">Pengecatan Tembok SNI A.4.7.1.10</text>
    <text x="495" y="278" fill="#cbd5e1" font-size="10" text-anchor="middle">Warna Standar AHM Grey-White</text>

    <!-- Doors (Pintu Aluminium Swing SNI PUPR A.4.4.2) -->
    <path d="M 220 340 A 30 30 0 0 0 250 310" fill="none" stroke="#f59e0b" stroke-width="2"/>
    <line x1="220" y1="340" x2="220" y2="310" stroke="#f59e0b" stroke-width="2.5"/>
    <text x="235" y="360" fill="#f59e0b" font-size="10">PINTU D1 (90x215)</text>

    <path d="M 470 340 A 30 30 0 0 0 500 310" fill="none" stroke="#f59e0b" stroke-width="2"/>
    <line x1="470" y1="340" x2="470" y2="310" stroke="#f59e0b" stroke-width="2.5"/>
    <text x="485" y="360" fill="#f59e0b" font-size="10">PINTU D2 (90x215)</text>

    <!-- K3 Safety Line / Pengecatan Marka Pedestrian -->
    <line x1="120" y1="390" x2="620" y2="390" stroke="#eab308" stroke-width="6" stroke-dasharray="12,6"/>
    <line x1="120" y1="440" x2="620" y2="440" stroke="#eab308" stroke-width="6" stroke-dasharray="12,6"/>
    <text x="370" y="420" fill="#eab308" font-size="12" font-weight="bold" text-anchor="middle">JALUR PEDESTRIAN K3 SAFETY LINE (CAT POLYURETHANE KUNING)</text>
    <text x="370" y="434" fill="#fef08a" font-size="10" text-anchor="middle">Pengecatan Marka SNI PUPR A.4.7.1 (L = 10 cm, P = 48 m)</text>

    <!-- Factory Columns (Kolom Baja WF Workshop AHM) -->
    <rect x="115" y="95" width="14" height="14" fill="#ef4444"/>
    <rect x="365" y="95" width="14" height="14" fill="#ef4444"/>
    <rect x="615" y="95" width="14" height="14" fill="#ef4444"/>

    <rect x="115" y="335" width="14" height="14" fill="#ef4444"/>
    <rect x="365" y="335" width="14" height="14" fill="#ef4444"/>
    <rect x="615" y="335" width="14" height="14" fill="#ef4444"/>

    <rect x="115" y="575" width="14" height="14" fill="#ef4444"/>
    <rect x="365" y="575" width="14" height="14" fill="#ef4444"/>
    <rect x="615" y="575" width="14" height="14" fill="#ef4444"/>

    <!-- Legend Box -->
    <rect x="680" y="100" width="300" height="230" fill="#0f172a" stroke="#475569" stroke-width="1"/>
    <text x="695" y="125" fill="#f8fafc" font-size="13" font-weight="bold">LEGENDA PEKERJAAN &amp; SNI PUPR</text>
    
    <line x1="695" y1="150" x2="725" y2="150" stroke="#38bdf8" stroke-width="3"/>
    <text x="735" y="154" fill="#cbd5e1" font-size="11">Sekat Partisi Gypsum Metal Stud (SNI A.4.5.2.14)</text>

    <rect x="695" y="170" width="25" height="14" fill="#064e3b" stroke="#10b981"/>
    <text x="735" y="182" fill="#cbd5e1" font-size="11">Pengecatan Epoxy Lantai (SNI A.4.7.1.16)</text>

    <line x1="695" y1="205" x2="725" y2="205" stroke="#eab308" stroke-width="4" stroke-dasharray="4,2"/>
    <text x="735" y="209" fill="#cbd5e1" font-size="11">Pengecatan Marka K3 Safety (SNI A.4.7.1)</text>

    <rect x="695" y="225" width="12" height="12" fill="#ef4444"/>
    <text x="735" y="235" fill="#cbd5e1" font-size="11">Kolom Baja Workshop AHM (Cat Besi SNI A.4.7.1.15)</text>

    <text x="695" y="270" fill="#f59e0b" font-size="11">Tinggi Sekat Ruangan: 3.50 m</text>
    <text x="695" y="290" fill="#f59e0b" font-size="11">Tebal Gypsum: 2 x 9 mm (Double Side)</text>
    <text x="695" y="310" fill="#f59e0b" font-size="11">Insulasi: Rockwool Density 60kg/m³</text>
  </svg>`;

  const base64 = btoa(unescape(encodeURIComponent(svg)));
  return {
    name: 'Denah_Sekat_Ruang_Kontrol_Pabrik_AHM.svg',
    mimeType: 'image/svg+xml',
    base64: `data:image/svg+xml;base64,${base64}`
  };
}

export function createFoundationDetailDrawingBase64(): { name: string; mimeType: string; base64: string } {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" style="background:#090d16; font-family: monospace;">
    <rect x="20" y="20" width="760" height="560" fill="none" stroke="#ef4444" stroke-width="2"/>
    <text x="400" y="55" fill="#ef4444" font-size="16" font-weight="bold" text-anchor="middle">DETAIL TEKNIS SEKAT PARTISI GYPSUM &amp; FINISHING CAT</text>
    <text x="400" y="78" fill="#38bdf8" font-size="12" text-anchor="middle">STANDAR SNI AHSP PUPR PERMEN 1/2022 (A.4.5.2 &amp; A.4.7.1) | PABRIK AHM</text>

    <!-- Existing Slab (Lantai Kerja Pabrik) -->
    <rect x="80" y="440" x2="720" width="640" height="90" fill="#1e293b" stroke="#64748b" stroke-width="2"/>
    <text x="400" y="490" fill="#94a3b8" font-size="12" text-anchor="middle">LANTAI BETON PABRIK EKSISTING (MUTU K-300)</text>
    
    <!-- Epoxy Layer on Floor -->
    <line x1="80" y1="440" x2="720" y2="440" stroke="#10b981" stroke-width="5"/>
    <text x="100" y="430" fill="#34d399" font-size="11">Lapisan Epoxy Coating tebal 1000 µm (SNI PUPR A.4.7.1.16)</text>

    <!-- Floor Track Metal Stud U-Runner -->
    <rect x="360" y="425" width="80" height="15" fill="#f59e0b" stroke="#d97706" stroke-width="1.5"/>
    <text x="450" y="436" fill="#f59e0b" font-size="11">Bottom Track U75 Dinabolt M8 @40cm</text>

    <!-- Ceiling Track Top U-Runner -->
    <rect x="360" y="140" width="80" height="15" fill="#f59e0b" stroke="#d97706" stroke-width="1.5"/>
    <text x="450" y="152" fill="#f59e0b" font-size="11">Top Runner U75 Terikat ke Balok Struktur</text>

    <!-- Vertical Metal Stud C75 -->
    <rect x="375" y="155" width="50" height="270" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
    <text x="400" y="275" fill="#ffffff" font-size="11" text-anchor="middle">Rangka C75</text>
    <text x="400" y="295" fill="#cbd5e1" font-size="10" text-anchor="middle">Modul 60cm</text>

    <!-- Rockwool Insulation inside Cavity -->
    <rect x="382" y="160" width="36" height="260" fill="#ca8a04" fill-opacity="0.4" stroke="#eab308" stroke-width="1" stroke-dasharray="3"/>
    <text x="400" y="325" fill="#fef08a" font-size="10" text-anchor="middle" transform="rotate(-90 400,325)">ROCKWOOL 60 kg/m³ (Peredam Bising Mesin)</text>

    <!-- Left Gypsum Board 9mm -->
    <rect x="363" y="140" width="12" height="300" fill="#38bdf8" stroke="#0284c7" stroke-width="1"/>
    <text x="210" y="220" fill="#38bdf8" font-size="11">Gypsum Board 9mm (Sisi Dalam)</text>
    <line x1="330" y1="216" x2="363" y2="216" stroke="#38bdf8" stroke-width="1"/>

    <!-- Right Gypsum Board 9mm -->
    <rect x="425" y="140" width="12" height="300" fill="#38bdf8" stroke="#0284c7" stroke-width="1"/>
    <text x="480" y="220" fill="#38bdf8" font-size="11">Gypsum Board 9mm (Sisi Luar)</text>
    <line x1="437" y1="216" x2="475" y2="216" stroke="#38bdf8" stroke-width="1"/>

    <!-- Paint Finishing Layer (SNI PUPR A.4.7.1.10) -->
    <line x1="361" y1="140" x2="361" y2="440" stroke="#f43f5e" stroke-width="3"/>
    <line x1="439" y1="140" x2="439" y2="440" stroke="#f43f5e" stroke-width="3"/>
    <text x="140" y="370" fill="#f43f5e" font-size="11">Pengecatan 3 Lapis Cat Tembok Acrylic</text>
    <text x="140" y="388" fill="#fda4af" font-size="10">Standar SNI PUPR A.4.7.1.10</text>
    <line x1="320" y1="375" x2="359" y2="375" stroke="#f43f5e" stroke-width="1"/>

    <!-- Dimension Annotation Height -->
    <line x1="320" y1="140" x2="320" y2="440" stroke="#fbbf24" stroke-width="1.5"/>
    <line x1="310" y1="140" x2="330" y2="140" stroke="#fbbf24" stroke-width="1.5"/>
    <line x1="310" y1="440" x2="330" y2="440" stroke="#fbbf24" stroke-width="1.5"/>
    <text x="300" y="295" fill="#fbbf24" font-size="12" font-weight="bold" text-anchor="middle" transform="rotate(-90 300,295)">TINGGI SEKAT = 3.50 M</text>
  </svg>`;

  const base64 = btoa(unescape(encodeURIComponent(svg)));
  return {
    name: 'Detail_Sekat_Partisi_Gypsum_SNI_PUPR.svg',
    mimeType: 'image/svg+xml',
    base64: `data:image/svg+xml;base64,${base64}`
  };
}
