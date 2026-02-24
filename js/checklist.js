// Today view — checkboxes, notes, streaks, progress
const Checklist = (() => {
  // Debounce timers for notes
  const noteTimers = {};

  function getEls() {
    return {
      listEl: document.getElementById('today-list'),
      emptyState: document.getElementById('today-empty'),
      progressFill: document.getElementById('progress-fill'),
      progressText: document.getElementById('progress-text'),
      progressContainer: document.getElementById('today-progress'),
    };
  }

  async function render() {
    const els = getEls();
    const today = DB.todayDate();
    const habits = await DB.getAllHabits();

    if (habits.length === 0) {
      els.listEl.innerHTML = '';
      els.emptyState.classList.remove('hidden');
      els.progressContainer.classList.add('hidden');
      return;
    }

    els.emptyState.classList.add('hidden');
    els.progressContainer.classList.remove('hidden');

    // Get today's entries and all entries (single query) for streak calc
    const [todayEntries, allEntries] = await Promise.all([
      DB.getEntriesForDate(today),
      DB.getAllEntries(),
    ]);

    const entryMap = new Map(todayEntries.map(e => [e.habitId, e]));

    let completedCount = 0;
    els.listEl.innerHTML = '';

    habits.forEach(habit => {
      const entry = entryMap.get(habit.id);
      const isCompleted = entry?.completed || false;
      const notes = entry?.notes || '';
      const streak = Streaks.calculateStreak(habit.id, allEntries);

      if (isCompleted) completedCount++;

      const li = document.createElement('li');
      li.className = `habit-item${isCompleted ? ' completed' : ''}`;

      li.innerHTML = `
        <div class="habit-check${isCompleted ? ' checked' : ''}" role="checkbox"
             aria-checked="${isCompleted}" aria-label="Mark ${escapeHtml(habit.name)} as done"
             tabindex="0"></div>
        <div class="habit-info">
          <div class="habit-title">
            <span class="habit-icon">${habit.icon}</span>
            <span class="habit-name">${escapeHtml(habit.name)}</span>
          </div>
          ${streak > 0 ? `<div class="streak-badge">🔥 ${streak} day${streak !== 1 ? 's' : ''}</div>` : ''}
          <textarea class="habit-notes" rows="1"
                    placeholder="Add a note…"
                    aria-label="Notes for ${escapeHtml(habit.name)}">${escapeHtml(notes)}</textarea>
        </div>
      `;

      // Toggle completion
      const checkEl = li.querySelector('.habit-check');
      const toggleComplete = async () => {
        const newState = !isCompleted;
        const notesVal = li.querySelector('.habit-notes').value;
        await DB.setEntry(habit.id, today, newState, notesVal);
        tryHaptic();
        await render();
      };

      checkEl.addEventListener('click', toggleComplete);
      checkEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleComplete();
        }
      });

      // Debounced note saving + auto-grow (single listener)
      const textarea = li.querySelector('.habit-notes');
      textarea.addEventListener('input', () => {
        // Auto-grow
        textarea.style.height = 'auto';
        textarea.style.height = textarea.scrollHeight + 'px';

        // Debounced save
        clearTimeout(noteTimers[habit.id]);
        noteTimers[habit.id] = setTimeout(async () => {
          await DB.updateEntryNotes(habit.id, today, textarea.value);
        }, 500);
      });

      els.listEl.appendChild(li);
    });

    // Update progress bar
    const total = habits.length;
    const pct = total > 0 ? (completedCount / total) * 100 : 0;
    els.progressFill.style.width = pct + '%';
    els.progressText.textContent = `${completedCount} / ${total}`;
  }

  function tryHaptic() {
    if (navigator.vibrate) navigator.vibrate(10);
  }

  return { render };
})();
