// ===================================================================================
// API Endpoints & Global State
// ===================================================================================
let tables = [], waiters = [], menuItems = [];
let liveOrdersState = { currentPage: 1, totalPages: 1, currentStatus: null };
let archivedOrdersState = { currentPage: 1, totalPages: 1, startDate: '', endDate: '' };
let chartInstances = {};

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    showLoading(true);
    try {
        [tables, waiters, menuItems] = await Promise.all([
            axios.get(`${API_BASE}/tables`).then(res => res.data.tables),
            axios.get(`${API_BASE}/waiters`).then(res => res.data.waiters),
            axios.get(`${API_BASE}/menu_items`).then(res => res.data.menu_items)
        ]);
        await loadLiveOrders();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorLoadingEssentialData');
    } finally {
        showLoading(false);
    }
});

function setupEventListeners() {
    // Tab switching listeners
    document.getElementById('live-orders-tab')?.addEventListener('shown.bs.tab', () => loadLiveOrders());
    document.getElementById('archived-orders-tab')?.addEventListener('shown.bs.tab', () => loadArchivedOrders());
    document.getElementById('analytics-tab')?.addEventListener('shown.bs.tab', () => loadAnalytics());

    // Sidebar toggle listeners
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
// Live Orders Section
// ===================================================================================
async function loadLiveOrders(page = 1) {
    liveOrdersState.currentPage = page;
    showLoading(true);
    try {
        const params = { page, per_page: 10, ...(liveOrdersState.currentStatus && { status: liveOrdersState.currentStatus }) };
        const response = await axios.get(`${API_BASE}/orders`, { params });
        const { orders, total_pages } = response.data;
        liveOrdersState.totalPages = total_pages;

        const ordersWithDetails = await Promise.all(orders.map(async (order) => {
            try {
                const itemsRes = await axios.get(`${API_BASE}/order_items/order/${order.id}`);
                order.total_cost = itemsRes.data.total_price.toFixed(2);
            } catch {
                order.total_cost = '0.00';
            }
            return order;
        }));
        renderLiveOrders(ordersWithDetails);
    } catch (error) {
        handleError(error, 'errorLoadingLiveOrders');
    } finally {
        showLoading(false);
    }
}

function renderLiveOrders(orders) {
    document.getElementById('live-orders-content').innerHTML = `
        <div class="settings-card">
            <div class="d-flex justify-content-end mb-3">
                <div class="col-md-4">
                    <select class="form-select" id="statusFilter" onchange="filterLiveByStatus(this.value)">
                        <option value="">${t('allStatuses')}</option>
                        <option value="pending" ${liveOrdersState.currentStatus === 'pending' ? 'selected' : ''}>${t('pending')}</option>
                        <option value="preparing" ${liveOrdersState.currentStatus === 'preparing' ? 'selected' : ''}>${t('preparing')}</option>
                        <option value="ready" ${liveOrdersState.currentStatus === 'ready' ? 'selected' : ''}>${t('ready')}</option>
                        <option value="served" ${liveOrdersState.currentStatus === 'served' ? 'selected' : ''}>${t('served')}</option>
                        <option value="cancelled" ${liveOrdersState.currentStatus === 'cancelled' ? 'selected' : ''}>${t('cancelled')}</option>
                    </select>
                </div>
            </div>
            <div class="table-responsive">
                <table class="table table-hover">
                    <thead><tr>
                        <th>${t('orderID')}</th><th>${t('table')}</th><th>${t('waiter')}</th>
                        <th>${t('status')}</th><th>${t('cost')}</th><th>${t('actions')}</th>
                    </tr></thead>
                    <tbody>${orders.map(order => `
                        <tr>
                            <td>#${order.id}</td>
                            <td>${getTableName(order.table_id)}</td>
                            <td>${getWaiterName(order.waiter_id)}</td>
                            <td><span class="badge ${getStatusBadgeClass(order.status)}">${t(order.status) || order.status}</span></td>
                            <td>${order.total_cost} ${t('currency')}</td>
                            <td>
                                <button class="btn-touch btn-sm" onclick="showOrderItemsModal(${order.id}, false)"><i class="bi bi-eye"></i></button>
                                <button class="btn-touch btn-sm btn-danger-custom" onclick="deleteOrder(${order.id})"><i class="bi bi-trash"></i></button>
                            </td>
                        </tr>`).join('') || `<tr><td colspan="6" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                    </tbody>
                </table>
            </div>
            ${renderPagination(liveOrdersState, 'loadLiveOrders')}
        </div>
    `;
}

function filterLiveByStatus(status) {
    liveOrdersState.currentStatus = status || null;
    loadLiveOrders(1);
}

// ===================================================================================
// Archived Orders Section
// ===================================================================================
async function loadArchivedOrders(page = 1) {
    archivedOrdersState.currentPage = page;
    if (!archivedOrdersState.startDate || !archivedOrdersState.endDate) {
        const today = new Date().toISOString().split('T')[0];
        const monthAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
        archivedOrdersState.startDate = monthAgo;
        archivedOrdersState.endDate = today;
    }
    showLoading(true);
    try {
        const params = {
            source: 'archive', start_date: archivedOrdersState.startDate,
            end_date: archivedOrdersState.endDate, page, per_page: 10
        };
        const response = await axios.get(`${API_BASE}/analytics/orders`, { params });
        archivedOrdersState.totalPages = response.data.total_pages;
        renderArchivedOrders(response.data.data);
    } catch (error) {
        handleError(error, 'errorLoadingArchivedOrders');
    } finally {
        showLoading(false);
    }
}

function renderArchivedOrders(orders) {
    document.getElementById('archived-orders-content').innerHTML = `
        <div class="settings-card">
            <div class="row g-3 align-items-end mb-4">
                <div class="col-md-5 form-group-custom"><label for="startDate">${t('fromDate')}</label><input type="date" id="startDate" class="form-control" value="${archivedOrdersState.startDate}"></div>
                <div class="col-md-5 form-group-custom"><label for="endDate">${t('toDate')}</label><input type="date" id="endDate" class="form-control" value="${archivedOrdersState.endDate}"></div>
                <div class="col-md-2"><button class="btn-touch btn-primary-custom w-100" onclick="filterArchivedByDate()"><i class="bi bi-search"></i></button></div>
            </div>
            <div class="table-responsive">
                <table class="table table-hover">
                    <thead><tr>
                        <th>${t('orderID')}</th><th>${t('table')}</th><th>${t('waiter')}</th>
                        <th>${t('status')}</th><th>${t('creationDate')}</th><th>${t('actions')}</th>
                    </tr></thead>
                    <tbody>${orders.map(order => `
                        <tr>
                            <td>#${order.id}</td>
                            <td>${order.table_number ? `${t('table')} ${order.table_number}` : t('unknown')}</td>
                            <td>${order.waiter_name || t('unknown')}</td>
                            <td><span class="badge ${getStatusBadgeClass(order.status)}">${t(order.status) || order.status}</span></td>
                            <td>${new Date(order.created_at).toLocaleString('ar-DZ')}</td>
                            <td><button class="btn-touch btn-sm" onclick="showOrderItemsModal(${order.id}, true)"><i class="bi bi-eye"></i></button></td>
                        </tr>`).join('') || `<tr><td colspan="6" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                    </tbody>
                </table>
            </div>
            ${renderPagination(archivedOrdersState, 'loadArchivedOrders')}
        </div>
    `;
}

function filterArchivedByDate() {
    archivedOrdersState.startDate = document.getElementById('startDate').value;
    archivedOrdersState.endDate = document.getElementById('endDate').value;
    if (!archivedOrdersState.startDate || !archivedOrdersState.endDate) {
        showAlert('selectStartDateAndEndDate', 'warning'); return;
    }
    loadArchivedOrders(1);
}

// ===================================================================================
// Analytics Section
// ===================================================================================
async function loadAnalytics() {
    renderAnalyticsLayout(); // Render layout first to get date inputs
    showLoading(true);
    const startDate = document.getElementById('analyticsStartDate').value;
    const endDate = document.getElementById('analyticsEndDate').value;
    try {
        const params = { start_date: startDate, end_date: endDate, source: 'archive' };
        const [revenue, topItems, peakHours] = await Promise.all([
            axios.get(`${API_BASE}/analytics/revenue/summary`, { params }),
            axios.get(`${API_BASE}/analytics/performance/menu-items`, { params }),
            axios.get(`${API_BASE}/analytics/activity/peak-hours`, { params })
        ]);
        renderRevenueSummary(revenue.data);
        renderTopItems(topItems.data);
        renderPeakHoursChart(peakHours.data);
    } catch (error) {
        handleError(error, 'errorLoadingAnalytics');
    } finally {
        showLoading(false);
    }
}

function renderAnalyticsLayout() {
    if (!archivedOrdersState.startDate) {
        const today = new Date().toISOString().split('T')[0];
        const monthAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
        archivedOrdersState.startDate = monthAgo;
        archivedOrdersState.endDate = today;
    }
    document.getElementById('analytics-content').innerHTML = `
        <div class="settings-card mb-4">
             <div class="row g-3 align-items-end">
                <div class="col-md-5 form-group-custom"><label for="analyticsStartDate">${t('fromDate')}</label><input type="date" id="analyticsStartDate" value="${archivedOrdersState.startDate}"></div>
                <div class="col-md-5 form-group-custom"><label for="analyticsEndDate">${t('toDate')}</label><input type="date" id="analyticsEndDate" value="${archivedOrdersState.endDate}"></div>
                <div class="col-md-2"><button class="btn-touch btn-primary-custom w-100" onclick="loadAnalytics()"><i class="bi bi-arrow-clockwise"></i></button></div>
            </div>
        </div>
        <div class="settings-card mb-4">
            <div class="card-header-custom"><i class="bi bi-graph-up"></i><h2>${t('revenueSummary')}</h2></div>
            <div id="revenue-summary" class="summary-stats-grid"></div>
        </div>
        <div class="row g-4">
            <div class="col-lg-6">
                <div class="settings-card h-100">
                    <div class="card-header-custom"><i class="bi bi-star-fill"></i><h2>${t('topSellingItems')}</h2></div>
                    <div id="top-items"></div>
                </div>
            </div>
            <div class="col-lg-6">
                <div class="settings-card h-100">
                     <div class="card-header-custom"><i class="bi bi-clock-history"></i><h2>${t('peakHours')}</h2></div>
                    <div class="chart-container"><canvas id="peakHoursChart"></canvas></div>
                </div>
            </div>
        </div>
    `;
}

function renderRevenueSummary(data) {
    document.getElementById('revenue-summary').innerHTML = `
        <div class="summary-stat"><span>${t('totalRevenue')}</span><strong>${(data.total_revenue || 0).toFixed(2)}</strong></div>
        <div class="summary-stat"><span>${t('paidOrdersCount')}</span><strong>${data.total_orders || 0}</strong></div>
        <div class="summary-stat"><span>${t('avgOrderValue')}</span><strong>${(data.average_order_value || 0).toFixed(2)}</strong></div>
    `;
}

function renderTopItems(items) {
    document.getElementById('top-items').innerHTML = `
        <ul class="list-group list-group-flush">
            ${items.map(item => `<li class="list-group-item d-flex justify-content-between align-items-center">${item.menu_item_name} <span class="badge bg-primary rounded-pill">${item.total_quantity_sold}</span></li>`).join('') || `<li class="list-group-item text-center">${t('noDataAvailable')}</li>`}
        </ul>`;
}

function renderPeakHoursChart(data) {
    const ctx = document.getElementById('peakHoursChart').getContext('2d');
    if (chartInstances.peakHours) chartInstances.peakHours.destroy();
    const sortedData = data.sort((a, b) => a.hour_of_day - b.hour_of_day);
    chartInstances.peakHours = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sortedData.map(d => `${d.hour_of_day}:00`),
            datasets: [{ label: t('ordersCount'), data: sortedData.map(d => d.order_count), backgroundColor: 'var(--primary-light)' }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } }, plugins: { legend: { display: false } } }
    });
}

// ===================================================================================
// Modals and Common Functions
// ===================================================================================
async function showOrderItemsModal(orderId, isArchived) {
    showLoading(true);
    try {
        const url = isArchived ? `${API_BASE}/analytics/orders/${orderId}?source=archive` : `${API_BASE}/orders/${orderId}`;
        const response = await axios.get(url);
        const order = isArchived ? response.data : response.data.order;
        const items = order.items || [];
        const totalCost = items.reduce((sum, item) => sum + (item.menu_item_price * item.quantity), 0).toFixed(2);
        
        document.getElementById('orderItemsModalLabel').textContent = `${t('orderItemsFor')} #${orderId}`;
        document.getElementById('orderItemsContent').innerHTML = `
            <div class="table-responsive">
                <table class="table table-hover">
                    <thead><tr>
                        <th>${t('item')}</th><th>${t('quantity')}</th><th>${t('price')}</th>
                        <th>${t('total')}</th><th>${t('notes')}</th>
                    </tr></thead>
                    <tbody>${items.map(item => `
                        <tr>
                            <td>${item.menu_item_name}</td><td>${item.quantity}</td>
                            <td>${item.menu_item_price.toFixed(2)}</td>
                            <td>${(item.quantity * item.menu_item_price).toFixed(2)}</td>
                            <td>${item.note || '-'}</td>
                        </tr>`).join('') || `<tr><td colspan="5" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                    </tbody>
                </table>
            </div>
            <h5 class="text-end mt-3">${t('totalCost')}: ${totalCost} ${t('currency')}</h5>
        `;
        new bootstrap.Modal(document.getElementById('orderItemsModal')).show();
    } catch (error) {
        handleError(error, `errorFetchingOrderItems`);
    } finally {
        showLoading(false);
    }
}
// Placeholder for add/delete functions
function showAddOrderModal() { showAlert('functionalityNotImplemented', 'info'); }
function deleteOrder(id) { showAlert('functionalityNotImplemented', 'info'); }

// ===================================================================================
// Utility Functions
// ===================================================================================
function renderPagination(state, funcName) {
    if (state.totalPages <= 1) return '';
    return `<nav class="mt-4"><ul class="pagination justify-content-center">
        ${[...Array(state.totalPages).keys()].map(i => `
        <li class="page-item ${i + 1 === state.currentPage ? 'active' : ''}">
            <a class="page-link" href="#" onclick="event.preventDefault(); ${funcName}(${i + 1})">${i + 1}</a>
        </li>`).join('')}
    </ul></nav>`;
}
function getTableName(tableId) {
    const table = tables.find(t => t.id === tableId);
    return table ? `${t('table')} ${table.table_number}` : t('unknown');
}
function getWaiterName(waiterId) {
    const waiter = waiters.find(w => w.id === waiterId);
    return waiter ? waiter.name : t('unknown');
}
function getStatusBadgeClass(status) {
    const map = { pending: 'bg-warning text-dark', preparing: 'bg-info text-dark', ready: 'bg-primary', served: 'bg-success', paid: 'bg-success', cancelled: 'bg-danger' };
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
function logout(){if(confirm(t('confirmLogout'))){localStorage.removeItem('device_role');window.location.href='/index.html';}}