const API_BASE_URL = `http://${BASE_URL}/api/tables`;
let statsState = { startDate: '', endDate: '' };
let activityChart = null;
let popularityChart = null;

// دالة مساعدة للترجمة الآمنة
function safeTranslate(key, fallback) {
    return typeof t === 'function' ? t(key) || fallback : fallback;
}

document.addEventListener('DOMContentLoaded', async () => {
    showLoadingSpinner();
    try {
        await initializePage(); // ننتظر حتى اكتمال تهيئة الترجمة
        await loadTables();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorFetchingTables');
    } finally {
        hideLoadingSpinner();
    }
});

function setupEventListeners() {
    document.getElementById('stats-tab').addEventListener('shown.bs.tab', async () => {
        // التأكد من اكتمال الترجمة قبل تحميل الإحصائيات
        await initializePage();
        loadTableStats();
    });
}

async function loadTables() {
    showLoadingSpinner();
    try {
        const response = await axios.get(API_BASE_URL);
        const { tables, total } = response.data;
        const content = document.getElementById('section-content');
        content.innerHTML = `
            <div class="d-flex justify-content-between mb-3">
                <button class="btn btn-primary" onclick="showAddTableModal()" data-translate="addTable"></button>
            </div>
            <table class="table table-striped">
                <thead><tr>
                    <th data-translate="tableID"></th><th data-translate="tableNumber"></th>
                    <th data-translate="capacity"></th><th data-translate="status"></th>
                    <th data-translate="actions"></th>
                </tr></thead>
                <tbody>
                    ${tables.map(table => `
                        <tr>
                            <td>${table.id}</td>
                            <td>${table.table_number}</td> 
                            <td>${table.capacity}</td>
                            <td><span class="badge ${getStatusBadgeClass(table.status)}">${safeTranslate(table.status, table.status)}</span></td>
                            <td>
                                <button class="btn btn-sm btn-warning" onclick='showEditTableModal(${JSON.stringify(table)})' data-translate="edit"></button>
                                <button class="btn btn-sm btn-danger" onclick="deleteTable(${table.id})" data-translate="delete"></button>
                                <button class="btn btn-sm btn-info" onclick="loadSeats(${table.id})" data-translate="viewSeats"></button>
                            </td>
                        </tr>`).join('')}
                </tbody>
            </table>
            <p><span data-translate="totalTables"></span>: ${total}</p>
        `;
        refreshTranslation();
    } catch (error) {
        handleError(error, 'errorFetchingTables');
    } finally {
        hideLoadingSpinner();
    }
}

async function loadTableStats() {
    renderStatsLayout();
    showLoadingSpinner();

    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;

    try {
        const params = { start_date: startDate, end_date: endDate };
        const [popularityRes, turnoverRes, seatActivityRes] = await Promise.all([
            axios.get(`${API_BASE_URL}/analytics/popularity`, { params }),
            axios.get(`${API_BASE_URL}/analytics/turnover`, { params }),
            axios.get(`${API_BASE_URL}/analytics/seat-activity`, { params })
        ]);
        
        renderPopularitySection(popularityRes.data);
        renderTurnoverSection(turnoverRes.data);
        renderSeatActivitySection(seatActivityRes.data);
    } catch (error) {
        handleError(error, 'errorLoadingStats');
    } finally {
        hideLoadingSpinner();
    }
}

function renderStatsLayout() {
    if (!statsState.startDate) {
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
            <div class="col-lg-7">
                <div id="popularity-container"></div>
                <div id="turnover-container" class="mt-4"></div>
            </div>
            <div class="col-lg-5">
                <div id="seat-activity-container"></div>
            </div>
        </div>
    `;
    refreshTranslation();
}

function updateStatsFilter() {
    statsState.startDate = document.getElementById('statsStartDate').value;
    statsState.endDate = document.getElementById('statsEndDate').value;
    loadTableStats();
}

function renderPopularitySection(data) {
    const container = document.getElementById('popularity-container');
    container.innerHTML = `
        <h4 data-translate="tablePopularity"></h4>
        <div class="table-responsive" style="max-height: 400px;">
            <table class="table table-sm">
                <thead><tr>
                    <th data-translate="tableNumber"></th><th data-translate="totalOrders"></th><th data-translate="totalRevenue"></th>
                </tr></thead>
                <tbody>
                    ${data.map(table => `
                        <tr>
                            <td>${safeTranslate('table', 'Table')} ${table.table_number}</td>
                            <td>${table.total_orders}</td>
                            <td>${(table.total_revenue || 0).toFixed(2)} ${safeTranslate('currency', 'USD')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        <canvas id="popularityChart" class="mt-3"></canvas>
    `;
    renderPopularityChart(data);
    refreshTranslation();
}

function renderTurnoverSection(data) {
    const container = document.getElementById('turnover-container');
    container.innerHTML = `
        <h4 data-translate="turnoverRate"></h4>
        <div class="table-responsive" style="max-height: 300px;">
            <table class="table table-sm">
                <thead><tr><th data-translate="tableNumber"></th><th data-translate="avgDurationMinutes"></th></tr></thead>
                <tbody>
                    ${data.map(table => `
                        <tr>
                            <td>${safeTranslate('table', 'Table')} ${table.table_number}</td>
                            <td>${(table.avg_duration_minutes || 0).toFixed(1)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    refreshTranslation();
}

function renderSeatActivitySection(data) {
    const container = document.getElementById('seat-activity-container');
    container.innerHTML = `
        <h4 data-translate="mostUsedSeats"></h4>
        <div class="table-responsive" style="max-height: 700px;">
            <table class="table table-sm">
                <thead><tr><th data-translate="tableNumber"></th><th data-translate="seatNumber"></th><th data-translate="seatUsageCount"></th></tr></thead>
                <tbody>
                    ${data.map(seat => `
                        <tr>
                            <td>${seat.table_number}</td>
                            <td>${seat.seat_number}</td>
                            <td>${seat.usage_count}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    refreshTranslation();
}

function renderPopularityChart(data) {
    const ctx = document.getElementById('popularityChart').getContext('2d');
    if (popularityChart) popularityChart.destroy();
    
    const topData = data.slice(0, 10);

    popularityChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: topData.map(item => `${safeTranslate('table', 'Table')} ${item.table_number}`),
            datasets: [{
                label: safeTranslate('totalRevenue', 'Total Revenue'),
                data: topData.map(t => t.total_revenue),
                backgroundColor: 'rgba(75, 192, 192, 0.6)'
            }]
        },
        options: {
            responsive: true,
            plugins: { title: { display: true, text: safeTranslate('popularityByRevenueChart', 'Popularity by Revenue') } }
        }
    });
}

function showAddTableModal() {
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <div class="mb-3"><label for="tableNumber" class="form-label" data-translate="tableNumber"></label><input type="number" class="form-control" id="tableNumber" min="1" required></div>
        <div class="mb-3"><label for="tableCapacity" class="form-label" data-translate="tableCapacityLabel"></label><input type="number" class="form-control" id="tableCapacity" min="1" required></div>
        <p class="form-text" data-translate="addTableNote"></p>
    `;
    document.getElementById('resourceModalLabel').textContent = safeTranslate('addTable', 'Add Table');
    form.onsubmit = e => { e.preventDefault(); addTable(); };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditTableModal(table) {
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <div class="mb-3"><label for="tableNumber" class="form-label" data-translate="tableNumber"></label><input type="number" class="form-control" id="tableNumber" value="${table.table_number}" min="1" required></div>
        <div class="mb-3"><label for="tableCapacity" class="form-label" data-translate="tableCapacityLabel"></label><input type="number" class="form-control" id="tableCapacity" value="${table.capacity}" min="1" required></div>
        <p class="form-text" data-translate="editTableNote"></p>
    `;
    document.getElementById('resourceModalLabel').textContent = safeTranslate('editTable', 'Edit Table');
    form.onsubmit = e => { e.preventDefault(); updateTable(table.id); };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addTable() {
    const tableNumber = document.getElementById('tableNumber').value;
    const capacity = document.getElementById('tableCapacity').value;
    if (!tableNumber || tableNumber <= 0) return showAlert('invalidTableNumber', 'warning');
    if (!capacity || capacity <= 0) return showAlert('invalidCapacity', 'warning');

    await performCUD(axios.post(API_BASE_URL, { table_number: tableNumber, capacity }), 'errorAddingTable');
}

async function updateTable(id) {
    const tableNumber = document.getElementById('tableNumber').value;
    const capacity = document.getElementById('tableCapacity').value;
    if (!tableNumber || tableNumber <= 0) return showAlert('invalidTableNumber', 'warning');
    if (!capacity || capacity <= 0) return showAlert('invalidCapacity', 'warning');

    await performCUD(axios.put(`${API_BASE_URL}/${id}`, { table_number: tableNumber, capacity }), 'errorUpdatingTable');
    document.getElementById('seats-content').innerHTML = '';
}

async function deleteTable(id) {
    if (!confirm(safeTranslate('confirmDeleteTable', 'Are you sure you want to delete this table?'))) return;
    await performCUD(axios.delete(`${API_BASE_URL}/${id}`), 'errorDeletingTable');
    document.getElementById('seats-content').innerHTML = '';
}

async function loadSeats(tableId) {
    showLoadingSpinner();
    try {
        const response = await axios.get(`${API_BASE_URL}/${tableId}/seats`);
        const { seats, total } = response.data;
        const seatsContent = document.getElementById('seats-content');
        // تنسيق النص لضمان عرض رقم الطاولة بشكل صحيح
        const seatsForTableText = safeTranslate('seatsForTable', 'Seats for Table {id}').replace('{id}', tableId);
        seatsContent.innerHTML = `
            <hr><h4>${seatsForTableText}</h4>
            <div class="d-flex justify-content-between mb-3">
                <button class="btn btn-primary" onclick="showAddSeatModal(${tableId})" data-translate="addSeat"></button>
                <button class="btn btn-warning" onclick="freeSeats(${tableId})" data-translate="freeAllSeats"></button>
            </div>
            <table class="table table-bordered">
                <thead><tr>
                    <th data-translate="seatID"></th><th data-translate="seatNumber"></th>
                    <th data-translate="status"></th><th data-translate="actions"></th>
                </tr></thead>
                <tbody>${seats.map(seat => `
                    <tr>
                        <td>${seat.id}</td><td>${seat.seat_number}</td>
                        <td><span class="badge ${getStatusBadgeClass(seat.status)}">${safeTranslate(seat.status, seat.status)}</span></td>
                        <td><button class="btn btn-sm btn-danger" onclick="deleteSeat(${tableId}, ${seat.id})" data-translate="delete"></button></td>
                    </tr>`).join('')}
                </tbody>
            </table>
            <p><span data-translate="totalSeats"></span>: ${total}</p>
        `;
        refreshTranslation();
    } catch (error) {
        handleError(error, 'errorFetchingSeats');
    } finally {
        hideLoadingSpinner();
    }
}

function showAddSeatModal(tableId) {
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <div class="mb-3"><label for="seatNumber" class="form-label" data-translate="seatNumber"></label><input type="number" class="form-control" id="seatNumber" min="1" required></div>
    `;
    document.getElementById('resourceModalLabel').textContent = safeTranslate('addSeat', 'Add Seat');
    form.onsubmit = e => { e.preventDefault(); addSeat(tableId); };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addSeat(tableId) {
    const seatNumber = document.getElementById('seatNumber').value;
    if (!seatNumber || seatNumber <= 0) return showAlert('invalidSeatNumber', 'warning');
    await performCUD(axios.post(`${API_BASE_URL}/${tableId}/seats`, { seat_number: seatNumber }), 'errorAddingSeat', () => loadSeats(tableId));
}

async function deleteSeat(tableId, seatId) {
    if (!confirm(safeTranslate('confirmDeleteSeat', 'Are you sure you want to delete this seat?'))) return;
    await performCUD(axios.delete(`${API_BASE_URL}/${tableId}/seats/${seatId}`), 'errorDeletingSeat', () => loadSeats(tableId));
}

async function freeSeats(tableId) {
    await performCUD(axios.post(`${API_BASE_URL}/${tableId}/free_seats`), 'errorFreeingSeats', () => loadSeats(tableId));
}

async function performCUD(axiosPromise, errorKey, refreshFunc = loadTables) {
    showLoadingSpinner();
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success');
        const modalInstance = bootstrap.Modal.getInstance(document.getElementById('resourceModal'));
        if (modalInstance) modalInstance.hide();
        await refreshFunc();
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        hideLoadingSpinner();
    }
}

function refreshTranslation() {
    if (typeof updateUI === 'function') updateUI('ar');
}

function getStatusBadgeClass(status) {
    const map = { available: 'bg-success', occupied: 'bg-warning', reserved: 'bg-info' };
    return map[status] || 'bg-secondary';
}

function showLoadingSpinner() { document.getElementById('loading-spinner').style.display = 'block'; }
function hideLoadingSpinner() { document.getElementById('loading-spinner').style.display = 'none'; }

function showAlert(messageKey, type = 'danger') {
    const container = document.getElementById('alert-container');
    container.querySelector('#alert-message').textContent = safeTranslate(messageKey, messageKey);
    container.className = `alert alert-${type} alert-dismissible fade show`;
    container.classList.remove('d-none');
    setTimeout(() => container.classList.add('d-none'), 5000);
}

function handleError(error, defaultMessageKey) {
    console.error(error.response || error);
    showAlert(error.response?.data?.error || safeTranslate(defaultMessageKey, defaultMessageKey));
}