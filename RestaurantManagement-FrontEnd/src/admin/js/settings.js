// This file contains logic specific to the settings page.

function showLoading(show) {
    document.getElementById('loading-spinner').style.display = show ? 'block' : 'none';
    document.getElementById('section-content').style.display = show ? 'none' : 'block';
}

function showGenerateDataModal() {
    let existingModal = document.getElementById('generateDataModal');
    if (existingModal) existingModal.remove();

    const modalHtml = `
        <div class="modal fade" id="generateDataModal" tabindex="-1">
          <div class="modal-dialog modal-lg">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">${t('generateTestData')}</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body">
                <p>${t('enterNumberOfRecordsToGenerate')}</p>
                <form id="generate-data-form" class="row g-3">
                  
                  <div class="col-md-6 col-lg-4">
                    <label for="num-tables-input" class="form-label">الطاولات (Tables)</label>
                    <input type="number" class="form-control" id="num-tables-input" value="10" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4">
                    <label for="num-waiters-input" class="form-label">${t('waiters')}</label>
                    <input type="number" class="form-control" id="num-waiters-input" value="5" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4">
                    <label for="num-categories-input" class="form-label">${t('categories')}</label>
                    <input type="number" class="form-control" id="num-categories-input" value="3" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4">
                    <label for="num-ingredients-input" class="form-label">المكونات (Ingredients)</label>
                    <input type="number" class="form-control" id="num-ingredients-input" value="50" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4">
                    <label for="num-menu-items-input" class="form-label">${t('menuItems')}</label>
                    <input type="number" class="form-control" id="num-menu-items-input" value="20" min="0">
                  </div>
                  <div class="col-md-6 col-lg-4">
                    <label for="num-reservations-input" class="form-label">الحجوزات (Reservations)</label>
                    <input type="number" class="form-control" id="num-reservations-input" value="25" min="0">
                  </div>
                  <div class="col-12"><hr/></div>
                  <div class="col-md-6">
                    <label for="num-active-orders-input" class="form-label">الطلبات النشطة (Active Orders)</label>
                    <input type="number" class="form-control" id="num-active-orders-input" value="5" min="0">
                  </div>
                  <div class="col-md-6">
                    <label for="num-orders-input" class="form-label">${t('archivedOrders')}</label>
                    <input type="number" class="form-control" id="num-orders-input" value="1000" min="0">
                  </div>

                </form>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">${t('close')}</button>
                <button type="button" class="btn btn-primary" id="confirmGenerateBtn">${t('generate')}</button>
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
/**
 * ✨ NEW: Reads data from the modal, confirms with the user, and sends the request to the API.
 */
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

function showAlert(messageKey, type = 'danger') {
    const alertContainer = document.getElementById('alert-container');
    const alertMessage = document.getElementById('alert-message');
    const translatedMessage = t(messageKey) || messageKey;
    alertMessage.textContent = translatedMessage;
    alertContainer.className = 'alert alert-dismissible fade show';
    alertContainer.classList.add(`alert-${type}`);
    alertContainer.classList.remove('d-none');
    setTimeout(() => {
        alertContainer.classList.add('d-none');
    }, 5000);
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

        // ✨ NEW: Load Touch Mode setting from localStorage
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
        showAlert('passwordsMismatch');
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
        showAlert('invalidImportFileType');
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
        const archiveFile = response.data.archive_file;
        const message = response.data.message;

        showAlert(message, 'success');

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
        console.error("Error creating archive:", error);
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
              <div class="modal-dialog">
                <div class="modal-content">
                  <div class="modal-header">
                    <h5 class="modal-title">${t('restoreFromArchive')}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body">
                    <p>${t('selectArchiveToRestore')}</p>
                    <form id="restore-form">
                      ${archives.map(file => `
                        <div class="form-check">
                          <input class="form-check-input" type="radio" name="archive_file" value="${file}" id="archive-${file}">
                          <label class="form-check-label" for="archive-${file}">${file}</label>
                        </div>
                      `).join('')}
                    </form>
                  </div>
                  <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">${t('close')}</button>
                    <button type="button" class="btn btn-primary" id="confirmRestoreBtn">${t('restore')}</button>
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
        console.error("Error fetching archives:", error);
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
        console.error("Error restoring from archive:", error);
        showAlert('errorRestoringArchive');
    } finally {
        showLoading(false);
    }
}

// ✨ NEW: Function to handle on-demand test data generation.
async function generateTestData() {
    const numOrdersInput = document.getElementById('num-orders-input');
    const numOrders = parseInt(numOrdersInput.value, 10);

    if (isNaN(numOrders) || numOrders <= 0) {
        showAlert('invalidNumberOfOrders', 'warning');
        return;
    }

    if (!confirm(t('confirmTestDataGeneration').replace('{count}', numOrders))) {
        return;
    }

    showLoading(true);
    try {
        const response = await axios.post(`${API_BASE}/settings/database/generate-data`, {
            archived_orders: numOrders
        });
        showAlert(response.data.message || 'testDataGeneratedSuccess', 'success');
    } catch (error) {
        console.error("Error generating test data:", error);
        showAlert(error.response?.data?.error || 'errorGeneratingTestData');
    } finally {
        showLoading(false);
        numOrdersInput.value = '1000'; // Reset to default
    }
}

// ✨ NEW: Function to delete all data with multiple confirmations.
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
        // Optionally, reload the page after a short delay
        setTimeout(() => window.location.reload(), 2000);
    } catch (error) {
        console.error("Error deleting all data:", error);
        showAlert(error.response?.data?.error || 'errorDeletingAllData');
    } finally {
        showLoading(false);
    }
}

function toggleTouchMode() {
    const touchModeSwitch = document.getElementById('touchModeSwitch');
    const isEnabled = touchModeSwitch.checked;
    
    // 1. Save value to localStorage
    localStorage.setItem('isTouchMode', isEnabled); //

    // 2. Determine the new path
    let currentPath = window.location.pathname;
    let newPath;

    if (isEnabled) {
        // إذا تم التفعيل، انتقل إلى مسار الهاتف (admin/settings.html -> admin_phone/settings.html)
        // Note: Assuming 'admin_phone/settings.html' is a page that exists.
        newPath = currentPath.replace('/admin/', '/admin_phone/');
    } else {
        // إذا تم إلغاء التفعيل، انتقل إلى مسار الويب العادي (admin_phone/settings.html -> admin/settings.html)
        newPath = currentPath.replace('/admin_phone/', '/admin/');
    }
    
    // 3. Redirect the user
    // window.location.href is a standard way to redirect
    window.location.href = newPath; 
}



function logout() {
    const confirmationMessage = t('confirmLogout') || 'هل أنت متأكد من تسجيل الخروج؟ سيتم حذف دور الجهاز الحالي.';
    if (confirm(confirmationMessage)) {
        localStorage.removeItem('device_role');
        window.location.href = '/index.html';
    }
}

// Initial page load sequence
window.onload = async () => {
    await initializePage(); 
    await loadSettings();

    // --- Add Event Listeners ---
    
    document.querySelectorAll('.dropdown-item[data-translate^="exportAs"]').forEach(item => {
        item.addEventListener('click', (event) => {
            event.preventDefault();
            const format = item.getAttribute('data-translate').replace('exportAs', '').toLowerCase();
            handleExport(format);
        });
    });

    const importBtn = document.querySelector('span[data-translate="importDatabase"]').parentElement;
    const archiveBtn = document.querySelector('span[data-translate="archiveData"]').parentElement;
    const restoreBtn = document.querySelector('span[data-translate="restoreFromArchive"]').parentElement;
    
    // ✨ NEW: Event listeners for new buttons
    const generateDataBtn = document.getElementById('generate-data-btn');
    const deleteAllDataBtn = document.getElementById('delete-all-data-btn');

    const touchModeSwitch = document.getElementById('touchModeSwitch');
    if (touchModeSwitch) {
        touchModeSwitch.addEventListener('change', toggleTouchMode);
    }
    
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.sql,.json,.zip'; 
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', importDatabase);
    document.body.appendChild(fileInput);

    if (importBtn) {
        importBtn.addEventListener('click', () => fileInput.click());
    }
    if (archiveBtn) {
        archiveBtn.addEventListener('click', createArchive);
    }
    if (restoreBtn) {
        restoreBtn.addEventListener('click', showRestoreModal);
    }
    if (generateDataBtn) {
        generateDataBtn.addEventListener('click', showGenerateDataModal);
    }
    if (deleteAllDataBtn) {
        deleteAllDataBtn.addEventListener('click', deleteAllData);
    }
};
