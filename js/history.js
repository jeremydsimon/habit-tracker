// History view — calendar grid + day detail panel
const History = (() => {
  let currentYear, currentMonth; // 0-indexed month

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  function getEls() {
    return {
      grid: document.getElementById('calendar-grid'),
      monthLabel: document.getElementById('cal-month-label'),
      prevBtn: document.getElementById('cal-prev'),
      nextBtn: document.getElementById('cal-next'),
      dayDetail: document.getElementById('day-detail'),
    };
  }

  function init() {
    const now = new Date();
    currentYear = now.getFullYear();
    currentMonth = now.getMonth();

    const els = getEls();
    els.prevBtn.addEventListener('click', () => {
      currentMonth--;
      if (currentMonth < 0) { currentMonth = 11; currentYear--; }
      render();
    });

    els.nextBtn.addEventListener('click', () => {
      currentMonth++;
      if (currentMonth > 11) { currentMonth = 0; currentYear++; }
      render();
    });
  }

  async function render() {
    const els = getEls();
    els.dayDetail.classList.add('hidden');
    els.monthLabel.textContent = `${MONTH_NAMES[currentMonth]} ${currentYear}`;

    const habits = await DB.getAllHabits(true); // include inactive for history
    const entries = await DB.getEntriesForMonth(currentYear, currentMonth);

    // Build date → entries map
    const dateMap = new Map();
    entries.forEach(e => {
      if (!dateMap.has(e.date)) dateMap.set(e.date, []);
      dateMap.get(e.date).push(e);
    });

    const today = DB.todayDate();
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    els.grid.innerHTML = '';

    // Day name headers
    DAY_NAMES.forEach(name => {
      const div = document.createElement('div');
      div.className = 'cal-header';
      div.textContent = name;
      els.grid.appendChild(div);
    });

    // Empty cells before first day
    for (let i = 0; i < firstDay; i++) {
      const div = document.createElement('div');
      div.className = 'cal-day empty';
      els.grid.appendChild(div);
    }

    // Day cells
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const div = document.createElement('div');
      div.textContent = day;

      const isFuture = dateStr > today;
      const isToday = dateStr === today;

      if (isFuture) {
        div.className = 'cal-day future';
      } else {
        const dayEntries = dateMap.get(dateStr) || [];
        const completedCount = dayEntries.filter(e => e.completed).length;
        const totalForDay = dayEntries.length;

        let level = 'none';
        if (totalForDay > 0 && completedCount > 0) {
          level = completedCount >= totalForDay ? 'full' : 'partial';
        }

        div.className = `cal-day ${level}`;

        // Tap to show detail
        div.addEventListener('click', () => showDayDetail(dateStr, habits, els));
      }

      if (isToday) div.classList.add('today');

      els.grid.appendChild(div);
    }
  }

  async function showDayDetail(dateStr, habits, els) {
    const entries = await DB.getEntriesForDate(dateStr);
    const entryMap = new Map(entries.map(e => [e.habitId, e]));

    // Show habits that have entries on this date, plus currently active ones
    const relevantHabits = habits.filter(h => h.active || entryMap.has(h.id));

    if (relevantHabits.length === 0) {
      els.dayDetail.classList.add('hidden');
      return;
    }

    const dateLabel = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric'
    });

    let html = `<h3>${dateLabel}</h3>`;

    relevantHabits.forEach(habit => {
      const entry = entryMap.get(habit.id);
      const done = entry?.completed || false;

      html += `
        <div class="day-detail-item">
          <div class="day-detail-check ${done ? 'yes' : 'no'}">${done ? '✓' : ''}</div>
          <span>${habit.icon} ${escapeHtml(habit.name)}</span>
        </div>
      `;

      if (entry?.notes) {
        html += `<div class="day-detail-notes">${escapeHtml(entry.notes)}</div>`;
      }
    });

    els.dayDetail.innerHTML = html;
    els.dayDetail.classList.remove('hidden');
  }

  return { init, render };
})();
