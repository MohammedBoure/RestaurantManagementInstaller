// ===================================================================================
// Global State & API Config
// ===================================================================================
let statsState = { startDate: '', endDate: '' };
let popularityChart = null;

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    showLoading(true);
    try {
        await loadTables();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorFetchingTables');
    } finally {
        showLoading(false);
    }
});

function setupEventListeners() {
    document.getElementById('stats-tab')?.addEventListener('shown.bs.tab', loadTableStats);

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
// Tables List Section
// ===================================================================================
async function loadTables() {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/tables`);
        const { tables, total } = response.data;
        document.getElementById('section-content').innerHTML = `
            <div class="settings-card">
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead><tr>
                            <th>${t('tableID')}</th><th>${t('tableNumber')}</th><th>${t('capacity')}</th>
                            <th>${t('status')}</th><th>${t('actions')}</th>
                        </tr></thead>
                        <tbody>
                            ${tables.map(table => `
                                <tr>
                                    <td>${table.id}</td><td>${table.table_number}</td><td>${table.capacity}</td>
                                    <td><span class="badge ${getStatusBadgeClass(table.status)}">${t(table.status) || table.status}</span></td>
                                    <td>
                                        <div class="btn-group" role="group">
                                            <button class="btn-touch btn-sm" onclick='showEditTableModal(${JSON.stringify(table)})'><i class="bi bi-pencil"></i></button>
                                            <button class="btn-touch btn-sm btn-danger-custom" onclick="deleteTable(${table.id})"><i class="bi bi-trash"></i></button>
                                            <button class="btn-touch btn-sm" onclick="loadSeats(${table.id})"><i class="bi bi-people"></i></button>
                                        </div>
                                    </td>
                                </tr>`).join('') || `<tr><td colspan="5" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                        </tbody>
                    </table>
                </div>
                <p class="mt-3 text-muted">${t('totalTables')}: ${total}</p>
            </div>
        `;
    } catch (error) {
        handleError(error, 'errorFetchingTables');
    } finally {
        showLoading(false);
    }
}

// ===================================================================================
// Seats Management Section (within Tables List tab)
// ===================================================================================
async function loadSeats(tableId) {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/tables/${tableId}/seats`);
        const { seats, total } = response.data;
        document.getElementById('seats-content').innerHTML = `
            <div class="settings-card">
                <div class="card-header-custom">
                    <i class="bi bi-people-fill"></i>
                    <h2>${t('seatsForTable').replace('{id}', tableId)}</h2>
                </div>
                <div class="d-flex justify-content-between mb-3">
                    <button class="btn-touch btn-primary-custom" onclick="showAddSeatModal(${tableId})"><i class="bi bi-plus-lg"></i> ${t('addSeat')}</button>
                    <button class="btn-touch btn-warning-custom" onclick="freeSeats(${tableId})"><i class="bi bi-unlock-fill"></i> ${t('freeAllSeats')}</button>
                </div>
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead><tr>
                            <th>${t('seatID')}</th><th>${t('seatNumber')}</th><th>${t('status')}</th><th>${t('actions')}</th>
                        </tr></thead>
                        <tbody>${seats.map(seat => `
                            <tr>
                                <td>${seat.id}</td><td>${seat.seat_number}</td>
                                <td><span class="badge ${getStatusBadgeClass(seat.status)}">${t(seat.status) || seat.status}</span></td>
                                <td><button class="btn-touch btn-sm btn-danger-custom" onclick="deleteSeat(${tableId}, ${seat.id})"><i class="bi bi-trash"></i></button></td>
                            </tr>`).join('') || `<tr><td colspan="4" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                        </tbody>
                    </table>
                </div>
                <p class="mt-3 text-muted">${t('totalSeats')}: ${total}</p>
            </div>
        `;
    } catch (error) {
        handleError(error, 'errorFetchingSeats');
    } finally {
        showLoading(false);
    }
}

// ===================================================================================
// Statistics Section
// ===================================================================================
async function loadTableStats() {
    renderStatsLayout();
    showLoading(true);
    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;
    try {
        const params = { start_date: startDate, end_date: endDate };
        const [popularityRes, turnoverRes] = await Promise.all([
            axios.get(`${API_BASE}/tables/analytics/popularity`, { params }),
            axios.get(`${API_BASE}/tables/analytics/turnover`, { params })
        ]);
        renderPopularitySection(popularityRes.data);
        renderTurnoverSection(turnoverRes.data);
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
            <div class="col-lg-6" id="popularity-container"></div>
            <div class="col-lg-6" id="turnover-container"></div>
        </div>
    `;
}

function updateStatsFilter() {
    statsState.startDate = document.getElementById('statsStartDate').value;
    statsState.endDate = document.getElementById('statsEndDate').value;
    loadTableStats();
}

function renderPopularitySection(data) {
    document.getElementById('popularity-container').innerHTML = `
        <div class="settings-card h-100">
            <div class="card-header-custom"><i class="bi bi-star-fill"></i><h2>${t('tablePopularity')}</h2></div>
            <div class="table-responsive" style="max-height: 250px;">
                <table class="table table-sm table-hover">
                    <thead><tr><th>${t('tableNumber')}</th><th>${t('totalOrders')}</th><th>${t('totalRevenue')}</th></tr></thead>
                    <tbody>${data.map(table => `<tr><td>${t('table')} ${table.table_number}</td><td>${table.total_orders}</td><td>${(table.total_revenue || 0).toFixed(2)}</td></tr>`).join('')}</tbody>
                </table>
            </div>
            <div class="chart-container mt-3"><canvas id="popularityChart"></canvas></div>
        </div>
    `;
    renderPopularityChart(data);
}

function renderTurnoverSection(data) {
    document.getElementById('turnover-container').innerHTML = `
        <div class="settings-card h-100">
            <div class="card-header-custom"><i class="bi bi-hourglass-split"></i><h2>${t('turnoverRate')}</h2></div>
            <div class="table-responsive">
                <table class="table table-sm table-hover">
                    <thead><tr><th>${t('tableNumber')}</th><th>${t('avgDurationMinutes')}</th></tr></thead>
                    <tbody>${data.map(table => `<tr><td>${t('table')} ${table.table_number}</td><td>${(table.avg_duration_minutes || 0).toFixed(1)}</td></tr>`).join('')}</tbody>
                </table>
            </div>
        </div>
    `;
}

function renderPopularityChart(data) {
    const ctx = document.getElementById('popularityChart')?.getContext('2d');
    if (!ctx) return;
    if (popularityChart) popularityChart.destroy();
    const topData = data.slice(0, 10);
    popularityChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: topData.map(item => `${t('table')} ${item.table_number}`),
            datasets: [{ label: t('totalRevenue'), data: topData.map(t => t.total_revenue), backgroundColor: 'var(--primary-light)' }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
}

// ===================================================================================
// Modals & CUD Operations
// ===================================================================================
function showAddTableModal() {
    document.getElementById('resourceModalLabel').textContent = t('addTable');
    document.querySelector('#resourceModal .modal-body').innerHTML = `
        <div class="form-group-custom"><label for="tableNumber">${t('tableNumber')}</label><input type="number" id="tableNumber" min="1" required></div>
        <div class="form-group-custom"><label for="tableCapacity">${t('tableCapacityLabel')}</label><input type="number" id="tableCapacity" min="1" required></div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); addTable(); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditTableModal(table) {
    document.getElementById('resourceModalLabel').textContent = t('editTable');
    document.querySelector('#resourceModal .modal-body').innerHTML = `
        <div class="form-group-custom"><label for="tableNumber">${t('tableNumber')}</label><input type="number" id="tableNumber" value="${table.table_number}" min="1" required></div>
        <div class="form-group-custom"><label for="tableCapacity">${t('tableCapacityLabel')}</label><input type="number" id="tableCapacity" value="${table.capacity}" min="1" required></div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); updateTable(table.id); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showAddSeatModal(tableId) {
    document.getElementById('resourceModalLabel').textContent = t('addSeat');
    document.querySelector('#resourceModal .modal-body').innerHTML = `
        <div class="form-group-custom"><label for="seatNumber">${t('seatNumber')}</label><input type="number" id="seatNumber" min="1" required></div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); addSeat(tableId); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addTable() {
    const tableNumber = parseInt(document.getElementById('tableNumber').value, 10);
    const capacity = parseInt(document.getElementById('tableCapacity').value, 10);
    
    if (isNaN(tableNumber) || tableNumber <= 0) return showAlert('invalidTableNumber', 'warning');
    if (isNaN(capacity) || capacity <= 0) return showAlert('invalidCapacity', 'warning');
    
    await performCUD(axios.post(`${API_BASE}/tables`, { table_number: tableNumber, capacity: capacity }), 'errorAddingTable');
}

async function updateTable(id) {
    const tableNumber = parseInt(document.getElementById('tableNumber').value, 10);
    const capacity = parseInt(document.getElementById('tableCapacity').value, 10);

    if (isNaN(tableNumber) || tableNumber <= 0) return showAlert('invalidTableNumber', 'warning');
    if (isNaN(capacity) || capacity <= 0) return showAlert('invalidCapacity', 'warning');

    await performCUD(axios.put(`${API_BASE}/tables/${id}`, { table_number: tableNumber, capacity: capacity }), 'errorUpdatingTable');
    document.getElementById('seats-content').innerHTML = ''; // Clear seats view on table update
}
async function deleteTable(id) {
    if (!confirm(t('confirmDeleteTable'))) return;
    await performCUD(axios.delete(`${API_BASE}/tables/${id}`), 'errorDeletingTable');
    document.getElementById('seats-content').innerHTML = '';
}

async function addSeat(tableId) {
    const seatNumber = parseInt(document.getElementById('seatNumber').value, 10);

    if (isNaN(seatNumber) || seatNumber <= 0) return showAlert('invalidSeatNumber', 'warning');
    
    await performCUD(axios.post(`${API_BASE}/tables/${tableId}/seats`, { seat_number: seatNumber }), 'errorAddingSeat', () => loadSeats(tableId));
}

async function deleteSeat(tableId, seatId) {
    if (!confirm(t('confirmDeleteSeat'))) return;
    await performCUD(axios.delete(`${API_BASE}/tables/${tableId}/seats/${seatId}`), 'errorDeletingSeat', () => loadSeats(tableId));
}

async function freeSeats(tableId) {
    if (!confirm(t('confirmFreeAllSeats'))) return;
    await performCUD(axios.post(`${API_BASE}/tables/${tableId}/free_seats`), 'errorFreeingSeats', () => loadSeats(tableId));
}

async function performCUD(axiosPromise, errorKey, refreshFunc = loadTables) {
    showLoading(true);
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal'))?.hide();
        await refreshFunc(); // Refresh the relevant section
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        showLoading(false);
    }
}

// ===================================================================================
// Utility Functions
// ===================================================================================
function getStatusBadgeClass(status) {
    const map = { available: 'bg-success', occupied: 'bg-warning text-dark', reserved: 'bg-info text-dark' };
    return map[status] || 'bg-secondary';
}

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