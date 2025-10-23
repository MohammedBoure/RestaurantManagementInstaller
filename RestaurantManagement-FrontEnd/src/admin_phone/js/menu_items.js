// ===================================================================================
// API Endpoints & Global State
// ===================================================================================
let categories = [];
let statsState = { startDate: '', endDate: '' };
let performanceChart = null;

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    showLoading(true);
    try {
        const categoriesResponse = await axios.get(`${API_BASE}/categories`);
        categories = categoriesResponse.data.categories;
        await loadMenuItems();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorFetchingItems');
    } finally {
        showLoading(false);
    }
});

function setupEventListeners() {
    document.getElementById('stats-tab')?.addEventListener('shown.bs.tab', loadItemStats);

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
// Menu Items List Section
// ===================================================================================
async function loadMenuItems(categoryId = null) {
    showLoading(true);
    try {
        const url = categoryId ? `${API_BASE}/menu_items?category_id=${categoryId}` : `${API_BASE}/menu_items`; // [cite: 17]
        const response = await axios.get(url);
        const { menu_items, total } = response.data; // [cite: 18]

        document.getElementById('list-content').innerHTML = `
            <div class="settings-card">
                <div class="form-group-custom mb-4">
                    <label for="categoryFilter">${t('filterByCategory')}</label>
                    <select id="categoryFilter" onchange="filterByCategory(this.value)">
                        <option value="">${t('allCategories')}</option>
                        ${categories.map(cat => `<option value="${cat.id}" ${categoryId == cat.id ? 'selected' : ''}>${cat.name}</option>`).join('')}
                    </select>
                </div>
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead><tr>
                            <th>${t('itemID')}</th><th>${t('image')}</th><th>${t('itemName')}</th><th>${t('category')}</th><th>${t('price')}</th>
                            <th>${t('available')}</th><th>${t('actions')}</th>
                        </tr></thead>
                        <tbody>${menu_items.map(item => `
                            <tr>
                                <td>${item.id}</td>
                                <td><img src="${item.image_url ? `http://${BASE_URL}${item.image_url}` : 'https://via.placeholder.com/50'}" width="50" alt="${item.name}" class="table-image"></td>
                                <td>${item.name}</td>
                                <td>${categories.find(c => c.id === item.category_id)?.name || ''}</td>
                                <td>${Number(item.price).toFixed(2)} ${t('currency')}</td>
                                <td>
                                    <div class="form-check form-switch d-flex justify-content-center">
                                        <input class="form-check-input" type="checkbox" role="switch" ${item.available ? 'checked' : ''} onchange="setAvailability(${item.id}, this.checked)">
                                    </div>
                                </td>
                                <td>
                                    <div class="btn-group" role="group">
                                        <button class="btn-touch btn-sm" onclick='showEditMenuItemModal(${JSON.stringify(item)})'><i class="bi bi-pencil"></i></button>
                                        <button class="btn-touch btn-sm btn-danger-custom" onclick="deleteMenuItem(${item.id})"><i class="bi bi-trash"></i></button>
                                    </div>
                                </td>
                            </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
                <p class="mt-3 text-muted">${t('totalItems')}: ${total}</p>
            </div>
        `;
    } catch (error) {
        handleError(error, 'errorFetchingItems');
    } finally {
        showLoading(false);
    }
}

function filterByCategory(categoryId) {
    loadMenuItems(categoryId || null);
}

// ===================================================================================
// MODALS & CUD (Create, Update, Delete) Operations
// ===================================================================================
// in admin_phone/js/menu_items.js

function showAddMenuItemModal() {
    document.getElementById('resourceModalLabel').textContent = t('addItem');
    document.getElementById('resourceForm').innerHTML = `
        <div class="form-group-custom"><label for="itemName">${t('itemName')}</label><input type="text" id="itemName" required></div>
        <div class="form-group-custom"><label for="categoryId">${t('category')}</label><select id="categoryId" required><option value="">${t('chooseCategory')}</option>${categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
        <div class="form-group-custom"><label for="itemPrice">${t('price')}</label><input type="number" id="itemPrice" step="0.01" min="0" required></div>
        <div class="form-group-custom"><label for="itemDescription">${t('description')}</label><textarea id="itemDescription" rows="3"></textarea></div>
        <div class="form-group-custom"><label for="itemImage">${t('itemImage')}</label><input type="file" id="itemImage" accept="image/*"></div>
        
        <div class="form-group-custom">
            <div class="switches-container">
                <div class="form-check form-switch">
                    <input class="form-check-input" type="checkbox" id="itemAvailable" checked>
                    <label class="form-check-label" for="itemAvailable">${t('available')}</label>
                </div>
                <div class="form-check form-switch">
                    <input class="form-check-input" type="checkbox" id="isReadyOnReceipt">
                    <label class="form-check-label" for="isReadyOnReceipt">${t('isReadyOnReceipt')}</label>
                </div>
            </div>
        </div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); saveMenuItem(null); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}


function showEditMenuItemModal(item) {
    document.getElementById('resourceModalLabel').textContent = t('editItem');
    document.getElementById('resourceForm').innerHTML = `
        <div class="form-group-custom"><label for="itemName">${t('itemName')}</label><input type="text" id="itemName" value="${item.name}" required></div>
        <div class="form-group-custom"><label for="categoryId">${t('category')}</label><select id="categoryId" required>${categories.map(c => `<option value="${c.id}" ${c.id === item.category_id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
        <div class="form-group-custom"><label for="itemPrice">${t('price')}</label><input type="number" id="itemPrice" value="${item.price}" step="0.01" min="0" required></div>
        <div class="form-group-custom"><label for="itemDescription">${t('description')}</label><textarea id="itemDescription" rows="3">${item.description || ''}</textarea></div>
        <div class="form-group-custom"><label for="itemImage">${t('itemImage')}</label><input type="file" id="itemImage" accept="image/*"></div>
        
        ${item.image_url ? `
            <div class="form-group-custom text-center">
                <img src="http://${BASE_URL}${item.image_url}" alt="Item Preview" class="modal-preview-image">
            </div>
        ` : ''}
        
        <div class="form-group-custom">
            <div class="switches-container">
                <div class="form-check form-switch">
                    <input class="form-check-input" type="checkbox" id="itemAvailable" ${item.available ? 'checked' : ''}>
                    <label class="form-check-label" for="itemAvailable">${t('available')}</label>
                </div>
                <div class="form-check form-switch">
                    <input class="form-check-input" type="checkbox" id="isReadyOnReceipt" ${item.is_ready_on_receipt ? 'checked' : ''}>
                    <label class="form-check-label" for="isReadyOnReceipt">${t('isReadyOnReceipt')}</label>
                </div>
            </div>
        </div>
    `;
    document.getElementById('resourceForm').onsubmit = e => { e.preventDefault(); saveMenuItem(item.id); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function saveMenuItem(id) {
    const formData = new FormData();
    formData.append('name', document.getElementById('itemName').value); // [cite: 2, 11]
    formData.append('category_id', document.getElementById('categoryId').value); // [cite: 3, 12]
    formData.append('price', document.getElementById('itemPrice').value);
    formData.append('description', document.getElementById('itemDescription').value); // [cite: 4, 13]
    formData.append('available', document.getElementById('itemAvailable').checked ? 1 : 0); // [cite: 5]
    formData.append('is_ready_on_receipt', document.getElementById('isReadyOnReceipt').checked ? 1 : 0); // [cite: 6]
    
    const imageFile = document.getElementById('itemImage').files[0];
    if (imageFile) {
        formData.append('image', imageFile); // [cite: 7]
    }

    if (!formData.get('name') || !formData.get('category_id') || !formData.get('price')) {
        return showAlert('formValidation', 'warning');
    }

    let requestPromise;
    let errorKey;

    if (id) {
        errorKey = 'errorUpdatingItem';
        requestPromise = axios.put(`${API_BASE}/menu_items/${id}`, formData, { 
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    } else {
        errorKey = 'errorAddingItem';
        requestPromise = axios.post(`${API_BASE}/menu_items`, formData, { 
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    }

    await performCUD(requestPromise, errorKey);
}


async function deleteMenuItem(id) {
    if (!confirm(t('confirmDeleteItem'))) return;
    await performCUD(axios.delete(`${API_BASE}/menu_items/${id}`), 'errorDeletingItem');
}

async function setAvailability(id, isAvailable) { // [cite: 15]
    showLoading(true);
    try {
        await axios.put(`${API_BASE}/menu_items/${id}/availability`, { available: isAvailable });
    } catch (error) {
        handleError(error, 'errorUpdatingAvailability');
    } finally {
        showLoading(false);
    }
}

async function performCUD(axiosPromise, errorKey) {
    showLoading(true);
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success'); // [cite: 14, 20]
        bootstrap.Modal.getInstance(document.getElementById('resourceModal'))?.hide();
        await loadMenuItems();
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        showLoading(false);
    }
}

// ===================================================================================
// Item Statistics Section
// ===================================================================================
async function loadItemStats() {
    renderStatsLayout();
    showLoading(true);
    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;
    try {
        const params = { start_date: startDate, end_date: endDate, source: 'archive', limit: 10 };
        const response = await axios.get(`${API_BASE}/analytics/performance/menu-items`, { params });
        renderItemStatsTable(response.data);
        renderTopItemsChart(response.data);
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
    loadItemStats();
}

function renderItemStatsTable(data) {
    document.getElementById('stats-table-container').innerHTML = `
        <table class="table table-hover">
            <thead><tr><th>${t('itemName')}</th><th>${t('totalQuantitySold')}</th><th>${t('totalRevenue')}</th></tr></thead>
            <tbody>${data.map(item => `<tr><td>${item.menu_item_name}</td><td>${item.total_quantity_sold}</td><td>${(item.total_revenue || 0).toFixed(2)}</td></tr>`).join('')}</tbody>
        </table>
    `;
}

function renderTopItemsChart(data) {
    const ctx = document.getElementById('performanceChart').getContext('2d');
    if (performanceChart) performanceChart.destroy();
    performanceChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.menu_item_name),
            datasets: [{ label: t('totalRevenue'), data: data.map(item => item.total_revenue), backgroundColor: 'var(--primary-light)' }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { title: { display: true, text: t('topSellingItemsChartTitle') }, legend: { display: false } } }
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
function logout() { if (confirm(t('confirmLogout'))) { localStorage.removeItem('device_role'); window.location.href = '/index.html'; } }