// ===================================================================================
// Global State & API Config
// ===================================================================================
let unpaidOrders = [];
let amountByDateChart = null;
let transactionsByDateChart = null;
let currentReportPage = 1;
let currentStatsPage = 1;
let totalCost = 0;

// ===================================================================================
// Initialization & Event Listeners
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage();
    const pageTitle = t('managePayments');
    document.title = pageTitle;
    document.getElementById('page-title').textContent = pageTitle;

    setupEventListeners();
    await loadSection('payments');
});

function setupEventListeners() {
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
// Core Logic & Data Fetching
// ===================================================================================
async function loadSection(section) {
    showLoading(true);
    try {
        if (section === 'payments') {
            unpaidOrders = await fetchUnpaidOrders();
            renderPaymentsForm();
            // Fetch report and stats concurrently for better performance
            await Promise.all([
                generatePaymentReport(),
                generatePaymentStatistics()
            ]);
        }
    } catch (error) {
        console.error("Critical error in loadSection:", error);
        showAlert(t('errorLoadingData'), 'danger');
    } finally {
        showLoading(false);
    }
}

async function fetchUnpaidOrders() {
    const response = await axios.get(`${API_BASE}/orders/unpaid`);
    return response.data.orders;
}

function getDefaultDateRange() {
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);
    return {
        startDate: thirtyDaysAgo.toISOString().split('T')[0],
        endDate: today.toISOString().split('T')[0]
    };
}

async function generatePaymentReport(page = 1) {
    currentReportPage = page;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    if (!startDate || !endDate) {
        showAlert(t('selectDateRangeFirst'), 'warning');
        return;
    }
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/payments/report`, {
            params: { start_date: startDate, end_date: endDate, page, per_page: 15 }
        });
        const { payments, total_pages } = response.data;
        renderPaymentReport(payments);
        renderPagination('reportPagination', total_pages, currentReportPage, 'generatePaymentReport');
    } catch (error) {
        console.error("Error fetching payment report:", error.response || error);
        showAlert(error.response?.data?.error || t('errorFetchingReport'), 'danger');
    } finally {
        showLoading(false);
    }
}

async function generatePaymentStatistics(page = 1) {
    currentStatsPage = page;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    if (!startDate || !endDate) return;
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/payments/statistics`, {
            params: { start_date: startDate, end_date: endDate, page, per_page: 15 }
        });
        renderPaymentStatistics(response.data.statistics);
        renderPagination('statsPagination', response.data.total_pages, currentStatsPage, 'generatePaymentStatistics');
        // This function now also calculates and renders the summary stats
        await updateChartsAndSummary(startDate, endDate);
    } catch (error) {
        console.error("Error fetching payment statistics:", error.response || error);
        showAlert(error.response?.data?.error || t('errorFetchingStats'), 'danger');
    } finally {
        showLoading(false);
    }
}

// ✅ التعديل: هذه الدالة الآن تجلب بيانات الربح والإحصائيات معًا
async function updateChartsAndSummary(startDate, endDate) {
    try {
        // استدعاء كلا الطلبين في نفس الوقت لتحسين الأداء
        const [statsResponse, profitResponse] = await Promise.all([
            axios.get(`${API_BASE}/payments/statistics`, {
                params: { start_date: startDate, end_date: endDate, per_page: 1000 } 
            }),
            axios.get(`${API_BASE}/payments/net-profit`, { //
                params: { start_date: startDate, end_date: endDate }
            })
        ]);
        
        const allStats = statsResponse.data.statistics;
        const profitData = profitResponse.data;

        // استخدام بيانات الربح لعرض الملخص الشامل
        renderSummaryStats(profitData);
        // استخدام بيانات الإحصائيات لعرض الرسوم البيانية
        renderCharts(allStats.sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date)));

    } catch (error) {
        console.error('Error fetching full statistics for charts and summary:', error);
        showAlert(t('errorFetchingProfit'), 'danger');
        renderSummaryStats(null); // مسح الملخص عند حدوث خطأ
    }
}

// ===================================================================================
// UI Rendering Functions
// ===================================================================================
function renderPaymentsForm() {
    const { startDate, endDate } = getDefaultDateRange();
    const content = document.getElementById('section-content');
    content.innerHTML = `
        <div class="settings-card">
            <form id="paymentForm" class="row g-3 align-items-end mb-4">
                <div class="col-md-5 form-group-custom">
                    <label for="startDate">${t('startDate')}</label>
                    <input type="date" class="form-control" id="startDate" value="${startDate}" required>
                </div>
                <div class="col-md-5 form-group-custom">
                    <label for="endDate">${t('endDate')}</label>
                    <input type="date" class="form-control" id="endDate" value="${endDate}" required>
                </div>
                <div class="col-md-2">
                    <button type="submit" class="btn-touch btn-primary-custom w-100"><i class="bi bi-search"></i> ${t('viewData')}</button>
                </div>
            </form>
        </div>
        <div class="settings-card">
            <div class="card-header-custom">
                <i class="bi bi-bar-chart-line-fill"></i>
                <h2>${t('paymentSummary')}</h2>
            </div>
            <div id="summaryStats" class="mb-4"></div>
            <div class="row g-4">
                <div class="col-lg-6"><div class="chart-container"><canvas id="amountByDateChart"></canvas></div></div>
                <div class="col-lg-6"><div class="chart-container"><canvas id="transactionsByDateChart"></canvas></div></div>
            </div>
        </div>
        <div class="settings-card">
            <ul class="nav nav-tabs-custom mb-4">
                <li class="nav-item"><a class="nav-link active" data-bs-toggle="tab" href="#detailedReport">${t('detailedReport')}</a></li>
                <li class="nav-item"><a class="nav-link" data-bs-toggle="tab" href="#statistics">${t('dailyStatistics')}</a></li>
            </ul>
            <div class="tab-content">
                <div class="tab-pane fade show active" id="detailedReport">
                    <div class="d-flex justify-content-end mb-3">
                        <button class="btn-touch" onclick="exportReport('csv')"><i class="bi bi-download"></i> ${t('exportAsCSV')}</button>
                    </div>
                    <div class="table-responsive" id="reportResults"></div>
                    <div id="reportPagination" class="d-flex justify-content-center mt-3"></div>
                </div>
                <div class="tab-pane fade" id="statistics">
                    <div class="table-responsive" id="statisticsResults"></div>
                    <div id="statsPagination" class="d-flex justify-content-center mt-3"></div>
                </div>
            </div>
        </div>
    `;
    document.getElementById('paymentForm').onsubmit = async (e) => {
        e.preventDefault();
        currentReportPage = 1;
        currentStatsPage = 1;
        await Promise.all([
            generatePaymentReport(),
            generatePaymentStatistics()
        ]);
    };
}

function renderPaymentReport(payments) {
    document.getElementById('reportResults').innerHTML = `
        <table class="table table-hover">
            <thead>
                <tr>
                    <th>${t('orderId')}</th><th>${t('amount')}</th><th>${t('discount')}</th>
                    <th>${t('paymentMethod')}</th><th>${t('orderStatus')}</th><th>${t('paymentDate')}</th>
                </tr>
            </thead>
            <tbody>
                ${payments.map(p => `
                    <tr style="cursor:pointer;" onclick="showPaymentDetailsModal(${p.order_id})">
                        <td><strong>#${p.order_id}</strong></td>
                        <td>${p.amount.toFixed(2)}</td>
                        <td>${(p.discount || 0).toFixed(2)}</td>
                        <td>${p.payment_method || 'N/A'}</td>
                        <td><span class="badge bg-success">${p.order_status || 'Paid'}</span></td>
                        <td>${new Date(p.paid_at).toLocaleString()}</td>
                    </tr>
                `).join('') || `<tr><td colspan="6" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
            </tbody>
        </table>
    `;
}

// ✅ التعديل: الدالة الآن تعرض الملخص المالي الكامل والواضح
function renderSummaryStats(profitData) {
    const summaryStats = document.getElementById('summaryStats');
    
    if (!profitData) {
        summaryStats.innerHTML = `<p>${t('profitDataNotAvailable')}</p>`;
        return;
    }

    const { total_revenue, total_discounts, total_ingredient_cost, net_profit } = profitData;
    const net_revenue = total_revenue - total_discounts;
    const profitClass = net_profit >= 0 ? 'text-success' : 'text-danger';

    summaryStats.innerHTML = `
        <div class="financial-summary">
            <div class="summary-item">
                <span><i class="bi bi-graph-up-arrow text-primary"></i> ${t('grossRevenue')}</span>
                <strong class="text-primary">${total_revenue.toFixed(2)} ${t('currency')}</strong>
            </div>
            <div class="summary-item">
                <span><i class="bi bi-tag-fill text-warning"></i> ${t('totalDiscounts')}</span>
                <strong class="text-warning">-${total_discounts.toFixed(2)} ${t('currency')}</strong>
            </div>
            <div class="summary-item summary-total">
                <span><i class="bi bi-receipt text-info"></i> ${t('netRevenue')}</span>
                <strong class="text-info">${net_revenue.toFixed(2)} ${t('currency')}</strong>
            </div>
            
            <hr class="my-2">

            <div class="summary-item">
                <span><i class="bi bi-cart4 text-danger"></i> ${t('totalIngredientCost')}</span>
                <strong class="text-danger">-${total_ingredient_cost.toFixed(2)} ${t('currency')}</strong>
            </div>

            <hr class="my-3">

            <div class="summary-item final-profit">
                <span><i class="bi bi-cash-coin ${profitClass}"></i> ${t('netProfit')}</span>
                <strong class="${profitClass} fs-4">${net_profit.toFixed(2)} ${t('currency')}</strong>
            </div>
        </div>
    `;
}

function renderPaymentStatistics(statistics) {
    document.getElementById('statisticsResults').innerHTML = `
        <table class="table table-hover">
            <thead>
                <tr><th>${t('paymentDate')}</th><th>${t('transaction_count')}</th><th>${t('total_amount')}</th><th>${t('total_discount')}</th></tr>
            </thead>
            <tbody>
                ${statistics.map(stat => `
                    <tr>
                        <td>${stat.payment_date}</td><td>${stat.payment_count}</td>
                        <td>${stat.total_amount.toFixed(2)}</td><td>${stat.total_discount.toFixed(2)}</td>
                    </tr>
                `).join('') || `<tr><td colspan="4" class="text-center p-4">${t('noDataAvailable')}</td></tr>`}
            </tbody>
        </table>
    `;
}

// ... The rest of the file (renderCharts, renderPagination, modals, etc.) remains unchanged.
// ... (الكود المتبقي يبقى كما هو بدون تغيير) ...

function renderCharts(statistics) {
    if (amountByDateChart) amountByDateChart.destroy();
    if (transactionsByDateChart) transactionsByDateChart.destroy();
    const labels = statistics.map(s => s.payment_date);
    const amounts = statistics.map(s => s.total_amount);
    const counts = statistics.map(s => s.payment_count);
    const chartOptions = { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } }, interaction: { intersect: false, mode: 'index' } };
    amountByDateChart = new Chart(document.getElementById('amountByDateChart'), {
        type: 'line',
        data: { labels, datasets: [{ label: t('chartTotalAmount'), data: amounts, borderColor: 'var(--primary)', backgroundColor: 'rgba(26, 54, 93, 0.1)', fill: true, tension: 0.4 }] },
        options: chartOptions
    });
    transactionsByDateChart = new Chart(document.getElementById('transactionsByDateChart'), {
        type: 'bar',
        data: { labels, datasets: [{ label: t('chartTransactionCount'), data: counts, backgroundColor: 'var(--secondary)' }] },
        options: chartOptions
    });
}

function renderPagination(containerId, totalPages, currentPage, callbackName) {
    const container = document.getElementById(containerId);
    
    // إذا لم يكن هناك حاجة للتنقل (صفحة واحدة أو أقل)، لا تعرض شيئًا
    if (!container || totalPages <= 1) {
        if (container) container.innerHTML = '';
        return;
    }

    const padding = 2; // عدد الصفحات التي تظهر حول الصفحة الحالية (من كل جانب)
    let pagesToShow = [];
    let showLeftEllipsis = false;
    let showRightEllipsis = false;

    // 1. بناء مصفوفة الصفحات التي سيتم عرضها
    for (let i = 1; i <= totalPages; i++) {
        // اعرض دائمًا الصفحة الأولى والأخيرة
        if (i === 1 || i === totalPages) {
            pagesToShow.push(i);
        }
        // اعرض الصفحات الموجودة في "نافذة" الصفحة الحالية
        else if (i >= currentPage - padding && i <= currentPage + padding) {
            pagesToShow.push(i);
        }
        // ضع "..." في الفجوة اليسرى (مرة واحدة فقط)
        else if (i < currentPage && !showLeftEllipsis) {
            pagesToShow.push('...');
            showLeftEllipsis = true;
        }
        // ضع "..." في الفجوة اليمنى (مرة واحدة فقط)
        else if (i > currentPage && !showRightEllipsis) {
            pagesToShow.push('...');
            showRightEllipsis = true;
        }
    }

    // 2. بناء كود HTML لشريط التنقل
    let paginationHtml = '<ul class="pagination">';

    // زر "السابق" (» باللغة العربية)
    paginationHtml += `<li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
        <a class="page-link" href="#" onclick="event.preventDefault(); ${currentPage > 1 ? `window['${callbackName}'](${currentPage - 1})` : ''}">&laquo;</a>
    </li>`;

    // عرض أرقام الصفحات
    pagesToShow.forEach(page => {
        if (page === '...') {
            // زر "..." غير قابل للضغط
            paginationHtml += '<li class="page-item disabled"><span class="page-link">...</span></li>';
        } else {
            // زر رقم الصفحة
            paginationHtml += `<li class="page-item ${page === currentPage ? 'active' : ''}">
                <a class="page-link" href="#" onclick="event.preventDefault(); window['${callbackName}'](${page});">${page}</a>
            </li>`;
        }
    });

    // زر "التالي" (« باللغة العربية)
    paginationHtml += `<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
        <a class="page-link" href="#" onclick="event.preventDefault(); ${currentPage < totalPages ? `window['${callbackName}'](${currentPage + 1})` : ''}">&raquo;</a>
    </li>`;

    paginationHtml += '</ul>';
    container.innerHTML = paginationHtml;
}

function showAddPaymentModal() {
    document.getElementById('resourceModalLabel').textContent = t('addPayment');
    const modalBody = document.querySelector('#resourceModal .modal-body');
    modalBody.innerHTML = `
        <div class="form-group-custom">
            <label for="orderSearch">${t('searchForOrder')}</label>
            <input type="text" id="orderSearch" oninput="filterOrders()" placeholder="${t('searchPlaceholder')}">
        </div>
        <div class="form-group-custom">
            <label for="orderId">${t('theOrder')}</label>
            <select id="orderId" onchange="calculateOrderTotal(this.value)" required>
                <option value="">${t('selectAnOrder')}</option>
                ${unpaidOrders.map(o => `<option value="${o.id}">${t('orderNumber').replace('{id}', o.id)} - ${t('tableNumberid').replace('{id}', o.table_id)}</option>`).join('')}
            </select>
        </div>
        <div id="totalCostDisplay" class="total-cost-display"></div>
        <div class="row g-3">
            <div class="col-md-6 form-group-custom">
                <label for="discount">${t('discount')}</label>
                <input type="number" id="discount" min="0" step="0.01" value="0" oninput="updateAmount()">
            </div>
            <div class="col-md-6 form-group-custom">
                <label for="amount">${t('amountDue')}</label>
                <input type="number" id="amount" min="0.01" step="0.01" required readonly>
            </div>
        </div>
        <div class="form-group-custom">
            <label for="paymentMethod">${t('paymentMethod')}</label>
            <select id="paymentMethod" required>
                <option value="cash" selected>${t('cash')}</option>
                <option value="credit_card">${t('creditCard')}</option>
                <option value="mobile_payment">${t('mobilePayment')}</option>
            </select>
        </div>
    `;
    document.getElementById('resourceForm').onsubmit = async (e) => { e.preventDefault(); addPayment(); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

function updateAmount() {
    const discountInput = document.getElementById('discount');
    let discount = parseFloat(discountInput.value) || 0;
    if (discount < 0) discount = 0;
    if (discount > totalCost) discount = totalCost;
    discountInput.value = discount;
    document.getElementById('amount').value = (totalCost - discount).toFixed(2);
}
async function calculateOrderTotal(orderId) {
    const totalCostDisplay = document.getElementById('totalCostDisplay');
    if (!orderId) {
        totalCostDisplay.innerHTML = '';
        document.getElementById('amount').value = '';
        totalCost = 0;
        return;
    }
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/order_items/order/${orderId}`);
        totalCost = response.data.total_price;
        totalCostDisplay.innerHTML = `<strong>${t('totalCost')}: ${totalCost.toFixed(2)} ${t('currency')}</strong>`;
        updateAmount();
    } catch (error) {
        showAlert(t('errorCalculatingTotal'), 'danger');
    } finally {
        showLoading(false);
    }
}

async function addPayment() {
    const data = {
        order_id: parseInt(document.getElementById('orderId').value),
        amount: parseFloat(document.getElementById('amount').value),
        discount: parseFloat(document.getElementById('discount').value) || 0,
        payment_method: document.getElementById('paymentMethod').value
    };
    if (!data.order_id || isNaN(data.amount) || data.amount <= 0) {
        showAlert(t('enterValidData'), 'warning'); return;
    }
    showLoading(true);
    try {
        const response = await axios.post(`${API_BASE}/payments`, data);
        showAlert(response.data.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        await loadSection('payments');
    } catch (error) {
        showAlert(error.response?.data?.error || t('errorAddingPayment'), 'danger');
    } finally {
        showLoading(false);
    }
}

async function showPaymentDetailsModal(orderId) {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/payments/order/${orderId}`);
        const { payments } = response.data;
        const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
        
        document.getElementById('paymentDetailsModalLabel').textContent = `${t('paymentDetailsForOrder').replace('{id}', orderId)}`;
        document.getElementById('paymentDetailsContent').innerHTML = `
            <table class="table table-hover">
                <thead><tr><th>${t('amount')}</th><th>${t('discount')}</th><th>${t('paymentMethod')}</th><th>${t('paymentHistory')}</th></tr></thead>
                <tbody>${payments.map(p => `<tr><td>${p.amount.toFixed(2)}</td><td>${(p.discount || 0).toFixed(2)}</td><td>${p.payment_method}</td><td>${new Date(p.paid_at).toLocaleString()}</td></tr>`).join('')}</tbody>
            </table>
            <p class="fw-bold mt-3 text-end">${t('totalPayments')}: ${totalPaid.toFixed(2)} ${t('currency')}</p>
        `;
        new bootstrap.Modal(document.getElementById('paymentDetailsModal')).show();
    } catch (error) {
        showAlert(t('errorFetchingPaymentDetails'), 'danger');
    } finally {
        showLoading(false);
    }
}

function filterOrders() {
    const searchInput = document.getElementById('orderSearch').value.toLowerCase();
    const select = document.getElementById('orderId');
    for (let i = 1; i < select.options.length; i++) {
        select.options[i].style.display = select.options[i].text.toLowerCase().includes(searchInput) ? '' : 'none';
    }
}

async function exportReport(format) {
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    if (!startDate || !endDate) { showAlert(t('selectDateRangeFirst'), 'warning'); return; }
    showAlert(t('preparingExport').replace('{format}', format.toUpperCase()), 'info');
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/payments/report`, {
            params: { start_date: startDate, end_date: endDate, per_page: 10000 }
        });
        const { payments } = response.data;
        if (payments.length === 0) { showAlert(t('noDataToExport'), 'warning'); return; }
        if (format === 'csv') exportAsCSV(payments);
    } catch (error) {
        showAlert(t('errorExportingReport'), 'danger');
    } finally {
        showLoading(false);
    }
}

function exportAsCSV(payments) {
    const headers = [t('orderId'), t('amount'), t('discount'), t('paymentMethod'), t('orderStatus'), t('paymentDate')];
    const rows = payments.map(p => [ p.order_id, p.amount.toFixed(2), (p.discount || 0).toFixed(2), p.payment_method || 'N/A', p.order_status || 'N/A', `"${new Date(p.paid_at).toLocaleString()}"` ].join(','));
    const csvContent = "\uFEFF" + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `payments_report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
// ===================================================================================
// Utility Functions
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

function logout() {
    if (confirm(t('confirmLogout'))) {
        localStorage.removeItem('device_role');
        window.location.href = '/index.html';
    }
}