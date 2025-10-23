const MENU_ITEMS_API = `http://${BASE_URL}/api/menu_items`;
const INGREDIENTS_API = `http://${BASE_URL}/api/ingredients`;
const RECIPE_API_BASE = `http://${BASE_URL}/api/recipe_items`;

let allIngredients = [];

/**
 * دالة مساعدة للحصول على الترجمة، مع قيمة احتياطية.
 * @param {string} key - مفتاح الترجمة.
 * @param {string} fallback - النص الافتراضي في حال عدم وجود ترجمة.
 * @returns {string}
 */
function safeTranslate(key, fallback) {
    return (typeof t === 'function' ? t(key) : undefined) || fallback;
}

/**
 * تحميل قائمة الأطباق والمكونات عند بدء التشغيل.
 */
async function loadMenuItems() {
    try {
        // جلب الأطباق
        const menuItemsResponse = await axios.get(MENU_ITEMS_API);
        const menuItems = menuItemsResponse.data.menu_items || [];
        const select = document.getElementById('menuItemSelect');
        
        select.innerHTML = `<option selected disabled data-translate="selectDishDefault">-- اختر طبق --</option>`;
        
        menuItems.forEach(item => {
            select.innerHTML += `<option value="${item.id}">${item.name}</option>`;
        });
        
        // جلب المكونات مرة واحدة وتخزينها
        const ingredientsResponse = await axios.get(INGREDIENTS_API);
        // --- ## بداية التصحيح: استخراج مصفوفة المكونات بشكل صحيح ## ---
        // الخطأ كان هنا: الكود السابق لم يستخرج .ingredients من الاستجابة
        allIngredients = ingredientsResponse.data.ingredients || [];
        // --- ## نهاية التصحيح ## ---

    } catch (error) {
        showAlert('danger', safeTranslate('errorLoadingMenuItems', 'خطأ في تحميل قائمة الأطباق.'));
    } finally {
        // تأكد من ترجمة الخيار الافتراضي بعد إضافته
        if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar');
    }
}

/**
 * تحميل وعرض وصفة الطبق المحدد.
 * @param {string} menuItemId - معرف الطبق.
 */
async function loadRecipeForMenuItem(menuItemId) {
    if (!menuItemId) return;
    const content = document.getElementById('recipe-content');
    content.innerHTML = `<p>${safeTranslate('loading', 'جار التحميل...')}</p>`; // عرض رسالة تحميل

    try {
        const response = await axios.get(`${MENU_ITEMS_API}/${menuItemId}/recipe`);
        const recipeItems = response.data.recipe || [];
        
        // --- ## بداية التصحيح: بناء HTML باستخدام data-translate فقط ## ---
        // نزيل safeTranslate من هنا ونعتمد على updateUI للقيام بالعمل
        let htmlContent = `
            <div class="d-flex justify-content-between align-items-center mb-3">
                <h4 data-translate="currentRecipeIngredients">مكونات الوصفة الحالية</h4>
                <button class="btn btn-primary" onclick="showAddIngredientToRecipeModal(${menuItemId})" data-translate="addIngredient">إضافة مكون</button>
            </div>
        `;

        if (recipeItems.length === 0) {
            htmlContent += `<p data-translate="noIngredientsInRecipe">لا توجد مكونات في هذه الوصفة بعد.</p>`;
        } else {
            htmlContent += `
                <ul class="list-group">
                    ${recipeItems.map(item => `
                        <li class="list-group-item d-flex justify-content-between align-items-center">
                            ${item.name} - <strong>${item.quantity} ${item.unit}</strong>
                            <button class="btn btn-sm btn-danger" onclick="removeIngredientFromRecipe(${item.id}, ${menuItemId})" data-translate="remove">إزالة</button>
                        </li>
                    `).join('')}
                </ul>
            `;
        }
        
        content.innerHTML = htmlContent;
        // --- ## نهاية التصحيح ## ---

    } catch (error) {
        showAlert('danger', safeTranslate('errorLoadingRecipe', 'خطأ في تحميل الوصفة.'));
        content.innerHTML = `<p class="text-danger" data-translate="recipeUnavailable">لا يمكن تحميل الوصفة حاليًا.</p>`;
    } finally {
        // ✨ الخطوة الأهم: استدعاء updateUI لترجمة المحتوى الديناميكي الجديد
        if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar');
    }
}

/**
 * عرض نافذة إضافة مكون جديد للوصفة.
 * @param {string} menuItemId - معرف الطبق.
 */
function showAddIngredientToRecipeModal(menuItemId) {
    const modalBody = document.querySelector('#resourceModal .modal-body');
    const modalTitle = document.getElementById('resourceModalLabel');
    
    // بناء قائمة المكونات
    const ingredientsOptions = allIngredients.map(ing => `<option value="${ing.id}">${ing.name} (${ing.unit})</option>`).join('');

    modalTitle.setAttribute('data-translate', 'addIngredientToRecipeTitle');
    
    modalBody.innerHTML = `
        <div class="mb-3">
            <label for="ingredientSelect" class="form-label" data-translate="selectIngredient">اختر المكون</label>
            <select class="form-select" id="ingredientSelect" required>
                ${ingredientsOptions}
            </select>
        </div>
        <div class="mb-3">
            <label for="quantity" class="form-label" data-translate="quantity">الكمية</label>
            <input type="number" step="0.01" class="form-control" id="quantity" required>
        </div>
    `;

    const form = document.getElementById('resourceForm');
    form.onsubmit = (event) => addIngredientToRecipe(event, menuItemId);
    
    // ✨ استدعاء updateUI لترجمة محتوى النافذة المنبثقة
    if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar');
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

/**
 * إضافة المكون المحدد إلى وصفة الطبق.
 * @param {Event} event - حدث الإرسال.
 * @param {string} menuItemId - معرف الطبق.
 */
async function addIngredientToRecipe(event, menuItemId) {
    event.preventDefault();
    const ingredientId = document.getElementById('ingredientSelect').value;
    const quantity = parseFloat(document.getElementById('quantity').value);

    try {
        await axios.post(`${MENU_ITEMS_API}/${menuItemId}/recipe`, {
            ingredient_id: parseInt(ingredientId),
            quantity: quantity
        });
        showAlert('success', safeTranslate('successIngredientAdded', 'تم إضافة المكون للوصفة بنجاح.'));
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        loadRecipeForMenuItem(menuItemId); // إعادة تحميل الوصفة المحدثة
    } catch (error) {
        showAlert('danger', error.response?.data?.error || safeTranslate('errorAddingIngredient', 'خطأ في إضافة المكون.'));
    }
}

/**
 * إزالة مكون من وصفة الطبق.
 * @param {string} recipeItemId - معرف عنصر الوصفة.
 * @param {string} menuItemId - معرف الطبق (لإعادة التحميل).
 */
async function removeIngredientFromRecipe(recipeItemId, menuItemId) {
    if (!confirm(safeTranslate('confirmRemoveIngredient', 'هل أنت متأكد من إزالة هذا المكون من الوصفة؟'))) return;

    try {
        await axios.delete(`${RECIPE_API_BASE}/${recipeItemId}`);
        showAlert('success', safeTranslate('successIngredientRemoved', 'تمت إزالة المكون من الوصفة بنجاح.'));
        loadRecipeForMenuItem(menuItemId); // إعادة تحميل الوصفة المحدثة
    } catch (error) {
        showAlert('danger', error.response?.data?.error || safeTranslate('errorRemovingIngredient', 'خطأ في إزالة المكون.'));
    }
}

/**
 * عرض تنبيه للمستخدم.
 * @param {string} type - نوع التنبيه ('success', 'danger', etc.).
 * @param {string} message - الرسالة المراد عرضها.
 */
function showAlert(type, message) {
    const container = document.getElementById('alert-container');
    const alert = `
        <div class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="${safeTranslate('close', 'إغلاق')}"></button>
        </div>
    `;
    container.innerHTML = alert;
    setTimeout(() => {
        const alertNode = container.querySelector('.alert');
        if (alertNode) new bootstrap.Alert(alertNode).close();
    }, 5000);
}