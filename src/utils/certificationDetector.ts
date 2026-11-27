import { BQProject, SpecialCertification } from '../types/bq';

function parseLocalizedFloat(raw: string): number {
  return parseFloat(raw.replace(',', '.')) || 0;
}

function extractMetersFromText(text: string, regex: RegExp): number[] {
  const results: number[] = [];
  let match: RegExpExecArray | null;
  const globalRegex = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  while ((match = globalRegex.exec(text)) !== null) {
    const val = parseLocalizedFloat(match[1]);
    const unit = (match[2] || 'm').toLowerCase();
    results.push(unit === 'cm' ? val / 100 : val);
  }
  return results;
}

export function detectSpecialCertifications(project: BQProject): SpecialCertification[] {
  const detectedMap = new Map<SpecialCertification['id'], SpecialCertification>();

  // Start with AI-detected certifications if provided
  if (Array.isArray(project.specialCertifications)) {
    for (const cert of project.specialCertifications) {
      if (cert && cert.id && cert.title) {
        detectedMap.set(cert.id, cert);
      }
    }
  }

  const heightTriggers: string[] = [];
  const confinedTriggers: string[] = [];
  const welderTriggers: string[] = [];

  for (const cat of project.categories || []) {
    for (const item of cat.items || []) {
      const fullText = [
        item.name,
        item.specification,
        item.volumeFormula,
        item.notes,
        item.dimensionTakeoff?.factorNotes,
      ]
        .filter(Boolean)
        .join(' ');

      const lower = fullText.toLowerCase();
      const isExcavation = /\b(galian|gali|strauss|bore\s*pile|sumuran|pondasi\s*dalam|pit|ground\s*tank|septic)\b/i.test(
        lower
      );

      // 1. Sertifikasi Ketinggian (> 2 meter)
      const dimHeight = Number(item.dimensionTakeoff?.height) || 0;
      const textHeights = extractMetersFromText(
        fullText,
        /(?:tinggi|ketinggian|elevasi|\bt\s*[=:])\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(cm|m)\b/i
      );
      const hasHeightOver2m =
        (!isExcavation && dimHeight > 2) ||
        textHeights.some((h) => h > 2) ||
        /\b(scaffolding|perancah|working\s*at\s*height|plafon|ceiling|overhead\s*crane|balok\s*crane|atap)\b/i.test(
          lower
        );

      if (hasHeightOver2m) {
        heightTriggers.push(item.name);
      }

      // 2. Sertifikasi Ruang Terbatas (Galian > 1,5 meter)
      const textDepths = extractMetersFromText(
        fullText,
        /(?:kedalaman|dalam(?:nya)?|galian|panjang\s*pile|strauss)\s*[^0-9\n]{0,20}?(\d+(?:[.,]\d+)?)\s*(cm|m)\b/i
      );
      const hasDepthOver15m =
        (isExcavation && (dimHeight > 1.5 || textHeights.some((h) => h > 1.5))) ||
        textDepths.some((d) => d > 1.5) ||
        /\b(ruang\s*terbatas|confined\s*space|strauss\s*pile|bore\s*pile|sumuran)\b/i.test(lower);

      if (hasDepthOver15m) {
        confinedTriggers.push(item.name);
      }

      // 3. Sertifikasi Welder (Pekerjaan api / pengelasan)
      const hasHotWork =
        /\b(las|pengelasan|welding|welder|hot\s*work|cutting\s*torch|oxy|gerinda\s*potong|sambungan\s*las|fabrikasi\s*baja|konstruksi\s*baja|rangka\s*baja|besi\s*wf|kanopi\s*baja)\b/i.test(
          lower
        );

      if (hasHotWork) {
        welderTriggers.push(item.name);
      }
    }
  }

  if (heightTriggers.length > 0 && !detectedMap.has('ketinggian')) {
    detectedMap.set('ketinggian', {
      id: 'ketinggian',
      title: 'Sertifikasi Ketinggian',
      criteria: 'Pekerjaan tinggi > 2 meter',
      reason: heightTriggers.slice(0, 2).join(', '),
    });
  }

  if (confinedTriggers.length > 0 && !detectedMap.has('ruang_terbatas')) {
    detectedMap.set('ruang_terbatas', {
      id: 'ruang_terbatas',
      title: 'Sertifikasi Ruang Terbatas',
      criteria: 'Galian / kedalaman > 1,5 meter',
      reason: confinedTriggers.slice(0, 2).join(', '),
    });
  }

  if (welderTriggers.length > 0 && !detectedMap.has('welder')) {
    detectedMap.set('welder', {
      id: 'welder',
      title: 'Sertifikasi Welder',
      criteria: 'Pekerjaan api / pengelasan',
      reason: welderTriggers.slice(0, 2).join(', '),
    });
  }

  // Enforce deterministic ordering: ketinggian -> ruang_terbatas -> welder
  const order: SpecialCertification['id'][] = ['ketinggian', 'ruang_terbatas', 'welder'];
  return order
    .map((id) => detectedMap.get(id))
    .filter((c): c is SpecialCertification => Boolean(c));
}
