const STORAGE_KEY = 'weeklyWorkoutPlanner.v1';

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Glutes',
  'Core',
  'Calves',
  'Full Body',
  'Cardio'
];

const EXERCISE_TO_MUSCLES = {
  'bench press': ['Chest','Triceps','Shoulders'],
  'incline bench press': ['Chest','Triceps','Shoulders'],
  'push-up': ['Chest','Triceps','Shoulders','Core'],
  'dumbbell fly': ['Chest'],

  'pull-up': ['Back','Biceps'],
  'chin-up': ['Back','Biceps'],
  'lat pulldown': ['Back','Biceps'],
  'barbell row': ['Back','Biceps'],
  'dumbbell row': ['Back','Biceps'],
  'deadlift': ['Back','Legs','Glutes','Core'],

  'overhead press': ['Shoulders','Triceps','Core'],
  'lateral raise': ['Shoulders'],

  'bicep curl': ['Biceps'],
  'hammer curl': ['Biceps'],

  'tricep pushdown': ['Triceps'],
  'skull crushers': ['Triceps'],

  'squat': ['Legs','Glutes','Core'],
  'front squat': ['Legs','Glutes','Core'],
  'leg press': ['Legs','Glutes'],
  'lunge': ['Legs','Glutes'],
  'romanian deadlift': ['Legs','Glutes','Back'],

  'hip thrust': ['Glutes'],

  'plank': ['Core'],
  'crunch': ['Core'],

  'calf raise': ['Calves'],

  'run': ['Cardio'],
  'cycling': ['Cardio'],
  'rower': ['Cardio','Back'],
};

function normalizeExerciseName(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function emptyWeek() {
  return DAYS.map((_, dayIndex) => ({ dayIndex, items: [] }));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyWeek();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== 7) return emptyWeek();

    return parsed.map((d, idx) => ({
      dayIndex: idx,
      items: Array.isArray(d.items) ? d.items : []
    }));
  } catch {
    return emptyWeek();
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function muscleGroupsForItem(item) {
  if (!item) return [];
  if (item.type === 'muscle') {
    return item.muscle ? [item.muscle] : [];
  }

  if (item.type === 'exercise') {
    const key = normalizeExerciseName(item.exercise);
    return EXERCISE_TO_MUSCLES[key] ? [...EXERCISE_TO_MUSCLES[key]] : [];
  }

  return [];
}

function unique(arr) {
  return [...new Set(arr)];
}

function computeDayMuscles(day) {
  const muscles = day.items.flatMap(muscleGroupsForItem);
  return unique(muscles);
}

function computeConsecutiveWarnings(state) {
  const dayMuscles = state.map(computeDayMuscles);
  const warningsByDay = state.map(() => []);

  for (let i = 1; i < state.length; i++) {
    const prev = new Set(dayMuscles[i - 1]);
    const curr = new Set(dayMuscles[i]);
    const overlap = [...curr].filter(m => prev.has(m));
    if (overlap.length) {
      warningsByDay[i] = overlap;
    }
  }

  return { warningsByDay, dayMuscles };
}

function el(id) {
  return document.getElementById(id);
}

const state = loadState();

const daySelect = el('daySelect');
const typeSelect = el('typeSelect');
const muscleSelect = el('muscleSelect');
const exerciseInput = el('exerciseInput');
const muscleField = el('muscleField');
const exerciseField = el('exerciseField');
const addBtn = el('addBtn');
const resetBtn = el('resetBtn');
const weekGrid = el('weekGrid');
const warningsSummary = el('warningsSummary');
const exerciseHint = el('exerciseHint');

const editDialog = el('editDialog');
const editItemId = el('editItemId');
const editTypeSelect = el('editTypeSelect');
const editMuscleSelect = el('editMuscleSelect');
const editExerciseInput = el('editExerciseInput');
const editMuscleField = el('editMuscleField');
const editExerciseField = el('editExerciseField');
const editExerciseHint = el('editExerciseHint');
const saveEditBtn = el('saveEditBtn');
const cancelEditBtn = el('cancelEditBtn');
const deleteBtn = el('deleteBtn');

function fillSelectOptions(select, options) {
  select.innerHTML = '';
  for (const o of options) {
    const opt = document.createElement('option');
    opt.value = o;
    opt.textContent = o;
    select.appendChild(opt);
  }
}

function initControls() {
  fillSelectOptions(daySelect, DAYS);
  fillSelectOptions(muscleSelect, MUSCLE_GROUPS);
  fillSelectOptions(editMuscleSelect, MUSCLE_GROUPS);

  daySelect.value = DAYS[0];
  typeSelect.value = 'muscle';
  muscleSelect.value = MUSCLE_GROUPS[0];

  updateAddTypeUI();
  updateExerciseHint();
}

function updateAddTypeUI() {
  const type = typeSelect.value;
  if (type === 'muscle') {
    muscleField.classList.remove('hidden');
    exerciseField.classList.add('hidden');
  } else {
    muscleField.classList.add('hidden');
    exerciseField.classList.remove('hidden');
    exerciseInput.focus();
  }
}

function updateEditTypeUI() {
  const type = editTypeSelect.value;
  if (type === 'muscle') {
    editMuscleField.classList.remove('hidden');
    editExerciseField.classList.add('hidden');
  } else {
    editMuscleField.classList.add('hidden');
    editExerciseField.classList.remove('hidden');
    editExerciseInput.focus();
  }
}

function updateExerciseHint() {
  if (typeSelect.value !== 'exercise') {
    exerciseHint.textContent = '';
    return;
  }

  const name = exerciseInput.value;
  const muscles = muscleGroupsForItem({ type: 'exercise', exercise: name });
  if (!name.trim()) {
    exerciseHint.textContent = 'Tip: If an exercise is recognized, it will automatically count toward its muscle groups.';
    return;
  }

  if (!muscles.length) {
    exerciseHint.textContent = 'This exercise is not in the built-in mapping yet (it will not trigger muscle-group warnings).';
    return;
  }

  exerciseHint.textContent = `Counts toward: ${muscles.join(', ')}`;
}

function updateEditExerciseHint() {
  if (editTypeSelect.value !== 'exercise') {
    editExerciseHint.textContent = '';
    return;
  }

  const name = editExerciseInput.value;
  const muscles = muscleGroupsForItem({ type: 'exercise', exercise: name });
  if (!name.trim()) {
    editExerciseHint.textContent = 'Enter an exercise name.';
    return;
  }

  if (!muscles.length) {
    editExerciseHint.textContent = 'This exercise is not in the built-in mapping yet.';
    return;
  }

  editExerciseHint.textContent = `Counts toward: ${muscles.join(', ')}`;
}

function addItem() {
  const dayIdx = DAYS.indexOf(daySelect.value);
  if (dayIdx < 0) return;

  const type = typeSelect.value;

  if (type === 'muscle') {
    const muscle = muscleSelect.value;
    state[dayIdx].items.push({ id: uid(), type: 'muscle', muscle });
  } else {
    const exercise = exerciseInput.value.trim();
    if (!exercise) return;
    state[dayIdx].items.push({ id: uid(), type: 'exercise', exercise });
    exerciseInput.value = '';
  }

  saveState(state);
  render();
  updateExerciseHint();
}

function render() {
  const { warningsByDay, dayMuscles } = computeConsecutiveWarnings(state);

  weekGrid.innerHTML = '';
  for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
    const day = state[dayIndex];
    const warnMuscles = warningsByDay[dayIndex];

    const card = document.createElement('div');
    card.className = 'day-card';

    const head = document.createElement('div');
    head.className = 'day-head';

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'day-title';
    title.textContent = DAYS[dayIndex];

    const sub = document.createElement('div');
    sub.className = 'day-sub';
    const musclesText = dayMuscles[dayIndex].length ? dayMuscles[dayIndex].join(', ') : 'No muscle groups logged';
    sub.textContent = musclesText;

    left.appendChild(title);
    left.appendChild(sub);

    const badge = document.createElement('div');
    badge.className = 'badge' + (warnMuscles.length ? ' badge-warn' : '');
    badge.textContent = warnMuscles.length ? `Consecutive: ${warnMuscles.join(', ')}` : 'OK';

    head.appendChild(left);
    head.appendChild(badge);

    const itemsWrap = document.createElement('div');
    itemsWrap.className = 'items';

    if (!day.items.length) {
      const empty = document.createElement('div');
      empty.className = 'item';
      empty.style.opacity = '0.65';
      empty.style.cursor = 'default';
      empty.innerHTML = `<div class="item-title">No items</div><div class="item-meta">Use the Add controls above</div>`;
      itemsWrap.appendChild(empty);
    } else {
      for (const item of day.items) {
        const itemEl = document.createElement('div');
        itemEl.className = 'item';
        itemEl.dataset.dayIndex = String(dayIndex);
        itemEl.dataset.itemId = item.id;

        const top = document.createElement('div');
        top.className = 'item-top';

        const itemTitle = document.createElement('div');
        itemTitle.className = 'item-title';

        const itemMeta = document.createElement('div');
        itemMeta.className = 'item-meta';

        if (item.type === 'muscle') {
          itemTitle.textContent = item.muscle;
          itemMeta.textContent = 'Muscle group';
        } else {
          itemTitle.textContent = item.exercise;
          const mapped = muscleGroupsForItem(item);
          itemMeta.textContent = mapped.length ? `Exercise · ${mapped.join(', ')}` : 'Exercise · (unmapped)';
        }

        top.appendChild(itemTitle);
        top.appendChild(itemMeta);

        itemEl.appendChild(top);

        itemEl.addEventListener('click', () => openEditDialog(dayIndex, item.id));
        itemsWrap.appendChild(itemEl);
      }
    }

    card.appendChild(head);
    card.appendChild(itemsWrap);
    weekGrid.appendChild(card);
  }

  renderSummary(warningsByDay);
}

function renderSummary(warningsByDay) {
  const entries = [];
  for (let i = 0; i < warningsByDay.length; i++) {
    if (warningsByDay[i].length) {
      entries.push({ dayIndex: i, muscles: warningsByDay[i] });
    }
  }

  if (!entries.length) {
    warningsSummary.innerHTML = `<div class="ok">No consecutive-day muscle group conflicts.</div>`;
    return;
  }

  const lines = entries.map(e => {
    const prev = DAYS[e.dayIndex - 1];
    const day = DAYS[e.dayIndex];
    return `<div class="warn"><strong>${day}</strong> repeats <strong>${e.muscles.join(', ')}</strong> from ${prev}.</div>`;
  }).join('');

  warningsSummary.innerHTML = lines;
}

function findItem(dayIndex, itemId) {
  const day = state[dayIndex];
  if (!day) return null;
  const idx = day.items.findIndex(i => i.id === itemId);
  if (idx === -1) return null;
  return { day, idx, item: day.items[idx] };
}

function openEditDialog(dayIndex, itemId) {
  const found = findItem(dayIndex, itemId);
  if (!found) return;

  editItemId.value = JSON.stringify({ dayIndex, itemId });
  editTypeSelect.value = found.item.type;

  if (found.item.type === 'muscle') {
    editMuscleSelect.value = found.item.muscle || MUSCLE_GROUPS[0];
    editExerciseInput.value = '';
  } else {
    editExerciseInput.value = found.item.exercise || '';
    editMuscleSelect.value = MUSCLE_GROUPS[0];
  }

  updateEditTypeUI();
  updateEditExerciseHint();

  if (typeof editDialog.showModal === 'function') {
    editDialog.showModal();
  }
}

function closeEditDialog() {
  editDialog.close();
}

function saveEdit() {
  let ref;
  try {
    ref = JSON.parse(editItemId.value);
  } catch {
    return;
  }
  const found = findItem(ref.dayIndex, ref.itemId);
  if (!found) return;

  const type = editTypeSelect.value;
  if (type === 'muscle') {
    found.day.items[found.idx] = { id: found.item.id, type: 'muscle', muscle: editMuscleSelect.value };
  } else {
    const exercise = editExerciseInput.value.trim();
    if (!exercise) return;
    found.day.items[found.idx] = { id: found.item.id, type: 'exercise', exercise };
  }

  saveState(state);
  render();
  closeEditDialog();
}

function deleteItem() {
  let ref;
  try {
    ref = JSON.parse(editItemId.value);
  } catch {
    return;
  }
  const found = findItem(ref.dayIndex, ref.itemId);
  if (!found) return;

  found.day.items.splice(found.idx, 1);
  saveState(state);
  render();
  closeEditDialog();
}

function resetWeek() {
  for (const day of state) day.items = [];
  saveState(state);
  render();
}

initControls();
render();

addBtn.addEventListener('click', addItem);
resetBtn.addEventListener('click', resetWeek);

typeSelect.addEventListener('change', () => {
  updateAddTypeUI();
  updateExerciseHint();
});
exerciseInput.addEventListener('input', updateExerciseHint);

editTypeSelect.addEventListener('change', () => {
  updateEditTypeUI();
  updateEditExerciseHint();
});
editExerciseInput.addEventListener('input', updateEditExerciseHint);

saveEditBtn.addEventListener('click', saveEdit);
cancelEditBtn.addEventListener('click', closeEditDialog);
deleteBtn.addEventListener('click', deleteItem);

editDialog.addEventListener('click', (e) => {
  const rect = editDialog.getBoundingClientRect();
  const clickedInDialog = (
    rect.top <= e.clientY && e.clientY <= rect.top + rect.height &&
    rect.left <= e.clientX && e.clientX <= rect.left + rect.width
  );

  if (!clickedInDialog) {
    closeEditDialog();
  }
});
