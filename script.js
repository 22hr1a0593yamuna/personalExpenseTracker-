const STORAGE_KEY = "expenseTrackerTransactions";
const form = document.getElementById("transactionForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const list = document.getElementById("transactionList");
const emptyState = document.getElementById("emptyState");
const emptyChart = document.getElementById("emptyChart");
const searchInput = document.getElementById("search");
const filterType = document.getElementById("filterType");
const cancelEditButton = document.getElementById("cancelEdit");
let transactions = loadTransactions();
let editingId = null;
let chart = null;

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}
function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}
function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);
}
function formatDate(value) {
  if (!value) return "";
  return new Date(value + "T00:00:00").toLocaleDateString("en-IN", {day:"2-digit", month:"short", year:"numeric"});
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function renderSummary() {
  const income = transactions.filter(t => t.type === "income").reduce((sum,t) => sum + t.amount, 0);
  const expenses = transactions.filter(t => t.type === "expense").reduce((sum,t) => sum + t.amount, 0);
  document.getElementById("income").textContent = money(income);
  document.getElementById("expenses").textContent = money(expenses);
  document.getElementById("balance").textContent = money(income - expenses);
}
function getVisibleTransactions() {
  const query = searchInput.value.trim().toLowerCase();
  const type = filterType.value;
  return [...transactions]
    .filter(t => type === "all" || t.type === type)
    .filter(t => !query || [t.description,t.category,t.date].some(v => String(v).toLowerCase().includes(query)))
    .sort((a,b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}
function renderTransactions() {
  const visible = getVisibleTransactions();
  list.innerHTML = visible.map(t => `
    <tr>
      <td><strong>${escapeHTML(t.description)}</strong></td>
      <td>${escapeHTML(t.category)}</td>
      <td>${formatDate(t.date)}</td>
      <td><span class="pill ${t.type}">${t.type === "income" ? "Income" : "Expense"}</span></td>
      <td class="amount-cell"><strong class="${t.type === "income" ? "green" : "red"}">${t.type === "income" ? "+" : "−"}${money(t.amount)}</strong></td>
      <td><div class="actions">
        <button class="action-btn" data-action="edit" data-id="${t.id}" aria-label="Edit ${escapeHTML(t.description)}">Edit</button>
        <button class="action-btn delete" data-action="delete" data-id="${t.id}" aria-label="Delete ${escapeHTML(t.description)}">Delete</button>
      </div></td>
    </tr>`).join("");
  emptyState.style.display = visible.length ? "none" : "block";
}
function renderChart() {
  const expenses = transactions.filter(t => t.type === "expense");
  const totals = {};
  expenses.forEach(t => totals[t.category] = (totals[t.category] || 0) + t.amount);
  const labels = Object.keys(totals);
  emptyChart.style.display = labels.length ? "none" : "block";
  if (chart) chart.destroy();
  if (!labels.length) return;
  chart = new Chart(document.getElementById("expenseChart"), {
    type: "doughnut",
    data: { labels, datasets: [{ data: labels.map(label => totals[label]), backgroundColor: ["#16865d","#f2b84b","#5b8def","#d96b6b","#9a7bd1","#55b8b0","#e58c45","#8a9b91","#c47b9b"], borderWidth: 3, borderColor: "#fff" }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: "65%", plugins: { legend: { position: "right", labels: { boxWidth: 10, usePointStyle: true, pointStyle: "circle", padding: 13, font: { size: 11 } } }, tooltip: { callbacks: { label: context => ` ${context.label}: ${money(context.raw)}` } } } }
  });
}
function render() {
  renderSummary();
  renderTransactions();
  renderChart();
}
function resetForm() {
  form.reset();
  dateInput.value = new Date().toISOString().slice(0,10);
  editingId = null;
  document.getElementById("formTitle").textContent = "Add transaction";
  document.getElementById("submitBtn").textContent = "Add transaction";
  cancelEditButton.classList.add("hidden");
  document.getElementById("formMessage").textContent = "";
}
form.addEventListener("submit", event => {
  event.preventDefault();
  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  if (!description || !Number.isFinite(amount) || amount <= 0 || !dateInput.value) {
    document.getElementById("formMessage").textContent = "Please enter a description, a valid amount and a date.";
    return;
  }
  const transaction = {
    id: editingId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    description, amount, type: typeInput.value, category: categoryInput.value,
    date: dateInput.value, createdAt: Date.now()
  };
  if (editingId) {
    const index = transactions.findIndex(t => t.id === editingId);
    if (index !== -1) transaction.createdAt = transactions[index].createdAt;
    transactions[index] = transaction;
  } else {
    transactions.push(transaction);
  }
  saveTransactions();
  render();
  resetForm();
  document.getElementById("formMessage").textContent = "Transaction saved successfully.";
});
list.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const transaction = transactions.find(t => t.id === button.dataset.id);
  if (!transaction) return;
  if (button.dataset.action === "delete") {
    if (!confirm(`Delete "${transaction.description}"?`)) return;
    transactions = transactions.filter(t => t.id !== transaction.id);
    saveTransactions();
    render();
    if (editingId === transaction.id) resetForm();
  } else if (button.dataset.action === "edit") {
    editingId = transaction.id;
    descriptionInput.value = transaction.description;
    amountInput.value = transaction.amount;
    typeInput.value = transaction.type;
    categoryInput.value = transaction.category;
    dateInput.value = transaction.date;
    document.getElementById("formTitle").textContent = "Edit transaction";
    document.getElementById("submitBtn").textContent = "Save changes";
    cancelEditButton.classList.remove("hidden");
    document.getElementById("formMessage").textContent = "";
    descriptionInput.focus();
    window.scrollTo({top: 0, behavior: "smooth"});
  }
});
cancelEditButton.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderTransactions);
filterType.addEventListener("change", renderTransactions);

document.getElementById("today").textContent = new Date().toLocaleDateString("en-IN", {weekday:"short", day:"numeric", month:"short", year:"numeric"});
dateInput.value = new Date().toISOString().slice(0,10);
render();
