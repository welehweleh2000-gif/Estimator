export interface DimensionTakeoff {
  length?: number;
  width?: number;
  height?: number;
  pieces?: number;
  factorNotes?: string;
}

export interface SNICoefficientItem {
  category: 'Tenaga Kerja' | 'Bahan' | 'Peralatan';
  resourceName: string;
  unit: string;
  coefficient: number;
  unitRate: number;
  subtotalPerUnit: number;
}

export interface BQItem {
  id: string;
  itemCode: string;
  sniCode?: string; // e.g. "SNI PUPR A.4.7.1.10", "SNI PUPR A.4.5.2.14"
  name: string;
  specification?: string;
  unit: string;
  volume: number;
  volumeFormula: string;
  dimensionTakeoff?: DimensionTakeoff;
  sniCoefficients?: SNICoefficientItem[];
  unitPrice: number;
  totalPrice: number;
  notes?: string;
}

export interface BQCategory {
  id: string;
  code: string;
  title: string;
  items: BQItem[];
  subtotal: number;
}

export interface SpecialCertification {
  id: 'ketinggian' | 'ruang_terbatas' | 'welder';
  title: string;
  criteria: string;
  reason: string;
}

export interface BQProject {
  id: string;
  projectName: string;
  projectType: string;
  location: string;
  clientName?: string;
  sniStandard?: string; // Standard reference, default "SNI AHSP Permen PUPR No. 1/2022"
  estimatedBuildingAreaM2: number;
  estimatedDurationWeeks?: number;
  summaryNotes: string;
  categories: BQCategory[];
  keyTakeoffFindings?: string[];
  specialCertifications?: SpecialCertification[];
  subtotal: number;
  overheadPercent: number; // e.g. 10
  ppnPercent: number; // e.g. 11
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface UploadedDrawing {
  id: string;
  name: string;
  size: number;
  type: string;
  previewUrl: string;
  base64: string;
  tag?: 'denah' | 'tampak' | 'potongan' | 'struktur' | 'mep' | 'foto' | 'sketsa';
}

export interface ProjectFormData {
  projectName: string;
  projectType: string;
  location: string;
  clientName: string;
  estimatedBuildingAreaM2: number;
  description: string;
}
