// ===== 状态 =====
const state = {
  // 番茄钟
  isRunning: false,
  isWorkMode: true,
  currentRound: 1,
  timeLeft: 25 * 60, // 秒
  totalTime: 25 * 60,
  timerId: null,

  // 数据
  tasks: [],
  settings: { workDuration: 25, shortBreakDuration: 5, longBreakDuration: 15, longBreakInterval: 4 },

  // 当前关联任务 id
  activeTaskId: null,
};

// ===== DOM 引用 =====
const $ = (sel) => document.querySelector(sel);
const timerDisplay = $('#timerDisplay');
const timerStatus = $('#timerStatus');
const timerCircle = $('#timerCircle');
const roundBadge = $('#roundBadge');
const modeBadge = $('#modeBadge');
const currentTaskName = $('#currentTaskName');
const btnStart = $('#btnStart');
const btnReset = $('#btnReset');
const taskInput = $('#taskInput');
const btnAdd = $('#btnAdd');
const todoList = $('#todoList');
const dateText = $('#dateText');

// ===== 日期 =====
function getToday() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate() {
  const d = new Date();
  const weekNames = ['日', '一', '二', '三', '四', '五', '六'];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${weekNames[d.getDay()]}`;
}

// ===== 音频 =====
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playBeep(freq, duration, type = 'sine') {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch (e) { /* 忽略音频错误 */ }
}

function playEndSound() {
  playBeep(880, 0.15);
  setTimeout(() => playBeep(1100, 0.2), 150);
  setTimeout(() => playBeep(1320, 0.3), 300);
}

// ===== 数据持久化 =====
async function loadData() {
  const data = await window.electronAPI.loadData();
  if (data) {
    state.settings = data.settings || state.settings;
    state.tasks = data.tasks || [];
  }
}

async function saveData() {
  await window.electronAPI.saveData({
    tasks: state.tasks,
    settings: state.settings,
  });
}

// ===== 番茄钟逻辑 =====
function getDuration() {
  if (state.isWorkMode) return state.settings.workDuration * 60;
  const isLongBreak = state.currentRound % state.settings.longBreakInterval === 0;
  return (isLongBreak ? state.settings.longBreakDuration : state.settings.shortBreakDuration) * 60;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateDisplay() {
  timerDisplay.textContent = formatTime(state.timeLeft);
  document.title = `${formatTime(state.timeLeft)} - 番茄钟`;
}

function updateRoundInfo() {
  const interval = state.settings.longBreakInterval;
  roundBadge.textContent = `第 ${state.currentRound}/${interval} 轮`;
  if (state.isWorkMode) {
    modeBadge.textContent = '工作';
    modeBadge.classList.remove('break');
    timerCircle.classList.remove('break-mode');
    timerStatus.textContent = '专注中...';
  } else {
    const isLong = state.currentRound % interval === 0;
    modeBadge.textContent = isLong ? '长休息' : '短休息';
    modeBadge.classList.add('break');
    timerCircle.classList.add('break-mode');
    timerStatus.textContent = isLong ? '好好休息~' : '休息一下';
  }
}

function updateBtnState() {
  if (state.isRunning) {
    btnStart.textContent = '暂停';
    btnStart.style.background = '#f0a050';
  } else {
    btnStart.textContent = state.timeLeft === getDuration() ? '开始' : '继续';
    btnStart.style.background = '';
  }
}

function tick() {
  if (state.timeLeft <= 0) {
    switchMode();
    return;
  }

  state.timeLeft--;
  updateDisplay();

  // 更新圆环进度
  const progress = state.timeLeft / state.totalTime;
  timerCircle.style.background = `conic-gradient(${state.isWorkMode ? 'var(--accent)' : 'var(--accent-break)'} ${(1 - progress) * 360}deg, transparent 0deg)`;
}

function startTimer() {
  if (state.timeLeft <= 0) {
    switchMode();
    return;
  }
  state.isRunning = true;
  updateBtnState();
  state.timerId = setInterval(tick, 1000);
}

function pauseTimer() {
  state.isRunning = false;
  clearInterval(state.timerId);
  state.timerId = null;
  updateBtnState();
}

function resetTimer() {
  pauseTimer();
  state.isWorkMode = true;
  state.currentRound = 1;
  state.timeLeft = state.settings.workDuration * 60;
  state.totalTime = state.timeLeft;
  timerCircle.style.background = 'transparent';
  updateDisplay();
  updateRoundInfo();
}

async function switchMode() {
  pauseTimer();

  if (state.isWorkMode) {
    // 工作结束 → 增加任务番茄计数
    await incrementTaskPomodoro();
    state.isWorkMode = false;
  } else {
    // 休息结束 → 下一轮
    state.isWorkMode = true;
    state.currentRound++;
    if (state.currentRound > state.settings.longBreakInterval) {
      state.currentRound = 1;
    }
  }

  state.timeLeft = getDuration();
  state.totalTime = state.timeLeft;
  timerCircle.style.background = 'transparent';
  updateDisplay();
  updateRoundInfo();

  // 通知与声音
  const title = state.isWorkMode ? '工作时间到！' : '休息时间到！';
  const body = state.isWorkMode ? '休息结束，开始新的番茄钟吧' : '你完成了一个番茄钟，休息一下吧';
  window.electronAPI.showNotification(title, body);
  playEndSound();
}

async function incrementTaskPomodoro() {
  if (!state.activeTaskId) return;
  const task = state.tasks.find((t) => t.id === state.activeTaskId);
  if (task) {
    task.pomodoroCount = (task.pomodoroCount || 0) + 1;
    await saveData();
    renderTodoList();
  }
}

// ===== 待办清单逻辑 =====
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

async function addTask(title) {
  state.tasks.push({
    id: generateId(),
    date: getToday(),
    title: title.trim(),
    completed: false,
    pomodoroCount: 0,
    createdAt: new Date().toISOString(),
  });
  await saveData();
  renderTodoList();
}

async function toggleTask(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (task) {
    task.completed = !task.completed;
    await saveData();
    renderTodoList();
  }
}

async function deleteTask(id) {
  state.tasks = state.tasks.filter((t) => t.id !== id);
  if (state.activeTaskId === id) {
    state.activeTaskId = null;
    updateCurrentTaskDisplay();
  }
  await saveData();
  renderTodoList();
}

async function setActiveTask(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (task && task.completed) return; // 已完成的任务不能选中
  state.activeTaskId = state.activeTaskId === id ? null : id;
  updateCurrentTaskDisplay();
  renderTodoList();
}

function updateCurrentTaskDisplay() {
  if (!state.activeTaskId) {
    currentTaskName.textContent = '未选择';
    return;
  }
  const task = state.tasks.find((t) => t.id === state.activeTaskId);
  currentTaskName.textContent = task ? task.title : '未选择';
}

function getTodayTasks() {
  return state.tasks.filter((t) => t.date === getToday());
}

function renderTodoList() {
  const todayTasks = getTodayTasks();
  todoList.innerHTML = '';

  if (todayTasks.length === 0) {
    todoList.innerHTML = '<li class="todo-empty">今天还没有任务，添加一个吧 ✨</li>';
    return;
  }

  todayTasks.forEach((task) => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (task.id === state.activeTaskId ? ' active' : '');

    const checkbox = document.createElement('div');
    checkbox.className = 'todo-checkbox' + (task.completed ? ' checked' : '');
    checkbox.addEventListener('click', () => toggleTask(task.id));

    const title = document.createElement('span');
    title.className = 'todo-title' + (task.completed ? ' completed' : '');
    title.textContent = task.title;
    title.addEventListener('click', () => setActiveTask(task.id));

    const pomoCount = document.createElement('span');
    pomoCount.className = 'todo-pomodoro-count';
    pomoCount.textContent = `🍅 ${task.pomodoroCount || 0}`;

    const delBtn = document.createElement('button');
    delBtn.className = 'todo-delete';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteTask(task.id);
    });

    li.append(checkbox, title, pomoCount, delBtn);
    todoList.appendChild(li);
  });

  updateCurrentTaskDisplay();
}

// ===== 事件绑定 =====
btnStart.addEventListener('click', () => {
  if (state.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

btnReset.addEventListener('click', () => {
  resetTimer();
});

btnAdd.addEventListener('click', async () => {
  const title = taskInput.value.trim();
  if (!title) return;
  await addTask(title);
  taskInput.value = '';
  taskInput.focus();
});

taskInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    btnAdd.click();
  }
});

// 键盘快捷键
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return; // 输入框中不触发
  if (e.code === 'Space') {
    e.preventDefault();
    state.isRunning ? pauseTimer() : startTimer();
  }
  if (e.code === 'KeyR') {
    resetTimer();
  }
});

// ===== 初始化 =====
async function init() {
  dateText.textContent = formatDate();
  await loadData();
  state.timeLeft = state.settings.workDuration * 60;
  state.totalTime = state.timeLeft;
  updateDisplay();
  updateRoundInfo();
  renderTodoList();
}

init();
