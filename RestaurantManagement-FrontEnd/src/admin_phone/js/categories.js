// ===================================================================================
// Global State & API Config
// ===================================================================================
let statsState = { startDate: '', endDate: '' };

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    showLoading(true);
    try {
        await loadCategories();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorLoadingCategories');
    } finally {
        showLoading(false);
    }
});

function setupEventListeners() {
    document.getElementById('stats-tab')?.addEventListener('shown.bs.tab', () => {
        renderStatsLayout();
        loadCategoryStats();
    });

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
// Categories List Section
// ===================================================================================
async function loadCategories() {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/categories`);
        const { categories, total } = response.data;
        document.getElementById('list-content').innerHTML = `
            <div class="settings-card">
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead><tr>
                            <th>${t('categoryID')}</th><th>${t('categoryName')}</th><th>${t('actions')}</th>
                        </tr></thead>
                        <tbody>
                            ${categories.map(category => `
                                <tr>
                                    <td>${category.id}</td><td>${category.name}</td>
                                    <td>
                                        <div class="btn-group" role="group">
                                            <button class="btn-touch btn-sm" onclick="showEditCategoryModal(${category.id}, '${category.name.replace(/'/g, "\\'")}')"><i class="bi bi-pencil"></i></button>
                                            <button class="btn-touch btn-sm btn-danger-custom" onclick="deleteCategory(${category.id})"><i class="bi bi-trash"></i></button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('') || `<tr><td colspan="3" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
                        </tbody>
                    </table>
                </div>
                <p class="mt-3 text-muted">${t('totalCategories')}: ${total}</p>
            </div>
        `;
    } catch (error) {
        handleError(error, 'errorFetchingCategories');
    } finally {
        showLoading(false);
    }
}

function showAddCategoryModal() {
    document.getElementById('resourceModalLabel').textContent = t('addCategory');
    document.querySelector('#resourceModal .modal-body').innerHTML = `
        <div class="form-group-custom">
            <label for="categoryName">${t('categoryName')}</label>
            <input type="text" id="categoryName" required>
        </div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); addCategory(); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditCategoryModal(id, name) {
    document.getElementById('resourceModalLabel').textContent = t('editCategory');
    document.querySelector('#resourceModal .modal-body').innerHTML = `
        <div class="form-group-custom">
            <label for="categoryName">${t('categoryName')}</label>
            <input type="text" id="categoryName" value="${name}" required>
        </div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); updateCategory(id); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addCategory() {
    const name = document.getElementById('categoryName').value.trim();
    if (!name) return showAlert('invalidCategoryName', 'warning');
    await performCUD(axios.post(`${API_BASE}/categories`, { name }), 'errorAddingCategory');
}

async function updateCategory(id) {
    const name = document.getElementById('categoryName').value.trim();
    if (!name) return showAlert('invalidCategoryName', 'warning');
    await performCUD(axios.put(`${API_BASE}/categories/${id}`, { name }), 'errorUpdatingCategory');
}

async function deleteCategory(id) {
    if (!confirm(t('confirmDeleteCategory'))) return;
    await performCUD(axios.delete(`${API_BASE}/categories/${id}`), 'errorDeletingCategory');
}

async function performCUD(axiosPromise, errorKey) {
    showLoading(true);
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal'))?.hide();
        await loadCategories();
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        showLoading(false);
    }
}

// ===================================================================================
// Category Statistics Section
// ===================================================================================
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
                <div class="col-md-2"><button class="btn-touch btn-primary-custom w-100" onclick="loadCategoryStats()"><i class="bi bi-arrow-clockwise"></i></button></div>
            </div>
        </div>
        <div class="row g-4">
            <div class="col-lg-6">
                <div class="settings-card h-100">
                    <div class="card-header-custom"><h2>${t('topItemsByOrders')}</h2></div>
                    <div class="table-responsive"><table class="table table-hover"><thead><tr><th>${t('itemName')}</th><th>${t('orderCount')}</th></tr></thead><tbody id="top-items-orders"></tbody></table></div>
                </div>
            </div>
            <div class="col-lg-6">
                <div class="settings-card h-100">
                    <div class="card-header-custom"><h2>${t('topItemsByRevenue')}</h2></div>
                    <div class="table-responsive"><table class="table table-hover"><thead><tr><th>${t('itemName')}</th><th>${t('totalRevenue')}</th></tr></thead><tbody id="top-items-revenue"></tbody></table></div>
                </div>
            </div>
        </div>
    `;
}

async function loadCategoryStats() {
    showLoading(true);
    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;
    if (!startDate || !endDate) {
        showAlert('missingDateRange', 'warning');
        hideLoadingSpinner();
        return;
    }
    try {
        const params = { start_date: startDate, end_date: endDate };
        const [ordersRes, revenueRes] = await Promise.all([
            axios.get(`${API_BASE}/categories/top-items/orders`, { params }),
            axios.get(`${API_BASE}/categories/top-items/revenue`, { params })
        ]);
        renderTopItemsByOrders(ordersRes.data);
        renderTopItemsByRevenue(revenueRes.data);
    } catch (error) {
        handleError(error, 'errorLoadingStats');
    } finally {
        showLoading(false);
    }
}

function renderTopItemsByOrders(data) {
    document.getElementById('top-items-orders').innerHTML = data.items.map(item => `<tr><td>${item.name}</td><td>${item.order_count}</td></tr>`).join('');
}

function renderTopItemsByRevenue(data) {
    document.getElementById('top-items-revenue').innerHTML = data.items.map(item => `<tr><td>${item.name}</td><td>${(Number(item.total_revenue) || 0).toFixed(2)} ${t('currency')}</td></tr>`).join('');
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