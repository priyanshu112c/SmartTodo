(function () {
  'use strict';

  var todoForm = document.getElementById('todo-form');
  var todoInput = document.getElementById('todo-input');
  var todoDescription = document.getElementById('todo-description');
  var todoPriority = document.getElementById('todo-priority');
  var todoDue = document.getElementById('todo-due');
  var todoCategory = document.getElementById('todo-category');
  var todoStartTime = document.getElementById('todo-start-time');
  var todoDuration = document.getElementById('todo-duration');
  var todoDurationUnit = document.getElementById('todo-duration-unit');
  var todoList = document.getElementById('todo-list');
  var searchInput = document.getElementById('search-input');
  var sortSelect = document.getElementById('sort-select');
  var statsText = document.getElementById('stats-text');
  var clearCompletedBtn = document.getElementById('clear-completed');
  var emptyState = document.getElementById('empty-state');
  var filterBtns = document.querySelectorAll('.filter-btn');
  var themeToggle = document.getElementById('theme-toggle');
  var statTotal = document.getElementById('stat-total');
  var statCompleted = document.getElementById('stat-completed');
  var statPending = document.getElementById('stat-pending');
  var statOverdue = document.getElementById('stat-overdue');
  var statAllocated = document.getElementById('stat-allocated');
  var statCompletedHours = document.getElementById('stat-completed-hours');

  var todos = [];
  var currentFilter = 'all';
  var currentSearch = '';
  var currentSort = 'newest';

  var priorityOrder = { high: 0, medium: 1, low: 2 };
  var categoryLabels = {
    general: 'General', work: 'Work', personal: 'Personal',
    shopping: 'Shopping', health: 'Health', study: 'Study'
  };

  function loadTheme() {
    try {
      var saved = localStorage.getItem('todos-app-theme');
      if (saved === 'dark' || saved === 'light') {
        document.documentElement.setAttribute('data-theme', saved);
      }
    } catch (e) {}
  }

  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme') || 'light';
    var next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('todos-app-theme', next); } catch (e) {}
  }

  function loadTodos() {
    try {
      var stored = localStorage.getItem('todos-app-data');
      if (stored) {
        todos = JSON.parse(stored);
        todos.forEach(function (t) {
          if (!t.description) t.description = '';
          if (!t.startTime) t.startTime = '';
          if (t.durationMinutes === undefined) t.durationMinutes = 0;
          if (!t.timerStartedAt) t.timerStartedAt = null;
          if (!t.timerElapsed) t.timerElapsed = 0;
          if (!t.timerRunning) t.timerRunning = false;
        });
      }
    } catch (e) { todos = []; }
  }

  function saveTodos() {
    try { localStorage.setItem('todos-app-data', JSON.stringify(todos)); } catch (e) {}
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  function formatDuration(minutes) {
    if (!minutes || minutes <= 0) return '0m';
    var h = Math.floor(minutes / 60);
    var m = minutes % 60;
    if (h > 0 && m > 0) return h + 'h ' + m + 'm';
    if (h > 0) return h + 'h';
    return m + 'm';
  }

  function formatTime12(time24) {
    if (!time24) return '';
    var parts = time24.split(':');
    var h = parseInt(parts[0], 10);
    var m = parts[1];
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 || 12;
    return h12 + ':' + m + ' ' + ampm;
  }

  function formatCreatedDate(timestamp) {
    var d = new Date(timestamp);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatDueDate(dateStr) {
    if (!dateStr) return '';
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var due = new Date(dateStr + 'T00:00:00');
    var diffDays = Math.floor((due - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { text: 'Overdue', className: 'due-overdue' };
    if (diffDays === 0) return { text: 'Due today', className: 'due-today' };
    if (diffDays === 1) return { text: 'Due tomorrow', className: '' };
    if (diffDays <= 7) return { text: 'Due in ' + diffDays + ' days', className: '' };
    return { text: 'Due ' + due.toLocaleDateString(), className: '' };
  }

  function getTaskStatus(todo) {
    if (todo.completed) return 'completed';
    if (todo.dueDate) {
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      var due = new Date(todo.dueDate + 'T23:59:59');
      if (due < today) return 'overdue';
    }
    if (todo.timerRunning || todo.timerElapsed > 0) return 'in-progress';
    return 'not-started';
  }

  function getStatusLabel(status) {
    switch (status) {
      case 'completed': return 'Completed';
      case 'overdue': return 'Overdue';
      case 'in-progress': return 'In Progress';
      default: return 'Not Started';
    }
  }

  function startTimer(id) {
    var todo = todos.find(function (t) { return t.id === id; });
    if (!todo || todo.completed) return;
    todo.timerRunning = true;
    todo.timerStartedAt = Date.now();
    saveTodos();
    render();
  }

  function stopTimer(id) {
    var todo = todos.find(function (t) { return t.id === id; });
    if (!todo || !todo.timerRunning) return;
    var elapsed = Math.floor((Date.now() - todo.timerStartedAt) / 60000);
    todo.timerElapsed += elapsed;
    todo.timerRunning = false;
    todo.timerStartedAt = null;
    saveTodos();
    render();
  }

  function getElapsedMinutes(todo) {
    var total = todo.timerElapsed || 0;
    if (todo.timerRunning && todo.timerStartedAt) {
      total += Math.floor((Date.now() - todo.timerStartedAt) / 60000);
    }
    return total;
  }

  function getProgressPercent(todo) {
    if (!todo.durationMinutes || todo.durationMinutes <= 0) return 0;
    var elapsed = getElapsedMinutes(todo);
    return Math.min(Math.round((elapsed / todo.durationMinutes) * 100), 100);
  }

  function getProgressClass(todo) {
    if (todo.completed) return 'progress-done';
    var elapsed = getElapsedMinutes(todo);
    if (elapsed > todo.durationMinutes && todo.durationMinutes > 0) return 'progress-exceeded';
    var pct = getProgressPercent(todo);
    if (pct >= 75) return 'progress-warning';
    return 'progress-normal';
  }

  function getFilteredTodos() {
    var filtered = todos.slice();
    if (currentFilter === 'active') {
      filtered = filtered.filter(function (t) { return !t.completed; });
    } else if (currentFilter === 'completed') {
      filtered = filtered.filter(function (t) { return t.completed; });
    }
    if (currentSearch.trim()) {
      var query = currentSearch.toLowerCase().trim();
      filtered = filtered.filter(function (t) {
        return t.text.toLowerCase().indexOf(query) !== -1 ||
          (t.description && t.description.toLowerCase().indexOf(query) !== -1) ||
          categoryLabels[t.category].toLowerCase().indexOf(query) !== -1;
      });
    }
    filtered.sort(function (a, b) {
      switch (currentSort) {
        case 'oldest': return a.createdAt - b.createdAt;
        case 'priority': return priorityOrder[a.priority] - priorityOrder[b.priority];
        case 'due':
          if (!a.dueDate && !b.dueDate) return 0;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate) - new Date(b.dueDate);
        default: return b.createdAt - a.createdAt;
      }
    });
    return filtered;
  }

  function updateDashboard() {
    var total = todos.length;
    var completed = todos.filter(function (t) { return t.completed; }).length;
    var overdue = todos.filter(function (t) { return getTaskStatus(t) === 'overdue'; }).length;
    var pending = total - completed;
    var allocatedMinutes = 0;
    var completedMinutes = 0;
    todos.forEach(function (t) {
      if (t.durationMinutes) allocatedMinutes += t.durationMinutes;
      if (t.completed && t.durationMinutes) completedMinutes += t.durationMinutes;
    });
    statTotal.textContent = total;
    statCompleted.textContent = completed;
    statPending.textContent = pending;
    statOverdue.textContent = overdue;
    statAllocated.textContent = formatDuration(allocatedMinutes);
    statCompletedHours.textContent = formatDuration(completedMinutes);
  }

  function createTodoElement(todo) {
    var li = document.createElement('li');
    li.className = 'todo-item priority-' + todo.priority + (todo.completed ? ' completed' : '');
    li.dataset.id = todo.id;

    var topRow = document.createElement('div');
    topRow.className = 'todo-item-top';

    var checkbox = document.createElement('div');
    checkbox.className = 'todo-checkbox' + (todo.completed ? ' checked' : '');
    checkbox.title = 'Toggle complete';
    checkbox.addEventListener('click', function () { toggleTodo(todo.id); });

    var content = document.createElement('div');
    content.className = 'todo-content';

    var textEl = document.createElement('div');
    textEl.className = 'todo-text';
    textEl.textContent = todo.text;
    content.appendChild(textEl);

    if (todo.description) {
      var descEl = document.createElement('div');
      descEl.className = 'todo-description';
      descEl.textContent = todo.description;
      content.appendChild(descEl);
    }

    var meta = document.createElement('div');
    meta.className = 'todo-meta';

    var status = getTaskStatus(todo);
    var statusSpan = document.createElement('span');
    statusSpan.className = 'status-badge status-' + status;
    statusSpan.textContent = getStatusLabel(status);
    meta.appendChild(statusSpan);

    var categorySpan = document.createElement('span');
    categorySpan.textContent = categoryLabels[todo.category] || 'General';
    meta.appendChild(categorySpan);

    var createdSpan = document.createElement('span');
    createdSpan.textContent = 'Created: ' + formatCreatedDate(todo.createdAt);
    meta.appendChild(createdSpan);

    if (todo.dueDate) {
      var dueInfo = formatDueDate(todo.dueDate);
      var dueSpan = document.createElement('span');
      dueSpan.textContent = dueInfo.text;
      if (dueInfo.className) dueSpan.className = dueInfo.className;
      meta.appendChild(dueSpan);
    }

    content.appendChild(meta);

    if (todo.durationMinutes > 0 || todo.startTime) {
      var timeInfo = document.createElement('div');
      timeInfo.className = 'todo-time-info';

      if (todo.startTime) {
        var startSpan = document.createElement('span');
        startSpan.textContent = 'Start: ' + formatTime12(todo.startTime);
        timeInfo.appendChild(startSpan);
      }

      if (todo.durationMinutes > 0) {
        var allocSpan = document.createElement('span');
        allocSpan.textContent = 'Allocated: ' + formatDuration(todo.durationMinutes);
        timeInfo.appendChild(allocSpan);

        var elapsed = getElapsedMinutes(todo);
        var elapsedSpan = document.createElement('span');
        elapsedSpan.textContent = 'Spent: ' + formatDuration(elapsed);
        if (elapsed > todo.durationMinutes) elapsedSpan.className = 'time-exceeded';
        timeInfo.appendChild(elapsedSpan);

        var remaining = todo.durationMinutes - elapsed;
        var remainSpan = document.createElement('span');
        if (remaining > 0) {
          remainSpan.textContent = 'Remaining: ' + formatDuration(remaining);
        } else if (remaining === 0) {
          remainSpan.textContent = 'Time used up';
          remainSpan.className = 'time-exceeded';
        } else {
          remainSpan.textContent = 'Exceeded by ' + formatDuration(Math.abs(remaining));
          remainSpan.className = 'time-exceeded';
        }
        timeInfo.appendChild(remainSpan);
      }

      content.appendChild(timeInfo);

      if (todo.durationMinutes > 0) {
        var progressDiv = document.createElement('div');
        progressDiv.className = 'todo-progress';

        var progressHeader = document.createElement('div');
        progressHeader.className = 'progress-header';
        var pct = getProgressPercent(todo);
        var elapsed2 = getElapsedMinutes(todo);
        var progressLabel = document.createElement('span');
        progressLabel.textContent = formatDuration(elapsed2) + ' / ' + formatDuration(todo.durationMinutes);
        var progressPct = document.createElement('span');
        progressPct.textContent = pct + '%';
        progressHeader.appendChild(progressLabel);
        progressHeader.appendChild(progressPct);
        progressDiv.appendChild(progressHeader);

        var progressBar = document.createElement('div');
        progressBar.className = 'progress-bar';
        var progressFill = document.createElement('div');
        progressFill.className = 'progress-fill ' + getProgressClass(todo);
        if (elapsed2 > todo.durationMinutes) {
          progressFill.style.width = '100%';
        } else {
          progressFill.style.width = pct + '%';
        }
        progressBar.appendChild(progressFill);
        progressDiv.appendChild(progressBar);

        content.appendChild(progressDiv);
      }
    }

    var actions = document.createElement('div');
    actions.className = 'todo-actions';

    if (todo.durationMinutes > 0 && !todo.completed) {
      var timerBtn = document.createElement('button');
      timerBtn.className = 'btn-timer';
      timerBtn.innerHTML = todo.timerRunning ? '&#9208;' : '&#9654;';
      timerBtn.title = todo.timerRunning ? 'Stop timer' : 'Start timer';
      timerBtn.addEventListener('click', function () {
        if (todo.timerRunning) { stopTimer(todo.id); } else { startTimer(todo.id); }
      });
      actions.appendChild(timerBtn);
    }

    var editBtn = document.createElement('button');
    editBtn.className = 'btn-edit';
    editBtn.innerHTML = '&#9998;';
    editBtn.title = 'Edit';
    editBtn.addEventListener('click', function () { startEdit(todo.id, li); });

    var deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-delete';
    deleteBtn.innerHTML = '&#10005;';
    deleteBtn.title = 'Delete';
    deleteBtn.addEventListener('click', function () { deleteTodo(todo.id, li); });

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    topRow.appendChild(checkbox);
    topRow.appendChild(content);
    topRow.appendChild(actions);
    li.appendChild(topRow);

    return li;
  }

  function render() {
    var filtered = getFilteredTodos();
    todoList.innerHTML = '';
    filtered.forEach(function (todo) {
      todoList.appendChild(createTodoElement(todo));
    });

    var activeCount = todos.filter(function (t) { return !t.completed; }).length;
    var completedCount = todos.filter(function (t) { return t.completed; }).length;
    statsText.textContent = activeCount + ' task' + (activeCount !== 1 ? 's' : '') + ' remaining';
    clearCompletedBtn.style.display = completedCount > 0 ? 'inline-block' : 'none';

    if (filtered.length === 0) {
      emptyState.classList.add('visible');
      var p = emptyState.querySelector('p');
      if (todos.length > 0 && currentFilter !== 'all') {
        p.textContent = 'No ' + currentFilter + ' todos found.';
      } else if (currentSearch.trim()) {
        p.textContent = 'No todos match your search.';
      } else {
        p.textContent = 'No todos yet! Add one above to get started.';
      }
    } else {
      emptyState.classList.remove('visible');
    }

    updateDashboard();
  }

  function addTodo(text, description, priority, dueDate, category, startTime, durationMinutes) {
    var todo = {
      id: generateId(),
      text: text.trim(),
      description: description ? description.trim() : '',
      priority: priority,
      dueDate: dueDate || '',
      category: category,
      startTime: startTime || '',
      durationMinutes: durationMinutes || 0,
      completed: false,
      createdAt: Date.now(),
      timerStartedAt: null,
      timerElapsed: 0,
      timerRunning: false
    };
    todos.push(todo);
    saveTodos();
    render();
  }

  function toggleTodo(id) {
    var todo = todos.find(function (t) { return t.id === id; });
    if (todo) {
      if (!todo.completed && todo.timerRunning) stopTimer(id);
      todo.completed = !todo.completed;
      saveTodos();
      render();
    }
  }

  function deleteTodo(id, li) {
    li.classList.add('removing');
    setTimeout(function () {
      todos = todos.filter(function (t) { return t.id !== id; });
      saveTodos();
      render();
    }, 300);
  }

  function startEdit(id, li) {
    var todo = todos.find(function (t) { return t.id === id; });
    if (!todo) return;
    var contentEl = li.querySelector('.todo-content');
    var textEl = contentEl.querySelector('.todo-text');
    var nextSibling = textEl.nextSibling;
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'todo-edit-input';
    input.value = todo.text;
    function saveEdit() {
      var newText = input.value.trim();
      if (newText && newText !== todo.text) {
        todo.text = newText;
        saveTodos();
      }
      render();
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); saveEdit(); }
      else if (e.key === 'Escape') { render(); }
    });
    input.addEventListener('blur', saveEdit);
    textEl.style.display = 'none';
    contentEl.insertBefore(input, nextSibling);
    input.focus();
    input.select();
  }

  function clearCompleted() {
    var completedItems = todoList.querySelectorAll('.todo-item.completed');
    completedItems.forEach(function (item) { item.classList.add('removing'); });
    setTimeout(function () {
      todos = todos.filter(function (t) { return !t.completed; });
      saveTodos();
      render();
    }, 300);
  }

  todoForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = todoInput.value.trim();
    if (!text) return;
    var durationVal = parseInt(todoDuration.value, 10) || 0;
    if (todoDurationUnit.value === 'hours' && durationVal > 0) {
      durationVal = durationVal * 60;
    }
    addTodo(text, todoDescription.value, todoPriority.value, todoDue.value, todoCategory.value, todoStartTime.value, durationVal);
    todoInput.value = '';
    todoDescription.value = '';
    todoPriority.value = 'medium';
    todoDue.value = '';
    todoCategory.value = 'general';
    todoStartTime.value = '';
    todoDuration.value = '';
    todoDurationUnit.value = 'minutes';
    todoInput.focus();
  });

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      filterBtns.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      render();
    });
  });

  searchInput.addEventListener('input', function () {
    currentSearch = searchInput.value;
    render();
  });

  sortSelect.addEventListener('change', function () {
    currentSort = sortSelect.value;
    render();
  });

  clearCompletedBtn.addEventListener('click', clearCompleted);
  themeToggle.addEventListener('click', toggleTheme);

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      searchInput.focus();
    }
  });

  setInterval(function () {
    var hasRunning = todos.some(function (t) { return t.timerRunning; });
    if (hasRunning) render();
  }, 60000);

  loadTheme();
  loadTodos();
  render();
})();