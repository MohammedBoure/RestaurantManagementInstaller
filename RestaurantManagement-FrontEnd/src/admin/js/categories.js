const API_BASE_URL = `http://${BASE_URL}/api/categories`;
let statsState = { startDate: '', endDate: '' };

function safeTranslate(key, fallback) {
    return typeof t === 'function' ? t(key) || fallback : fallback;
}

async function loadSection(section) {
    console.log('loadSection called with section:', section);
    showLoadingSpinner();
    try {
        if (section === 'categories') {
            await loadCategories();
        }
    } catch (error) {
        console.error('Error in loadSection:', error);
        showAlert('errorLoadingData', 'danger');
    } finally {
        hideLoadingSpinner();
    }
}

async function loadCategories() {
    console.log('loadCategories called, fetching from:', API_BASE_URL);
    try {
        const response = await axios.get(API_BASE_URL);
        console.log('Categories fetched:', response.data);
        const { categories, total } = response.data;
        const content = document.getElementById('section-content');
        content.innerHTML = `
            <div class="d-flex justify-content-between mb-3">
                <button class="btn btn-primary" onclick="showAddCategoryModal()" data-translate="addCategory"></button>
            </div>
            <table class="table table-striped">
                <thead>
                    <tr>
                        <th data-translate="categoryID"></th>
                        <th data-translate="categoryName"></th>
                        <th data-translate="actions"></th>
                    </tr>
                </thead>
                <tbody>
                    ${categories.map(category => `
                        <tr>
                            <td>${category.id}</td>
                            <td>${category.name}</td>
                            <td>
                                <button class="btn btn-sm btn-warning" onclick="showEditCategoryModal(${category.id}, '${category.name.replace(/'/g, "\\'")}')" data-translate="edit"></button>
                                <button class="btn btn-sm btn-danger" onclick="deleteCategory(${category.id})" data-translate="delete"></button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <p><span data-translate="totalCategories"></span>: ${total}</p>
        `;
        refreshTranslation();
    } catch (error) {
        console.error('Error in loadCategories:', error.response || error);
        showAlert(error.response?.data?.error || 'errorFetchingCategories', 'danger');
    }
}

function renderStatsLayout() {
    const today = new Date().toISOString().split('T')[0];
    const monthAgo = new Date();
    monthAgo.setMonth(monthAgo.getMonth() - 1);
    const defaultStartDate = monthAgo.toISOString().split('T')[0];
    
    statsState.startDate = defaultStartDate;
    statsState.endDate = today;
    
    const statsContent = document.getElementById('stats-content');
    statsContent.innerHTML = `
        <div class="row mb-3">
            <div class="col-md-4">
                <label for="statsStartDate" class="form-label" data-translate="fromDate"></label>
                <input type="date" class="form-control" id="statsStartDate" value="${defaultStartDate}">
            </div>
            <div class="col-md-4">
                <label for="statsEndDate" class="form-label" data-translate="toDate"></label>
                <input type="date" class="form-control" id="statsEndDate" value="${today}">
            </div>
            <div class="col-md-4 align-self-end">
                <button class="btn btn-primary w-100" onclick="loadCategoryStats()" data-translate="updateStats"></button>
            </div>
        </div>
        <div class="row">
            <div class="col-md-6">
                <h4 data-translate="topItemsByOrders"></h4>
                <table class="table table-striped">
                    <thead>
                        <tr>
                            <th data-translate="itemID"></th>
                            <th data-translate="itemName"></th>
                            <th data-translate="orderCount"></th>
                        </tr>
                    </thead>
                    <tbody id="top-items-orders"></tbody>
                </table>
            </div>
            <div class="col-md-6">
                <h4 data-translate="topItemsByRevenue"></h4>
                <table class="table table-striped">
                    <thead>
                        <tr>
                            <th data-translate="itemID"></th>
                            <th data-translate="itemName"></th>
                            <th data-translate="totalRevenue"></th>
                        </tr>
                    </thead>
                    <tbody id="top-items-revenue"></tbody>
                </table>
            </div>
        </div>
    `;
    refreshTranslation();
}

async function loadCategoryStats() {
    showLoadingSpinner();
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
            axios.get(`${API_BASE_URL}/top-items/orders`, { params }),
            axios.get(`${API_BASE_URL}/top-items/revenue`, { params })
        ]);

        renderTopItemsByOrders(ordersRes.data);
        renderTopItemsByRevenue(revenueRes.data);
    } catch (error) {
        console.error('Error in loadCategoryStats:', error.response || error);
        showAlert(error.response?.data?.error || 'errorLoadingStats', 'danger');
    } finally {
        hideLoadingSpinner();
    }
}

function renderTopItemsByOrders(data) {
    const tbody = document.getElementById('top-items-orders');
    tbody.innerHTML = data.items.map(item => `
        <tr>
            <td>${item.id}</td>
            <td>${item.name}</td>
            <td>${item.order_count}</td>
        </tr>
    `).join('');
}

function renderTopItemsByRevenue(data) {
    const tbody = document.getElementById('top-items-revenue');
    tbody.innerHTML = data.items.map(item => {
        const revenue = Number(item.total_revenue) || 0;
        return `
            <tr>
                <td>${item.id}</td>
                <td>${item.name}</td>
                <td>${revenue.toFixed(2)} <span data-translate="currency"></span></td>
            </tr>
        `;
    }).join('');
}


function showAddCategoryModal() {
    console.log('showAddCategoryModal called');
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <div class="mb-3">
            <label for="categoryName" class="form-label" data-translate="categoryName"></label>
            <input type="text" class="form-control" id="categoryName" required>
        </div>
    `;
    document.getElementById('resourceModalLabel').textContent = safeTranslate('addCategory', 'Add Category');
    form.onsubmit = async (e) => {
        e.preventDefault();
        await addCategory();
    };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function showEditCategoryModal(id, name) {
    console.log('showEditCategoryModal called with id:', id, 'name:', name);
    const form = document.getElementById('resourceForm');
    form.innerHTML = `
        <input type="hidden" id="categoryId" value="${id}">
        <div class="mb-3">
            <label for="categoryName" class="form-label" data-translate="categoryName"></label>
            <input type="text" class="form-control" id="categoryName" value="${name}" required>
        </div>
    `;
    document.getElementById('resourceModalLabel').textContent = safeTranslate('editCategory', 'Edit Category');
    form.onsubmit = async (e) => {
        e.preventDefault();
        await updateCategory(id);
    };
    refreshTranslation();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addCategory() {
    const name = document.getElementById('categoryName').value.trim();
    console.log('addCategory called with name:', name);
    if (!name) {
        showAlert('invalidCategoryName', 'warning');
        return;
    }
    showLoadingSpinner();
    try {
        const response = await axios.post(API_BASE_URL, { name });
        console.log('Category added:', response.data);
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        await loadCategories();
    } catch (error) {
        console.error('Error in addCategory:', error.response || error);
        showAlert(error.response?.data?.error || 'errorAddingCategory', 'danger');
    } finally {
        hideLoadingSpinner();
    }
}

async function updateCategory(id) {
    const name = document.getElementById('categoryName').value.trim();
    console.log('updateCategory called with id:', id, 'name:', name);
    if (!name) {
        showAlert('invalidCategoryName', 'warning');
        return;
    }
    showLoadingSpinner();
    try {
        const response = await axios.put(`${API_BASE_URL}/${id}`, { name });
        console.log('Category updated:', response.data);
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        await loadCategories();
    } catch (error) {
        console.error('Error in updateCategory:', error.response || error);
        showAlert(error.response?.data?.error || 'errorUpdatingCategory', 'danger');
    } finally {
        hideLoadingSpinner();
    }
}

async function deleteCategory(id) {
    console.log('deleteCategory called with id:', id);
    if (!confirm(safeTranslate('confirmDeleteCategory', 'Are you sure you want to delete this category?'))) return;
    showLoadingSpinner();
    try {
        const response = await axios.delete(`${API_BASE_URL}/${id}`);
        console.log('Category deleted:', response.data);
        showAlert(response.data.message, 'success');
        await loadCategories();
    } catch (error) {
        console.error('Error in deleteCategory:', error.response || error);
        showAlert(error.response?.data?.error || 'errorDeletingCategory', 'danger');
    } finally {
        hideLoadingSpinner();
    }
}

function switchToWaiterMode() {
    console.log('switchToWaiterMode called');
    window.location.href = '../index.html';
}

function showLoadingSpinner() {
    console.log('showLoadingSpinner called');
    document.getElementById('loading-spinner').style.display = 'block';
}

function hideLoadingSpinner() {
    console.log('hideLoadingSpinner called');
    document.getElementById('loading-spinner').style.display = 'none';
}

function showAlert(messageKey, type = 'danger') {
    console.log('showAlert called with messageKey:', messageKey, 'type:', type);
    const alertContainer = document.getElementById('alert-container');
    const alertMessage = document.getElementById('alert-message');
    if (alertContainer && alertMessage) {
        alertMessage.textContent = safeTranslate(messageKey, messageKey);
        alertContainer.className = `alert alert-${type} alert-dismissible fade show`;
        alertContainer.classList.remove('d-none');
        setTimeout(() => alertContainer.classList.add('d-none'), 5000);
    }
}

function refreshTranslation() {
    if (typeof updateUI === 'function') updateUI('ar');
}

document.addEventListener('DOMContentLoaded', async () => {
    showLoadingSpinner();
    try {
        await initializePage();
        await loadCategories();
        document.getElementById('stats-tab').addEventListener('shown.bs.tab', async () => {
            await initializePage();
            renderStatsLayout();
            loadCategoryStats();
        });
    } catch (error) {
        console.error('Error in DOMContentLoaded:', error);
        showAlert('errorFetchingCategories', 'danger');
    } finally {
        hideLoadingSpinner();
    }
});