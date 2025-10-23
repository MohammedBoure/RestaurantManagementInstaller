// Assume API_BASE_URL, ORDERS_API_URL, etc., are defined in config.js
// Also assume a global translation function t(key) is available.
const API_BASE_URL = `http://${BASE_URL}/api/payments`;
const ORDERS_API_URL = `http://${BASE_URL}/api/orders`;
const ORDER_ITEMS_API_URL = `http://${BASE_URL}/api/order_items`;

let unpaidOrders = [];
let currentPaymentDetailsModal = null;
let totalCost = 0;
let amountByDateChart = null;
let transactionsByDateChart = null;

let currentReportPage = 1;
let currentStatsPage = 1;
let netProfitData = null;

async function loadSection(section) {
    showLoadingSpinner();
    try {
        if (section === 'payments') {
            unpaidOrders = await fetchUnpaidOrders();
            renderPaymentsForm();
            await generateNetProfitReport();
            await generatePaymentReport();
            await generatePaymentStatistics();
        }
    } catch (error) {
        console.error('Error in loadSection:', error);
        showAlert('danger', t('errorLoadingData').replace('{error}', error.message));
    } finally {
        hideLoadingSpinner();
    }
}

async function fetchUnpaidOrders() {
    const response = await axios.get(`${ORDERS_API_URL}/unpaid`);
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

function renderPaymentsForm() {
    const { startDate, endDate } = getDefaultDateRange();
    const content = document.getElementById('section-content');
    content.innerHTML = `
        <div class="card mb-4">
            <div class="card-body">
                <div class="d-flex justify-content-between mb-3">
                    <h4>${t('managePayments')}</h4>
                    <button class="btn btn-primary" onclick="showAddPaymentModal()">${t('addPayment')}</button>
                </div>
                <form id="paymentForm" class="row g-3 mb-3">
                    <div class="col-md-5">
                        <label for="startDate" class="form-label">${t('startDate')}</label>
                        <input type="date" class="form-control" id="startDate" value="${startDate}" required>
                    </div>
                    <div class="col-md-5">
                        <label for="endDate" class="form-label">${t('endDate')}</label>
                        <input type="date" class="form-control" id="endDate" value="${endDate}" required>
                    </div>
                    <div class="col-md-2 d-flex align-items-end">
                        <button type="submit" class="btn btn-primary w-100">${t('viewData')}</button>
                    </div>
                </form>
                <div class="card mb-3">
                    <div class="card-body">
                        <h5 class="card-title">${t('paymentSummary')}</h5>
                        <div id="summaryStats"></div>
                    </div>
                </div>
                <div class="row mb-3">
                    <div class="col-md-6"><div class="card"><div class="card-body"><h5 class="card-title">${t('totalAmountByDate')}</h5><canvas id="amountByDateChart"></canvas></div></div></div>
                    <div class="col-md-6"><div class="card"><div class="card-body"><h5 class="card-title">${t('transactionCountByDate')}</h5><canvas id="transactionsByDateChart"></canvas></div></div></div>
                </div>
                <ul class="nav nav-tabs mb-3">
                    <li class="nav-item"><a class="nav-link active" data-bs-toggle="tab" href="#detailedReport">${t('detailedReport')}</a></li>
                    <li class="nav-item"><a class="nav-link" data-bs-toggle="tab" href="#statistics">${t('dailyStatistics')}</a></li>
                </ul>
                <div class="tab-content">
                    <div class="tab-pane fade show active" id="detailedReport">
                        <div class="d-flex justify-content-end mb-2">
                            <div class="btn-group">
                                <button type="button" class="btn btn-secondary dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false"><i class="bi bi-download"></i> ${t('exportReport')}</button>
                                <ul class="dropdown-menu dropdown-menu-end">
                                    <li><a class="dropdown-item" href="#" onclick="exportReport('csv')">${t('exportAsCSV')}</a></li>
                                </ul>
                            </div>
                        </div>
                        <div class="table-responsive"><div id="reportResults"></div></div>
                        <div id="reportPagination" class="d-flex justify-content-center mt-3"></div>
                    </div>
                    <div class="tab-pane fade" id="statistics">
                        <div class="table-responsive"><div id="statisticsResults"></div></div>
                        <div id="statsPagination" class="d-flex justify-content-center mt-3"></div>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.getElementById('paymentForm').onsubmit = async (e) => {
        e.preventDefault();
        currentReportPage = 1;
        currentStatsPage = 1;
        await generateNetProfitReport();
        await generatePaymentReport();
        await generatePaymentStatistics();
    };
}

async function generateNetProfitReport() {
    // ✅ التصحيح: تنقية قيم التواريخ قبل استخدامها
    const startDate = document.getElementById('startDate').value.substring(0, 10);
    const endDate = document.getElementById('endDate').value.substring(0, 10);
    if (!startDate || !endDate) return;

    try {
        const response = await axios.get(`${API_BASE_URL}/net-profit`, {
            params: { start_date: startDate, end_date: endDate }
        });
        netProfitData = response.data;
    } catch (error) {
        netProfitData = null;
        console.error('Error fetching net profit:', error);
        showAlert('warning', t('errorFetchingProfit') || 'Could not fetch net profit data.');
    }
}

async function generatePaymentReport(page = 1) {
    currentReportPage = page;
    // ✅ التصحيح: تنقية قيم التواريخ قبل استخدامها
    const startDate = document.getElementById('startDate').value.substring(0, 10);
    const endDate = document.getElementById('endDate').value.substring(0, 10);
    if (!startDate || !endDate) {
        showAlert('warning', t('selectDateRangeFirst'));
        return;
    }
    showLoadingSpinner();
    try {
        const response = await axios.get(`${API_BASE_URL}/report`, {
            params: { start_date: startDate, end_date: endDate, page: currentReportPage, per_page: 15 }
        });
        const { payments, total, total_pages } = response.data;
        renderPaymentReport(payments, total);
        renderPagination('reportPagination', total_pages, currentReportPage, 'generatePaymentReport');
    } catch (error) {
        showAlert('danger', error.response?.data?.error || t('errorFetchingReport'));
    } finally {
        hideLoadingSpinner();
    }
}

function renderPaymentReport(payments, total) {
    const totalAmount = payments.reduce((sum, payment) => sum + payment.amount, 0);
    const totalDiscount = payments.reduce((sum, payment) => sum + (payment.discount || 0), 0);
    const reportResults = document.getElementById('reportResults');
    reportResults.innerHTML = `
        <table class="table table-striped table-hover">
            <thead class="table-dark">
                <tr>
                    <th>${t('orderId')}</th>
                    <th>${t('amount')}</th>
                    <th>${t('discount')}</th>
                    <th>${t('paymentMethod')}</th>
                    <th>${t('orderStatus')}</th>
                    <th>${t('paymentDate')}</th>
                </tr>
            </thead>
            <tbody>
                ${payments.map(p => `
                    <tr>
                        <td><a href="#" onclick="showPaymentDetailsModal(${p.order_id})">${p.order_id}</a></td>
                        <td>${p.amount.toFixed(2)}</td>
                        <td>${(p.discount || 0).toFixed(2)}</td>
                        <td>${p.payment_method || 'N/A'}</td>
                        <td>${p.order_status || 'N/A'}</td>
                        <td>${new Date(p.paid_at).toLocaleString()}</td>
                    </tr>
                `).join('') || `<tr><td colspan="6" class="text-center">${t('noDataAvailable')}</td></tr>`}
            </tbody>
        </table>
    `;
    renderSummaryStats(totalAmount, totalDiscount, total);
}

async function generatePaymentStatistics(page = 1) {
    currentStatsPage = page;
    // ✅ التصحيح: تنقية قيم التواريخ قبل استخدامها
    const startDate = document.getElementById('startDate').value.substring(0, 10);
    const endDate = document.getElementById('endDate').value.substring(0, 10);
    if (!startDate || !endDate) return;
    showLoadingSpinner();
    try {
        const response = await axios.get(`${API_BASE_URL}/statistics`, {
            params: { start_date: startDate, end_date: endDate, page: currentStatsPage, per_page: 15 }
        });
        const { statistics, total_pages } = response.data;
        renderPaymentStatistics(statistics);
        renderPagination('statsPagination', total_pages, currentStatsPage, 'generatePaymentStatistics');
        await updateChartsWithFullData(startDate, endDate);
    } catch (error) {
        showAlert('danger', error.response?.data?.error || t('errorFetchingStats'));
    } finally {
        hideLoadingSpinner();
    }
}

async function updateChartsWithFullData(startDate, endDate) {
    try {
        // ✅ التصحيح: تنقية قيم التواريخ قبل استخدامها (للاتساق)
        const cleanStartDate = startDate.substring(0, 10);
        const cleanEndDate = endDate.substring(0, 10);
        const response = await axios.get(`${API_BASE_URL}/statistics`, {
            params: { start_date: cleanStartDate, end_date: cleanEndDate, per_page: 1000 }
        });
        renderCharts(aggregateStatistics(response.data.statistics));
    } catch (error) {
        console.error('Error fetching full statistics for charts:', error);
    }
}

function aggregateStatistics(statistics) {
    const aggregated = {};
    statistics.forEach(stat => {
        const date = stat.payment_date;
        if (!aggregated[date]) {
            aggregated[date] = { payment_date: date, payment_count: 0, total_amount: 0, total_discount: 0 };
        }
        aggregated[date].payment_count += stat.payment_count;
        aggregated[date].total_amount += stat.total_amount;
        aggregated[date].total_discount += stat.total_discount;
    });
    return Object.values(aggregated).sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date));
}

// ✅ التعديل: تحديث كامل للدالة لعرض إحصائيات شاملة وواضحة
function renderSummaryStats(totalAmount, totalDiscount, totalTransactions) {
    const summaryStats = document.getElementById('summaryStats');
    
    // في حال عدم توفر بيانات الربح، نعرض رسالة بسيطة
    if (!netProfitData) {
        summaryStats.innerHTML = `<p>${t('profitDataNotAvailable') || 'Profit data is being calculated...'}</p>`;
        return;
    }

    // استخدام البيانات الدقيقة من netProfitData لعرض التقرير المالي
    const { total_revenue, total_discounts, total_ingredient_cost, net_profit } = netProfitData;
    const net_revenue = total_revenue - total_discounts;

    // تحديد لون صافي الربح (أخضر للربح، أحمر للخسارة)
    const profitClass = net_profit >= 0 ? 'text-success' : 'text-danger';

    // بناء الهيكل الجديد للإحصائيات
    summaryStats.innerHTML = `
        <div class="financial-summary">
            <div class="summary-item">
                <span><i class="bi bi-graph-up-arrow text-primary"></i> ${t('grossRevenue') || 'إجمالي المداخيل (قبل الخصم)'}</span>
                <strong class="text-primary">${total_revenue.toFixed(2)} ${t('currency')}</strong>
            </div>
            <div class="summary-item">
                <span><i class="bi bi-tag-fill text-warning"></i> ${t('totalDiscounts') || 'إجمالي الخصومات الممنوحة'}</span>
                <strong class="text-warning">-${total_discounts.toFixed(2)} ${t('currency')}</strong>
            </div>
            <div class="summary-item summary-total">
                <span><i class="bi bi-receipt text-info"></i> ${t('netRevenue') || 'صافي المداخيل (بعد الخصم)'}</span>
                <strong class="text-info">${net_revenue.toFixed(2)} ${t('currency')}</strong>
            </div>
            
            <hr class="my-2">

            <div class="summary-item">
                <span><i class="bi bi-cart4 text-danger"></i> ${t('totalIngredientCost') || 'إجمالي تكلفة المكونات'}</span>
                <strong class="text-danger">-${total_ingredient_cost.toFixed(2)} ${t('currency')}</strong>
            </div>

            <hr class="my-3">

            <div class="summary-item final-profit">
                <span><i class="bi bi-cash-coin ${profitClass}"></i> ${t('netProfit') || 'صافي الربح / الخسارة'}</span>
                <strong class="${profitClass} fs-4">${net_profit.toFixed(2)} ${t('currency')}</strong>
            </div>
        </div>
    `;
}

function renderPaymentStatistics(statistics) {
    const statsResults = document.getElementById('statisticsResults');
    statsResults.innerHTML = `
        <table class="table table-bordered table-hover">
            <thead class="table-dark">
                <tr>
                    <th>${t('paymentDate')}</th>
                    <th>${t('transaction_count')}</th>
                    <th>${t('total_amount')}</th>
                    <th>${t('total_discount')}</th>
                </tr>
            </thead>
            <tbody>
                ${statistics.map(stat => `
                    <tr>
                        <td>${stat.payment_date}</td>
                        <td>${stat.payment_count}</td>
                        <td>${stat.total_amount.toFixed(2)}</td>
                        <td>${stat.total_discount.toFixed(2)}</td>
                    </tr>
                `).join('') || `<tr><td colspan="4" class="text-center">${t('noDataAvailable')}</td></tr>`}
            </tbody>
        </table>
    `;
}

function renderCharts(statistics) {
    if (amountByDateChart) amountByDateChart.destroy();
    if (transactionsByDateChart) transactionsByDateChart.destroy();
    const labels = statistics.map(s => s.payment_date);
    const amounts = statistics.map(s => s.total_amount);
    const counts = statistics.map(s => s.payment_count);
    amountByDateChart = new Chart(document.getElementById('amountByDateChart'), {
        type: 'line',
        data: { labels, datasets: [{ label: t('chartTotalAmount'), data: amounts, borderColor: '#2c3e50', backgroundColor: 'rgba(44, 62, 80, 0.2)', fill: true, tension: 0.4 }] },
        options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
    transactionsByDateChart = new Chart(document.getElementById('transactionsByDateChart'), {
        type: 'bar',
        data: { labels, datasets: [{ label: t('chartTransactionCount'), data: counts, backgroundColor: '#34495e' }] },
        options: { responsive: true, scales: { y: { beginAtZero: true } } }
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
    const form = document.getElementById('resourceForm');
    document.getElementById('resourceModalLabel').textContent = t('addPayment');
    form.innerHTML = `
        <div class="mb-3"><label for="orderSearch" class="form-label">${t('searchForOrder')}</label><input type="text" class="form-control" id="orderSearch" oninput="filterOrders()" placeholder="${t('searchPlaceholder')}"></div>
        <div class="mb-3"><label for="orderId" class="form-label">${t('theOrder')}</label><select class="form-select" id="orderId" onchange="calculateOrderTotal(this.value)" required><option value="">${t('selectAnOrder')}</option>${unpaidOrders.map(order => `<option value="${order.id}">${t('orderNumber').replace('{id}', order.id)} - ${t('tableNumberid').replace('{id}', order.table_id)}</option>`).join('')}</select></div>
        <div class="mb-3" id="totalCostDisplay"></div>
        <div class="row">
            <div class="col-md-6 mb-3"><label for="discount" class="form-label">${t('discount')}</label><input type="number" class="form-control" id="discount" min="0" step="0.01" value="0" oninput="updateAmount()"></div>
            <div class="col-md-6 mb-3"><label for="amount" class="form-label">${t('amountDue')}</label><input type="number" class="form-control" id="amount" min="0.01" step="0.01" required readonly></div>
        </div>
        <div class="mb-3"><label for="paymentMethod" class="form-label">${t('paymentMethod')}</label><select class="form-select" id="paymentMethod" required><option value="cash" selected>${t('cash')}</option><option value="credit_card">${t('creditCard')}</option><option value="mobile_payment">${t('mobilePayment')}</option></select></div>
    `;
    form.onsubmit = async (e) => { e.preventDefault(); await addPayment(); };
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function calculateOrderTotal(orderId) {
    if (!orderId) {
        document.getElementById('totalCostDisplay').innerHTML = '';
        document.getElementById('amount').value = '';
        totalCost = 0;
        return;
    }
    showLoadingSpinner();
    try {
        const response = await axios.get(`${ORDER_ITEMS_API_URL}/order/${orderId}`);
        totalCost = response.data.total_price;
        document.getElementById('totalCostDisplay').innerHTML = `<p class="fw-bold">${t('totalCost')}: ${totalCost.toFixed(2)} ${t('currency')}</p>`;
        updateAmount();
    } catch (error) {
        showAlert('danger', t('errorCalculatingTotal'));
    } finally {
        hideLoadingSpinner();
    }
}

function updateAmount() {
    const discount = parseFloat(document.getElementById('discount').value) || 0;
    if (discount < 0) { document.getElementById('discount').value = 0; }
    if (discount > totalCost) { document.getElementById('discount').value = totalCost; }
    const finalDiscount = parseFloat(document.getElementById('discount').value) || 0;
    const amount = totalCost - finalDiscount;
    document.getElementById('amount').value = amount.toFixed(2);
}

async function addPayment() {
    const orderId = document.getElementById('orderId').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const discount = parseFloat(document.getElementById('discount').value) || 0;
    const paymentMethod = document.getElementById('paymentMethod').value;
    if (!orderId || isNaN(amount) || amount < 0 || isNaN(discount) || discount < 0) {
        showAlert('warning', t('enterValidData'));
        return;
    }
    const data = { order_id: parseInt(orderId), amount, discount, payment_method: paymentMethod };
    showLoadingSpinner();
    try {
        const response = await axios.post(API_BASE_URL, data);
        showAlert('success', response.data.message);
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        await loadSection('payments');
    } catch (error) {
        showAlert('danger', error.response?.data?.error || t('errorAddingPayment'));
    } finally {
        hideLoadingSpinner();
    }
}

async function showPaymentDetailsModal(orderId) {
    showLoadingSpinner();
    try {
        const response = await axios.get(`${API_BASE_URL}/order/${orderId}`);
        const { payments } = response.data;
        const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
        const content = document.getElementById('paymentDetailsContent');
        content.innerHTML = `
            <h5>${t('paymentDetailsForOrder').replace('{id}', orderId)}</h5>
            <table class="table table-striped">
                <thead><tr><th>${t('amount')}</th><th>${t('discount')}</th><th>${t('paymentMethod')}</th><th>${t('paymentHistory')}</th></tr></thead>
                <tbody>${payments.map(p => `<tr><td>${p.amount.toFixed(2)}</td><td>${(p.discount || 0).toFixed(2)}</td><td>${p.payment_method}</td><td>${new Date(p.paid_at).toLocaleString()}</td></tr>`).join('')}</tbody>
            </table>
            <p class="fw-bold mt-3">${t('totalPayments')}: ${totalPaid.toFixed(2)} ${t('currency')}</p>
        `;
        new bootstrap.Modal(document.getElementById('paymentDetailsModal')).show();
    } catch (error) {
        showAlert('danger', t('errorFetchingPaymentDetails'));
    } finally {
        hideLoadingSpinner();
    }
}

function filterOrders() {
    const searchInput = document.getElementById('orderSearch').value.toLowerCase();
    const select = document.getElementById('orderId');
    for (let i = 1; i < select.options.length; i++) {
        select.options[i].style.display = select.options[i].text.toLowerCase().includes(searchInput) ? '' : 'none';
    }
}

function showLoadingSpinner() {
    document.getElementById('loading-spinner').style.display = 'block';
}

function hideLoadingSpinner() {
    document.getElementById('loading-spinner').style.display = 'none';
}

function showAlert(type, message) {
    const alertContainer = document.getElementById('alert-container');
    const alertMessage = document.getElementById('alert-message');
    if (alertContainer && alertMessage) {
        alertContainer.className = `alert alert-${type} alert-dismissible fade show`;
        alertMessage.textContent = message;
        alertContainer.classList.remove('d-none');
        setTimeout(() => alertContainer.classList.add('d-none'), 5000);
    }
}

async function exportReport(format) {
    // ✅ التصحيح: تنقية قيم التواريخ قبل استخدامها
    const startDate = document.getElementById('startDate').value.substring(0, 10);
    const endDate = document.getElementById('endDate').value.substring(0, 10);
    if (!startDate || !endDate) {
        showAlert('warning', t('selectDateRangeFirst'));
        return;
    }
    showAlert('info', t('preparingExport').replace('{format}', format.toUpperCase()));
    showLoadingSpinner();
    try {
        const response = await axios.get(`${API_BASE_URL}/report`, {
            params: { start_date: startDate, end_date: endDate, page: 1, per_page: 10000 }
        });
        const allPayments = response.data.payments;
        if (allPayments.length === 0) {
            showAlert('warning', t('noDataToExport'));
            return;
        }
        if (format === 'csv') {
            exportAsCSV(allPayments);
        }
    } catch (error) {
        showAlert('danger', t('errorExportingReport'));
    } finally {
        hideLoadingSpinner();
    }
}

function exportAsCSV(payments) {
    const headers = [t('orderId'), t('amount'), t('discount'), t('paymentMethod'), t('orderStatus'), t('paymentDate')];
    const rows = payments.map(p => [
        p.order_id, p.amount.toFixed(2), (p.discount || 0).toFixed(2), p.payment_method || 'N/A', p.order_status || 'N/A', `"${new Date(p.paid_at).toLocaleString('ar-DZ')}"`
    ].join(','));
    const csvContent = "\uFEFF" + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    const today = new Date().toISOString().slice(0, 10);
    link.download = `payments_report_${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}