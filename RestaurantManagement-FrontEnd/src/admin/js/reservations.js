const RESERVATIONS_API = `http://${BASE_URL}/api/reservations`;
const TABLES_API = `http://${BASE_URL}/api/tables`;

let allTables = [];

/**
 * تهيئة صفحة الحجوزات: تحميل الطاولات وتعيين تاريخ اليوم.
 */
async function initializeReservationsPage() {
    const datePicker = document.getElementById('datePicker');
    const today = new Date().toISOString().split('T')[0];
    datePicker.value = today;

    try {
        const response = await axios.get(TABLES_API);
        allTables = response.data.tables || [];
    } catch (error) {
        showAlert('danger', t('errorLoadingTables'));
    }

    // تحميل حجوزات اليوم المحدد
    loadReservations(today);
}

/**
 * تحميل وعرض الحجوزات لتاريخ محدد.
 * @param {string} date - التاريخ بصيغة YYYY-MM-DD.
 */
async function loadReservations(date) {
    if (!date) return;
    const content = document.getElementById('section-content');
    content.innerHTML = `<div class="spinner-border" role="status"><span class="visually-hidden" data-translate="loading"></span></div>`;
    // ترجمة رسالة "جار التحميل" فورًا
    updateUI(localStorage.getItem('lang') || 'ar');

    try {
        const response = await axios.get(`${RESERVATIONS_API}?date=${date}`);
        const reservations = response.data.reservations || [];

        if (reservations.length === 0) {
            content.innerHTML = `<p data-translate="noReservations"></p>`;
        } else {
            content.innerHTML = `
                <table class="table table-striped">
                    <thead>
                        <tr>
                            <th data-translate="customerName"></th>
                            <th data-translate="tableNumber"></th>
                            <th data-translate="partySize"></th>
                            <th data-translate="time"></th>
                            <th data-translate="status"></th>
                            <th data-translate="actions"></th>
                        </tr>
                    </thead>
                    <tbody>
                        ${reservations.map(res => `
                            <tr>
                                <td>${res.customer_name}</td>
                                <td>${res.table_number}</td>
                                <td>${res.party_size}</td>
                                <td>${new Date(res.reservation_time).toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' })}</td>
                                <td>
                                    <select class="form-select form-select-sm" onchange="updateReservationStatus(${res.id}, this.value)">
                                        <option value="confirmed" ${res.status === 'confirmed' ? 'selected' : ''}>${t('confirmed')}</option>
                                        <option value="cancelled" ${res.status === 'cancelled' ? 'selected' : ''}>${t('cancelled')}</option>
                                    </select>
                                </td>
                                <td>
                                    <button class="btn btn-sm btn-danger" onclick="deleteReservation(${res.id})" data-translate="delete"></button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
        }
    } catch (error) {
        showAlert('danger', t('errorLoadingReservations'));
        content.innerHTML = `<p class="text-danger" data-translate="errorLoadingReservations"></p>`;
    } finally {
        // ✨ الخطوة الأهم: ترجمة كل المحتوى الديناميكي بعد إضافته
        updateUI(localStorage.getItem('lang') || 'ar');
    }
}

/**
 * عرض نافذة إضافة حجز جديد.
 */
function showAddReservationModal() {
    const modalTitle = document.getElementById('resourceModalLabel');
    const modalBody = document.querySelector('#resourceModal .modal-body');

    modalTitle.setAttribute('data-translate', 'addReservation');

    modalBody.innerHTML = `
        <div class="mb-3">
            <label for="customer_name" class="form-label" data-translate="customerName"></label>
            <input type="text" id="customer_name" class="form-control" required>
        </div>
        <div class="mb-3">
            <label for="party_size" class="form-label" data-translate="partySize"></label>
            <input type="number" id="party_size" class="form-control" min="1" required>
        </div>
        <div class="mb-3">
            <label for="table_id" class="form-label" data-translate="selectTable"></label>
            <select id="table_id" class="form-select" required>
                <option value="" data-translate="selectTableDefault"></option>
                ${allTables.map(tbl => `<option value="${tbl.id}">${t('table')} ${tbl.table_number} (${t('capacity')}: ${tbl.capacity})</option>`).join('')}
            </select>
        </div>
        <div class="mb-3">
            <label for="reservation_time" class="form-label" data-translate="reservationDateTime"></label>
            <input type="datetime-local" id="reservation_time" class="form-control" required>
        </div>
    `;

    const form = document.getElementById('resourceForm');
    form.onsubmit = addReservation;
    
    // ✨ ترجمة محتوى النافذة قبل عرضها
    updateUI(localStorage.getItem('lang') || 'ar');
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

/**
 * إضافة حجز جديد إلى النظام.
 * @param {Event} event - حدث إرسال النموذج.
 */
async function addReservation(event) {
    event.preventDefault();
    const reservationData = {
        customer_name: document.getElementById('customer_name').value,
        party_size: parseInt(document.getElementById('party_size').value),
        table_id: parseInt(document.getElementById('table_id').value),
        reservation_time: document.getElementById('reservation_time').value.replace('T', ' ') + ':00'
    };

    try {
        await axios.post(RESERVATIONS_API, reservationData);
        showAlert('success', t('successReservationSaved'));
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        
        const date = reservationData.reservation_time.split(' ')[0];
        document.getElementById('datePicker').value = date;
        loadReservations(date);
    } catch (error) {
        showAlert('danger', error.response?.data?.error || t('errorSavingReservation'));
    }
}

/**
 * تحديث حالة الحجز.
 * @param {number} reservationId - معرف الحجز.
 * @param {string} status - الحالة الجديدة.
 */
async function updateReservationStatus(reservationId, status) {
    try {
        await axios.put(`${RESERVATIONS_API}/${reservationId}`, { status });
        showAlert('success', t('successStatusUpdated'));
        // لا داعي لإعادة التحميل هنا لأن الواجهة محدثة بالفعل
    } catch (error) {
        showAlert('danger', error.response?.data?.error || t('errorUpdatingStatus'));
        // في حالة الخطأ، أعد تحميل القائمة لاستعادة الحالة الأصلية
        loadReservations(document.getElementById('datePicker').value);
    }
}

/**
 * حذف حجز من النظام.
 * @param {number} reservationId - معرف الحجز.
 */
async function deleteReservation(reservationId) {
    if (!confirm(t('confirmDeleteReservation'))) return;
    try {
        await axios.delete(`${RESERVATIONS_API}/${reservationId}`);
        showAlert('success', t('successReservationDeleted'));
        loadReservations(document.getElementById('datePicker').value);
    } catch (error) {
        showAlert('danger', error.response?.data?.error || t('errorDeletingReservation'));
    }
}

/**
 * عرض تنبيه للمستخدم.
 * @param {string} type - نوع التنبيه.
 * @param {string} message - الرسالة.
 */
function showAlert(type, message) {
    const container = document.getElementById('alert-container');
    const alert = `
        <div class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="${t('close')}"></button>
        </div>
    `;
    container.innerHTML = alert;
    setTimeout(() => {
        const alertNode = container.querySelector('.alert');
        if (alertNode) new bootstrap.Alert(alertNode).close();
    }, 5000);
}