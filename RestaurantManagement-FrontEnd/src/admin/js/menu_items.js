// ===================================================================================
// API Endpoints & Global State
// ===================================================================================
const API_BASE_URL = `http://${BASE_URL}/api`;
const MENU_ITEMS_API_URL = `${API_BASE_URL}/menu_items`;
const CATEGORIES_API_URL = `${API_BASE_URL}/categories`;
const ANALYTICS_API_URL = `${API_BASE_URL}/analytics`;
let categories = [];
let statsState = { startDate: '', endDate: '' };
let performanceChart = null;

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    showLoadingSpinner();
    try {
        const categoriesResponse = await axios.get(CATEGORIES_API_URL);
        categories = categoriesResponse.data.categories;
        await loadMenuItems();
        setupEventListeners();
    } catch (error) {
        handleError(error, 'errorFetchingItems');
    } finally {
        hideLoadingSpinner();
    }
});

function setupEventListeners() {
    document.getElementById('stats-tab').addEventListener('shown.bs.tab', loadItemStats);
}

// ===================================================================================
// Menu Items List Section
// ===================================================================================
async function loadMenuItems(categoryId = null) {
    showLoadingSpinner();
    try {
        const url = categoryId ? `${MENU_ITEMS_API_URL}?category_id=${categoryId}` : MENU_ITEMS_API_URL;
        const response = await axios.get(url);
        const { menu_items, total } = response.data;

        const content = document.getElementById('section-content');
        content.innerHTML = `
            <div class="d-flex justify-content-between mb-3">
                <button class="btn btn-primary" onclick="showAddMenuItemModal()" data-translate="addItem"></button>
            </div>
            <div class="mb-3">
                <label for="categoryFilter" class="form-label" data-translate="filterByCategory"></label>
                <select class="form-select" id="categoryFilter" onchange="filterByCategory(this.value)">
                    <option value="" data-translate="allCategories"></option>
                    ${categories.map(cat => `<option value="${cat.id}" ${categoryId == cat.id ? 'selected' : ''}>${cat.name}</option>`).join('')}
                </select>
            </div>
            <div class="table-responsive">
                <table class="table table-striped">
                    <thead><tr>
                        <th data-translate="itemID"></th><th data-translate="itemName"></th>
                        <th data-translate="category"></th><th data-translate="price"></th>
                        <th data-translate="description"></th><th data-translate="available"></th>
                        <th data-translate="image"></th><th data-translate="actions"></th>
                    </tr></thead>
                    <tbody>${menu_items.map(item => `
                        <tr>
                            <td>${item.id}</td><td>${item.name}</td>
                            <td>${categories.find(c => c.id === item.category_id)?.name || ''}</td>
                            <td>${item.price} ${t('currency')}</td>
                            <td>${item.description || '-'}</td>
                            <td>
                                <div class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" role="switch" ${item.available ? 'checked' : ''} onchange="setAvailability(${item.id}, this.checked)">
                                </div>
                            </td>
                            <td><img src="${item.image_url ? `http://${BASE_URL}${item.image_url}` : 'https://via.placeholder.com/50'}" width="50" alt="${item.name}" class="img-thumbnail"></td>
                            <td>
                                <button class="btn btn-sm btn-warning" onclick='showEditMenuItemModal(${JSON.stringify(item)})' data-translate="edit"></button>
                                <button class="btn btn-sm btn-danger" onclick="deleteMenuItem(${item.id})" data-translate="delete"></button>
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
            <p><span data-translate="totalItems"></span>: ${total}</p>
        `;
        refreshTranslation();
    } catch (error) {
        handleError(error, 'errorFetchingItems');
    } finally {
        hideLoadingSpinner();
    }
}

function filterByCategory(categoryId) {
    loadMenuItems(categoryId || null);
}

function showAddMenuItemModal() {
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <div class="mb-3"><label for="itemName" class="form-label" data-translate="itemName"></label><input type="text" class="form-control" id="itemName" required></div>
        <div class="mb-3"><label for="categoryId" class="form-label" data-translate="category"></label><select class="form-select" id="categoryId" required><option value="" data-translate="chooseCategory"></option>${categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
        <div class="mb-3"><label for="itemPrice" class="form-label" data-translate="price"></label><input type="number" class="form-control" id="itemPrice" step="0.01" min="0" required></div>
        <div class="mb-3"><label for="itemDescription" class="form-label" data-translate="description"></label><textarea class="form-control" id="itemDescription"></textarea></div>
        <div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="itemAvailable" checked><label class="form-check-label" for="itemAvailable" data-translate="available"></label></div>
        <div class="mb-3"><label for="itemImage" class="form-label" data-translate="itemImage"></label><input type="file" class="form-control" id="itemImage" accept="image/*"></div>
    `;
    document.getElementById('resourceModalLabel').textContent = t('addItem');
    form.onsubmit = e => { e.preventDefault(); addMenuItem(); };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditMenuItemModal(item) {
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <input type="hidden" id="itemId" value="${item.id}">
        <div class="mb-3"><label for="itemName" class="form-label" data-translate="itemName"></label><input type="text" class="form-control" id="itemName" value="${item.name}" required></div>
        <div class="mb-3"><label for="categoryId" class="form-label" data-translate="category"></label><select class="form-select" id="categoryId" required>${categories.map(c => `<option value="${c.id}" ${c.id === item.category_id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
        <div class="mb-3"><label for="itemPrice" class="form-label" data-translate="price"></label><input type="number" class="form-control" id="itemPrice" value="${item.price}" step="0.01" min="0" required></div>
        <div class="mb-3"><label for="itemDescription" class="form-label" data-translate="description"></label><textarea class="form-control" id="itemDescription">${item.description || ''}</textarea></div>
        <div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="itemAvailable" ${item.available ? 'checked' : ''}><label class="form-check-label" for="itemAvailable" data-translate="available"></label></div>
        <div class="mb-3"><label for="itemImage" class="form-label" data-translate="itemImage"></label><input type="file" class="form-control" id="itemImage" accept="image/*"></div>
        ${item.image_url ? `<img src="http://${BASE_URL}${item.image_url}" width="100" class="img-thumbnail">` : ''}
    `;
    document.getElementById('resourceModalLabel').textContent = t('editItem');
    form.onsubmit = e => { e.preventDefault(); updateMenuItem(item.id); };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addMenuItem() {
    const formData = new FormData();
    formData.append('name', document.getElementById('itemName').value);
    formData.append('category_id', document.getElementById('categoryId').value);
    formData.append('price', document.getElementById('itemPrice').value);
    formData.append('description', document.getElementById('itemDescription').value);
    formData.append('available', document.getElementById('itemAvailable').checked ? 1 : 0);
    if (document.getElementById('itemImage').files[0]) {
        formData.append('image', document.getElementById('itemImage').files[0]);
    }
    
    if (!formData.get('name') || !formData.get('category_id') || !formData.get('price')) {
        return showAlert('formValidation', 'warning');
    }
    
    await performCUD(axios.post(MENU_ITEMS_API_URL, formData, { headers: { 'Content-Type': 'multipart/form-data' } }), 'errorAddingItem');
}

async function updateMenuItem(id) {
    const formData = new FormData();
    formData.append('name', document.getElementById('itemName').value);
    formData.append('category_id', document.getElementById('categoryId').value);
    formData.append('price', document.getElementById('itemPrice').value);
    formData.append('description', document.getElementById('itemDescription').value);
    formData.append('available', document.getElementById('itemAvailable').checked ? 1 : 0);
    if (document.getElementById('itemImage').files[0]) {
        formData.append('image', document.getElementById('itemImage').files[0]);
    }

    if (!formData.get('name') || !formData.get('category_id') || !formData.get('price')) {
        return showAlert('formValidation', 'warning');
    }
    
    await performCUD(axios.put(`${MENU_ITEMS_API_URL}/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }), 'errorUpdatingItem');
}

async function deleteMenuItem(id) {
    if (!confirm(t('confirmDeleteItem'))) return;
    await performCUD(axios.delete(`${MENU_ITEMS_API_URL}/${id}`), 'errorDeletingItem');
}

async function setAvailability(id, isAvailable) {
    showLoadingSpinner();
    try {
        await axios.put(`${MENU_ITEMS_API_URL}/${id}/availability`, { available: isAvailable ? 1 : 0 });
    } catch (error) {
        handleError(error, 'errorUpdatingAvailability');
    } finally {
        hideLoadingSpinner();
    }
}

async function performCUD(axiosPromise, errorKey) {
    showLoadingSpinner();
    try {
        const response = await axiosPromise;
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal'))?.hide();
        await loadMenuItems();
    } catch (error) {
        handleError(error, errorKey);
    } finally {
        hideLoadingSpinner();
    }
}

// ===================================================================================
// Item Statistics Section
// ===================================================================================
async function loadItemStats() {
    renderStatsLayout();
    showLoadingSpinner();

    const startDate = document.getElementById('statsStartDate').value;
    const endDate = document.getElementById('statsEndDate').value;

    try {
        const params = { start_date: startDate, end_date: endDate, source: 'archive', limit: 10 };
        const response = await axios.get(`${ANALYTICS_API_URL}/performance/menu-items`, { params });
        
        renderItemStatsTable(response.data);
        renderTopItemsChart(response.data);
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
    document.getElementById('stats-content').innerHTML = `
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
    loadItemStats();
}

function renderItemStatsTable(data) {
    document.getElementById('stats-table-container').innerHTML = `
        <table class="table table-striped">
            <thead><tr>
                <th data-translate="itemName"></th><th data-translate="totalQuantitySold"></th><th data-translate="totalRevenue"></th>
            </tr></thead>
            <tbody>
                ${data.map(item => `
                    <tr>
                        <td>${item.menu_item_name}</td>
                        <td>${item.total_quantity_sold}</td>
                        <td>${(item.total_revenue || 0).toFixed(2)} ${t('currency')}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    refreshTranslation();
}

function renderTopItemsChart(data) {
    const ctx = document.getElementById('performanceChart').getContext('2d');
    if (performanceChart) performanceChart.destroy();
    
    performanceChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.menu_item_name),
            datasets: [{
                label: t('totalRevenue'),
                data: data.map(item => item.total_revenue),
                backgroundColor: 'rgba(255, 99, 132, 0.6)'
            }]
        },
        options: {
            responsive: true,
            plugins: { title: { display: true, text: t('topSellingItemsChartTitle') } }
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