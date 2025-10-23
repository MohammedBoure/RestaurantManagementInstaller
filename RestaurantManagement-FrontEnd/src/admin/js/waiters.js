// ===================================================================================
// API Endpoints & Global State
// ===================================================================================
const API_BASE_URL = `http://${BASE_URL}/api`;
const WAITERS_API_URL = `${API_BASE_URL}/waiters`;
const ANALYTICS_API_URL = `${API_BASE_URL}/analytics`;
let statsState = { startDate: '', endDate: '' };
let performanceChart = null;

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage(); // From main.js for translation
    showLoadingSpinner();
    try {
        await loadWaiters();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorLoadingWaiters');
    } finally {
        hideLoadingSpinner();
    }
});

function setupEventListeners() {
    document.getElementById('stats-tab').addEventListener('shown.bs.tab', loadWaiterStats);
}

// ===================================================================================
// Waiters List Section
// ===================================================================================
async function loadWaiters() {
    showLoadingSpinner();
    try {
        const response = await axios.get(WAITERS_API_URL);
        const { waiters, total } = response.data;
        const content = document.getElementById('section-content');
        content.innerHTML = `
            <div class="d-flex justify-content-between mb-3">
                <button class="btn btn-primary" onclick="showAddWaiterModal()" data-translate="addWaiter"></button>
            </div>
            <table class="table table-striped">
                <thead><tr>
                    <th data-translate="waiterID"></th><th data-translate="waiterName"></th>
                    <th data-translate="deviceToken"></th><th data-translate="actions"></th>
                </tr></thead>
                <tbody>
                    ${waiters.map(waiter => `
                        <tr>
                            <td>${waiter.id}</td><td>${waiter.name}</td>
                            <td>${waiter.device_token || '-'}</td>
                            <td>
                                <button class="btn btn-sm btn-warning" onclick="showEditWaiterModal(${waiter.id}, '${waiter.name}', '${waiter.device_token || ''}')" data-translate="edit"></button>
                                <button class="btn btn-sm btn-danger" onclick="deleteWaiter(${waiter.id})" data-translate="delete"></button>
                            </td>
                        </tr>`).join('')}
                </tbody>
            </table>
            <p><span data-translate="totalWaiters"></span>: ${total}</p>
        `;
        refreshTranslation();
    } catch (error) {
        handleError(error, 'errorFetchingWaiters');
    } finally {
        hideLoadingSpinner();
    }
}

// +++ [بداية الدوال المضافة] +++

function showAddWaiterModal() {
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <div class="mb-3">
            <label for="waiterName" class="form-label" data-translate="waiterName"></label>
            <input type="text" class="form-control" id="waiterName" required>
        </div>
        <div class="mb-3">
            <label for="deviceToken" class="form-label" data-translate="deviceToken"></label>
            <input type="text" class="form-control" id="deviceToken">
        </div>
    `;
    document.getElementById('resourceModalLabel').textContent = t('addWaiter');
    form.onsubmit = e => { e.preventDefault(); addWaiter(); };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditWaiterModal(id, name, deviceToken) {
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <input type="hidden" id="waiterId" value="${id}">
        <div class="mb-3">
            <label for="waiterName" class="form-label" data-translate="waiterName"></label>
            <input type="text" class="form-control" id="waiterName" value="${name}" required>
        </div>
        <div class="mb-3">
            <label for="deviceToken" class="form-label" data-translate="deviceToken"></label>
            <input type="text" class="form-control" id="deviceToken" value="${deviceToken}">
        </div>
    `;
    document.getElementById('resourceModalLabel').textContent = t('editWaiter');
    form.onsubmit = e => { e.preventDefault(); updateWaiter(id); };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addWaiter() {
    const name = document.getElementById('waiterName').value.trim();
    if (!name) { showAlert('waiterNameRequired', 'warning'); return; }
    
    const data = { name, device_token: document.getElementById('deviceToken').value.trim() };
    
    await performCUD(axios.post(WAITERS_API_URL, data), 'errorAddingWaiter');
}

async function updateWaiter(id) {
    const name = document.getElementById('waiterName').value.trim();
    if (!name) { showAlert('waiterNameRequired', 'warning'); return; }

    const data = { name, device_token: document.getElementById('deviceToken').value.trim() };
    
    await performCUD(axios.put(`${WAITERS_API_URL}/${id}`, data), 'errorUpdatingWaiter');
}

async function deleteWaiter(id) {
    if (!confirm(t('confirmDeleteWaiter'))) return;
    await performCUD(axios.delete(`${WAITERS_API_URL}/${id}`), 'errorDeletingWaiter');
}

/**
 * دالة مساعدة لتنفيذ عمليات الإضافة والتحديث والحذف
 * وتحديث الواجهة وعرض التنبيهات.
 */
async function performCUD(axiosPromise, errorKey) {
    showLoadingSpinner();
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success');
        // إخفاء النافذة المنبثقة إذا كانت موجودة
        const modalInstance = bootstrap.Modal.getInstance(document.getElementById('resourceModal'));
        if (modalInstance) {
            modalInstance.hide();
        }
        await loadWaiters(); // إعادة تحميل القائمة
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        hideLoadingSpinner();
    }
}

// +++ [نهاية الدوال المضافة] +++

// ===================================================================================
// Waiter Statistics Section
// ===================================================================================
async function loadWaiterStats() {
    renderStatsLayout();
    showLoadingSpinner();

    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;

    try {
        const params = { start_date: startDate, end_date: endDate, source: 'archive' };
        const response = await axios.get(`${ANALYTICS_API_URL}/performance/waiters`, { params });
        
        renderWaiterStats(response.data);
        renderWaiterPerformanceChart(response.data);
    } catch (error) {
        handleError(error, 'errorLoadingStats');
    } finally {
        hideLoadingSpinner();
    }
}

function renderStatsLayout() {
    if (!statsState.startDate) { // Set default dates on first load
        const today = new Date().toISOString().split('T')[0];
        const monthAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
        statsState.startDate = monthAgo;
        statsState.endDate = today;
    }
    const content = document.getElementById('stats-content');
    content.innerHTML = `
        <div class="row mb-3 align-items-end">
            <div class="col-md-4"><label for="statsStartDate" data-translate="fromDate"></label><input type="date" id="statsStartDate" class="form-control" value="${statsState.startDate}"></div>
            <div class="col-md-4"><label for="statsEndDate" data-translate="toDate"></label><input type="date" id="statsEndDate" class="form-control" value="${statsState.endDate}"></div>
            <div class="col-md-2"><button class="btn btn-primary w-100" onclick="updateStatsFilter()" data-translate="updateStats"></button></div>
        </div>
        <div class="row">
            <div class="col-lg-6"><div id="stats-table-container"></div></div>
            <div class="col-lg-6"><canvas id="performanceChart"></canvas></div>
        </div>
    `;
    refreshTranslation();
}

function updateStatsFilter() {
    statsState.startDate = document.getElementById('statsStartDate').value;
    statsState.endDate = document.getElementById('statsEndDate').value;
    loadWaiterStats();
}

function renderWaiterStats(data) {
    document.getElementById('stats-table-container').innerHTML = `
        <table class="table table-striped">
            <thead><tr>
                <th data-translate="waiterName"></th><th data-translate="totalOrders"></th><th data-translate="totalRevenue"></th>
            </tr></thead>
            <tbody>
                ${data.map(waiter => `
                    <tr>
                        <td>${waiter.waiter_name}</td>
                        <td>${waiter.total_orders}</td>
                        <td>${(waiter.total_revenue || 0).toFixed(2)} ${t('currency')}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    refreshTranslation();
}

function renderWaiterPerformanceChart(data) {
    const ctx = document.getElementById('performanceChart').getContext('2d');
    if (performanceChart) performanceChart.destroy();
    
    performanceChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(w => w.waiter_name),
            datasets: [{
                label: t('totalRevenue'),
                data: data.map(w => w.total_revenue),
                backgroundColor: 'rgba(75, 192, 192, 0.6)'
            }]
        },
        options: {
            responsive: true,
            plugins: { title: { display: true, text: t('waiterPerformanceChartTitle') } }
        }
    });
}

// ===================================================================================
// Utility Functions
// ===================================================================================
function refreshTranslation() {
    const lang = localStorage.getItem('lang') || 'ar';
    if (typeof updateUI === 'function') {
        updateUI(lang);
    }
}

function showLoadingSpinner() { document.getElementById('loading-spinner').style.display = 'block'; }
function hideLoadingSpinner() { document.getElementById('loading-spinner').style.display = 'none'; }

function showAlert(messageKey, type = 'danger') {
    const container = document.getElementById('alert-container');
    container.querySelector('#alert-message').textContent = t(messageKey) || messageKey;
    container.className = `alert alert-${type} alert-dismissible fade show`;
    container.classList.remove('d-none');
    setTimeout(() => container.classList.add('d-none'), 5000);
}

function handleError(error, defaultMessageKey) {
    console.error(error.response || error);
    showAlert(error.response?.data?.error || t(defaultMessageKey));
}