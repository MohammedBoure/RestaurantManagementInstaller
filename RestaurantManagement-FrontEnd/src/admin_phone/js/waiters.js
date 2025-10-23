// ===================================================================================
// Global State & API Config
// ===================================================================================
let statsState = { startDate: '', endDate: '' };
let performanceChart = null;

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    showLoading(true);
    try {
        await loadWaiters();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorLoadingWaiters');
    } finally {
        showLoading(false);
    }
});

function setupEventListeners() {
    document.getElementById('stats-tab')?.addEventListener('shown.bs.tab', loadWaiterStats);
    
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
// Waiters List Section
// ===================================================================================
async function loadWaiters() {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/waiters`);
        const { waiters, total } = response.data;
        document.getElementById('list-content').innerHTML = `
            <div class="settings-card">
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead><tr>
                            <th>${t('waiterID')}</th><th>${t('waiterName')}</th>
                            <th>${t('deviceToken')}</th><th>${t('actions')}</th>
                        </tr></thead>
                        <tbody>
                            ${waiters.map(waiter => `
                                <tr>
                                    <td>${waiter.id}</td><td>${waiter.name}</td>
                                    <td>${waiter.device_token || '-'}</td>
                                    <td>
                                        <div class="btn-group" role="group" aria-label="Waiter Actions">
                                            <button class="btn-touch btn-sm" onclick="showEditWaiterModal(${waiter.id}, '${waiter.name}', '${waiter.device_token || ''}')">
                                                <i class="bi bi-pencil"></i>
                                            </button>
                                            <button class="btn-touch btn-sm btn-danger-custom" onclick="deleteWaiter(${waiter.id})">
                                                <i class="bi bi-trash"></i>
                                            </button>
                                        </div>
                                    </td>
                                </tr>`).join('') || `<tr><td colspan="4" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                        </tbody>
                    </table>
                </div>
                <p class="mt-3 text-muted">${t('totalWaiters')}: ${total}</p>
            </div>
        `;
    } catch (error) {
        handleError(error, 'errorFetchingWaiters');
    } finally {
        showLoading(false);
    }
}

function showAddWaiterModal() {
    document.getElementById('resourceModalLabel').textContent = t('addWaiter');
    const modalBody = document.querySelector('#resourceModal .modal-body');
    modalBody.innerHTML = `
        <div class="form-group-custom">
            <label for="waiterName">${t('waiterName')}</label>
            <input type="text" id="waiterName" required>
        </div>
        <div class="form-group-custom">
            <label for="deviceToken">${t('deviceToken')}</label>
            <input type="text" id="deviceToken" placeholder="${t('optional')}">
        </div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); addWaiter(); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditWaiterModal(id, name, deviceToken) {
    document.getElementById('resourceModalLabel').textContent = t('editWaiter');
    const modalBody = document.querySelector('#resourceModal .modal-body');
    modalBody.innerHTML = `
        <input type="hidden" id="waiterId" value="${id}">
        <div class="form-group-custom">
            <label for="waiterName">${t('waiterName')}</label>
            <input type="text" id="waiterName" value="${name}" required>
        </div>
        <div class="form-group-custom">
            <label for="deviceToken">${t('deviceToken')}</label>
            <input type="text" id="deviceToken" value="${deviceToken || ''}" placeholder="${t('optional')}">
        </div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); updateWaiter(id); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addWaiter() {
    const name = document.getElementById('waiterName').value.trim();
    if (!name) { showAlert('waiterNameRequired', 'warning'); return; }
    const data = { name, device_token: document.getElementById('deviceToken').value.trim() };
    await performCUD(axios.post(`${API_BASE}/waiters`, data), 'errorAddingWaiter');
}

async function updateWaiter(id) {
    const name = document.getElementById('waiterName').value.trim();
    if (!name) { showAlert('waiterNameRequired', 'warning'); return; }
    const data = { name, device_token: document.getElementById('deviceToken').value.trim() };
    await performCUD(axios.put(`${API_BASE}/waiters/${id}`, data), 'errorUpdatingWaiter');
}

async function deleteWaiter(id) {
    if (!confirm(t('confirmDeleteWaiter'))) return;
    await performCUD(axios.delete(`${API_BASE}/waiters/${id}`), 'errorDeletingWaiter');
}

async function performCUD(axiosPromise, errorKey) {
    showLoading(true);
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal'))?.hide();
        await loadWaiters();
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        showLoading(false);
    }
}

// ===================================================================================
// Waiter Statistics Section
// ===================================================================================
async function loadWaiterStats() {
    renderStatsLayout();
    showLoading(true);
    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;
    try {
        const params = { start_date: startDate, end_date: endDate, source: 'archive' };
        const response = await axios.get(`${API_BASE}/analytics/performance/waiters`, { params });
        renderWaiterStats(response.data);
        renderWaiterPerformanceChart(response.data);
    } catch (error) {
        handleError(error, 'errorLoadingStats');
    } finally {
        showLoading(false);
    }
}

function renderStatsLayout() {
    if (!statsState.startDate) {
        const today = new Date().toISOString().split('T')[0];
        const monthAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
        statsState.startDate = monthAgo;
        statsState.endDate = today;
    }
    document.getElementById('stats-content').innerHTML = `
        <div class="settings-card mb-4">
             <div class="row g-3 align-items-end">
                <div class="col-md-5 form-group-custom"><label for="statsStartDate">${t('fromDate')}</label><input type="date" id="statsStartDate" value="${statsState.startDate}"></div>
                <div class="col-md-5 form-group-custom"><label for="statsEndDate">${t('toDate')}</label><input type="date" id="statsEndDate" value="${statsState.endDate}"></div>
                <div class="col-md-2"><button class="btn-touch btn-primary-custom w-100" onclick="updateStatsFilter()"><i class="bi bi-arrow-clockwise"></i></button></div>
            </div>
        </div>
        <div class="row g-4">
            <div class="col-lg-6">
                <div class="settings-card h-100">
                    <div class="card-header-custom"><i class="bi bi-table"></i><h2>${t('performanceSummary')}</h2></div>
                    <div id="stats-table-container" class="table-responsive"></div>
                </div>
            </div>
            <div class="col-lg-6">
                <div class="settings-card h-100">
                     <div class="card-header-custom"><i class="bi bi-bar-chart-line-fill"></i><h2>${t('revenueChart')}</h2></div>
                    <div class="chart-container"><canvas id="performanceChart"></canvas></div>
                </div>
            </div>
        </div>
    `;
}

function updateStatsFilter() {
    statsState.startDate = document.getElementById('statsStartDate').value;
    statsState.endDate = document.getElementById('statsEndDate').value;
    loadWaiterStats();
}

function renderWaiterStats(data) {
    document.getElementById('stats-table-container').innerHTML = `
        <table class="table table-hover">
            <thead><tr>
                <th>${t('waiterName')}</th><th>${t('totalOrders')}</th><th>${t('totalRevenue')}</th>
            </tr></thead>
            <tbody>
                ${data.map(waiter => `
                    <tr>
                        <td>${waiter.waiter_name}</td>
                        <td>${waiter.total_orders}</td>
                        <td>${(waiter.total_revenue || 0).toFixed(2)} ${t('currency')}</td>
                    </tr>
                `).join('') || `<tr><td colspan="3" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
            </tbody>
        </table>
    `;
}

function renderWaiterPerformanceChart(data) {
    const ctx = document.getElementById('performanceChart').getContext('2d');
    if (performanceChart) performanceChart.destroy();
    performanceChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(w => w.waiter_name),
            datasets: [{ label: t('totalRevenue'), data: data.map(w => w.total_revenue), backgroundColor: 'var(--primary-light)' }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { title: { display: true, text: t('waiterPerformanceChartTitle') }, legend: { display: false } }
        }
    });
}

// ===================================================================================
// Utility Functions
// ===================================================================================
function showLoading(show) { document.getElementById('loading-overlay')?.classList.toggle('active', show); }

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
    showAlert(error.response?.data?.error || t(defaultMessageKey), 'danger');
}

function logout() {
    if (confirm(t('confirmLogout'))) {
        localStorage.removeItem('device_role');
        window.location.href = '/index.html';
    }
}