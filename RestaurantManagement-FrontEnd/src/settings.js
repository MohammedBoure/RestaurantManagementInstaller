document.addEventListener('alpine:init', () => {
    Alpine.data('settingsApp', () => ({
        // --- الحالة العامة ---
        backendIp: '',
        language: 'ar',
        notification: { message: '', type: 'success' },
        loading: false,
        t: {},

        // --- حالة تسجيل الدخول وتعيين الأدوار ---
        loginMode: 'none',
        passwords: { admin: '', waiter: '', chef: '', cashier: '' },
        currentDeviceRole: null,
        
        // --- حالة المدير ---
        adminSettingsUnlocked: false,

        // --- إعدادات الأجهزة (للمدير) ---
        waiters: [],
        waiterIdToSet: '',
        chefSettings: { autoReady: false, printerEnabled: false },
        cashierSettings: { printerEnabled: false },

        // --- ✨ إضافة: متغير جديد للتحكم في النافذة المنبثقة ---
        showTouchModeModal: false,

        // --- النصوص المعروضة ---
        get currentDeviceRoleText() {
            // ... (هذه الدالة تبقى كما هي)
            try {
                if (!this.currentDeviceRole) return this.t.roleNotSet || 'غير محدد';
                const roles = JSON.parse(this.currentDeviceRole);
                if (Array.isArray(roles)) {
                    return roles.map(r => this.translateRole(r)).join(' + ');
                }
            } catch (e) {
                return this.translateRole(this.currentDeviceRole);
            }
            return this.t.roleNotSet || 'غير محدد';
        },

        // --- دالة التهيئة ---
        async init() {
            // ... (هذه الدالة تبقى كما هي)
            this.backendIp = localStorage.getItem('backend_ip') || '';
            this.language = localStorage.getItem('lang') || 'ar';
            await this.loadTranslations();
            this.currentDeviceRole = localStorage.getItem('device_role') || null;
            this.waiterIdToSet = localStorage.getItem('waiter_id') || '';
            const savedChefSettings = JSON.parse(localStorage.getItem('chef_settings')) || {};
            this.chefSettings.autoReady = savedChefSettings.autoReady || false;
            this.chefSettings.printerEnabled = savedChefSettings.printerEnabled || false;
            const savedCashierSettings = JSON.parse(localStorage.getItem('cashier_settings')) || {};
            this.cashierSettings.printerEnabled = savedCashierSettings.printerEnabled || false;
            if (this.backendIp) {
                this.fetchWaiters();
            }
        },

        // --- دالة جلب وتطبيق الترجمات ---
        async loadTranslations() {
            // ... (هذه الدالة تبقى كما هي)
            try {
                const response = await fetch(`../locales/${this.language}.json`);
                if (!response.ok) throw new Error('File not found');
                this.t = await response.json();
                document.documentElement.lang = this.language;
                document.documentElement.dir = this.language === 'ar' ? 'rtl' : 'ltr';
            } catch (error) {
                console.error('Could not load translations:', error);
                if (this.language !== 'ar') {
                    this.language = 'ar';
                    await this.loadTranslations();
                }
            }
        },

        // --- الدوال العامة ---
        async saveGeneralSettings() {
            // ... (هذه الدالة تبقى كما هي)
            const hostPattern = /^([a-zA-Z0-9.-]+):\d+$/;
            if (!this.backendIp || !hostPattern.test(this.backendIp)) {
                this.showNotification(this.t.errorInvalidIPFormat || 'الرجاء إدخال عنوان الخادم بالصيغة الصحيحة (e.g., mydomain.com:8080 or 192.168.1.10:8080).', 'error');
                return;
            }
            localStorage.setItem('backend_ip', this.backendIp);
            localStorage.setItem('lang', this.language);
            await this.loadTranslations();
            this.showNotification(this.t.saveSuccessGeneral || 'تم حفظ الإعدادات العامة بنجاح.', 'success');
            if (this.waiters.length === 0) this.fetchWaiters(true);
        },
        
        showNotification(message, type = 'success') {
            // ... (هذه الدالة تبقى كما هي)
            this.notification = { message, type };
            setTimeout(() => this.notification.message = '', 3500);
        },
        
        translateRole(role) {
            return this.t[role] || role;
        },

        goBack() {
            // ... (هذه الدالة تبقى كما هي)
            const role = this.currentDeviceRole;
            const isTouch = localStorage.getItem('isTouchMode') === 'true';

            if (role === 'admin') {
                window.location.href = isTouch ? './admin_phone/payments.html' : './admin/payments.html';
            } else if (role === 'chef') {
                window.location.href = '../chef/index.html';
            } else if (role === 'waiter' || role === JSON.stringify(['waiter', 'cashier'])) {
                window.location.href = '../waiters/index.html';
            } else if (role === 'cashier') {
                window.location.href = '../payment/payment.html';
            } else {
                window.history.back();
            }
        },

        setLoginMode(mode) {
            this.loginMode = mode;
            this.passwords = { admin: '', waiter: '', chef: '', cashier: '' };
        },

        // --- ✨ دالة تسجيل الدخول (Login) المعدلة ---
        async login() {
            if (!this.backendIp) {
                this.showNotification(this.t.errorIP || 'الرجاء حفظ IP الخادم أولاً.', 'error');
                return;
            }
            this.loading = true;
            try {
                const roleToSet = this.loginMode;
                const password = this.passwords[roleToSet];

                if (this.loginMode === 'admin_unlock') {
                    await this.authenticateRole('admin', this.passwords.admin);
                    this.adminSettingsUnlocked = true;
                    this.showNotification('تم فتح صلاحيات المدير بنجاح.', 'success');
                    await this.fetchWaiters(true);
                
                } else if (this.loginMode === 'waiter_cashier') {
                    await this.authenticateRole('waiter', this.passwords.waiter);
                    await this.authenticateRole('cashier', this.passwords.cashier);
                    const newRole = JSON.stringify(['waiter', 'cashier']);
                    localStorage.setItem('device_role', newRole);
                    this.currentDeviceRole = newRole;
                    this.showNotification('تم تعيين الجهاز كـ "نادل + كاشير" بنجاح.', 'success');
                    setTimeout(() => this.goBack(), 1500);
                
                } else {
                    await this.authenticateRole(roleToSet, password);
                    
                    // تعديل: اعتراض تسجيل دخول المدير لعرض نافذة الاختيار
                    if (roleToSet === 'admin') {
                        this.showTouchModeModal = true; // عرض النافذة المنبثقة
                    } else {
                        // المنطق القديم لبقية الأدوار
                        localStorage.setItem('device_role', roleToSet);
                        this.currentDeviceRole = roleToSet;
                        this.showNotification(`تم تعيين الجهاز كـ "${this.translateRole(roleToSet)}" بنجاح.`, 'success');
                        setTimeout(() => this.goBack(), 1500);
                    }
                }
                this.loginMode = 'none';
            } catch (error) {
                this.showNotification(error.message, 'error');
            } finally {
                this.loading = false;
            }
        },

        // --- ✨ إضافة: دالة جديدة لمعالجة اختيار وضع التحكم ---
        selectControlMode(isTouch) {
            localStorage.setItem('isTouchMode', isTouch);
            localStorage.setItem('device_role', 'admin');
            this.currentDeviceRole = 'admin';
            this.showTouchModeModal = false;
            this.showNotification(this.t.adminLoginSuccess || 'تم تسجيل الدخول بنجاح. جاري التوجيه...', 'success');
            setTimeout(() => {
                window.location.href = isTouch ? './admin_phone/payments.html' : './admin/payments.html';
            }, 1000);
        },
        
        async authenticateRole(role, password) {
            // ... (هذه الدالة تبقى كما هي)
            if (!password) throw new Error((this.t.errorPassword || 'الرجاء إدخال كلمة المرور.'));
            const response = await this.fetchWithRetry('/api/settings/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ role, password })
            });
            if (response.status === 401) {
                const errorMessage = (this.t.errorRolePassword || 'كلمة مرور "{role}" غير صحيحة.').replace('{role}', this.translateRole(role));
                throw new Error(errorMessage);
            }
            if (!response.ok) throw new Error((this.t.errorAuthFailed || 'فشل التحقق من كلمة المرور.'));
            return true;
        },

        logoutAdmin() {
            this.adminSettingsUnlocked = false;
            this.passwords.admin = '';
        },
        
        async fetchWithRetry(path, options, maxRetries = 5) {
            // ... (هذه الدالة تبقى كما هي)
            let [baseIp, portStr] = (this.backendIp || '').split(':');
            let port = parseInt(portStr, 10);
            if (!baseIp || isNaN(port)) {
                throw new Error(this.t.errorInvalidIPFormat || 'صيغة IP الخادم غير صحيحة. يجب أن تكون بالشكل IP:PORT');
            }
            for (let attempt = 0; attempt < maxRetries; attempt++) {
                const currentPort = port + attempt;
                const currentIpWithPort = `${baseIp}:${currentPort}`;
                const url = `http://${currentIpWithPort}${path}`;
                try {
                    const response = await fetch(url, options);
                    if (this.backendIp !== currentIpWithPort) {
                        this.backendIp = currentIpWithPort;
                        localStorage.setItem('backend_ip', this.backendIp);
                        this.showNotification(`${this.t.connectionSuccess || 'تم الاتصال بالخادم:'} ${currentIpWithPort}`, 'info');
                    }
                    return response;
                } catch (error) {
                    if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
                        console.warn(`Connection to ${url} failed. Retrying with port ${currentPort + 1}...`);
                    } else {
                        throw error;
                    }
                }
            }
            throw new Error((this.t.errorServerConnection || 'فشل الاتصال بالخادم بعد عدة محاولات.').replace('{ip}', this.backendIp));
        },

        // --- دوال الحفظ الخاصة بالمدير ---
        saveAllAdminSettings() {
            // ... (هذه الدالة تبقى كما هي)
            if (this.waiterIdToSet) {
                localStorage.setItem('waiter_id', this.waiterIdToSet);
            }
            localStorage.setItem('chef_settings', JSON.stringify(this.chefSettings));
            localStorage.setItem('cashier_settings', JSON.stringify(this.cashierSettings));
            this.showNotification('تم حفظ جميع الإعدادات. سيتم تسجيل خروجك الآن.', 'success');
            setTimeout(() => this.logoutAdmin(), 1500);
        },
        
        async fetchWaiters(force = false) {
            // ... (هذه الدالة تبقى كما هي)
            if (!this.backendIp || (this.waiters.length > 0 && !force)) return;
            this.loading = true;
            try {
                const response = await this.fetchWithRetry('/api/waiters', { method: 'GET' });
                if (!response.ok) throw new Error(this.t.errorFetchWaiters || 'فشل تحميل قائمة النادلين.');
                this.waiters = (await response.json()).waiters || [];
            } catch (error) {
                this.showNotification(error.message, 'error');
                this.waiters = [];
            } finally {
                this.loading = false;
            }
        }
    }));
});