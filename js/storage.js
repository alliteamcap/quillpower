// Browser-only storage. Children's data never leaves this device except
// through a backup file the parent saves on purpose.
//
// Keys:  quillpower.index            { schema, profileIds: [] }
//        quillpower.profile.<id>     one child's whole profile

const PREFIX = 'quillpower.';
const INDEX_KEY = PREFIX + 'index';
const profileKey = id => `${PREFIX}profile.${id}`;

/** A Map-backed stand-in, used when localStorage is blocked (and in tests). */
export function memoryBackend() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
  };
}

/** Returns { backend, persistent }. Falls back to memory if localStorage fails. */
export function defaultBackend() {
  try {
    const ls = window.localStorage;
    const probe = PREFIX + 'probe';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return { backend: ls, persistent: true };
  } catch {
    return { backend: memoryBackend(), persistent: false };
  }
}

function readJson(backend, key) {
  try {
    const raw = backend.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function createStore(backend) {
  function loadIndex() {
    const idx = readJson(backend, INDEX_KEY);
    return idx && Array.isArray(idx.profileIds) ? idx : { schema: 1, profileIds: [] };
  }

  function saveIndex(idx) {
    backend.setItem(INDEX_KEY, JSON.stringify(idx));
  }

  return {
    loadProfiles() {
      return loadIndex().profileIds
        .map(id => readJson(backend, profileKey(id)))
        .filter(Boolean);
    },

    loadProfile(id) {
      return readJson(backend, profileKey(id));
    },

    /** Saves (adds or replaces) a profile. Throws if storage is full. */
    saveProfile(profile) {
      backend.setItem(profileKey(profile.id), JSON.stringify(profile));
      const idx = loadIndex();
      if (!idx.profileIds.includes(profile.id)) {
        idx.profileIds.push(profile.id);
        saveIndex(idx);
      }
    },

    deleteProfile(id) {
      backend.removeItem(profileKey(id));
      const idx = loadIndex();
      idx.profileIds = idx.profileIds.filter(p => p !== id);
      saveIndex(idx);
    },
  };
}
