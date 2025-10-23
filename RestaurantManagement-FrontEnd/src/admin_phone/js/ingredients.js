// ===================================================================================
// Global State & API Config
// ===================================================================================
let statsState = { startDate: '', endDate: '' };
let consumptionChart = null;
let allIngredients = []; // لتخزين المكونات مؤقتًا للبحث السريع

// ===================================================================================
// ✨ 1. Initialization (نقطة بداية تشغيل الصفحة)
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage(); // من main.js للترجمة
    showLoading(true);
    setupEventListeners();  // إعداد كل التفاعلات (الضغط، البحث، إلخ)
    try {
        await loadIngredients(); // تحميل البيانات الأولية
    } catch (error) {
        handleError(error, 'errorLoadingIngredients');
    } finally {
        showLoading(false);
    }
});

// ===================================================================================
// ✨ 2. Event Listeners Setup (إعداد كل التفاعلات في مكان واحد)
// ===================================================================================
function setupEventListeners() {
    // المستمع الخاص بتبويب الإحصائيات
    const statsTab = document.getElementById('stats-tab');
    if (statsTab) {
        statsTab.addEventListener('shown.bs.tab', () => {
            renderStatsLayout(); // أولاً: بناء واجهة الإحصائيات
            loadIngredientStats(); // ثانياً: جلب البيانات لها
        });
    }

    // المستمع الخاص بشريط البحث
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', filterIngredients);
    }

    // المستمعات الخاصة بالقائمة الجانبية (Sidebar)
    const menuBtn = document.querySelector('.menu-btn');
    const closeBtn = document.querySelector('.close-sidebar');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.sidebar-overlay');
    const toggleSidebar = () => {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
    };
    if (menuBtn) menuBtn.addEventListener('click', toggleSidebar);
    if (closeBtn) closeBtn.addEventListener('click', toggleSidebar);
    if (overlay) overlay.addEventListener('click', toggleSidebar);
}

// ===================================================================================
// 3. Ingredients List Section (قسم قائمة المكونات)
// ===================================================================================
async function loadIngredients() {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/ingredients`);
        allIngredients = response.data || []; // تخزين القائمة كاملة
        renderIngredients(allIngredients); // عرض القائمة
    } catch (error) {
        handleError(error, 'errorFetchingIngredients');
    } finally {
        showLoading(false);
    }
}

function renderIngredients(ingredients) {
    const total = ingredients.length;
    // ✨ "list-content" هو الـ ID الصحيح من ملف HTML الخاص بك
    document.getElementById('list-content').innerHTML = `
        <div class="settings-card">
            <div class="table-responsive">
                <table class="table table-hover">
                    <thead><tr>
                        <th>${t('ingredientID')}</th>
                        <th>${t('ingredientName')}</th>
                        <th>${t('unit')}</th>
                        <th>${t('currentPrice')}</th>
                        <th>${t('stockQuantity')}</th> <th>${t('actions')}</th>
                    </tr></thead>
                    <tbody>
                        ${ingredients.map(ing => `
                            <tr>
                                <td>${ing.id}</td>
                                <td>${ing.name}</td>
                                <td>${ing.unit}</td>
                                <td>${(Number(ing.current_price) || 0).toFixed(2)} ${t('currency')}</td>
                                <td>${(Number(ing.stock_quantity) || 0).toFixed(2)} ${ing.unit}</td>
                                <td>
                                    <div class="btn-group" role="group">
                                        <button class="btn-touch btn-sm" onclick='showEditIngredientModal(${JSON.stringify(ing)})'><i class="bi bi-pencil"></i></button>
                                        <button class="btn-touch btn-sm btn-danger-custom" onclick="deleteIngredient(${ing.id})"><i class="bi bi-trash"></i></button>
                                    </div>
                                </td>
                            </tr>`).join('') || `<tr><td colspan="6" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                    </tbody>
                </table>
            </div>
            <p class="mt-3 text-muted">${t('totalIngredients')}: ${total}</p>
        </div>
    `;
}

function filterIngredients() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const filtered = searchTerm
        ? allIngredients.filter(ing => ing.name.toLowerCase().includes(searchTerm))
        : allIngredients;
    renderIngredients(filtered);
}

// ===================================================================================
// 4. MODALS & CUD (Create, Update, Delete) Operations
// ===================================================================================
function showAddIngredientModal() {
    document.getElementById('resourceModalLabel').textContent = t('addIngredient');
    document.querySelector('#resourceModal .modal-body').innerHTML = `
        <div class="form-group-custom"><label for="ingredientName">${t('ingredientName')}</label><input type="text" id="ingredientName" required></div>
        <div class="form-group-custom"><label for="ingredientUnit">${t('unit')}</label><input type="text" id="ingredientUnit" required></div>
        <div class="form-group-custom"><label for="currentPrice">${t('currentPrice')}</label><input type="number" id="currentPrice" value="0" step="0.01" required></div>
        <div class="form-group-custom"><label for="stockQuantity">${t('stockQuantity')}</label><input type="number" id="stockQuantity" value="0" step="0.01" required></div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); addIngredient(); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditIngredientModal(ingredient) {
    document.getElementById('resourceModalLabel').textContent = t('editIngredient');
    document.querySelector('#resourceModal .modal-body').innerHTML = `
        <div class="form-group-custom"><label for="ingredientName">${t('ingredientName')}</label><input type="text" id="ingredientName" value="${ingredient.name}" required></div>
        <div class="form-group-custom"><label for="ingredientUnit">${t('unit')}</label><input type="text" id="ingredientUnit" value="${ingredient.unit}" required></div>
        <div class="form-group-custom"><label for="currentPrice">${t('currentPrice')}</label><input type="number" id="currentPrice" value="${ingredient.current_price}" step="0.01" required></div>
        <div class="form-group-custom"><label for="stockQuantity">${t('stockQuantity')}</label><input type="number" id="stockQuantity" value="${ingredient.stock_quantity || 0}" step="0.01" required></div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); updateIngredient(ingredient.id); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addIngredient() {
    const data = {
        name: document.getElementById('ingredientName').value.trim(),
        unit: document.getElementById('ingredientUnit').value.trim(),
        current_price: parseFloat(document.getElementById('currentPrice').value),
        stock_quantity: parseFloat(document.getElementById('stockQuantity').value) // ✨ تم إضافة هذا السطر
    };
    if (!data.name || !data.unit) return showAlert('formValidation', 'warning');
    await performCUD(axios.post(`${API_BASE}/ingredients`, data), 'errorAddingIngredient');
}

async function updateIngredient(id) {
    const data = {
        name: document.getElementById('ingredientName').value.trim(),
        unit: document.getElementById('ingredientUnit').value.trim(),
        current_price: parseFloat(document.getElementById('currentPrice').value),
        stock_quantity: parseFloat(document.getElementById('stockQuantity').value) // ✨ تم إضافة هذا السطر
    };
    if (!data.name || !data.unit) return showAlert('formValidation', 'warning');
    await performCUD(axios.put(`${API_BASE}/ingredients/${id}`, data), 'errorUpdatingIngredient');
}

async function deleteIngredient(id) {
    if (!confirm(t('confirmDeleteIngredient'))) return;
    await performCUD(axios.delete(`${API_BASE}/ingredients/${id}`), 'errorDeletingIngredient');
}

async function performCUD(axiosPromise, errorKey) {
    showLoading(true);
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal'))?.hide();
        await loadIngredients();
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        showLoading(false);
    }
}

// ===================================================================================
// 5. Ingredient Statistics Section (قسم الإحصائيات)
// ===================================================================================
function renderStatsLayout() {
    const statsContent = document.getElementById('stats-content');
    if (statsContent.innerHTML.trim() !== '') return;

    const today = new Date().toISOString().split('T')[0];
    const monthAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
    statsState.startDate = monthAgo;
    statsState.endDate = today;

    statsContent.innerHTML = `
        <div class="settings-card mb-4">
            <div class="row g-3 align-items-end">
                <div class="col-md-5 form-group-custom"><label for="statsStartDate">${t('fromDate')}</label><input type="date" id="statsStartDate" value="${statsState.startDate}"></div>
                <div class="col-md-5 form-group-custom"><label for="statsEndDate">${t('toDate')}</label><input type="date" id="statsEndDate" value="${statsState.endDate}"></div>
                <div class="col-md-2"><button class="btn-touch btn-primary-custom w-100" onclick="loadIngredientStats()"><i class="bi bi-arrow-clockwise"></i></button></div>
            </div>
        </div>
        <div class="row g-4">
            <div class="col-lg-7">
                <div class="settings-card h-100">
                    <div class="card-header-custom"><h2>${t('top10Consumption')}</h2></div>
                    <div class="chart-container"><canvas id="consumptionChart"></canvas></div>
                </div>
            </div>
            <div class="col-lg-5">
                 <div class="settings-card h-100">
                    <div class="card-header-custom"><h2>${t('lowStockAlert')}</h2></div>
                    <div id="lowStockTableContainer" class="table-responsive"></div>
                </div>
            </div>
        </div>
    `;
}

async function loadIngredientStats() {
    showLoading(true);
    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;
    try {
        await Promise.all([
            fetchConsumptionReport(startDate, endDate),
            fetchLowStockReport()
        ]);
    } finally {
        showLoading(false);
    }
}

async function fetchConsumptionReport(startDate, endDate) {
    const chartCanvas = document.getElementById('consumptionChart');
    if (!startDate || !endDate) return showAlert('missingDateRange', 'warning');

    try {
        const response = await axios.get(`${API_BASE}/inventory/report`, {
            params: { start_date: startDate, end_date: endDate }
        });
        const reportData = response.data.report || [];
        
        // ✨ التصحيح هنا: استخدام total_cost بدلاً من cost
        reportData.sort((a, b) => (b.total_cost || 0) - (a.total_cost || 0));
        const top10 = reportData.slice(0, 10);

        const labels = top10.map(item => item.name);
        // ✨ التصحيح هنا: استخدام total_cost بدلاً من cost
        const data = top10.map(item => parseFloat(item.total_cost) || 0);

        renderConsumptionChart(chartCanvas, labels, data);
    } catch (error) {
        handleError(error, 'errorFetchingConsumption');
        renderConsumptionChart(chartCanvas, [], []);
    }
}

async function fetchLowStockReport() {
    const tableContainer = document.getElementById('lowStockTableContainer');
    const threshold = 10;
    try {
        const response = await axios.get(`${API_BASE}/inventory/low_stock`, {
             params: { threshold }
        });
        const lowStockItems = response.data.low_stock || [];

        if (lowStockItems.length === 0) {
            tableContainer.innerHTML = `<div class="alert alert-success">${t('noLowStock')}</div>`;
            return;
        }

        tableContainer.innerHTML = `
            <table class="table table-sm table-hover">
                <thead><tr><th>${t('ingredientName')}</th><th>${t('stockQuantity')}</th></tr></thead>
                <tbody>
                    ${lowStockItems.map(item => `
                        <tr>
                            <td>${item.name}</td>
                            <td class="text-danger fw-bold">${item.stock_quantity.toFixed(2)} ${item.unit}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`;
    } catch (error) {
        handleError(error, 'errorFetchingLowStock');
        tableContainer.innerHTML = `<div class="alert alert-danger">${t('errorFetchingLowStock')}</div>`;
    }
}

function renderConsumptionChart(canvas, labels, data) {
    if (consumptionChart) consumptionChart.destroy();
    const ctx = canvas.getContext('2d');
    consumptionChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: t('consumptionCost'),
                data,
                backgroundColor: 'var(--primary-light)',
                borderColor: 'var(--primary)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            scales: { y: { beginAtZero: true } },
            plugins: { legend: { display: false } }
        }
    });
}

// ===================================================================================
// ✨ 6. Utility Functions (الدوال المساعدة)
// ===================================================================================
function showLoading(show) {
    document.getElementById('loading-overlay')?.classList.toggle('active', show);
}

function showAlert(messageKey, type = 'danger') {
    const alertContainer = document.getElementById('alert-container');
    const alertMessage = document.getElementById('alert-message');
    if (!alertContainer || !alertMessage) return;
    alertMessage.textContent = t(messageKey) || messageKey;
    const typeMap = { 'danger': 'alert-danger', 'success': 'alert-success', 'warning': 'alert-warning', 'info': 'alert-info' };
    alertContainer.className = `alert-custom ${typeMap[type] || 'alert-danger'}`;
    alertContainer.classList.add('show');
    setTimeout(() => alertContainer.classList.remove('show'), 5000);
}

function handleError(error, defaultMessageKey) {
    console.error(error.response || error);
    const errorMessage = error.response?.data?.error || t(defaultMessageKey);
    showAlert(errorMessage, 'danger');
}

function logout() {
    if (confirm(t('confirmLogout'))) {
        localStorage.removeItem('device_role');
        window.location.href = '/index.html';
    }
}