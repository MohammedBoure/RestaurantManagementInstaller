const sanitize = (str) => {
    if (typeof str !== 'string') return '';
    const evilTags = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
    return str.replace(evilTags, '');
};
const isPositiveInteger = (value) => Number.isInteger(Number(value)) && Number(value) > 0;

document.addEventListener('alpine:init', () => {
    Alpine.data('app', () => ({
        // الحالة الرئيسية للتطبيق
        tab: 'tables',
        tables: [],
        filteredTables: [],
        tableFilter: 'all',
        selectedTable: null,
        selectedSeatId: '',
        availableSeats: [],
        orders: [],
        filteredOrders: [],
        loading: false,
        cart: [],
        categories: [],
        menuItems: [],
        selectedCategory: '',
        currentTableNumber: '',
        waiterId: null,
        waiterName: 'غير محدد',
        deliveringOrderIds: [],
        partySize: 1,
        editingOrder: null,
        isAlsoCashier: false,
        statusModal: { open: false, table: null },
        apiBase: `http://${BASE_URL}`,
        activeOrders: [],        
        // --- ✨ بداية التصحيح: تعريف الخصائص المفقودة ---
        readyItemsList: [],      // قائمة للعناصر المنفردة الجاهزة
        fullyReadyOrders: [],    // قائمة للطلبات الجاهزة بالكامل
        // --- ✨ نهاية التصحيح ---

        highlightedOrderId: null,
        notifications: [],
        notificationDebounce: new Set(),

        get cartTotal() {
            return this.cart.reduce((total, item) => total + (item.price * item.quantity), 0).toFixed(2);
        },

        async init() {
            await initializePage();
            this.waiterId = isPositiveInteger(localStorage.getItem('waiter_id')) ? Number(localStorage.getItem('waiter_id')) : null;
            if (!this.waiterId) {
                this.showNotification(t('errorSetWaiter'), 'error');
                return;
            }
            const deviceRole = localStorage.getItem('device_role');
            try {
                if (deviceRole) {
                    const roles = JSON.parse(deviceRole);
                    if (Array.isArray(roles) && roles.includes('cashier')) {
                        this.isAlsoCashier = true;
                    }
                }
            } catch (e) {
                if (deviceRole === 'waiter') this.isAlsoCashier = false;
            }
            await this.fetchWaiterDetails();
            await this.fetchTables();
            await this.fetchCategories();
            await this.fetchReadyOrders(); // جلب الطلبات الكاملة عند البدء
            this.setupSocketListeners();
            this.$watch('tableFilter', () => this.filterTables());
        },

        setupSocketListeners() {
            try {
                const socket = io(`http://${BASE_URL}`);
                socket.on('connect', () => console.log('✅ Real-time connection established.'));

                socket.on('item_ready', (data) => {
                    if (!this.readyItemsList.some(item => item.item_id === data.item_id)) {
                        this.readyItemsList.unshift(data);
                    }
                    document.getElementById('notification-sound')?.play().catch(() => {});
                });

                socket.on('order_ready', (orderData) => {
                    // جلب تفاصيل الطلب الكاملة بما في ذلك العناصر
                    this.fetchOrderItems(orderData.id, true).then(() => {
                        const orderWithItems = this.fullyReadyOrders.find(o => o.id === orderData.id);
                        if (orderWithItems) {
                             if (!this.fullyReadyOrders.some(order => order.id === orderData.id)) {
                                this.fullyReadyOrders.unshift(orderWithItems);
                            }
                        }
                    });

                    this.readyItemsList = this.readyItemsList.filter(item => item.order_id !== orderData.id);
                    document.getElementById('notification-sound')?.play().catch(() => {});
                    const table = this.tables.find(t => t.id === orderData.table_id);
                    const message = t('notificationOrderReady').replace('{orderId}', `<b>${orderData.id}</b>`).replace('{tableNumber}', `<b>${table?.table_number || ''}</b>`);
                    this.showNotification(message, 'success', { isCustom: true, duration: 7000, data: { orderId: orderData.id } });
                });

                socket.on('refresh_ready_orders', () => this.fetchReadyOrders());
                socket.on('tables_update', () => this.fetchTables());
                socket.on('order_status_update', () => {
                    if (this.tab === 'active_orders') this.fetchActiveOrders();
                });
                socket.on('disconnect', () => this.showNotification(t('errorRealtimeLost'), 'error'));
            } catch (e) {
                this.showNotification(t('errorSocketConnection'), 'error');
            }
        },

        showNotification(message, type = 'info', options = {}) {
            const messageKey = message.replace(/<[^>]*>/g, '');
            if (this.notificationDebounce.has(messageKey)) {
                console.log("Suppressed duplicate notification:", messageKey);
                return;
            }
            this.notificationDebounce.add(messageKey);
            setTimeout(() => {
                this.notificationDebounce.delete(messageKey);
            }, 2000); 

            const id = Date.now() + Math.random();
            const notification = { id, message: sanitize(message), type, show: false, duration: 4000, ...options };
            this.notifications.push(notification);
            
            setTimeout(() => {
                const notif = this.notifications.find(n => n.id === id);
                if (notif) notif.show = true;
            }, 100);

            setTimeout(() => {
                const notif = this.notifications.find(n => n.id === id);
                if (notif) notif.show = false;
                setTimeout(() => this.removeNotification(id), 500);
            }, notification.duration);
        },

        removeNotification(id) {
            this.notifications = this.notifications.filter(n => n.id !== id);
        },

        async fetchReadyOrders() {
            try {
                const res = await fetch(`${API_BASE}/orders?status=ready`);
                if (!res.ok) throw new Error('Failed to fetch ready orders');
                const data = await res.json();
                
                // جلب تفاصيل العناصر لكل طلب جاهز
                for(const order of data.orders) {
                    await this.fetchOrderItems(order.id, true);
                }

                this.fullyReadyOrders = data.orders;

            } catch (e) {
                console.error('Error fetching ready orders:', e);
                this.showNotification(e.message, 'error');
            }
        },

        markItemAsCollected(itemId) {
            this.readyItemsList = this.readyItemsList.filter(item => item.item_id !== itemId);
        },

        async deliverOrder(orderId) {
            if (!isPositiveInteger(orderId)) return;
            this.deliveringOrderIds.push(orderId);
            try {
                const res = await fetch(`${API_BASE}/orders/${orderId}/status`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'served' })
                });
                if (!res.ok) throw new Error(t('errorUpdateOrderFailed'));
                this.fullyReadyOrders = this.fullyReadyOrders.filter(o => o.id !== orderId);
                await this.fetchTables();
            } catch (e) {
                this.showNotification(t('errorGeneric').replace('{message}', sanitize(e.message)), 'error');
            } finally {
                this.deliveringOrderIds = this.deliveringOrderIds.filter(id => id !== orderId);
            }
        },
        
        goToReadyOrder(orderId) { 
            this.tab = 'notifications'; 
            this.highlightedOrderId = orderId; 
            setTimeout(() => { this.highlightedOrderId = null; }, 2500); 
        },

        async fetchActiveOrders() {
            if (!this.waiterId) return;
            this.loading = true;
            try {
                const res = await fetch(`${API_BASE}/orders/waiter/${this.waiterId}`);
                if (!res.ok) throw new Error('Failed to fetch active orders');
                let data = await res.json();
                const unfinishedOrders = data.orders.filter(o => ['pending', 'preparing'].includes(o.status));
                for (let order of unfinishedOrders) {
                    const itemsRes = await fetch(`${API_BASE}/order_items/order/${order.id}`);
                    if (itemsRes.ok) {
                        const itemsData = await itemsRes.json();
                        order.items = itemsData.order_items;
                    } else { order.items = []; }
                    const table = this.tables.find(t => t.id === order.table_id);
                    order.table_number = table?.table_number || '';
                }
                this.activeOrders = unfinishedOrders;
            } catch (e) {
                this.showNotification(e.message, 'error');
            } finally {
                this.loading = false;
            }
        },

        async cancelOrder(orderId) {
            if (!confirm(t('confirmCancelOrder'))) {
                return;
            }

            this.loading = true;
            try {
                const response = await fetch(`${this.apiBase}/api/orders/${orderId}/status`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'cancelled' })
                });

                if (!response.ok) {
                    throw new Error(t('errorCancelOrderFailed'));
                }

                this.activeOrders = this.activeOrders.filter(o => o.id !== orderId);
                this.showNotification(t('orderCancelledSuccess'), 'success');
                
            } catch (e) {
                this.showNotification(e.message, 'error');
            } finally {
                this.loading = false;
            }
        },

        async fetchTables() {
            try {
                const res = await fetch(`${API_BASE}/tables/detailed`);
                if (!res.ok) throw new Error(t('errorFetchTables'));
                const data = await res.json();
                this.tables = data.tables;
                this.filterTables();
            } catch (e) {
                this.showNotification(t('errorFetchTables'), 'error');
            }
        },

        filterTables() {
            const filter = this.tableFilter;
            if (filter === 'all') {
                this.filteredTables = this.tables;
            } else {
                this.filteredTables = this.tables.filter(table => {
                    if (filter === 'available') return table.status === 'available';
                    if (filter === 'partially-occupied') return table.status === 'occupied' && table.occupied_seats > 0 && table.occupied_seats < table.capacity;
                    if (filter === 'fully-occupied') return table.status === 'occupied' && table.occupied_seats === table.capacity;
                    if (filter === 'reserved') return table.status === 'reserved';
                    return false;
                });
            }
        },

        async fetchOrders(tableId) {
            if (!isPositiveInteger(tableId)) return;
            this.loading = true;
            try {
                const res = await fetch(`${API_BASE}/orders?table_id=${tableId}`);
                if (!res.ok) throw new Error(t('errorFetchOrders'));
                const data = await res.json();
                this.orders = data.orders.filter(order => order.table_id === Number(tableId));
                this.filteredOrders = this.orders.filter(o => o.status !== 'cancelled');
                for (let order of this.filteredOrders) {
                    await this.fetchOrderItems(order.id);
                }
            } catch (e) {
                console.error('Error fetching orders:', e);
                this.showNotification(t('errorGeneric').replace('{message}', sanitize(e.message)), 'error');
            } finally {
                this.loading = false;
            }
        },

        async fetchOrderItems(orderId, forReadyOrder = false) {
            try {
                const res = await fetch(`${API_BASE}/order_items/order/${orderId}`);
                if (!res.ok) throw new Error(t('errorFetchOrderItems'));
                const data = await res.json();
                
                if (forReadyOrder) {
                    let order = this.fullyReadyOrders.find(o => o.id === orderId);
                    // إذا لم يكن الطلب موجودًا في القائمة، أضفه
                    if (!order) {
                        const masterOrderData = this.orders.find(o => o.id === orderId) || {};
                        order = { ...masterOrderData, id: orderId, items: [] };
                        this.fullyReadyOrders.push(order);
                    }
                    order.items = data.order_items;
                } else {
                    const order = this.orders.find(o => o.id === orderId);
                    if (order) {
                        order.items = data.order_items;
                    }
                }
            } catch (e) {
                console.error(`Error fetching order items for order ${orderId}:`, e);
            }
        },

        addItemsToOrder(order) {
            if (!order || !isPositiveInteger(order.id)) return;
            this.editingOrder = order;
            this.selectedTable = null;
            this.tab = 'order';
            this.cart = [];
            const table = this.tables.find(t => t.id === order.table_id);
            this.currentTableNumber = table ? table.table_number : '';
            if (this.menuItems.length === 0) {
                this.fetchMenuItems();
            }
        },
        async startOrder(tableId) {
            if (!isPositiveInteger(tableId)) return;
            const table = this.tables.find(t => t.id === tableId);
            if (!table) return;
            this.currentTableNumber = table.table_number;
            this.selectedTable = table;
            this.tab = 'order';
            this.cart = [];
            this.selectedSeatId = '';
            this.partySize = 1;
            this.availableSeats = table.seats.filter(s => s.status === 'available');
            if (this.menuItems.length === 0) {
                await this.fetchMenuItems();
            }
        },
        async fetchCategories() {
            try {
                const res = await fetch(`${API_BASE}/categories`);
                if (!res.ok) throw new Error(t('errorFetchCategories'));
                this.categories = (await res.json()).categories;
            } catch (e) {
                console.error('Error fetching categories:', e);
                this.showNotification(t('errorFetchCategories'), 'error');
            }
        },
        async fetchMenuItems() {
            try {
                const url = this.selectedCategory ? `${API_BASE}/menu_items?category_id=${this.selectedCategory}` : `${API_BASE}/menu_items`;
                const res = await fetch(url);
                if (!res.ok) throw new Error(t('errorFetchMenuItems'));
                this.menuItems = (await res.json()).menu_items.map(item => ({
                    ...item,
                    selectedType: 'dine-in'
                }));
            } catch (e) {
                this.showNotification(t('errorFetchMenuItems'), 'error');
            }
        },

        addToCart(item) {
            if (!item || !item.id) return;
            const quantityInput = document.getElementById(`qty-${item.id}`);
            const noteInput = document.getElementById(`note-${item.id}`);
            const quantity = parseInt(quantityInput.value) || 1;
            const note = noteInput.value.trim();
            this.cart.push({ ...item, quantity, note, item_type: item.selectedType });
            const menuItemInList = this.menuItems.find(mi => mi.id === item.id);
            if (menuItemInList) {
                menuItemInList.selectedType = 'dine-in';
            }
            quantityInput.value = 1;
            noteInput.value = '';
        },

        removeFromCart(index) {
            if (index >= 0 && index < this.cart.length) {
                this.cart.splice(index, 1);
            }
        },
        async submitOrder() {
            if (!this.cart.length) {
                this.showNotification(t('cartIsEmpty'), 'error');
                return;
            }
            if (this.editingOrder) {
                await this.submitAddedItems();
            } else {
                await this.createNewOrder();
            }
        },
        async submitAddedItems() {
            if (!this.editingOrder) return;
            this.loading = true;
            try {
                for (const item of this.cart) {
                    const response = await fetch(`${API_BASE}/order_items`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            order_id: this.editingOrder.id,
                            menu_item_id: item.id,
                            quantity: item.quantity,
                            note: item.note || '',
                            item_type: item.item_type
                        })
                    });
                    if (!response.ok) throw new Error(`${t('errorAddingItemFailed')}: ${item.name}`);
                }
                this.cart = [];
                this.tab = 'tables';
                this.editingOrder = null;
                await this.fetchTables();
            } catch (e) {
                this.showNotification(t('errorGeneric').replace('{message}', sanitize(e.message)), 'error');
            } finally {
                this.loading = false;
            }
        },
        async createNewOrder() {
            if (!this.selectedTable || !this.waiterId) return;
            this.loading = true;
            try {
                const orderData = {
                    table_id: this.selectedTable.id,
                    waiter_id: this.waiterId,
                    status: 'pending',
                    order_items: this.cart.map(item => ({
                        menu_item_id: item.id,
                        quantity: item.quantity,
                        note: item.note || '',
                        item_type: item.item_type
                    }))
                };
                if (this.selectedSeatId) {
                    orderData.seat_id = Number(this.selectedSeatId);
                } else if (this.partySize) {
                    orderData.party_size = this.partySize;
                } else {
                    throw new Error(t('errorInvalidPartySize'));
                }
                const res = await fetch(`${API_BASE}/orders`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(orderData)
                });
                if (!res.ok) throw new Error(t('errorSubmitOrderFailed'));
                this.cart = [];
                this.tab = 'tables';
                this.selectedTable = null;
                await this.fetchTables();
            } catch (e) {
                this.showNotification(t('errorGeneric').replace('{message}', sanitize(e.message)), 'error');
            } finally {
                this.loading = false;
            }
        },
        async fetchWaiterDetails() {
            if (!this.waiterId) return;
            try {
                const res = await fetch(`${API_BASE}/waiters`);
                if (!res.ok) throw new Error(t('errorFetchWaiters'));
                const data = await res.json();
                const currentWaiter = data.waiters.find(w => w.id === this.waiterId);
                const waiterDisplay = document.getElementById('waiter-id-display');
                if (currentWaiter) {
                    this.waiterName = sanitize(currentWaiter.name);
                    waiterDisplay.textContent = `${t('waiterLabel')}${this.waiterName}`;
                } else {
                    waiterDisplay.textContent = `${t('waiterLabel')}${t('unknownWaiter')}`;
                }
            } catch (e) {
                console.error('Could not fetch waiter details:', e);
                document.getElementById('waiter-id-display').textContent = `${t('waiterLabel')}ID ${this.waiterId}`;
            }
        },
        getStatusClass(table) {
            if (!table) return '';
            if (table.status === 'reserved') return 'status-reserved';
            if (table.occupied_seats >= table.capacity) return 'status-fully-occupied';
            if (table.occupied_seats > 0) return 'status-partially-occupied';
            return 'status-available';
        },
        translateStatus(status) { return t(status) || sanitize(status); },
        openStatusModal(table) {
            if (!table) return;
            this.statusModal.table = table;
            this.statusModal.open = true;
        },
        closeStatusModal() {
            this.statusModal.open = false;
            this.statusModal.table = null;
        },
        async manuallyUpdateTableStatus(newStatus) {
            if (!this.statusModal.table || !['available', 'occupied', 'reserved'].includes(newStatus)) return;
            const tableId = this.statusModal.table.id;
            this.loading = true;
            try {
                if (newStatus === 'available') {
                    await this.cancelTableReservation(tableId, false);
                } else {
                    const res = await fetch(`${API_BASE}/tables/${tableId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: newStatus })
                    });
                    if (!res.ok) throw new Error(t('errorUpdateTableStatus'));
                }
                await this.fetchTables();
            } catch (e) {
                this.showNotification(t('errorGeneric').replace('{message}', sanitize(e.message)), 'error');
            } finally {
                this.closeStatusModal();
                this.loading = false;
            }
        },
        getOrderStatusClass(status) {
            switch (status) {
                case 'pending': return 'pending-badge';
                case 'preparing': return 'preparing-badge';
                case 'ready': return 'ready-badge';
                case 'served': return 'served-badge';
                case 'cancelled': return 'cancelled-badge';
                default: return 'bg-gray-200 text-gray-700';
            }
        },
        increaseQuantity(itemId) {
            const input = document.getElementById(`qty-${itemId}`);
            if (input) input.value = parseInt(input.value) + 1;
        },
        decreaseQuantity(itemId) {
            const input = document.getElementById(`qty-${itemId}`);
            if (input && parseInt(input.value) > 1) input.value = parseInt(input.value) - 1;
        },
        async cancelTableReservation(tableId, closeModal = true) {
            if (!isPositiveInteger(tableId) || !confirm(t('confirmClearTable'))) return;
            this.loading = true;
            try {
                const res = await fetch(`${API_BASE}/tables/${tableId}/clear`, { method: 'POST' });
                if (!res.ok) throw new Error(t('errorClearTableFailed'));
                this.showNotification(t('tableClearedSuccess'), 'success');
                await this.fetchTables();
                if (closeModal) this.selectedTable = null;
            } catch (e) {
                this.showNotification(t('errorGeneric').replace('{message}', sanitize(e.message)), 'error');
            } finally {
                this.loading = false;
            }
        },
        async reserveTable(tableId) {
            if (!isPositiveInteger(tableId)) return;
            this.loading = true;
            try {
                const res = await fetch(`${API_BASE}/tables/${tableId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'reserved' })
                });
                if (!res.ok) throw new Error(t('errorReserveTableFailed'));
                await this.fetchTables();
            } catch (e) {
                this.showNotification(t('errorGeneric').replace('{message}', sanitize(e.message)), 'error');
            } finally {
                this.loading = false;
            }
        },
        backToTables() {
            this.tab = 'tables';
            this.cart = [];
            this.editingOrder = null;
            this.selectedTable = null;
        },
        goToSettings() { window.location.href = '../index.html'; },
        goToHome() { window.location.href = '/'; },
        goToCashier() {
            if (!this.isAlsoCashier) {
                this.showNotification(t('errorNoCashierAccess'), 'error');
                return;
            }
            window.location.href = '../payment/payment.html';
        }
    }));
});