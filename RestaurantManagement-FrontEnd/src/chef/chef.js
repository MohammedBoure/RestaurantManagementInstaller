// دوال مساعدة للتحقق من المدخلات وزيادة الأمان
const sanitize = (str) => {
    if (typeof str !== 'string') return '';
    return str.replace(/[<>]/g, '');
};
const isPositiveInteger = (value) => Number.isInteger(Number(value)) && Number(value) > 0;

document.addEventListener('alpine:init', () => {
    Alpine.data('app', () => ({
        orders: [],
        filteredOrders: [],
        settings: { autoReady: false }, 
        orderFilter: 'all',
        loading: true,
        notification: '',
        error: '',
        
        // دالة مساعدة لتشغيل الصوت
        playNotificationSound() {
             document.getElementById('notification-sound')?.play().catch(e => console.error("لا يمكن تشغيل الصوت:", e));
        },

        async init() {
            if (typeof initializePage !== 'undefined') {
                 await initializePage(); 
            } else {
                 console.error("دالة initializePage غير معرفة. تأكد من تحميل main.js.");
            }

            if (typeof BASE_URL === 'undefined') {
                this.error = t('errorFatalBaseUrl'); 
                return;
            }
            
            this.loadSettings();
            this.fetchOrders();

            try {
                const socket = io(`http://${BASE_URL}`);
                
                socket.on('connect', () => {
                    console.log('✅ Real-time connection established for Chef interface.');
                    this.error = ''; // مسح أي خطأ اتصال سابق
                    if (!this.loading) this.fetchOrders();
                });

                socket.on('new_order', (newOrderData) => {
                    console.log('Received new_order event:', newOrderData);
                    this.playNotificationSound(); 
                    const message = t('notificationNewOrder').replace('{tableNumber}', newOrderData.table_number || newOrderData.table_id);
                    this.showNotification(message);
                    if (this.settings.autoReady) {
                        console.log(`AutoReady is true. Marking order #${newOrderData.id} as 'ready' automatically.`);
                        this.updateOrderStatus(newOrderData.id, 'ready'); 
                    } 
                    this.fetchOrders(); 
                });

                socket.on('order_updated', (data) => {
                    console.log(`Received order_updated event for order: ${data.order_id}`);
                    const message = t('notificationOrderUpdated').replace('{orderId}', data.order_id);
                    this.showNotification(message);
                    this.fetchOrders(); 
                });

                socket.on('order_status_update', (orderData) => {
                    console.log('Received order_status_update event:', orderData);
                    this.fetchOrders();
                });

                socket.on('disconnect', () => {
                    console.warn('⚠️ Real-time connection lost.');
                    this.error = t('errorConnectionLost');
                });

            } catch(e) {
                console.error("Socket.IO connection failed.", e);
                this.error = t('errorSocketFailed');
            }
            
            this.$watch('orderFilter', () => this.applyFilter());
        },

        loadSettings() {
            let savedSettingsJSON = null;
            try {
                savedSettingsJSON = localStorage.getItem('chefSettings') || localStorage.getItem('chef_settings'); 
                if (savedSettingsJSON) {
                    this.settings = JSON.parse(savedSettingsJSON);
                    if (typeof this.settings.autoReady === 'undefined') {
                        this.settings.autoReady = false;
                    }
                } else {
                    this.settings = { autoReady: false };
                }
            } catch (e) {
                console.error("خطأ في قراءة أو تحليل الإعدادات:", e);
                this.error = t('errorReadingSettings');
                this.settings = { autoReady: false };
            }
        },

        async fetchOrders() {
            this.loading = true;
            try {
                const response = await fetch(`http://${BASE_URL}/api/chef/orders`);
                if (!response.ok) throw new Error(t('errorFetchOrders'));
                
                const data = await response.json();
                
                const fetchedOrders = data.orders || [];
                this.orders = fetchedOrders.map(order => {
                    if (typeof order.order_items === 'string') {
                        try {
                            order.order_items = JSON.parse(order.order_items);
                        } catch (e) {
                            console.error(`Failed to parse order_items for order #${order.id}`, e);
                            order.order_items = [];
                        }
                    }
                    if (!Array.isArray(order.order_items)) {
                        order.order_items = [];
                    }
                    return order;
                });

                this.applyFilter();
                // مسح الخطأ فقط إذا كان لا يتعلق بالإعدادات
                if (!this.error.includes(t('errorReadingSettings'))) {
                    this.error = '';
                }

            } catch (err) {
                const message = err.message || t('errorFetchOrders');
                this.error = t('errorGeneric').replace('{message}', message);
            } finally {
                this.loading = false;
            }
        },

        async updateOrderItemStatus(itemId, newStatus) {
            const order = this.orders.find(o => o.order_items.some(i => i.id === itemId));
            if (!order) return;

            if (newStatus === 'ready') {
                const pendingItemsCount = order.order_items.filter(i => 
                    i.id !== itemId && 
                    (i.status === 'pending' || i.status === 'preparing') &&
                    !i.is_ready_on_receipt
                ).length;

                if (pendingItemsCount === 0) {
                    await this.markAsReady(order.id);
                    return; 
                }
            }

            const item = order.order_items.find(i => i.id === itemId);
            if (!item) return;

            const originalStatus = item.status;
            item.status = newStatus; 

            try {
                const response = await fetch(`http://${BASE_URL}/api/order_items/${itemId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: newStatus })
                });

                if (!response.ok) throw new Error(t('errorUpdateItemFailed'));
                await this.fetchOrders();

            } catch (err) {
                const message = err.message || t('errorGeneric');
                this.showNotification(t('errorGeneric').replace('{message}', message), 'error');
                item.status = originalStatus; 
                await this.fetchOrders(); 
            }
        },
        
        async updateOrderStatus(orderId, newStatus) {
            let orderIndex = this.orders.findIndex(o => o.id === orderId);
            if (orderIndex === -1) {
                this.orders.push({ id: orderId, status: 'pending', table_number: 'N/A', order_items: [] });
                orderIndex = this.orders.length - 1;
            }
            
            const originalStatus = this.orders[orderIndex].status;
            this.orders[orderIndex].status = newStatus;
            this.applyFilter();

            try {
                const response = await fetch(`http://${BASE_URL}/api/orders/${orderId}/status`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: newStatus })
                });

                if (!response.ok) throw new Error('فشل تحديث حالة الطلب لدى الخادم');
                
                this.fetchOrders();

            } catch (err) {
                const message = err.message || t('errorGeneric');
                this.showNotification(t('errorGeneric').replace('{message}', message), 'error');
                this.orders[orderIndex].status = originalStatus;
                this.applyFilter();
            }
        },
        
        markAsReady(orderId) { 
            this.updateOrderStatus(orderId, 'ready'); 
        },

        applyFilter() {
            if (this.orderFilter === 'all') {
                this.filteredOrders = this.orders;
            } else {
                this.filteredOrders = this.orders.filter(order => order.status === this.orderFilter);
            }
        },

        changeFilter(newFilter) {
            this.orderFilter = newFilter;
            this.applyFilter();
        },
        
        showNotification(message, duration = 4000) {
            this.notification = message;
            setTimeout(() => this.notification = '', duration);
        },
        
        getStatusBorder(status) {
            return {
                'pending': 'border-pending', 'preparing': 'border-preparing',
                'ready': 'border-ready', 'served': 'border-served'
            }[status] || 'border-gray-400';
        },
    }));
});