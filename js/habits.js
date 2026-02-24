// Manage Habits view — add, edit, delete, reorder
const Habits = (() => {
  let dragSrcEl = null;

  function getEls() {
    return {
      list: document.getElementById('manage-list'),
      emptyState: document.getElementById('manage-empty'),
      form: document.getElementById('habit-form'),
      iconInput: document.getElementById('habit-icon'),
      nameInput: document.getElementById('habit-name'),
      editIdInput: document.getElementById('habit-edit-id'),
      submitBtn: document.getElementById('habit-submit'),
    };
  }

  function init() {
    getEls().form.addEventListener('submit', handleSubmit);
  }

  async function render() {
    const els = getEls();
    const habits = await DB.getAllHabits();
    els.list.innerHTML = '';

    if (habits.length === 0) {
      els.emptyState.classList.remove('hidden');
      return;
    }

    els.emptyState.classList.add('hidden');

    habits.forEach(habit => {
      const li = document.createElement('li');
      li.className = 'habit-item';
      li.draggable = true;
      li.dataset.id = habit.id;

      li.innerHTML = `
        <span class="habit-icon">${habit.icon}</span>
        <span class="habit-name" style="flex:1">${escapeHtml(habit.name)}</span>
        <div class="habit-actions">
          <button class="edit-btn" title="Edit" aria-label="Edit habit">✏️</button>
          <button class="delete-btn" title="Delete" aria-label="Delete habit">🗑️</button>
        </div>
      `;

      // Edit
      li.querySelector('.edit-btn').addEventListener('click', () => startEdit(habit));

      // Delete
      li.querySelector('.delete-btn').addEventListener('click', () => confirmDelete(habit));

      // Drag & drop reorder
      li.addEventListener('dragstart', handleDragStart);
      li.addEventListener('dragover', handleDragOver);
      li.addEventListener('drop', handleDrop);
      li.addEventListener('dragend', handleDragEnd);

      els.list.appendChild(li);
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const els = getEls();
    const name = els.nameInput.value.trim();
    if (!name) return;

    const icon = els.iconInput.value.trim() || '✅';
    const editId = els.editIdInput.value;

    if (editId) {
      // Update existing
      const habit = await DB.getHabit(editId);
      if (habit) {
        habit.name = name;
        habit.icon = icon;
        await DB.updateHabit(habit);
        showToast('Habit updated');
      }
      cancelEdit();
    } else {
      // Add new
      await DB.addHabit({ name, icon });
      showToast('Habit added');
    }

    els.nameInput.value = '';
    els.iconInput.value = '';
    els.editIdInput.value = '';
    els.submitBtn.textContent = 'Add';

    await render();
  }

  function startEdit(habit) {
    const els = getEls();
    els.nameInput.value = habit.name;
    els.iconInput.value = habit.icon;
    els.editIdInput.value = habit.id;
    els.submitBtn.textContent = 'Save';
    els.nameInput.focus();
  }

  function cancelEdit() {
    const els = getEls();
    els.nameInput.value = '';
    els.iconInput.value = '';
    els.editIdInput.value = '';
    els.submitBtn.textContent = 'Add';
  }

  function confirmDelete(habit) {
    showConfirm(
      'Delete habit?',
      `"${habit.name}" will be removed. History data is preserved.`,
      async () => {
        await DB.deleteHabit(habit.id);
        showToast('Habit deleted');
        await render();
      }
    );
  }

  // Drag & drop handlers
  function handleDragStart(e) {
    dragSrcEl = this;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.id);
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function handleDrop(e) {
    e.preventDefault();
    if (dragSrcEl === this) return;

    const list = getEls().list;
    const items = [...list.querySelectorAll('.habit-item')];
    const fromIndex = items.indexOf(dragSrcEl);
    const toIndex = items.indexOf(this);

    if (fromIndex < toIndex) {
      list.insertBefore(dragSrcEl, this.nextSibling);
    } else {
      list.insertBefore(dragSrcEl, this);
    }

    saveOrder();
  }

  function handleDragEnd() {
    this.classList.remove('dragging');
    dragSrcEl = null;
  }

  async function saveOrder() {
    const list = getEls().list;
    const ids = [...list.querySelectorAll('.habit-item')].map(li => li.dataset.id);
    await DB.reorderHabits(ids);
  }

  return { init, render };
})();
