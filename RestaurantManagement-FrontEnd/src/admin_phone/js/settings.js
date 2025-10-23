// This file contains logic specific to the settings page.

/**
 * ✨ UPDATED: Shows/hides the main loading overlay by toggling a class.
 */
function showLoading(show) {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
        overlay.classList.toggle('active', show);
    }
}

/**
 * ✨ UPDATED: Displays a custom alert notification.
 * @param {string} messageKey - The translation key for the message.
 * @param {string} type - The alert type ('success', 'danger', 'warning', 'info').
 */
function showAlert(messageKey, type = 'danger') {
    const alertContainer = document.getElementById('alert-container');
    const alertMessage = document.getElementById('alert-message');
    
    alertMessage.textContent = t(messageKey) || messageKey;
    
    // Maps bootstrap types to custom CSS classes
    const typeMap = {
        'danger': 'alert-danger',
        'success': 'alert-success',
        'warning': 'alert-warning',
        'info': 'alert-info'
    };
    
    // Reset classes and apply the new ones
    alertContainer.className = `alert-custom ${typeMap[type] || 'alert-danger'}`;
    
    // Show alert and hide after 5 seconds
    alertContainer.classList.add('show');
    setTimeout(() => {
        alertContainer.classList.remove('show');
    }, 5000);
}

function showGenerateDataModal() {
    let existingModal = document.getElementById('generateDataModal');
    if (existingModal) existingModal.remove();

    const modalHtml = `
        <div class="modal fade" id="generateDataModal" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content">
              <div class="modal-header-custom">
                <h3 class="modal-title">${t('generateTestData')}</h3>
                <button type="button" class="modal-close" data-bs-dismiss="modal"><i class="bi bi-x-lg"></i></button>
              </div>
              <div class="modal-body">
                <p>${t('enterNumberOfRecordsToGenerate')}</p>
                <form id="generate-data-form" class="row g-3">
                  <div class="col-md-6 col-lg-4 form-group-custom">
                    <label for="num-tables-input" class="form-label">${t('manageTables')}</label>
                    <input type="number" class="form-control" id="num-tables-input" value="10" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4 form-group-custom">
                    <label for="num-waiters-input" class="form-label">${t('manageWaiters')}</label>
                    <input type="number" class="form-control" id="num-waiters-input" value="5" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4 form-group-custom">
                    <label for="num-categories-input" class="form-label">${t('manageCategories')}</label>
                    <input type="number" class="form-control" id="num-categories-input" value="3" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4 form-group-custom">
                    <label for="num-ingredients-input" class="form-label">${t('manageIngredients')}</label>
                    <input type="number" class="form-control" id="num-ingredients-input" value="50" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4 form-group-custom">
                    <label for="num-menu-items-input" class="form-label">${t('manageItems')}</label>
                    <input type="number" class="form-control" id="num-menu-items-input" value="20" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4 form-group-custom">
                    <label for="num-reservations-input" class="form-label">${t('manageReservations')}</label>
                    <input type="number" class="form-control" id="num-reservations-input" value="25" min="0">
                  </div>
                  <div class="col-12"><hr class="divider"/></div>
                  <div class="col-md-6 form-group-custom">
                    <label for="num-active-orders-input" class="form-label">${t('activeOrders')}</label>
                    <input type="number" class="form-control" id="num-active-orders-input" value="5" min="0">
                  </div>
                  <div class="col-md-6 form-group-custom">
                    <label for="num-orders-input" class="form-label">${t('archivedOrders')}</label>
                    <input type="number" class="form-control" id="num-orders-input" value="1000" min="0">
                  </div>
                </form>
              </div>
              <div class="modal-actions">
                <button type="button" class="btn-touch btn-cancel" data-bs-dismiss="modal">${t('close')}</button>
                <button type="button" class="btn-touch btn-primary-custom" id="confirmGenerateBtn">${t('generate')}</button>
              </div>
            </div>
          </div>
        </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    const generateModal = new bootstrap.Modal(document.getElementById('generateDataModal'));
    
    document.getElementById('confirmGenerateBtn').onclick = () => {
        confirmAndGenerateData();
        generateModal.hide();
    };

    generateModal.show();
}

async function confirmAndGenerateData() {
    const counts = {
        tables: parseInt(document.getElementById('num-tables-input').value, 10) || 0,
        waiters: parseInt(document.getElementById('num-waiters-input').value, 10) || 0,
        categories: parseInt(document.getElementById('num-categories-input').value, 10) || 0,
        ingredients: parseInt(document.getElementById('num-ingredients-input').value, 10) || 0,
        menu_items: parseInt(document.getElementById('num-menu-items-input').value, 10) || 0,
        reservations: parseInt(document.getElementById('num-reservations-input').value, 10) || 0,
        active_orders: parseInt(document.getElementById('num-active-orders-input').value, 10) || 0,
        archived_orders: parseInt(document.getElementById('num-orders-input').value, 10) || 0,
    };

    const totalRecords = Object.values(counts).reduce((sum, value) => sum + value, 0);
    if (totalRecords <= 0) {
        showAlert('noRecordsToGenerate', 'warning');
        return;
    }

    if (!confirm(t('confirmTestDataGeneration').replace('{count}', totalRecords))) {
        return;
    }

    showLoading(true);
    try {
        const response = await axios.post(`${API_BASE}/settings/database/generate-data`, counts);
        showAlert(response.data.message || 'testDataGeneratedSuccess', 'success');
    } catch (error) {
        console.error("Error generating test data:", error);
        showAlert(error.response?.data?.error || 'errorGeneratingTestData');
    } finally {
        showLoading(false);
    }
}

function preparePasswordForm(role) {
    document.getElementById('role').value = role;
    document.getElementById('resourceModalLabel').textContent = `${t('changePasswordFor')} ${t(role)}`;
    document.getElementById('new-password').value = '';
    document.getElementById('confirm-password').value = '';
}

async function loadSettings() {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/settings/passwords`);
        const passwordsStatus = response.data.passwords;
        
        const statusMap = passwordsStatus.reduce((map, item) => {
            map[item.role] = item.has_password;
            return map;
        }, {});

        ['admin', 'chef', 'cashier', 'waiter'].forEach(role => {
            const el = document.getElementById(`${role}-password`);
            if (el) {
                el.textContent = statusMap[role] ? "********" : (t('notSet') || 'غير معين');
            }
        });

        const isTouchMode = localStorage.getItem('isTouchMode') === 'true';
        const touchModeSwitch = document.getElementById('touchModeSwitch');
        if (touchModeSwitch) {
            touchModeSwitch.checked = isTouchMode;
        }

    } catch (error) {
        console.error("Error fetching passwords:", error);
        showAlert('errorFetchingPasswords');
    } finally {
        showLoading(false);
    }
}


async function updatePassword(event) {
    event.preventDefault();
    const role = document.getElementById('role').value;
    const password = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    if (!password || password !== confirmPassword) {
        showAlert('passwordsMismatch', 'warning');
        return;
    }
    
    try {
        await axios.put(`${API_BASE}/settings/passwords`, { role, password });
        showAlert('passwordUpdatedSuccess', 'success');
        bootstrap.Modal.getInstance(document.getElementById('resourceModal')).hide();
        await loadSettings();
    } catch (error) {
        showAlert('errorUpdatingPassword');
    }
}

async function deletePassword(role) {
    if (!confirm(`${t('confirmDelete')} ${t(role)}?`)) {
        return;
    }
    try {
        await axios.delete(`${API_BASE}/settings/passwords`, { data: { role } });
        showAlert('passwordDeletedSuccess', 'success');
        await loadSettings();
    } catch (error) {
        showAlert('errorDeletingPassword');
    }
}

async function handleExport(format) {
    if (!confirm(t('confirmExportDatabase'))) return;
    showLoading(true);

    const extensionMap = {
        sql: '.sql',
        json: '.json',
        csv: '.zip'
    };
    const extension = extensionMap[format];

    try {
        const response = await axios.get(`${API_BASE}/settings/database/export?format=${format}`, {
            responseType: 'blob'
        });
        
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        const today = new Date().toISOString().slice(0, 10);
        
        link.setAttribute('download', `backup_${today}${extension}`);
        
        document.body.appendChild(link);
        link.click();
        link.remove();
        showAlert('databaseExportedSuccess', 'success');
    } catch (error) {
        console.error("Error exporting database:", error);
        showAlert(error.response?.data?.error || 'errorExportingDatabase');
    } finally {
        showLoading(false);
    }
}

async function importDatabase(event) {
    const file = event.target.files[0];
    if (!file) return;

    const allowedExtensions = ['.sql', '.json', '.zip'];
    const fileIsValid = allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext));

    if (!fileIsValid) {
        showAlert('invalidImportFileType', 'warning');
        return;
    }

    if (!confirm(t('confirmImportDatabase'))) return;
    
    const formData = new FormData();
    formData.append('backup_file', file);

    showLoading(true);
    try {
        await axios.post(`${API_BASE}/settings/database/import`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        showAlert('databaseImportedSuccess', 'success');
    } catch (error) {
        console.error("Error importing database:", error);
        showAlert(error.response?.data?.error || 'errorImportingDatabase');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

async function createArchive() {
    if (!confirm(t('archiveWarning1'))) {
        showAlert(t('archiveCancelled'), 'info');
        return;
    }
    if (!confirm(t('archiveWarning2'))) {
        showAlert(t('archiveCancelled'), 'info');
        return;
    }

    showLoading(true);
    try {
        const response = await axios.post(`${API_BASE}/settings/archives`);
        showAlert(response.data.message, 'success');

        const archiveFile = response.data.archive_file;
        if (archiveFile) {
            const downloadUrl = `${API_BASE}/settings/archives/download/${archiveFile}`;
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', archiveFile);
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
    } catch (error) {
        showAlert(error.response?.data?.error || 'errorCreatingArchive');
    } finally {
        showLoading(false);
    }
}

async function showRestoreModal() {
    showLoading(true);
    try {
        const response = await axios.get(`${API_BASE}/settings/archives`);
        const archives = response.data.archives;

        if (!archives || archives.length === 0) {
            showAlert('noArchivesFound', 'info');
            return;
        }

        let modal = document.getElementById('restoreArchiveModal');
        if (modal) modal.remove();

        const modalHtml = `
            <div class="modal fade" id="restoreArchiveModal" tabindex="-1">
              <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content">
                  <div class="modal-header-custom">
                    <h3 class="modal-title">${t('restoreFromArchive')}</h3>
                    <button type="button" class="modal-close" data-bs-dismiss="modal"><i class="bi bi-x-lg"></i></button>
                  </div>
                  <div class="modal-body">
                    <p>${t('selectArchiveToRestore')}</p>
                    <form id="restore-form">
                      ${archives.map(file => `
                        <div class="form-check mb-2">
                          <input class="form-check-input" type="radio" name="archive_file" value="${file}" id="archive-${file}">
                          <label class="form-check-label" for="archive-${file}">${file}</label>
                        </div>
                      `).join('')}
                    </form>
                  </div>
                  <div class="modal-actions">
                    <button type="button" class="btn-touch btn-cancel" data-bs-dismiss="modal">${t('close')}</button>
                    <button type="button" class="btn-touch btn-primary-custom" id="confirmRestoreBtn">${t('restore')}</button>
                  </div>
                </div>
              </div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        const restoreModal = new bootstrap.Modal(document.getElementById('restoreArchiveModal'));
        
        document.getElementById('confirmRestoreBtn').onclick = async () => {
            const selectedFile = document.querySelector('input[name="archive_file"]:checked');
            if (selectedFile) {
                await restoreFromArchive(selectedFile.value);
                restoreModal.hide();
            } else {
                showAlert('selectArchiveFile', 'warning');
            }
        };
        restoreModal.show();
    } catch (error) {
        showAlert('errorFetchingArchives');
    } finally {
        showLoading(false);
    }
}

async function restoreFromArchive(archiveFile) {
    if (!confirm(`${t('confirmRestoreFrom')} ${archiveFile}?`)) return;

    showLoading(true);
    try {
        await axios.post(`${API_BASE}/settings/archives/restore`, { archive_file: archiveFile });
        showAlert('restoreSuccess', 'success');
    } catch (error) {
        showAlert('errorRestoringArchive');
    } finally {
        showLoading(false);
    }
}

async function deleteAllData() {
    if (!confirm(t('deleteAllDataWarning1'))) {
        showAlert('operationCancelled', 'info');
        return;
    }
    if (!confirm(t('deleteAllDataWarning2'))) {
        showAlert('operationCancelled', 'info');
        return;
    }

    showLoading(true);
    try {
        const response = await axios.delete(`${API_BASE}/settings/database/all-data`);
        showAlert(response.data.message || 'allDataDeletedSuccess', 'success');
        setTimeout(() => window.location.reload(), 2000);
    } catch (error) {
        showAlert(error.response?.data?.error || 'errorDeletingAllData');
    } finally {
        showLoading(false);
    }
}

function toggleTouchMode() {
    const isEnabled = document.getElementById('touchModeSwitch').checked;
    localStorage.setItem('isTouchMode', isEnabled);
    let currentPath = window.location.pathname;
    // Redirect logic assumes 'admin' and 'admin_phone' are sibling directories.
    let newPath = isEnabled 
        ? currentPath.replace('/admin/', '/admin_phone/') 
        : currentPath.replace('/admin_phone/', '/admin/');
    window.location.href = newPath;
}

function logout() {
    const confirmationMessage = t('confirmLogout') || 'هل أنت متأكد من تسجيل الخروج؟';
    if (confirm(confirmationMessage)) {
        localStorage.removeItem('device_role');
        window.location.href = '/index.html';
    }
}

// Initial page load sequence
window.onload = async () => {
    await initializePage(); 
    await loadSettings();

    // --- ✨ NEW: Sidebar Menu Toggle Logic ---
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

    // --- ✨ UPDATED: More Robust Event Listeners ---
    document.querySelectorAll('.dropdown-menu .dropdown-item').forEach(item => {
        item.addEventListener('click', (event) => {
            event.preventDefault();
            const format = item.getAttribute('data-format');
            if(format) handleExport(format);
        });
    });
    
    // Create a single file input for reuse
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.sql,.json,.zip'; 
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', importDatabase);
    document.body.appendChild(fileInput);

    // Attach listeners using element IDs
    document.getElementById('import-btn')?.addEventListener('click', () => fileInput.click());
    document.getElementById('archive-btn')?.addEventListener('click', createArchive);
    document.getElementById('restore-btn')?.addEventListener('click', showRestoreModal);
    document.getElementById('generate-data-btn')?.addEventListener('click', showGenerateDataModal);
    document.getElementById('delete-all-data-btn')?.addEventListener('click', deleteAllData);
    document.getElementById('touchModeSwitch')?.addEventListener('change', toggleTouchMode);
};