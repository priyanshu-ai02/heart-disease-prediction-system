const API_URL = "https://heart-disease-prediction-system-my7j.onrender.com";

// Keep every form field in one definition list so the form stays consistent.
const fields = [
  { name: "age", label: "Age", type: "number", min: 18, max: 100, step: 1, default: 55, group: "person" },
  { name: "sex", label: "Sex", type: "select", min: 0, max: 1, step: 1, default: 1, group: "person", options: [{ value: 0, label: "0 - Female" }, { value: 1, label: "1 - Male" }] },
  { name: "cp", label: "Chest pain (cp)", type: "select", min: 0, max: 3, step: 1, default: 0, group: "person", options: [{ value: 0, label: "0 - Typical angina" }, { value: 1, label: "1 - Atypical" }, { value: 2, label: "2 - Non-anginal" }, { value: 3, label: "3 - Asymptomatic" }] },
  { name: "trestbps", label: "Resting blood pressure", type: "number", min: 50, max: 250, step: 1, default: 130, group: "person" },

  { name: "chol", label: "Cholesterol (chol)", type: "number", min: 100, max: 700, step: 1, default: 240, group: "blood" },
  { name: "fbs", label: "Fasting blood sugar over 120", type: "select", min: 0, max: 1, step: 1, default: 0, group: "blood", options: [{ value: 0, label: "0 - No" }, { value: 1, label: "1 - Yes" }] },
  { name: "thalach", label: "Maximum heart rate (thalach)", type: "number", min: 50, max: 250, step: 1, default: 150, group: "blood" },
  { name: "restecg", label: "Resting ECG (restecg)", type: "select", min: 0, max: 2, step: 1, default: 0, group: "blood", options: [{ value: 0, label: "0 - Normal" }, { value: 1, label: "1 - ST-T abnormality" }, { value: 2, label: "2 - LV hypertrophy" }] },

  { name: "exang", label: "Exercise-induced angina (exang)", type: "select", min: 0, max: 1, step: 1, default: 0, group: "exercise", options: [{ value: 0, label: "0 - No" }, { value: 1, label: "1 - Yes" }] },
  { name: "oldpeak", label: "Oldpeak", type: "number", min: 0, max: 10, step: 0.1, default: 1.0, group: "exercise" },
  { name: "slope", label: "ST slope", type: "select", min: 0, max: 2, step: 1, default: 1, group: "exercise", options: [{ value: 0, label: "0 - Up" }, { value: 1, label: "1 - Flat" }, { value: 2, label: "2 - Down" }] },
  { name: "ca", label: "Major vessels (ca)", type: "number", min: 0, max: 4, step: 1, default: 0, group: "exercise" },
  { name: "thal", label: "Thal code", type: "select", min: 0, max: 3, step: 1, default: 2, group: "exercise", options: [{ value: 0, label: "Code 0" }, { value: 1, label: "Code 1" }, { value: 2, label: "Code 2" }, { value: 3, label: "Code 3" }] }
];

const statusPill = document.getElementById("status-pill");
const statusDetail = document.getElementById("status-detail");
const form = document.getElementById("prediction-form");
const predictButton = document.getElementById("predict-button");
const formMessage = document.getElementById("form-message");
const resultCard = document.getElementById("result-card");
let latestRecords = [];

function safeText(value) {
  return String(value ?? "");
}

// One request helper handles JSON responses, API errors, and connection failures.
async function request(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(API_URL + path, options);
  } catch (error) {
    setBackendDown();
    throw new Error("Backend not running. Start it with: cd backend, then uvicorn main:app --reload");
  }
  if (response.status === 204) return null;
  let data = null;
  try { data = await response.json(); } catch (error) { data = null; }
  if (!response.ok) {
    const detail = data && data.detail;
    if (Array.isArray(detail)) {
      const messages = detail.map(item => {
        const location = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : "field";
        return safeText(location) + ": " + safeText(item.msg || "Invalid value");
      });
      throw new Error(messages.join(" | "));
    }
    if (typeof detail === "string") throw new Error(detail);
    if (response.status === 503) throw new Error("Model missing: the backend could not load the prediction model.");
    if (response.status === 500) throw new Error("Database error. Check the backend logs.");
    throw new Error("Request failed with status " + response.status);
  }
  return data;
}

function setStatus(kind, label, detail) {
  statusPill.className = "status-pill " + kind;
  statusPill.textContent = label;
  statusDetail.textContent = detail;
}
function setBackendDown() {
  setStatus("status-down", "Backend not running", "Start it: cd backend, then uvicorn main:app --reload");
}
async function checkHealth() {
  try {
    const health = await request("GET", "/health");
    if (health && health.model_ready) {
      setStatus("status-connected", "Connected", "API and model are ready.");
    } else {
      const reason = health && health.model_error ? safeText(health.model_error) : "The model is not ready.";
      setStatus("status-missing", "Model missing", reason);
    }
  } catch (error) {
    if (!String(error.message).startsWith("Backend not running")) {
      setStatus("status-missing", "Model missing", error.message);
    }
  }
}

function makeField(field) {
  const wrapper = document.createElement("div");
  wrapper.className = "field";
  const label = document.createElement("label");
  label.htmlFor = "field-" + field.name;
  label.textContent = field.label;
  const input = document.createElement(field.type === "select" ? "select" : "input");
  input.id = "field-" + field.name;
  input.name = field.name;
  input.dataset.field = field.name;
  input.required = true;
  if (field.type === "select") {
    field.options.forEach(option => {
      const item = document.createElement("option");
      item.value = String(option.value);
      item.textContent = option.label;
      input.appendChild(item);
    });
  } else {
    input.type = "number";
    input.min = String(field.min);
    input.max = String(field.max);
    input.step = String(field.step);
    input.inputMode = "decimal";
  }
  input.value = String(field.default);
  input.setAttribute("aria-describedby", "error-" + field.name);
  const error = document.createElement("p");
  error.className = "field-error";
  error.id = "error-" + field.name;
  error.setAttribute("aria-live", "polite");
  wrapper.append(label, input, error);
  return wrapper;
}

function buildForm() {
  const targets = {
    person: document.getElementById("person-fields"),
    blood: document.getElementById("blood-fields"),
    exercise: document.getElementById("exercise-fields")
  };
  fields.forEach(field => targets[field.group].appendChild(makeField(field)));
}

function setFieldError(name, message) {
  const input = document.getElementById("field-" + name);
  const error = document.getElementById("error-" + name);
  if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
  if (error) error.textContent = message;
}

function collectInputs() {
  const payload = {};
  let valid = true;
  fields.forEach(field => {
    const input = document.getElementById("field-" + field.name);
    const raw = input.value.trim();
    let error = "";
    const value = Number(raw);
    if (raw === "" || !Number.isFinite(value)) {
      error = "Enter a number.";
    } else if (value < field.min || value > field.max) {
      error = "Enter a value from " + field.min + " to " + field.max + ".";
    } else if ((field.step === 1 && !Number.isInteger(value)) ||
      (field.step === 0.1 && Math.abs(value * 10 - Math.round(value * 10)) > 0.000001)) {
      error = field.step === 1 ? "Use a whole number." : "Use increments of 0.1.";
    }
    setFieldError(field.name, error);
    if (error) valid = false;
    payload[field.name] = value;
  });
  return valid ? payload : null;
}

function formatTime(value) {
  if (!value) return "Time not provided";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return safeText(value);
  return date.toLocaleString();
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  formMessage.textContent = "";
  const payload = collectInputs();
  if (!payload) {
    formMessage.textContent = "Please correct the highlighted fields.";
    return;
  }
  predictButton.disabled = true;
  predictButton.textContent = "Predicting...";
  try {
    const record = await request("POST", "/predict", payload);
    document.getElementById("result-title").textContent = "Model output: " + safeText(record.result_label || ("Class " + record.result));
    document.getElementById("result-id").textContent = "Saved as record #" + safeText(record.id);
    document.getElementById("result-time").textContent = "Time: " + formatTime(record.created_at);
    resultCard.classList.remove("hidden");
    resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    await loadHistory();
  } catch (error) {
    formMessage.textContent = error.message;
  } finally {
    predictButton.disabled = false;
    predictButton.textContent = "Predict";
  }
});

function showPage(pageName) {
  document.querySelectorAll(".page-section").forEach(section => section.classList.add("hidden"));
  const page = document.getElementById("page-" + pageName);
  if (page) page.classList.remove("hidden");
  document.querySelectorAll(".menu-button").forEach(button => {
    const active = button.dataset.page === pageName;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  if (pageName === "history") loadHistory();
}
document.querySelectorAll(".menu-button").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

function makeCell(value) {
  const cell = document.createElement("td");
  cell.textContent = safeText(value);
  return cell;
}

function buildHistoryTable(records) {
  const head = document.getElementById("history-head");
  const body = document.getElementById("history-body");
  head.replaceChildren();
  body.replaceChildren();
  const headerRow = document.createElement("tr");
  ["ID", "Time", "Result", ...fields.map(field => field.name), "Action"].forEach(title => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = title;
    headerRow.appendChild(th);
  });
  head.appendChild(headerRow);

  records.forEach(record => {
    const row = document.createElement("tr");
    row.appendChild(makeCell(record.id));
    row.appendChild(makeCell(formatTime(record.created_at)));
    row.appendChild(makeCell(record.result_label || ("Class " + record.result)));
    fields.forEach(field => row.appendChild(makeCell(record.inputs ? record.inputs[field.name] : "")));
    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-one";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", "Delete record " + safeText(record.id));
    deleteButton.addEventListener("click", async () => {
      if (!confirm("Delete prediction record #" + safeText(record.id) + "?")) return;
      showHistoryMessage("");
      try {
        await request("DELETE", "/predictions/" + encodeURIComponent(String(record.id)));
        showHistoryMessage("Record #" + safeText(record.id) + " deleted.");
        await loadHistory();
      } catch (error) {
        showHistoryMessage(error.message, false);
      }
    });
    actionCell.appendChild(deleteButton);
    row.appendChild(actionCell);
    body.appendChild(row);
  });
}

function showHistoryMessage(message, success = true) {
  const box = document.getElementById("history-message");
  box.textContent = message;
  box.classList.toggle("hidden", !message);
  box.style.background = success ? "#E5F5EC" : "#FBEAEC";
  box.style.color = success ? "#176B48" : "#A9323A";
}

async function loadHistory() {
  try {
    const [stats, records] = await Promise.all([
      request("GET", "/stats"),
      request("GET", "/predictions")
    ]);
    latestRecords = Array.isArray(records) ? records : [];
    document.getElementById("stat-total").textContent = safeText(stats.total ?? 0);
    document.getElementById("stat-class0").textContent = safeText(stats.class_0 ?? 0);
    document.getElementById("stat-class1").textContent = safeText(stats.class_1 ?? 0);
    const maxCount = Math.max(Number(stats.class_0) || 0, Number(stats.class_1) || 0, 1);
    document.getElementById("bar-0").style.height = ((Number(stats.class_0) || 0) / maxCount * 100) + "%";
    document.getElementById("bar-1").style.height = ((Number(stats.class_1) || 0) / maxCount * 100) + "%";
    document.getElementById("bar-value-0").textContent = safeText(stats.class_0 ?? 0);
    document.getElementById("bar-value-1").textContent = safeText(stats.class_1 ?? 0);
    buildHistoryTable(latestRecords);
    document.getElementById("empty-state").classList.toggle("hidden", latestRecords.length !== 0);
    document.getElementById("table-wrap").classList.toggle("hidden", latestRecords.length === 0);
    document.getElementById("confirm-delete-all").checked = false;
    document.getElementById("delete-all-button").disabled = true;
  } catch (error) {
    showHistoryMessage(error.message, false);
  }
}

document.getElementById("refresh-history").addEventListener("click", () => {
  showHistoryMessage("");
  loadHistory();
});
document.getElementById("confirm-delete-all").addEventListener("change", event => {
  document.getElementById("delete-all-button").disabled = !event.target.checked;
});
document.getElementById("delete-all-button").addEventListener("click", async () => {
  if (!document.getElementById("confirm-delete-all").checked) return;
  if (!confirm("Delete every saved prediction? This cannot be undone.")) return;
  try {
    const result = await request("DELETE", "/predictions");
    showHistoryMessage("Deleted " + safeText(result && result.deleted !== undefined ? result.deleted : 0) + " record(s).");
    await loadHistory();
  } catch (error) {
    showHistoryMessage(error.message, false);
  }
});

buildForm();
checkHealth();
loadHistory();
setInterval(checkHealth, 10000);
