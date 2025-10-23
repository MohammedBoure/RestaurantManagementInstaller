// ===================================================================================
// API Endpoints Configuration
// ===================================================================================
const API_BASE_URL = `http://${BASE_URL}/api`;
const ORDERS_API_URL = `${API_BASE_URL}/orders`;
const ANALYTICS_API_URL = `${API_BASE_URL}/analytics`;
const ORDER_ITEMS_API_URL = `${API_BASE_URL}/order_items`;
const TABLES_API_URL = `${API_BASE_URL}/tables`;
const WAITERS_API_URL = `${API_BASE_URL}/waiters`;
const MENU_ITEMS_API_URL = `${API_BASE_URL}/menu_items`;

// ===================================================================================
// Global State
// ===================================================================================
let tables = [], waiters = [], menuItems = [];
let liveOrdersState = { currentPage: 1, totalPages: 1, currentStatus: null };
let archivedOrdersState = { currentPage: 1, totalPages: 1, startDate: '', endDate: '' };
let chartInstances = {};

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage(); // From main.js for initial translation
    showLoadingSpinner();
    try {
        [tables, waiters, menuItems] = await Promise.all([
            axios.get(TABLES_API_URL).then(res => res.data.tables),
            axios.get(WAITERS_API_URL).then(res => res.data.waiters),
            axios.get(MENU_ITEMS_API_URL).then(res => res.data.menu_items)
        ]);
        await loadLiveOrders();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorLoadingEssentialData');
    } finally {
        hideLoadingSpinner();
    }
});

function setupEventListeners() {
    document.getElementById('live-orders-tab').addEventListener('shown.bs.tab', () => loadLiveOrders());
    document.getElementById('archived-orders-tab').addEventListener('shown.bs.tab', () => loadArchivedOrders());
    document.getElementById('analytics-tab').addEventListener('shown.bs.tab', () => loadAnalytics());

    ['resourceModal', 'orderItemsModal'].forEach(id => {
        document.getElementById(id).addEventListener('hidden.bs.modal', () => {
            if (document.querySelectorAll('.modal.show').length === 0) {
                document.body.classList.remove('modal-open');
                document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
                document.body.style.paddingRight = '';
            }
        });
    });
}

// ===================================================================================
// Live Orders Section
// ===================================================================================
async function loadLiveOrders(page = 1) {
    liveOrdersState.currentPage = page;
    showLoadingSpinner();
    try {
        const params = new URLSearchParams({ page, per_page: 10 });
        if (liveOrdersState.currentStatus) params.append('status', liveOrdersState.currentStatus);

        const response = await axios.get(ORDERS_API_URL, { params });
        const { orders, total_pages } = response.data;
        liveOrdersState.totalPages = total_pages;

        const ordersWithDetails = await Promise.all(orders.map(async (order) => {
            try {
                const itemsRes = await axios.get(`${ORDER_ITEMS_API_URL}/order/${order.id}`);
                order.items = itemsRes.data.order_items;
                order.total_cost = order.items.reduce((sum, item) => sum + (item.menu_item_price * item.quantity), 0).toFixed(2);
            } catch {
                order.items = [];
                order.total_cost = '0.00';
            }
            return order;
        }));

        renderLiveOrders(ordersWithDetails);
    } catch (error) {
        handleError(error, 'errorLoadingLiveOrders');
    } finally {
        hideLoadingSpinner();
    }
}

function renderLiveOrders(orders) {
    const content = document.getElementById('live-orders-content');
    content.innerHTML = `
        <div class="d-flex justify-content-between mb-3">
            <button class="btn btn-primary" onclick="showAddOrderModal()" data-translate="addOrder"></button>
            <div class="col-md-4">
                <select class="form-select" id="statusFilter" onchange="filterLiveByStatus(this.value)">
                    <option value="" data-translate="allStatuses"></option>
                    <option value="pending" ${liveOrdersState.currentStatus === 'pending' ? 'selected' : ''} data-translate="pending"></option>
                    <option value="preparing" ${liveOrdersState.currentStatus === 'preparing' ? 'selected' : ''} data-translate="preparing"></option>
                    <option value="ready" ${liveOrdersState.currentStatus === 'ready' ? 'selected' : ''} data-translate="ready"></option>
                    <option value="served" ${liveOrdersState.currentStatus === 'served' ? 'selected' : ''} data-translate="served"></option>
                    <option value="cancelled" ${liveOrdersState.currentStatus === 'cancelled' ? 'selected' : ''} data-translate="cancelled"></option>
                </select>
            </div>
        </div>
        <div class="table-responsive">
            <table class="table table-striped">
                <thead><tr>
                    <th data-translate="orderID"></th><th data-translate="table"></th>
                    <th data-translate="waiter"></th><th data-translate="status"></th>
                    <th data-translate="cost"></th><th data-translate="actions"></th>
                </tr></thead>
                <tbody>${orders.map(order => `
                    <tr>
                        <td>${order.id}</td>
                        <td>${getTableName(order.table_id)}</td>
                        <td>${getWaiterName(order.waiter_id)}</td>
                        <td><span class="badge ${getStatusBadgeClass(order.status)}">${t(order.status) || order.status}</span></td>
                        <td>${order.total_cost} ${t('currency')}</td>
                        <td>
                            <button class="btn btn-sm btn-info" onclick="showOrderItemsModal(${order.id}, false)" data-translate="viewItems"></button>
                            <button class="btn btn-sm btn-danger" onclick="deleteOrder(${order.id})" data-translate="delete"></button>
                        </td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
        ${renderPagination(liveOrdersState, 'loadLiveOrders')}
    `;
    refreshTranslation();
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
    showLoadingSpinner();

    if (!archivedOrdersState.startDate || !archivedOrdersState.endDate) {
        const today = new Date().toISOString().split('T')[0];
        const monthAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
        archivedOrdersState.startDate = monthAgo;
        archivedOrdersState.endDate = today;
    }
    
    try {
        const params = new URLSearchParams({
            source: 'archive',
            start_date: archivedOrdersState.startDate,
            end_date: archivedOrdersState.endDate,
            page,
            per_page: 10
        });
        const response = await axios.get(`${ANALYTICS_API_URL}/orders`, { params });
        const { data, total_pages } = response.data;
        archivedOrdersState.totalPages = total_pages;
        renderArchivedOrders(data);
    } catch (error) {
        handleError(error, 'errorLoadingArchivedOrders');
    } finally {
        hideLoadingSpinner();
    }
}

function renderArchivedOrders(orders) {
    const content = document.getElementById('archived-orders-content');
    content.innerHTML = `
        <div class="row mb-3 align-items-end">
            <div class="col-md-4"><label for="startDate" class="form-label" data-translate="fromDate"></label><input type="date" id="startDate" class="form-control" value="${archivedOrdersState.startDate}"></div>
            <div class="col-md-4"><label for="endDate" class="form-label" data-translate="toDate"></label><input type="date" id="endDate" class="form-control" value="${archivedOrdersState.endDate}"></div>
            <div class="col-md-2"><button class="btn btn-primary w-100" onclick="filterArchivedByDate()" data-translate="search"></button></div>
        </div>
        <div class="table-responsive">
            <table class="table table-striped">
                <thead><tr>
                    <th data-translate="orderID"></th><th data-translate="table"></th>
                    <th data-translate="waiter"></th><th data-translate="status"></th>
                    <th data-translate="creationDate"></th><th data-translate="actions"></th>
                </tr></thead>
                <tbody>${orders.map(order => `
                    <tr>
                        <td>${order.id}</td>
                        <td>${order.table_number ? `${t('table')} ${order.table_number}` : t('unknown')}</td>
                        <td>${order.waiter_name || t('unknown')}</td>
                        <td><span class="badge ${getStatusBadgeClass(order.status)}">${t(order.status) || order.status}</span></td>
                        <td>${new Date(order.created_at).toLocaleString('ar-DZ')}</td>
                        <td><button class="btn btn-sm btn-info" onclick="showOrderItemsModal(${order.id}, true)" data-translate="viewItems"></button></td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
        ${renderPagination(archivedOrdersState, 'loadArchivedOrders')}
    `;
    refreshTranslation();
}

function filterArchivedByDate() {
    archivedOrdersState.startDate = document.getElementById('startDate').value;
    archivedOrdersState.endDate = document.getElementById('endDate').value;
    if (!archivedOrdersState.startDate || !archivedOrdersState.endDate) {
        showAlert('selectStartDateAndEndDate', 'warning');
        return;
    }
    loadArchivedOrders(1);
}

// ===================================================================================
// Analytics Section
// ===================================================================================
async function loadAnalytics() {
    renderAnalyticsLayout();
    showLoadingSpinner();
    
    const startDate = document.getElementById('analyticsStartDate').value;
    const endDate = document.getElementById('analyticsEndDate').value;

    try {
        const params = { start_date: startDate, end_date: endDate, source: 'archive' };
        const [revenue, topItems, peakHours] = await Promise.all([
            axios.get(`${ANALYTICS_API_URL}/revenue/summary`, { params }),
            axios.get(`${ANALYTICS_API_URL}/performance/menu-items`, { params }),
            axios.get(`${ANALYTICS_API_URL}/activity/peak-hours`, { params })
        ]);

        renderRevenueSummary(revenue.data);
        renderTopItems(topItems.data);
        renderPeakHoursChart(peakHours.data);
    } catch (error) {
        handleError(error, 'errorLoadingAnalytics');
    } finally {
        hideLoadingSpinner();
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
        <div class="row mb-3 align-items-end">
            <div class="col-md-4"><label for="analyticsStartDate" data-translate="fromDate"></label><input type="date" id="analyticsStartDate" class="form-control" value="${archivedOrdersState.startDate}"></div>
            <div class="col-md-4"><label for="analyticsEndDate" data-translate="toDate"></label><input type="date" id="analyticsEndDate" class="form-control" value="${archivedOrdersState.endDate}"></div>
            <div class="col-md-2"><button class="btn btn-primary w-100" onclick="loadAnalytics()" data-translate="updateAnalytics"></button></div>
        </div>
        <div id="revenue-summary"></div>
        <div class="row mt-4">
            <div class="col-lg-6" id="top-items"></div>
            <div class="col-lg-6"><canvas id="peakHoursChart"></canvas></div>
        </div>
    `;
    refreshTranslation();
}

function renderRevenueSummary(data) {
    document.getElementById('revenue-summary').innerHTML = `
        <h4 data-translate="revenueSummary"></h4>
        <div class="row text-center">
            <div class="col-md-4"><div class="card p-3"><h5 class="card-title">${(data.total_revenue || 0).toFixed(2)} ${t('currency')}</h5><p class="card-text" data-translate="totalRevenue"></p></div></div>
            <div class="col-md-4"><div class="card p-3"><h5 class="card-title">${data.total_orders || 0}</h5><p class="card-text" data-translate="paidOrdersCount"></p></div></div>
            <div class="col-md-4"><div class="card p-3"><h5 class="card-title">${(data.average_order_value || 0).toFixed(2)} ${t('currency')}</h5><p class="card-text" data-translate="avgOrderValue"></p></div></div>
        </div>
    `;
    refreshTranslation();
}

function renderTopItems(items) {
    document.getElementById('top-items').innerHTML = `
        <h4 data-translate="topSellingItems"></h4>
        <ul class="list-group">
            ${items.map(item => `<li class="list-group-item d-flex justify-content-between align-items-center">${item.menu_item_name} <span class="badge bg-primary rounded-pill">${item.total_quantity_sold}</span></li>`).join('')}
        </ul>
    `;
    refreshTranslation();
}

function renderPeakHoursChart(data) {
    const ctx = document.getElementById('peakHoursChart').getContext('2d');
    if (chartInstances.peakHours) chartInstances.peakHours.destroy();
    const sortedData = data.sort((a, b) => a.hour_of_day - b.hour_of_day);
    chartInstances.peakHours = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sortedData.map(d => `${d.hour_of_day}:00`),
            datasets: [{ label: t('ordersCount'), data: sortedData.map(d => d.order_count), backgroundColor: 'rgba(54, 162, 235, 0.6)' }]
        },
        options: { responsive: true, plugins: { title: { display: true, text: t('peakHours') } } }
    });
}

// ===================================================================================
// Modals and Common Functions
// ===================================================================================
async function showOrderItemsModal(orderId, isArchived) {
    showLoadingSpinner();
    try {
        const url = isArchived ? `${ANALYTICS_API_URL}/orders/${orderId}?source=archive` : `${ORDERS_API_URL}/${orderId}`;
        const response = await axios.get(url);
        const order = isArchived ? response.data : response.data.order;

        const totalCost = (order.items || []).reduce((sum, item) => sum + (item.menu_item_price * item.quantity), 0).toFixed(2);
        
        document.getElementById('orderItemsModalLabel').textContent = `${t('orderItemsFor')} #${orderId}`;
        document.getElementById('orderItemsContent').innerHTML = `
            <table class="table">
                <thead><tr>
                    <th data-translate="item"></th><th data-translate="quantity"></th>
                    <th data-translate="price"></th><th data-translate="total"></th>
                    <th data-translate="notes"></th>
                </tr></thead>
                <tbody>${(order.items || []).map(item => `
                    <tr>
                        <td>${item.menu_item_name}</td><td>${item.quantity}</td>
                        <td>${item.menu_item_price.toFixed(2)} ${t('currency')}</td>
                        <td>${(item.quantity * item.menu_item_price).toFixed(2)} ${t('currency')}</td>
                        <td>${item.note || '-'}</td>
                    </tr>`).join('')}
                </tbody>
            </table>
            <h5 class="text-end mt-3">${t('totalCost')}: ${totalCost} ${t('currency')}</h5>
        `;
        refreshTranslation();
        new bootstrap.Modal(document.getElementById('orderItemsModal')).show();
    } catch (error) {
        handleError(error, `${t('errorFetchingOrderItems')} #${orderId}`);
    } finally {
        hideLoadingSpinner();
    }
}

// Include other functions like showAddOrderModal, addOrder, updateOrderStatus, deleteOrder here.

// ===================================================================================
// Utility Functions
// ===================================================================================
/**
 * [New Helper Function]
 * This function calls the main updateUI function from main.js.
 * It ensures we always have the correct language context.
 */
function refreshTranslation() {
    const lang = localStorage.getItem('lang') || 'ar';
    // This assumes updateUI(lang) exists in your main.js file
    if (typeof updateUI === 'function') {
        updateUI(lang);
    }
}

function renderPagination(state, funcName) {
    if (state.totalPages <= 1) return '';
    return `
        <nav class="mt-3"><ul class="pagination justify-content-center">
            <li class="page-item ${state.currentPage === 1 ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="${funcName}(${state.currentPage - 1})"><span data-translate="previous"></span></a>
            </li>
            <li class="page-item disabled"><span class="page-link">${t('page')} ${state.currentPage} ${t('of')} ${state.totalPages}</span></li>
            <li class="page-item ${state.currentPage === state.totalPages ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="${funcName}(${state.currentPage + 1})"><span data-translate="next"></span></a>
            </li>
        </ul></nav>
    `;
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
    const map = { pending: 'bg-warning', preparing: 'bg-info', ready: 'bg-primary', served: 'bg-success', cancelled: 'bg-danger' };
    return map[status] || 'bg-secondary';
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