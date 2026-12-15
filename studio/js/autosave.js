// Salvamento automático: grava pouco depois da última mudança e também ao sair da página.
import { saveProject } from './projects.js';
export function createAutosave({ getDoc, beforeSave, onState }) {
  let t = null, dirty = false, chain = Promise.resolve();
  const run = () => {
    clearTimeout(t); t = null; if (!dirty) return chain; dirty = false;
    const doc = getDoc(); if (!doc) return chain; doc.updatedAt = Date.now(); doc.rev++; beforeSave?.(doc); const snap = structuredClone(doc);
    onState('saving');
    return chain = chain.then(() => saveProject(snap)).then(() => { if (!dirty) onState('saved'); }, e => { dirty = true; onState(e?.name === 'QuotaExceededError' ? 'full' : 'error'); t = setTimeout(run, 5000); });
  };
  const flush = () => { if (document.visibilityState === 'hidden') run(); };
  document.addEventListener('visibilitychange', flush); addEventListener('pagehide', run);
  const guard = e => { if (dirty) { run(); e.preventDefault(); } }; addEventListener('beforeunload', guard);
  return { touch() { dirty = true; onState('pending'); clearTimeout(t); t = setTimeout(run, 900); }, flush: run, stop() { clearTimeout(t); document.removeEventListener('visibilitychange', flush); removeEventListener('pagehide', run); removeEventListener('beforeunload', guard); return run(); } };
}
