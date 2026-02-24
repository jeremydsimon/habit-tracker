// IndexedDB wrapper — Promise-based
const DB = (() => {
  const DB_NAME = 'habitTrackerDB';
  const DB_VERSION = 1;
  let db = null;

  function initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const database = e.target.result;

        if (!database.objectStoreNames.contains('habits')) {
          const habitsStore = database.createObjectStore('habits', { keyPath: 'id' });
          habitsStore.createIndex('active', 'active');
          habitsStore.createIndex('sortOrder', 'sortOrder');
        }

        if (!database.objectStoreNames.contains('entries')) {
          const entriesStore = database.createObjectStore('entries', { keyPath: 'id' });
          entriesStore.createIndex('habitId', 'habitId');
          entriesStore.createIndex('date', 'date');
          entriesStore.createIndex('habitId_date', ['habitId', 'date']);
        }
      };

      request.onsuccess = (e) => {
        db = e.target.result;
        resolve(db);
      };

      request.onerror = (e) => reject(e.target.error);
    });
  }

  // Generic helpers
  function tx(storeName, mode = 'readonly') {
    const transaction = db.transaction(storeName, mode);
    return transaction.objectStore(storeName);
  }

  function reqToPromise(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // ===== Habits CRUD =====
  function getAllHabits(includeInactive = false) {
    return reqToPromise(tx('habits').getAll()).then(habits => {
      let filtered = includeInactive ? habits : habits.filter(h => h.active);
      return filtered.sort((a, b) => a.sortOrder - b.sortOrder);
    });
  }

  function getHabit(id) {
    return reqToPromise(tx('habits').get(id));
  }

  function addHabit(habit) {
    const record = {
      id: crypto.randomUUID(),
      name: habit.name,
      icon: habit.icon || '✅',
      createdAt: new Date().toISOString(),
      active: true,
      sortOrder: habit.sortOrder ?? Date.now(),
    };
    return reqToPromise(tx('habits', 'readwrite').put(record)).then(() => record);
  }

  function updateHabit(habit) {
    return reqToPromise(tx('habits', 'readwrite').put(habit));
  }

  function deleteHabit(id) {
    // Soft delete
    return getHabit(id).then(habit => {
      if (!habit) return;
      habit.active = false;
      return updateHabit(habit);
    });
  }

  function reorderHabits(orderedIds) {
    const transaction = db.transaction('habits', 'readwrite');
    const store = transaction.objectStore('habits');

    return reqToPromise(store.getAll()).then(habits => {
      const map = new Map(habits.map(h => [h.id, h]));
      orderedIds.forEach((id, i) => {
        const h = map.get(id);
        if (h) { h.sortOrder = i; store.put(h); }
      });
      return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    });
  }

  // ===== Entries CRUD =====
  function getEntryId(habitId, date) {
    return `${habitId}_${date}`;
  }

  function getEntry(habitId, date) {
    const id = getEntryId(habitId, date);
    return reqToPromise(tx('entries').get(id));
  }

  function setEntry(habitId, date, completed, notes = '') {
    const record = {
      id: getEntryId(habitId, date),
      habitId,
      date,
      completed,
      notes,
      completedAt: completed ? new Date().toISOString() : null,
    };
    return reqToPromise(tx('entries', 'readwrite').put(record)).then(() => record);
  }

  function updateEntryNotes(habitId, date, notes) {
    return getEntry(habitId, date).then(entry => {
      if (entry) {
        entry.notes = notes;
        return reqToPromise(tx('entries', 'readwrite').put(entry)).then(() => entry);
      }
      // Create entry with notes but not completed
      return setEntry(habitId, date, false, notes);
    });
  }

  function getEntriesForDate(date) {
    const store = tx('entries');
    const index = store.index('date');
    return reqToPromise(index.getAll(date));
  }

  function getEntriesForHabit(habitId) {
    const store = tx('entries');
    const index = store.index('habitId');
    return reqToPromise(index.getAll(habitId));
  }

  function getAllEntries() {
    return reqToPromise(tx('entries').getAll());
  }

  function getEntriesForMonth(year, month) {
    const mm = String(month + 1).padStart(2, '0');
    const lo = `${year}-${mm}-01`;
    const hi = `${year}-${mm}-31`;
    const range = IDBKeyRange.bound(lo, hi);
    return reqToPromise(tx('entries').index('date').getAll(range));
  }

  // ===== Export / Import =====
  function exportData() {
    return Promise.all([
      reqToPromise(tx('habits').getAll()),
      reqToPromise(tx('entries').getAll()),
    ]).then(([habits, entries]) => ({ habits, entries, exportedAt: new Date().toISOString() }));
  }

  function importData(data) {
    if (!data || !Array.isArray(data.habits) || !Array.isArray(data.entries)) {
      return Promise.reject(new Error('Invalid data format'));
    }

    // Validate records have required id fields
    const validHabits = data.habits.filter(h => h && typeof h.id === 'string');
    const validEntries = data.entries.filter(e => e && typeof e.id === 'string');

    if (validHabits.length === 0 && validEntries.length === 0) {
      return Promise.reject(new Error('No valid records found'));
    }

    const transaction = db.transaction(['habits', 'entries'], 'readwrite');
    const habitsStore = transaction.objectStore('habits');
    const entriesStore = transaction.objectStore('entries');

    // Clear existing data
    habitsStore.clear();
    entriesStore.clear();

    // Insert validated data
    validHabits.forEach(h => habitsStore.put(h));
    validEntries.forEach(e => entriesStore.put(e));

    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function todayDate() {
    return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  }

  return {
    initDB,
    getAllHabits,
    getHabit,
    addHabit,
    updateHabit,
    deleteHabit,
    reorderHabits,
    getEntry,
    setEntry,
    updateEntryNotes,
    getEntriesForDate,
    getEntriesForHabit,
    getAllEntries,
    getEntriesForMonth,
    exportData,
    importData,
    todayDate,
  };
})();
