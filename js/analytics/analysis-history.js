// История сохранённых анализов эффекта (localStorage). Позволяет увидеть, как менялась
// оценка и уверенность по мере накопления записей.
const AnalysisHistory = (() => {
  const STORAGE_KEY = 'sainfoin-ai.analyses.v1';
  const MAX_ENTRIES = 50;

  function list() {
    const rawValue = localStorage.getItem(STORAGE_KEY);
    if (!rawValue) {
      return [];
    }
    try {
      const parsed = JSON.parse(rawValue);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error(`Не удалось прочитать историю анализов (${STORAGE_KEY})`, error);
      return [];
    }
  }

  function save(result) {
    const entry = { ...result, id: `analysis-${Date.now()}`, savedAt: new Date().toISOString() };
    const entries = [entry, ...list()].slice(0, MAX_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return entry;
  }

  function remove(entryId) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list().filter(({ id }) => id !== entryId)));
  }

  function clear() {
    localStorage.removeItem(STORAGE_KEY);
  }

  return { list, save, remove, clear };
})();
