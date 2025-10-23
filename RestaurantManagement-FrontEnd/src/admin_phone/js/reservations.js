// ===================================================================================
// API Configuration & Global State
// ===================================================================================
const RESERVATIONS_API = `http://${BASE_URL}/api/reservations`;
const TABLES_API = `http://${BASE_URL}/api/tables`;
let allTables = [];

// ===================================================================================
// Initialization
// ===================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    await initializePage(); // من main.js
    showLoading(true);
    setupEventListeners();
    try {
        await loadInitialData();
    } catch (error) {
        handleError(error, 'errorLoadingInitialData');
    } finally {
        showLoading(false);
    }
});

async function loadInitialData() {
    const datePicker = document.getElementById('datePicker');
    const today = new Date().toISOString().split('T')[0];
    datePicker.value = today;

    const response = await axios.get(TABLES_API);
    allTables = response.data.tables;
    
    await loadReservations(today);
}

// ===================================================================================
// Event Listeners
// ===================================================================================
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
// Core Functions
// ===================================================================================
async function loadReservations(date) {
    if (!date) return;
    const content = document.getElementById('section-content');
    content.innerHTML = '';
    showLoading(true);

    try {
        const response = await axios.get(`${RESERVATIONS_API}?date=${date}`);
        const reservations = response.data.reservations;
        
        let reservationsHtml = `<div class="settings-card">`;
        if (reservations.length === 0) {
            reservationsHtml += `<div class="alert alert-info" data-translate="noReservationsForToday"></div>`;
        } else {
            reservationsHtml += `
                <div class="table-responsive">
                    <table class="table table-hover">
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
                                    <td>${new Date(res.reservation_time).toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' })}</td>
                                    <td>
                                        <select class="form-select form-select-sm status-select" onchange="updateReservationStatus(${res.id}, this.value)">
                                            <option value="confirmed" ${res.status === 'confirmed' ? 'selected' : ''}>${t('confirmed')}</option>
                                            <option value="cancelled" ${res.status === 'cancelled' ? 'selected' : ''}>${t('cancelled')}</option>
                                            <option value="completed" ${res.status === 'completed' ? 'selected' : ''}>${t('completed')}</option>
                                        </select>
                                    </td>
                                    <td>
                                        <button class="btn-touch btn-sm btn-danger-custom" onclick="deleteReservation(${res.id})"><i class="bi bi-trash"></i></button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }
        reservationsHtml += `</div>`;
        content.innerHTML = reservationsHtml;
        updateUI();

    } catch (error) {
        handleError(error, 'errorLoadingReservations');
    } finally {
        showLoading(false);
    }
}

function showAddReservationModal() {
    document.getElementById('resourceModalLabel').textContent = t('addReservation');
    const modalBody = document.querySelector('#resourceModal .modal-body');
    
    modalBody.innerHTML = `
        <div class="form-group-custom">
            <label for="customer_name" data-translate="customerName"></label>
            <input type="text" id="customer_name" required>
        </div>
        <div class="form-group-custom">
            <label for="party_size" data-translate="partySize"></label>
            <input type="number" id="party_size" min="1" required>
        </div>
        <div class="form-group-custom">
            <label for="table_id" data-translate="selectTable"></label>
            <select id="table_id" required>
                <option value="" selected disabled>${t('selectTableDefault')}</option>
                ${allTables.map(tbl => `<option value="${tbl.id}">${t('table')} ${tbl.table_number} (${t('capacity')}: ${tbl.capacity})</option>`).join('')}
            </select>
        </div>
        <div class="form-group-custom">
            <label for="reservation_time" data-translate="reservationDateTime"></label>
            <input type="datetime-local" id="reservation_time" required>
        </div>
    `;

    document.getElementById('resourceForm').onsubmit = addReservation;
    updateUI();
    new bootstrap.Modal(document.getElementById('resourceModal')).show();
}

async function addReservation(event) {
    event.preventDefault();
    const reservationData = {
        customer_name: document.getElementById('customer_name').value,
        party_size: parseInt(document.getElementById('party_size').value),
        table_id: parseInt(document.getElementById('table_id').value),
        reservation_time: document.getElementById('reservation_time').value.replace('T', ' ') + ':00'
    };

    if (!reservationData.customer_name || !reservationData.party_size || !reservationData.table_id || !reservationData.reservation_time) {
        showAlert(t('fillAllFields'), 'warning');
        return;
    }

    try {
        await axios.post(RESERVATIONS_API, reservationData);
        showAlert(t('successReservationSaved'), 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        const date = reservationData.reservation_time.split(' ')[0];
        document.getElementById('datePicker').value = date;
        await loadReservations(date);
    } catch (error) {
        handleError(error, 'errorSavingReservation');
    }
}

async function updateReservationStatus(reservationId, status) {
    try {
        await axios.put(`${RESERVATIONS_API}/${reservationId}`, { status });
        showAlert(t('successStatusUpdated'), 'success');
        // لا داعي لإعادة تحميل الصفحة بالكامل، يمكن فقط تغيير لون الحقل أو إظهار تأكيد بسيط
    } catch (error) {
        handleError(error, 'errorUpdatingStatus');
        await loadReservations(document.getElementById('datePicker').value); // إعادة تحميل عند الخطأ
    }
}

async function deleteReservation(reservationId) {
    if (!confirm(t('confirmDeleteReservation'))) return;
    try {
        await axios.delete(`${RESERVATIONS_API}/${reservationId}`);
        showAlert(t('successReservationDeleted'), 'success');
        await loadReservations(document.getElementById('datePicker').value);
    } catch (error) {
        handleError(error, 'errorDeletingReservation');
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