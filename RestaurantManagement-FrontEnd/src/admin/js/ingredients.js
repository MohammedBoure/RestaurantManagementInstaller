const API_BASE_URL = `http://${BASE_URL}/api/ingredients`;
const INVENTORY_API_URL = `http://${BASE_URL}/api/inventory`;
let allIngredients = []; // لتخزين جميع المكونات لأغراض البحث
let consumptionChart = null; // لتخزين مخطط الاستهلاك

// دالة مساعدة للترجمة الآمنة (يجب أن تستخدم t() من main.js)
function safeTranslate(key, fallback) {
    return typeof t === 'function' ? t(key) || fallback : fallback;
}

// --------------------------------------------------
// 1. وظائف الإدارة (CRUD)
// --------------------------------------------------

async function loadIngredients() {
    showLoadingSpinner();
    try {
        const response = await axios.get(API_BASE_URL);
        // حفظ جميع البيانات في متغير عام
        allIngredients = response.data; 
        
        // عرض البيانات بعد التحميل الأولي
        renderIngredients(allIngredients);

    } catch (error) {
        showAlert('danger', safeTranslate('errorFetchingIngredients', 'خطأ في جلب المكونات.'));
        console.error("Error fetching ingredients:", error);
    } finally {
        hideLoadingSpinner();
    }
}

// دالة لعرض المكونات بناءً على مصفوفة (تستخدم للعرض الأولي والبحث)
function renderIngredients(ingredientsToRender) {
    const content = document.getElementById('section-content');
    
    // دالة مساعدة محلية للتعامل مع الترجمة في سياق عرض النص فقط
    const translateOrFallback = (key, fallback) => safeTranslate(key, fallback);

    content.innerHTML = `
        <table class="table table-striped">
            <thead>
                <tr>
                    <th data-translate="ingredientName">${translateOrFallback('ingredientName', 'اسم المكون')}</th>
                    <th data-translate="unit">${translateOrFallback('unit', 'الوحدة (kg, g, l, piece)')}</th>
                    <th data-translate="currentPrice">${translateOrFallback('currentPrice', 'السعر الحالي للوحدة (د.ج)')}</th>
                    <th data-translate="stockQuantity">${translateOrFallback('stockQuantity', 'الكمية في المخزون')}</th>
                    <th data-translate="actions">${translateOrFallback('actions', 'الإجراءات')}</th>
                </tr>
            </thead>
            <tbody>
                ${ingredientsToRender.map(ing => `
                    <tr>
                        <td>${ing.name}</td>
                        <td>${ing.unit}</td>
                        <td>${parseFloat(ing.current_price || 0).toFixed(2)} د.ج</td> 
                        <td>${(ing.stock_quantity || 0)}</td>
                        <td>
                            <button class="btn btn-sm btn-warning" 
                                onclick="showEditIngredientModal(${ing.id}, '${ing.name}', '${ing.unit}', ${parseFloat(ing.current_price || 0)}, ${parseFloat(ing.stock_quantity || 0)})"
                                data-translate="edit">${translateOrFallback('edit', 'تعديل')}</button>
                            <button class="btn btn-sm btn-danger" 
                                onclick="deleteIngredient(${ing.id})" 
                                data-translate="delete">${translateOrFallback('delete', 'حذف')}</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    // تحديث الترجمة بعد إضافة العناصر الجديدة
    if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar'); 
}

function filterIngredients() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    
    if (!searchTerm) {
        renderIngredients(allIngredients);
        return;
    }

    const filtered = allIngredients.filter(ing => 
        ing.name.toLowerCase().includes(searchTerm)
    );
    
    renderIngredients(filtered);
}

// ==================================================
// 1. وظائف الإدارة (CRUD) - الدوال المفقودة
// ==================================================

// عرض مودال إضافة مكون جديد
function showAddIngredientModal() {
    const modalLabel = document.getElementById('resourceModalLabel');
    const modalBody = document.querySelector('#resourceModal .modal-body');
    const form = document.getElementById('resourceForm');

    modalLabel.textContent = safeTranslate('addIngredient', 'إضافة مكون جديد');
    
    modalBody.innerHTML = `
        <div class="mb-3">
            <label for="ingredientName" class="form-label">${safeTranslate('ingredientName', 'اسم المكون')}</label>
            <input type="text" class="form-control" id="ingredientName" required>
        </div>
        <div class="mb-3">
            <label for="ingredientUnit" class="form-label">${safeTranslate('unit', 'الوحدة')}</label>
            <input type="text" class="form-control" id="ingredientUnit" placeholder="${safeTranslate('unitPlaceholder', 'kg, g, l, piece')}" required>
        </div>
        <div class="mb-3">
            <label for="ingredientPrice" class="form-label">${safeTranslate('currentPrice', 'السعر الحالي (د.ج)')}</label>
            <input type="number" class="form-control" id="ingredientPrice" min="0" step="0.01" value="0" required>
        </div>
        <div class="mb-3">
            <label for="ingredientStock" class="form-label">${safeTranslate('stockQuantity', 'الكمية في المخزون')}</label>
            <input type="number" class="form-control" id="ingredientStock" min="0" step="0.01" value="0" required>
        </div>
    `;

    form.onsubmit = addIngredient;
    
    // تحديث الترجمة داخل المودال
    if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar');
    
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

// إرسال طلب إضافة المكون
async function addIngredient(event) {
    event.preventDefault();
    showLoadingSpinner();
    const modalInstance = bootstrap.Modal.getInstance(document.getElementById('resourceModal'));

    const newIngredient = {
        name: document.getElementById('ingredientName').value,
        unit: document.getElementById('ingredientUnit').value,
        current_price: parseFloat(document.getElementById('ingredientPrice').value),
        stock_quantity: parseFloat(document.getElementById('ingredientStock').value)
    };

    if (!newIngredient.name || !newIngredient.unit) {
        showAlert('danger', safeTranslate('fillAllFields', 'يرجى ملء جميع الحقول.'));
        hideLoadingSpinner();
        return;
    }

    try {
        await axios.post(API_BASE_URL, newIngredient);
        showAlert('success', safeTranslate('ingredientAdded', 'تمت إضافة المكون بنجاح.'));
        modalInstance.hide();
        await loadIngredients(); // إعادة تحميل القائمة
    } catch (error) {
        showAlert('danger', safeTranslate('errorAddingIngredient', 'خطأ أثناء إضافة المكون.'));
        console.error("Error adding ingredient:", error);
    } finally {
        hideLoadingSpinner();
    }
}

// عرض مودال تعديل مكون
function showEditIngredientModal(id, name, unit, price, stock) {
    const modalLabel = document.getElementById('resourceModalLabel');
    const modalBody = document.querySelector('#resourceModal .modal-body');
    const form = document.getElementById('resourceForm');

    modalLabel.textContent = safeTranslate('editIngredient', 'تعديل المكون');
    
    modalBody.innerHTML = `
        <div class="mb-3">
            <label for="ingredientName" class="form-label">${safeTranslate('ingredientName', 'اسم المكون')}</label>
            <input type="text" class="form-control" id="ingredientName" value="${name}" required>
        </div>
        <div class="mb-3">
            <label for="ingredientUnit" class="form-label">${safeTranslate('unit', 'الوحدة')}</label>
            <input type="text" class="form-control" id="ingredientUnit" value="${unit}" placeholder="${safeTranslate('unitPlaceholder', 'kg, g, l, piece')}" required>
        </div>
        <div class="mb-3">
            <label for="ingredientPrice" class="form-label">${safeTranslate('currentPrice', 'السعر الحالي (د.ج)')}</label>
            <input type="number" class="form-control" id="ingredientPrice" min="0" step="0.01" value="${price}" required>
        </div>
        <div class="mb-3">
            <label for="ingredientStock" class="form-label">${safeTranslate('stockQuantity', 'الكمية في المخزون')}</label>
            <input type="number" class="form-control" id="ingredientStock" min="0" step="0.01" value="${stock}" required>
        </div>
    `;

    // استخدام دالة مجهولة لضمان تمرير الـ id بشكل صحيح
    form.onsubmit = (event) => updateIngredient(event, id);
    
    // تحديث الترجمة داخل المودال
    if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar');
    
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

// إرسال طلب تعديل المكون
async function updateIngredient(event, id) {
    event.preventDefault();
    showLoadingSpinner();
    const modalInstance = bootstrap.Modal.getInstance(document.getElementById('resourceModal'));

    const updatedIngredient = {
        name: document.getElementById('ingredientName').value,
        unit: document.getElementById('ingredientUnit').value,
        current_price: parseFloat(document.getElementById('ingredientPrice').value),
        stock_quantity: parseFloat(document.getElementById('ingredientStock').value)
    };

    if (!updatedIngredient.name || !updatedIngredient.unit) {
        showAlert('danger', safeTranslate('fillAllFields', 'يرجى ملء جميع الحقول.'));
        hideLoadingSpinner();
        return;
    }

    try {
        await axios.put(`${API_BASE_URL}/${id}`, updatedIngredient);
        showAlert('success', safeTranslate('ingredientUpdated', 'تم تحديث المكون بنجاح.'));
        modalInstance.hide();
        await loadIngredients(); // إعادة تحميل القائمة
    } catch (error) {
        showAlert('danger', safeTranslate('errorUpdatingIngredient', 'خطأ أثناء تحديث المكون.'));
        console.error("Error updating ingredient:", error);
    } finally {
        hideLoadingSpinner();
    }
}

// حذف مكون
async function deleteIngredient(id) {
    const confirmation = confirm(safeTranslate('confirmDeleteIngredient', 'هل أنت متأكد من رغبتك في حذف هذا المكون؟'));
    
    if (!confirmation) {
        return;
    }

    showLoadingSpinner();
    try {
        await axios.delete(`${API_BASE_URL}/${id}`);
        showAlert('success', safeTranslate('ingredientDeleted', 'تم حذف المكون بنجاح.'));
        await loadIngredients(); // إعادة تحميل القائمة
    } catch (error) {
        showAlert('danger', safeTranslate('errorDeletingIngredient', 'خطأ أثناء حذف المكون. قد يكون مرتبطاً بوصفات.'));
        console.error("Error deleting ingredient:", error);
    } finally {
        hideLoadingSpinner();
    }
}

// --------------------------------------------------
// 2. وظائف الإحصائيات (Stats)
// --------------------------------------------------

async function loadInventoryStats() {
    const statsContent = document.getElementById('stats-content');
    statsContent.innerHTML = showLoadingSpinner(false); // عرض مؤشر التحميل في تبويب الإحصائيات
    
    // دالة مساعدة للترجمة
    const t = (key, fallback) => safeTranslate(key, fallback);

    // بناء واجهة الإحصائيات
    statsContent.innerHTML = `
        <div class="row mb-4">
            <div class="col-12">
                <h4 data-translate="consumptionReport">${t('consumptionReport', 'تقرير استهلاك المكونات')}</h4>
                <div class="d-flex align-items-center mb-3">
                    <label for="startDate" class="form-label me-2">${t('startDate', 'من تاريخ')}:</label>
                    <input type="date" class="form-control w-auto me-3" id="consumptionStartDate">
                    <label for="endDate" class="form-label me-2">${t('endDate', 'إلى تاريخ')}:</label>
                    <input type="date" class="form-control w-auto me-3" id="consumptionEndDate">
                    <button class="btn btn-info" onclick="fetchConsumptionReport()" data-translate="generateReport">${t('generateReport', 'إنشاء التقرير')}</button>
                </div>
                <div class="card p-3">
                    <canvas id="consumptionChart" style="max-height: 400px;"></canvas>
                </div>
            </div>
        </div>
        
        <div class="row">
            <div class="col-12">
                <h4 data-translate="lowStockAlert">${t('lowStockAlert', 'تنبيه انخفاض المخزون')}</h4>
                <div id="lowStockTableContainer" class="card p-3 overflow-auto">
                    ${showLoadingSpinner(false)}
                </div>
            </div>
        </div>
    `;

    // تعيين التواريخ الافتراضية
    const today = new Date().toISOString().split('T')[0];
    const lastMonth = new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split('T')[0];
    document.getElementById('consumptionStartDate').value = lastMonth;
    document.getElementById('consumptionEndDate').value = today;
    
    // تحميل تقرير انخفاض المخزون فوراً
    await fetchLowStockReport();
    // تحميل تقرير الاستهلاك بالتواريخ الافتراضية
    await fetchConsumptionReport();
    
    // تحديث الترجمة
    if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar');
}

async function fetchConsumptionReport() {
    showLoadingSpinner(false, 'stats-content');
    const startDate = document.getElementById('consumptionStartDate').value;
    const endDate = document.getElementById('consumptionEndDate').value;
    const chartContainer = document.getElementById('consumptionChart');
    
    if (!startDate || !endDate) {
        showAlert('warning', safeTranslate('selectDates', 'يرجى اختيار تاريخ البدء والانتهاء.'));
        return;
    }

    try {
        console.log("LOG: Fetching Consumption Report for:", startDate, "to", endDate);
        const response = await axios.get(`${INVENTORY_API_URL}/consumption`, {
            params: { start_date: startDate, end_date: endDate }
        });
        
        // 🚨 انتبه: الاستجابة من API يجب أن تكون بصيغة {consumption: [{...}, {...}]}
        const consumptionData = response.data.consumption || []; // تغيير إلى response.data.consumption بدلاً من consumption_report
        
        // ✨ LOG 1: سجل هيكل البيانات المستلمة
        console.log(`LOG: 1. API Consumption data received. Total items: ${consumptionData.length}.`);
        if (consumptionData.length > 0) {
            console.log("LOG: 2. First item structure:", consumptionData[0]);
        }

        // يجب أن نستخدم generate_inventory_report إذا كنا نريد التكلفة
        // لأن calculate_ingredient_consumption لا تعيد التكلفة (total_cost) في مدير المخزون (inventory_manager.py)
        // بل تعيد فقط الكمية المستهلكة (total_consumed).
        
        // سنفترض أننا يجب أن نستخدم generate_inventory_report لتقرير التكلفة:
        const reportResponse = await axios.get(`${INVENTORY_API_URL}/report`, {
            params: { start_date: startDate, end_date: endDate }
        });
        
        const report = reportResponse.data.report || [];
        
        // ✨ LOG 3: سجل هيكل البيانات المستلمة من تقرير التكلفة
        console.log(`LOG: 3. Report data received (contains cost). Total items: ${report.length}.`);
        if (report.length > 0) {
            console.log("LOG: 4. First report item structure:", report[0]);
        }
        
        // فرز البيانات وعرض أعلى 10 مكونات استهلاكاً بناءً على التكلفة (total_cost)
        report.sort((a, b) => b.total_cost - a.total_cost);
        const top10 = report.slice(0, 10);

        // ✨ LOG 5: سجل البيانات النهائية قبل الرسم
        console.log(`LOG: 5. Top 10 items for chart:`, top10.map(item => ({name: item.name, cost: item.total_cost})));
        
        const labels = top10.map(item => item.name);
        // يجب التأكد من أن total_cost هو رقم صالح
        const data = top10.map(item => parseFloat(item.total_cost) || 0);

        renderConsumptionChart(chartContainer, labels, data);

    } catch (error) {
        showAlert('danger', safeTranslate('errorFetchingConsumption', 'خطأ في جلب تقرير الاستهلاك.'));
        console.error("Error fetching consumption report:", error);
        // عرض مخطط فارغ في حال الخطأ
        renderConsumptionChart(chartContainer, [], []);
    } finally {
        // يتم إخفاء الـ Spinner بعد انتهاء التحميل
        hideLoadingSpinner(false, 'stats-content'); 
    }
}

function renderConsumptionChart(canvas, labels, data) {
    if (consumptionChart) {
        consumptionChart.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    consumptionChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: safeTranslate('consumptionCost', 'تكلفة الاستهلاك (د.ج)'),
                data: data,
                backgroundColor: 'rgba(44, 62, 80, 0.8)', // #2c3e50
                borderColor: 'rgba(44, 62, 80, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: safeTranslate('totalCost', 'التكلفة الإجمالية')
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: safeTranslate('ingredient', 'المكون')
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        font: { size: 14 }
                    }
                },
                title: {
                    display: true,
                    text: safeTranslate('top10Consumption', 'أعلى 10 مكونات استهلاكاً')
                }
            }
        }
    });
}


async function fetchLowStockReport() {
    const tableContainer = document.getElementById('lowStockTableContainer');
    const threshold = 10; // قيمة افتراضية للحد الأدنى للمخزون
    const t = (key, fallback) => safeTranslate(key, fallback);

    try {
        const response = await axios.get(`${INVENTORY_API_URL}/low_stock`, {
            params: { threshold: threshold }
        });
        
        const lowStockItems = response.data.low_stock_items || [];
        
        if (lowStockItems.length === 0) {
            tableContainer.innerHTML = `<p class="alert alert-success">${t('noLowStock', 'لا توجد مكونات بمخزون منخفض حاليًا.')}</p>`;
            return;
        }

        tableContainer.innerHTML = `
            <p class="alert alert-warning">${t('lowStockThreshold', `المكونات التي يقل مخزونها عن ${threshold} وحدة.`)}</p>
            <table class="table table-striped table-sm">
                <thead>
                    <tr>
                        <th data-translate="ingredientName">${t('ingredientName', 'اسم المكون')}</th>
                        <th data-translate="stockQuantity">${t('stockQuantity', 'الكمية الحالية')}</th>
                        <th data-translate="unit">${t('unit', 'الوحدة')}</th>
                        <th data-translate="currentPrice">${t('currentPrice', 'سعر الوحدة')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${lowStockItems.map(item => `
                        <tr>
                            <td>${item.name}</td>
                            <td class="text-danger">${item.stock_quantity.toFixed(2)}</td>
                            <td>${item.unit}</td>
                            <td>${parseFloat(item.current_price || 0).toFixed(2)} د.ج</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

    } catch (error) {
        tableContainer.innerHTML = `<p class="alert alert-danger">${t('errorFetchingLowStock', 'خطأ في جلب تقرير انخفاض المخزون.')}</p>`;
        console.error("Error fetching low stock report:", error);
    }
    // تحديث الترجمة في التقرير
    if (typeof updateUI === 'function') updateUI(localStorage.getItem('lang') || 'ar');
}


// Fonctions utilitaires المعدلة لدعم الإحصائيات
function showLoadingSpinner(isManageTab = true, containerId = 'section-content') { 
    if (isManageTab) {
        document.getElementById('loading-spinner').style.display = 'block'; 
        return;
    }
    // لعرض الـ Spinner في تبويب الإحصائيات (لأنه لا يحتوي على #loading-spinner)
    return `<div class="loading-spinner" style="display:block;">${safeTranslate('loading', 'جاري التحميل...')}</div>`; 
}

function hideLoadingSpinner(isManageTab = true) { 
    if (isManageTab) {
        document.getElementById('loading-spinner').style.display = 'none'; 
    }
    // لا حاجة لـ else هنا حيث أن محتوى الإحصائيات يتم استبداله بالنتائج
}

function showAlert(type, message) {
    const alertContainer = document.getElementById('alert-container');
    const alertMessage = document.getElementById('alert-message');
    alertContainer.className = `alert alert-${type} alert-dismissible fade show`;
    alertMessage.textContent = message;
    alertContainer.classList.remove('d-none');
    setTimeout(() => { alertContainer.classList.add('d-none'); }, 5000);
}