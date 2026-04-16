const apiBase = "/api/v1";
let token = localStorage.getItem("token") || "";
let currentUser = JSON.parse(localStorage.getItem("currentUser") || "null");

const statusBox = document.getElementById("status");
const dashboard = document.getElementById("dashboard");
const sessionSummary = document.getElementById("session-summary");
const taskList = document.getElementById("task-list");
const taskFormTitle = document.getElementById("task-form-title");
const taskSubmit = document.getElementById("task-submit");

const registerForm = document.getElementById("register-form");
const loginForm = document.getElementById("login-form");
const taskForm = document.getElementById("task-form");

function showStatus(message, type = "success") {
  statusBox.className = `status show ${type}`;
  statusBox.textContent = message;
}

function clearStatus() {
  statusBox.className = "status";
  statusBox.textContent = "";
}

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail || "Request failed";
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }

  return data;
}

function saveSession(nextToken, user) {
  token = nextToken;
  currentUser = user;
  localStorage.setItem("token", token);
  localStorage.setItem("currentUser", JSON.stringify(currentUser));
  renderSession();
}

function clearSession() {
  token = "";
  currentUser = null;
  localStorage.removeItem("token");
  localStorage.removeItem("currentUser");
  renderSession();
  resetTaskForm();
  taskList.innerHTML = "";
}

function renderSession() {
  const authenticated = Boolean(token && currentUser);
  dashboard.hidden = !authenticated;

  if (!authenticated) {
    sessionSummary.textContent = "";
    return;
  }

  sessionSummary.textContent =
    `Logged in as ${currentUser.name} (${currentUser.email}) with role ${currentUser.role}.`;
}

function resetTaskForm() {
  taskForm.reset();
  document.getElementById("task-id").value = "";
  document.getElementById("task-status").value = "pending";
  taskFormTitle.textContent = "Create Task";
  taskSubmit.textContent = "Save task";
}

function populateTaskForm(task) {
  document.getElementById("task-id").value = task.id;
  document.getElementById("task-title").value = task.title;
  document.getElementById("task-description").value = task.description;
  document.getElementById("task-status").value = task.status;
  taskFormTitle.textContent = `Edit Task #${task.id}`;
  taskSubmit.textContent = "Update task";
}

function renderTasks(tasks) {
  if (!tasks.length) {
    taskList.innerHTML = `<div class="empty">No tasks yet. Create one from the form.</div>`;
    return;
  }

  taskList.innerHTML = tasks
    .map(
      (task) => `
        <article class="task-card">
          <div class="row" style="justify-content: space-between;">
            <div>
              <h3>${task.title}</h3>
              <div class="meta">
                <span class="pill">${task.status}</span>
                Owner ID ${task.owner_id}
              </div>
            </div>
          </div>
          <p>${task.description}</p>
          <div class="row">
            <button type="button" class="secondary" data-action="edit" data-id="${task.id}">Edit</button>
            <button type="button" class="danger" data-action="delete" data-id="${task.id}">Delete</button>
          </div>
        </article>
      `
    )
    .join("");

  taskList.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      const id = Number(button.dataset.id);
      const action = button.dataset.action;
      const task = tasks.find((item) => item.id === id);

      if (action === "edit" && task) {
        populateTaskForm(task);
      }

      if (action === "delete" && task) {
        deleteTask(task.id);
      }
    });
  });
}

async function loadTasks() {
  try {
    const tasks = await request("/tasks", { method: "GET" });
    renderTasks(tasks);
  } catch (error) {
    showStatus(error.message, "error");
  }
}

async function deleteTask(id) {
  try {
    await request(`/tasks/${id}`, { method: "DELETE" });
    showStatus(`Task #${id} deleted.`);
    resetTaskForm();
    await loadTasks();
  } catch (error) {
    showStatus(error.message, "error");
  }
}

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus();

  try {
    const payload = {
      name: document.getElementById("register-name").value.trim(),
      email: document.getElementById("register-email").value.trim(),
      password: document.getElementById("register-password").value,
    };

    const data = await request("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    showStatus(`Registration successful. Assigned role: ${data.role}.`);
    registerForm.reset();
    document.getElementById("login-email").value = payload.email;
    document.getElementById("login-password").value = payload.password;
  } catch (error) {
    showStatus(error.message, "error");
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus();

  try {
    const payload = {
      email: document.getElementById("login-email").value.trim(),
      password: document.getElementById("login-password").value,
    };

    const data = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    saveSession(data.token, data.user);
    showStatus(`Welcome back, ${data.user.name}.`);
    await loadTasks();
  } catch (error) {
    showStatus(error.message, "error");
  }
});

taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus();

  try {
    const id = document.getElementById("task-id").value;
    const payload = {
      title: document.getElementById("task-title").value.trim(),
      description: document.getElementById("task-description").value.trim(),
      status: document.getElementById("task-status").value,
    };

    if (id) {
      await request(`/tasks/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      showStatus(`Task #${id} updated.`);
    } else {
      await request("/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: payload.title,
          description: payload.description,
        }),
      });
      showStatus("Task created.");
    }

    resetTaskForm();
    await loadTasks();
  } catch (error) {
    showStatus(error.message, "error");
  }
});

document.getElementById("task-reset").addEventListener("click", () => {
  resetTaskForm();
  clearStatus();
});

document.getElementById("refresh-btn").addEventListener("click", async () => {
  clearStatus();
  await loadTasks();
});

document.getElementById("logout-btn").addEventListener("click", () => {
  clearSession();
  showStatus("Logged out.");
});

document.getElementById("fill-demo").addEventListener("click", () => {
  document.getElementById("login-email").value = "admin@example.com";
  document.getElementById("login-password").value = "secret123";
  showStatus("Demo admin credentials filled. Register that account first if needed.");
});

renderSession();

if (token && currentUser) {
  loadTasks();
}
