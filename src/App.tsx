import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { ProjectInputForm } from './components/ProjectInputForm';
import { BQSpreadsheet } from './components/BQSpreadsheet';
import { AIRefinementModal } from './components/AIRefinementModal';
import { ProjectHistoryModal } from './components/ProjectHistoryModal';
import { BQProject, ProjectFormData, UploadedDrawing } from './types/bq';
import { AHM_LOCATIONS } from './data/projectTemplates';
import { decodeProjectFromHash } from './utils/shareLink';
import { AlertTriangle } from 'lucide-react';

const STORAGE_KEY = 'estimator_ai_bq_projects_v1';

export default function App() {
  const [currentProject, setCurrentProject] = useState<BQProject | null>(null);
  const [savedProjects, setSavedProjects] = useState<BQProject[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStepText, setLoadingStepText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isRefinementOpen, setIsRefinementOpen] = useState(false);

  const [formData, setFormData] = useState<ProjectFormData>({
    projectName: '',
    projectType: 'Renovasi Fasilitas Pabrik',
    location: AHM_LOCATIONS[0],
    clientName: 'PT Astra Honda Motor (AHM)',
    estimatedBuildingAreaM2: 0,
    description: '',
  });

  const [drawings, setDrawings] = useState<UploadedDrawing[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setSavedProjects(parsed);
        }
      }
    } catch (e) {
      console.error('Failed to load projects from localStorage:', e);
    }

    const loadFromHash = async () => {
      if (window.location.hash.startsWith('#bq=')) {
        const sharedProject = await decodeProjectFromHash(window.location.hash);
        if (sharedProject) {
          setCurrentProject(sharedProject);
          saveProjectToHistory(sharedProject);
        }
      }
    };

    loadFromHash();
    window.addEventListener('hashchange', loadFromHash);
    return () => window.removeEventListener('hashchange', loadFromHash);
  }, []);

  const clearProjectAndHash = () => {
    setCurrentProject(null);
    if (window.location.hash.startsWith('#bq=')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  };

  const saveProjectToHistory = (proj: BQProject) => {
    try {
      setSavedProjects((prev) => {
        const existingIdx = prev.findIndex((p) => p.id === proj.id);
        const updatedList =
          existingIdx >= 0
            ? prev.map((p) => (p.id === proj.id ? proj : p))
            : [proj, ...prev];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
        return updatedList;
      });
    } catch (e) {
      console.error('Failed to save project:', e);
    }
  };

  const deleteProjectFromHistory = (id: string) => {
    try {
      setSavedProjects((prev) => {
        const filtered = prev.filter((p) => p.id !== id);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
        return filtered;
      });
      if (currentProject?.id === id) {
        setCurrentProject(null);
      }
    } catch (e) {
      console.error('Failed to delete project:', e);
    }
  };

  const isHtmlRedirectResponse = (res: Response, text: string): boolean => {
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const trimmed = text.trimStart();
    return res.redirected || ct.includes('text/html') || trimmed.startsWith('<!') || trimmed.startsWith('<html');
  };

  const parseJsonOrNdjsonPayload = (rawText: string): any | null => {
    const trimmed = rawText.trim();
    if (!trimmed) return null;

    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // May be multi-line NDJSON
    }

    const lines = trimmed
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let lastProgressMsg = '';
    let resultObj: any = null;
    let errorObj: any = null;

    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj?.type === 'progress' && obj.message) {
          lastProgressMsg = obj.message;
        } else if (obj?.type === 'result' || obj?.success === true) {
          resultObj = obj;
        } else if (obj?.type === 'error' || obj?.error) {
          errorObj = obj;
        }
      } catch {
        // Ignore unparseable partial line
      }
    }

    if (lastProgressMsg) setLoadingStepText(lastProgressMsg);
    if (resultObj) return resultObj;
    if (errorObj) return errorObj;
    return null;
  };

  const callGenerateBQApi = async (payload: unknown): Promise<any> => {
    const startRes = await fetch('/api/bq-jobs', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const startText = await startRes.text();
    if (isHtmlRedirectResponse(startRes, startText)) {
      throw new Error(
        'Sesi halaman web perlu diperbarui (terjadi pengalihan halaman). Silakan muat ulang / Refresh (F5) halaman ini lalu coba lagi.'
      );
    }

    let startData: any = null;
    try {
      startData = JSON.parse(startText);
    } catch {
      const ct = startRes.headers.get('content-type') || 'unknown';
      throw new Error(`Respons server tidak valid (${startRes.status}, ${ct}).`);
    }

    if (!startRes.ok || !startData?.jobId) {
      throw new Error(startData?.error || 'Gagal memulai proses pembuatan BQ.');
    }

    if (startData.message) {
      setLoadingStepText(startData.message);
    }

    const jobId = String(startData.jobId);
    const maxPolls = 150; // up to ~300s
    let notFoundCount = 0;

    for (let i = 0; i < maxPolls; i++) {
      await new Promise((resolve) => window.setTimeout(resolve, 2000));

      const pollRes = await fetch(`/api/bq-jobs/${encodeURIComponent(jobId)}`, {
        cache: 'no-store',
        credentials: 'same-origin',
      });

      if (pollRes.status === 404) {
        notFoundCount += 1;
        if (notFoundCount >= 2) {
          // Fallback to direct streaming/buffered endpoint if instance state unavailable
          const fallbackRes = await fetch('/api/generate-bq', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'x-stream-progress': '1',
            },
            body: JSON.stringify(payload),
          });

          const ct = fallbackRes.headers.get('content-type') || 'unknown';

          if (fallbackRes.body && typeof fallbackRes.body.getReader === 'function') {
            const reader = fallbackRes.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let fullRaw = '';
            let finalResult: any = null;

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const chunk = decoder.decode(value, { stream: true });
              fullRaw += chunk;
              buffer += chunk;

              if (fullRaw.length < 512 && isHtmlRedirectResponse(fallbackRes, fullRaw)) {
                await reader.cancel();
                throw new Error(
                  'Sesi halaman web perlu diperbarui (terjadi pengalihan halaman). Silakan muat ulang / Refresh (F5) halaman ini lalu coba lagi.'
                );
              }

              const parts = buffer.split('\n');
              buffer = parts.pop() ?? '';
              for (const line of parts) {
                const trimmedLine = line.trim();
                if (!trimmedLine) continue;
                try {
                  const evt = JSON.parse(trimmedLine);
                  if (evt?.type === 'progress' && evt.message) {
                    setLoadingStepText(evt.message);
                  } else if (evt?.type === 'result' || evt?.success === true) {
                    finalResult = evt;
                  } else if (evt?.type === 'error') {
                    throw new Error(evt.error || 'Gagal memproses BQ.');
                  }
                } catch (lineErr: any) {
                  if (lineErr?.message && lineErr.message !== 'Unexpected end of JSON input' && !String(lineErr.message).includes('JSON')) {
                    throw lineErr;
                  }
                }
              }
            }

            const tail = decoder.decode();
            if (tail) {
              fullRaw += tail;
              buffer += tail;
            }
            if (buffer.trim() && !finalResult) {
              const parsedTail = parseJsonOrNdjsonPayload(buffer) || parseJsonOrNdjsonPayload(fullRaw);
              if (parsedTail?.type === 'error') {
                throw new Error(parsedTail.error || 'Gagal memproses BQ.');
              }
              if (parsedTail?.success) {
                finalResult = parsedTail;
              }
            }

            if (isHtmlRedirectResponse(fallbackRes, fullRaw)) {
              throw new Error(
                'Sesi halaman web perlu diperbarui (terjadi pengalihan halaman). Silakan muat ulang / Refresh (F5) halaman ini lalu coba lagi.'
              );
            }

            if (finalResult?.success) {
              return finalResult;
            }

            const parsedAll = parseJsonOrNdjsonPayload(fullRaw);
            if (parsedAll?.success) {
              return parsedAll;
            }
            if (parsedAll?.error) {
              throw new Error(parsedAll.error);
            }
            throw new Error(`Respons server tidak valid (${fallbackRes.status}, ${ct}).`);
          }

          const fallbackText = await fallbackRes.text();
          if (isHtmlRedirectResponse(fallbackRes, fallbackText)) {
            throw new Error(
              'Sesi halaman web perlu diperbarui (terjadi pengalihan halaman). Silakan muat ulang / Refresh (F5) halaman ini lalu coba lagi.'
            );
          }

          const fallbackJson = parseJsonOrNdjsonPayload(fallbackText);
          if (!fallbackJson) {
            throw new Error(`Respons server tidak valid (${fallbackRes.status}, ${ct}).`);
          }
          if (!fallbackRes.ok || fallbackJson.type === 'error' || !fallbackJson.success) {
            throw new Error(fallbackJson.error || 'Gagal memproses BQ.');
          }
          return fallbackJson;
        }
        continue;
      }

      const pollText = await pollRes.text();
      if (isHtmlRedirectResponse(pollRes, pollText)) {
        throw new Error(
          'Sesi halaman web perlu diperbarui (terjadi pengalihan halaman). Silakan muat ulang / Refresh (F5) halaman ini lalu coba lagi.'
        );
      }

      let pollData: any = null;
      try {
        pollData = JSON.parse(pollText);
      } catch {
        // Transient proxy/empty glitch during poll: retry next tick
        continue;
      }

      if (pollData.status === 'done' && pollData.success) {
        return pollData;
      }

      if (pollData.status === 'error') {
        throw new Error(pollData.error || 'Gagal memproses BQ.');
      }

      if (pollData.message) {
        setLoadingStepText(pollData.message);
      }
    }

    throw new Error('Waktu pemrosesan AI melebihi batas. Silakan coba lagi.');
  };

  const handleGenerateBQ = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setLoadingStepText('Menganalisis lingkup pekerjaan...');

    try {
      const payload = {
        description: formData.description,
        projectDetails: {
          projectName: formData.projectName,
          projectType: formData.projectType,
          location: formData.location,
          buildingArea: formData.estimatedBuildingAreaM2,
        },
        images: drawings.map((d) => ({
          name: d.name,
          mimeType: d.type,
          base64: d.base64,
        })),
      };

      const result = await callGenerateBQApi(payload);
      const generatedData = result.data;
      const overhead = 10;
      const ppn = 11;
      const subtotal = generatedData.subtotal || 0;
      const overheadAmt = Math.round(subtotal * (overhead / 100));
      const beforeTax = subtotal + overheadAmt;
      const ppnAmt = Math.round(beforeTax * (ppn / 100));
      const grandTotal = beforeTax + ppnAmt;

      const newProject: BQProject = {
        id: `proj-${Date.now()}`,
        projectName: generatedData.projectName || formData.projectName,
        projectType: generatedData.projectType || formData.projectType,
        location: generatedData.location || formData.location,
        clientName: formData.clientName,
        sniStandard: generatedData.sniStandard || 'SNI AHSP Permen PUPR No. 1/2022',
        estimatedBuildingAreaM2:
          generatedData.estimatedBuildingAreaM2 || formData.estimatedBuildingAreaM2,
        estimatedDurationWeeks: generatedData.estimatedDurationWeeks || 8,
        summaryNotes: generatedData.summaryNotes || '',
        categories: generatedData.categories || [],
        keyTakeoffFindings: generatedData.keyTakeoffFindings || [],
        specialCertifications: generatedData.specialCertifications || [],
        subtotal,
        overheadPercent: overhead,
        ppnPercent: ppn,
        grandTotal,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setCurrentProject(newProject);
      saveProjectToHistory(newProject);
    } catch (err: any) {
      console.error('Error generating BQ:', err);
      setErrorMessage(err.message || 'Gagal menghasilkan BQ.');
    } finally {
      setIsLoading(false);
      setLoadingStepText('');
    }
  };

  const handleRefineBQ = async (instruction: string) => {
    if (!currentProject) return;

    setIsLoading(true);
    setErrorMessage(null);
    setLoadingStepText('Memperbarui BQ...');

    try {
      const payload = {
        refinementInstruction: instruction,
        currentBQ: currentProject,
        projectDetails: {
          projectName: currentProject.projectName,
          projectType: currentProject.projectType,
          location: currentProject.location,
          buildingArea: currentProject.estimatedBuildingAreaM2,
        },
      };

      const result = await callGenerateBQApi(payload);
      const generatedData = result.data;
      const subtotal = generatedData.subtotal || 0;
      const overheadAmt = Math.round(subtotal * (currentProject.overheadPercent / 100));
      const beforeTax = subtotal + overheadAmt;
      const ppnAmt = Math.round(beforeTax * (currentProject.ppnPercent / 100));
      const grandTotal = beforeTax + ppnAmt;

      const updatedProject: BQProject = {
        ...currentProject,
        categories: generatedData.categories || currentProject.categories,
        summaryNotes: generatedData.summaryNotes || currentProject.summaryNotes,
        keyTakeoffFindings: generatedData.keyTakeoffFindings || currentProject.keyTakeoffFindings,
        specialCertifications: generatedData.specialCertifications || currentProject.specialCertifications,
        subtotal,
        grandTotal,
        updatedAt: new Date().toISOString(),
      };

      setCurrentProject(updatedProject);
      saveProjectToHistory(updatedProject);
      setIsRefinementOpen(false);
    } catch (err: any) {
      setErrorMessage(`Gagal merevisi BQ: ${err.message}`);
      setIsRefinementOpen(false);
    } finally {
      setIsLoading(false);
      setLoadingStepText('');
    }
  };

  const handleProjectUpdate = (updatedProject: BQProject) => {
    setCurrentProject(updatedProject);
    saveProjectToHistory(updatedProject);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-slate-900 selection:text-white">
      <Header
        currentProject={currentProject}
        savedCount={savedProjects.length}
        onNewProject={clearProjectAndHash}
        onOpenHistory={() => setIsHistoryOpen(true)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {errorMessage && (
          <div className="max-w-3xl mx-auto p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              {!currentProject && (
                <button
                  type="button"
                  onClick={handleGenerateBQ}
                  disabled={isLoading}
                  className="px-3 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-medium transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Coba Lagi
                </button>
              )}
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-red-700 hover:text-red-900 px-2 py-1 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        {!currentProject ? (
          <ProjectInputForm
            formData={formData}
            drawings={drawings}
            onFormDataChange={setFormData}
            onDrawingsChange={setDrawings}
            onSubmit={handleGenerateBQ}
            isLoading={isLoading}
            loadingStepText={loadingStepText}
          />
        ) : (
          <BQSpreadsheet
            project={currentProject}
            onProjectUpdate={handleProjectUpdate}
            onOpenRefinement={() => setIsRefinementOpen(true)}
            onBackToInput={clearProjectAndHash}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-400 print:hidden">
        EstimatorAI · SNI AHSP PUPR
      </footer>

      <AIRefinementModal
        isOpen={isRefinementOpen}
        onClose={() => setIsRefinementOpen(false)}
        onSubmitRefinement={handleRefineBQ}
        isLoading={isLoading}
      />

      <ProjectHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        savedProjects={savedProjects}
        onLoadProject={(proj) => setCurrentProject(proj)}
        onDeleteProject={deleteProjectFromHistory}
      />
    </div>
  );
}
