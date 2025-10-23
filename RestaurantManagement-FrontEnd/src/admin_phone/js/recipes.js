// ===================================================================================
// API Configuration & Global State
// ===================================================================================
const MENU_ITEMS_API = `http://${BASE_URL}/api/menu_items`;
const INGREDIENTS_API = `http://${BASE_URL}/api/ingredients`;
const RECIPE_API_BASE = `http://${BASE_URL}/api/recipe_items`;
let allIngredients = [];

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    showLoading(true);
    setupEventListeners();
    try {
        await loadMenuItems();
    } catch (error) {
        handleError(error, 'errorLoadingMenuItems');
    } finally {
        showLoading(false);
    }
});

// ===================================================================================
// Event Listeners
// ===================================================================================
function setupEventListeners() {
    // المستمعات الخاصة بالقائمة الجانبية (Sidebar)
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
// Core Functions
// ===================================================================================
async function loadMenuItems() {
    const response = await axios.get(MENU_ITEMS_API);
    const menuItems = response.data.menu_items;
    const select = document.getElementById('menuItemSelect');
    
    select.innerHTML = `<option value="" selected disabled>${t('selectDishDefault')}</option>`;
    menuItems.forEach(item => {
        select.innerHTML += `<option value="${item.id}">${item.name}</option>`;
    });

    const ingredientsResponse = await axios.get(INGREDIENTS_API);
    allIngredients = ingredientsResponse.data;
}

async function loadRecipeForMenuItem(menuItemId) {
    if (!menuItemId) return;
    const content = document.getElementById('recipe-content');
    content.innerHTML = ''; // إفراغ المحتوى السابق
    showLoading(true);

    try {
        const response = await axios.get(`${MENU_ITEMS_API}/${menuItemId}/recipe`);
        const recipeItems = response.data.recipe;
        
        let recipeHtml = `
            <div class="settings-card">
                <div class="recipe-header">
                    <h2 data-translate="currentRecipeIngredients"></h2>
                    <button class="btn-touch btn-primary-custom" onclick="showAddIngredientToRecipeModal(${menuItemId})">
                        <i class="bi bi-plus-lg"></i> <span data-translate="addIngredient"></span>
                    </button>
                </div>
        `;

        if (recipeItems.length === 0) {
            recipeHtml += `<div class="alert alert-info mt-3" data-translate="noIngredientsInRecipe"></div>`;
        } else {
            recipeHtml += `
                <ul class="recipe-list">
                    ${recipeItems.map(item => `
                        <li class="recipe-list-item">
                            <span>${item.name} - <strong>${item.quantity} ${item.unit}</strong></span>
                            <button class="btn-touch btn-sm btn-danger-custom" onclick="removeIngredientFromRecipe(${item.id}, ${menuItemId})">
                                <i class="bi bi-trash"></i>
                            </button>
                        </li>
                    `).join('')}
                </ul>
            `;
        }
        recipeHtml += `</div>`;
        content.innerHTML = recipeHtml;
        updateUI();

    } catch (error) {
        handleError(error, 'errorLoadingRecipe');
        content.innerHTML = `<div class="alert alert-danger" data-translate="recipeUnavailable"></div>`;
    } finally {
        showLoading(false);
    }
}

function showAddIngredientToRecipeModal(menuItemId) {
    document.getElementById('resourceModalLabel').textContent = t('addIngredientToRecipeTitle');
    const modalBody = document.querySelector('#resourceModal .modal-body');
    
    const ingredientsOptions = Array.isArray(allIngredients) ? 
        allIngredients.map(ing => `<option value="${ing.id}">${ing.name} (${ing.unit})</option>`).join('') : '';

    modalBody.innerHTML = `
        <div class="form-group-custom">
            <label for="ingredientSelect" data-translate="selectIngredient"></label>
            <select id="ingredientSelect" required>${ingredientsOptions}</select>
        </div>
        <div class="form-group-custom">
            <label for="quantity" data-translate="quantity"></label>
            <input type="number" id="quantity" step="0.01" placeholder_translate="quantityPlaceholder" required>
        </div>
    `;

    document.getElementById('resourceForm').onsubmit = (event) => addIngredientToRecipe(event, menuItemId);
    updateUI();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addIngredientToRecipe(event, menuItemId) {
    event.preventDefault();
    const ingredientId = document.getElementById('ingredientSelect').value;
    const quantity = parseFloat(document.getElementById('quantity').value);

    if (!ingredientId || isNaN(quantity) || quantity <= 0) {
        showAlert(t('invalidRecipeInput'), 'warning');
        return;
    }

    try {
        await axios.post(`${MENU_ITEMS_API}/${menuItemId}/recipe`, {
            ingredient_id: parseInt(ingredientId),
            quantity: quantity
        });
        showAlert(t('successIngredientAdded'), 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        loadRecipeForMenuItem(menuItemId);
    } catch (error) {
        handleError(error, 'errorAddingIngredient');
    }
}

async function removeIngredientFromRecipe(recipeItemId, menuItemId) {
    if (!confirm(t('confirmRemoveIngredient'))) return;

    try {
        await axios.delete(`${RECIPE_API_BASE}/${recipeItemId}`);
        showAlert(t('successIngredientRemoved'), 'success');
        loadRecipeForMenuItem(menuItemId);
    } catch (error) {
        handleError(error, 'errorRemovingIngredient');
    }
}

// ===================================================================================
// Utility Functions (الدوال المساعدة)
// ===================================================================================
function showLoading(show) {
    document.getElementById('loading-overlay')?.classList.toggle('active', show);
}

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
    const errorMessage = error.response?.data?.error || t(defaultMessageKey);
    showAlert(errorMessage, 'danger');
}

function logout() {
    if (confirm(t('confirmLogout'))) {
        localStorage.removeItem('device_role');
        window.location.href = '/index.html';
    }
}