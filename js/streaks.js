// Streak calculation utility
const Streaks = (() => {

  /**
   * Calculate current streak for a habit.
   * Walks backwards from today (or yesterday if today not yet completed)
   * until a gap is found.
   */
  function calculateStreak(habitId, entries) {
    const completedDates = new Set(
      entries
        .filter(e => e.habitId === habitId && e.completed)
        .map(e => e.date)
    );

    if (completedDates.size === 0) return 0;

    const today = DB.todayDate();
    let streak = 0;
    let d = new Date();

    // If today is completed, start counting from today
    // Otherwise start from yesterday
    if (!completedDates.has(today)) {
      d.setDate(d.getDate() - 1);
    }

    while (true) {
      const dateStr = d.toLocaleDateString('en-CA');
      if (completedDates.has(dateStr)) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }

    return streak;
  }

  /**
   * Calculate the longest streak ever for a habit.
   */
  function longestStreak(habitId, entries) {
    const dates = entries
      .filter(e => e.habitId === habitId && e.completed)
      .map(e => e.date)
      .sort();

    if (dates.length === 0) return 0;

    let longest = 1;
    let current = 1;

    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1] + 'T00:00:00');
      const curr = new Date(dates[i] + 'T00:00:00');
      const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        current++;
        longest = Math.max(longest, current);
      } else if (diffDays > 1) {
        current = 1;
      }
      // diffDays === 0 means duplicate date, skip
    }

    return longest;
  }

  return { calculateStreak, longestStreak };
})();
