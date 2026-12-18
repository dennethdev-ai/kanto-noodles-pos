import {
    initializeApp,
    getApp,
    getApps
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged,
    signOut as firebaseSignOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    getDocs,
    deleteDoc,
    doc,
    updateDoc,
    onSnapshot,
    runTransaction
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ================= FIREBASE CONFIG =================

const firebaseConfig = {
    apiKey: "AIzaSyAOMkMWyCqif3gjBtDA1R0pvxJ7p6jMNEQ",
    authDomain: "my-firebase1-project-2a323.firebaseapp.com",
    projectId: "my-firebase1-project-2a323",
    storageBucket: "my-firebase1-project-2a323.firebasestorage.app",
    messagingSenderId: "993619641",
    appId: "1:993619641:web:649bde41900dcc4b68b568",
    measurementId: "G-K8N8V7KR54"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

document.addEventListener('DOMContentLoaded', () => {

    // ================= DATA STATE =================

    let productsData = [];
    let salesData = [];
    let inventoryData = [];
    let suppliersData = [];
    let purchaseOrdersData = [];
    let filteredReportSales = [];

    let currentProductId = null;
    let currentInventoryId = null;
    let currentSupplierId = null;

    // ================= HELPERS =================

    function showToast(title, message) {
        const toast = document.getElementById('toast');

        if (!toast) {
            alert(`${title}\n${message}`);
            return;
        }

        const titleElement = document.getElementById('toastTitle');
        const messageElement = document.getElementById('toastMsg');

        if (titleElement) titleElement.textContent = title;
        if (messageElement) messageElement.textContent = message;

        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    function formatCurrency(amount) {
        return Number(amount || 0).toLocaleString('en-PH', {
            style: 'currency',
            currency: 'PHP'
        });
    }

    function localDateKey(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    function getSaleDate(sale) {
        if (!sale.createdAt) return null;

        if (typeof sale.createdAt.toDate === 'function') {
            return sale.createdAt.toDate();
        }

        const date = new Date(sale.createdAt);

        return isNaN(date.getTime()) ? null : date;
    }

    function getSaleDateKey(sale) {
        const date = getSaleDate(sale);
        return date ? localDateKey(date) : null;
    }

    // ================= MODALS =================

    window.closeModal = function(modalId) {
        const modal = document.getElementById(modalId);

        if (modal) {
            modal.classList.remove('active');
        }
    };

    // ================= MOBILE NAVIGATION =================

    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');

    if (menuToggle && sidebar && sidebarOverlay) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.add('mobile-open');
            sidebarOverlay.classList.add('active');
        });

        sidebarOverlay.addEventListener('click', () => {
            sidebar.classList.remove('mobile-open');
            sidebarOverlay.classList.remove('active');
        });
    }

    // ================= PAGE NAVIGATION =================

    const navItems = document.querySelectorAll('.nav-item');
    const slides = document.querySelectorAll('.slide');

    function showPage(pageId) {
        navItems.forEach(item => item.classList.remove('active'));
        slides.forEach(slide => slide.classList.remove('active'));

        const nav = document.querySelector(
            `.nav-item[data-target="${pageId}"]`
        );

        const page = document.getElementById(pageId);

        if (nav) nav.classList.add('active');
        if (page) page.classList.add('active');

        if (pageId === 'sales') {
            renderSalesReport();
        }

        if (window.innerWidth <= 768 && sidebar && sidebarOverlay) {
            sidebar.classList.remove('mobile-open');
            sidebarOverlay.classList.remove('active');
        }
    }

    window.showPage = showPage;

    navItems.forEach(item => {
        item.addEventListener('click', event => {
            event.preventDefault();
            showPage(item.dataset.target);
        });
    });

    // ================= FIREBASE PRODUCTS =================

    async function fetchProducts() {
        try {
            const snapshot = await getDocs(collection(db, 'products'));

            productsData = snapshot.docs.map(productDoc => ({
                id: productDoc.id,
                ...productDoc.data()
            }));

            applyProductFilters();
            renderDashboardAlerts();

            console.log('Products loaded:', productsData.length);

        } catch (error) {
            console.error('Error fetching products:', error);
            showToast('Products error', 'Unable to load products. Check Firebase Rules.');
        }
    }

    // ================= RENDER PRODUCTS =================

    function renderProducts(list = productsData) {
        const tbody = document.getElementById('productsTableBody');

        if (!tbody) return;

        tbody.innerHTML = '';

        if (!list.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;">
                        No products found.
                    </td>
                </tr>
            `;
            return;
        }

        list.forEach(product => {
            const stock = Number(product.stock) || 0;
            const price = Number(product.price) || 0;

            let statusText = 'Good';
            let statusClass = 'success';

            if (stock <= 0) {
                statusText = 'Out of Stock';
                statusClass = 'danger';
            } else if (stock <= 10) {
                statusText = 'Low';
                statusClass = 'warning';
            }

            const row = document.createElement('tr');

            const nameCell = document.createElement('td');
            const strong = document.createElement('strong');
            strong.textContent = product.name || '';
            nameCell.appendChild(strong);

            const categoryCell = document.createElement('td');
            categoryCell.textContent = product.category || '';

            const skuCell = document.createElement('td');
            skuCell.textContent = product.sku || 'N/A';

            const priceCell = document.createElement('td');
            priceCell.textContent = `₱${price.toFixed(2)}`;

            const stockCell = document.createElement('td');
            stockCell.textContent = stock;

            const statusCell = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = `badge ${statusClass}`;
            badge.textContent = product.available === false
                ? 'Unavailable'
                : statusText;
            statusCell.appendChild(badge);

            const actionsCell = document.createElement('td');

            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'btn-secondary';
            editButton.style.cssText = 'padding:5px 10px;font-size:11px;';
            editButton.textContent = 'Edit';
            editButton.addEventListener('click', () => {
                window.editProduct(product.id);
            });

            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'btn-secondary';
            deleteButton.style.cssText =
                'padding:5px 10px;font-size:11px;color:red;margin-left:5px;';
            deleteButton.textContent = 'Delete';
            deleteButton.addEventListener('click', () => {
                window.promptDeleteProduct(product.id);
            });

            actionsCell.append(editButton, deleteButton);

            row.append(
                nameCell,
                categoryCell,
                skuCell,
                priceCell,
                stockCell,
                statusCell,
                actionsCell
            );

            tbody.appendChild(row);
        });
    }

    // ================= PRODUCT SEARCH AND FILTER =================

    function applyProductFilters() {
        const searchInput = document.getElementById('searchInput');
        const categoryFilter = document.getElementById('categoryFilter');

        const search = searchInput
            ? searchInput.value.toLowerCase().trim()
            : '';

        const category = categoryFilter
            ? categoryFilter.value
            : 'All categories';

        const filtered = productsData.filter(product => {
            const name = (product.name || '').toLowerCase();
            const sku = (product.sku || '').toLowerCase();

            const matchesSearch =
                name.includes(search) || sku.includes(search);

            const matchesCategory =
                category === 'All categories' ||
                product.category === category;

            return matchesSearch && matchesCategory;
        });

        renderProducts(filtered);
    }

    document.getElementById('searchInput')
        ?.addEventListener('input', applyProductFilters);

    document.getElementById('categoryFilter')
        ?.addEventListener('change', applyProductFilters);

    // ================= PRODUCT MODAL =================

    window.openProductModal = function() {
        currentProductId = null;

        const form = document.getElementById('productForm');

        if (form) form.reset();

        const available = document.getElementById('prodAvailable');
        if (available) available.checked = true;

        const title = document.getElementById('productModalTitle');
        if (title) title.textContent = 'Add product';

        document.getElementById('productModal')
            ?.classList.add('active');
    };

    window.editProduct = function(id) {
        const product = productsData.find(item => item.id === id);

        if (!product) {
            showToast('Error', 'Product not found.');
            return;
        }

        currentProductId = id;

        document.getElementById('prodName').value = product.name || '';
        document.getElementById('prodCategory').value = product.category || 'Noodles';
        document.getElementById('prodPrice').value = product.price ?? 0;
        document.getElementById('prodSku').value = product.sku || '';
        document.getElementById('prodStock').value = product.stock ?? 0;
        document.getElementById('prodAvailable').checked =
            product.available !== false;

        const title = document.getElementById('productModalTitle');
        if (title) title.textContent = 'Edit product';

        document.getElementById('productModal')
            ?.classList.add('active');
    };

    window.saveProduct = async function(event) {
        event.preventDefault();

        const name = document.getElementById('prodName').value.trim();
        const category = document.getElementById('prodCategory').value;
        const price = Number(document.getElementById('prodPrice').value);
        const sku = document.getElementById('prodSku').value.trim();
        const stock = Number(document.getElementById('prodStock').value);
        const available = document.getElementById('prodAvailable').checked;

        if (
            !name ||
            !category ||
            !sku ||
            !Number.isFinite(price) ||
            !Number.isFinite(stock) ||
            price < 0 ||
            stock < 0
        ) {
            showToast('Invalid input', 'Please check the product details.');
            return;
        }

        const duplicateSku = productsData.find(product =>
            product.sku === sku && product.id !== currentProductId
        );

        if (duplicateSku) {
            showToast('Duplicate SKU', 'This SKU is already being used.');
            return;
        }

        const productData = {
            name,
            category,
            price,
            sku,
            stock,
            available
        };

        try {
            if (currentProductId) {
                await updateDoc(
                    doc(db, 'products', currentProductId),
                    productData
                );

                showToast('Success', 'Product updated successfully.');
            } else {
                await addDoc(
                    collection(db, 'products'),
                    productData
                );

                showToast('Success', 'Product added successfully.');
            }

            window.closeModal('productModal');
            document.getElementById('productForm').reset();

            currentProductId = null;

            await fetchProducts();

        } catch (error) {
            console.error('Error saving product:', error);
            showToast('Save failed', 'Unable to save product. Check Firebase Rules.');
        }
    };

    // ================= DELETE PRODUCT =================

    window.promptDeleteProduct = function(id) {
        const product = productsData.find(item => item.id === id);

        if (!product) {
            showToast('Error', 'Product not found.');
            return;
        }

        currentProductId = id;

        const name = document.getElementById('deleteItemName');
        if (name) name.textContent = product.name || 'this product';

        document.getElementById('deleteModal')
            ?.classList.add('active');
    };

    window.confirmDelete = async function() {
        if (!currentProductId) return;

        try {
            await deleteDoc(doc(db, 'products', currentProductId));

            currentProductId = null;

            window.closeModal('deleteModal');

            showToast('Success', 'Product deleted successfully.');

            await fetchProducts();

        } catch (error) {
            console.error('Error deleting product:', error);
            showToast('Delete failed', 'Unable to delete product. Check Firebase Rules.');
        }
    };

    document.getElementById('productForm')
        ?.addEventListener('submit', window.saveProduct);

    // ================= DASHBOARD LOW STOCK =================

    function renderDashboardAlerts() {
        const alertList = document.getElementById('dashboardLowStockList');
        const countDisplay = document.getElementById('dashboardLowStockCount');
        const descDisplay = document.getElementById('dashboardLowStockDesc');

        if (!alertList) return;

        const lowStock = productsData.filter(product =>
            (Number(product.stock) || 0) <= 10
        );

        if (countDisplay) countDisplay.textContent = lowStock.length;

        if (descDisplay) {
            descDisplay.textContent = lowStock.length === 1
                ? 'product needs attention'
                : 'products need attention';
        }

        alertList.innerHTML = '';

        if (!lowStock.length) {
            alertList.innerHTML =
                '<p class="text-light" style="font-size:13px;">All products have healthy stock levels.</p>';
            return;
        }

        lowStock.forEach(product => {
            const stock = Number(product.stock) || 0;

            const item = document.createElement('div');
            item.className = 'alert-item';
            item.style.cssText =
                'display:flex;justify-content:space-between;margin-bottom:10px;font-size:13px;';

            const name = document.createElement('span');
            name.textContent = product.name || '';

            const badge = document.createElement('span');
            badge.className = `badge ${stock <= 5 ? 'danger' : 'warning'}`;
            badge.textContent = stock <= 0 ? 'Out of stock' : `${stock} left`;

            item.append(name, badge);
            alertList.appendChild(item);
        });
    }
        // ================= FIREBASE INVENTORY =================

    function inventoryStatus(item) {
        const qty = Number(item.qty) || 0;
        const reorder = Number(item.reorder) || 0;

        if (qty <= 0) return 'Out';
        if (qty <= reorder) return 'Low';

        return 'Good';
    }

    function renderInventory(list = inventoryData) {
        const tbody = document.getElementById('inventoryTableBody');

        if (!tbody) return;

        tbody.innerHTML = '';

        if (!list.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;">
                        No ingredients found.
                    </td>
                </tr>
            `;
            return;
        }

        list.forEach(item => {
            const status = inventoryStatus(item);

            const row = document.createElement('tr');

            const nameCell = document.createElement('td');
            const strong = document.createElement('strong');
            strong.textContent = item.name || '';
            nameCell.appendChild(strong);

            const qtyCell = document.createElement('td');
            qtyCell.textContent = Number(item.qty) || 0;

            const unitCell = document.createElement('td');
            unitCell.textContent = item.unit || '';

            const reorderCell = document.createElement('td');
            reorderCell.textContent = Number(item.reorder) || 0;

            const statusCell = document.createElement('td');
            const badge = document.createElement('span');

            badge.className = status === 'Out'
                ? 'badge danger'
                : status === 'Low'
                    ? 'badge warning'
                    : 'badge success';

            badge.textContent = status === 'Out'
                ? 'Out of Stock'
                : status === 'Low'
                    ? 'Low Stock'
                    : 'Good';

            statusCell.appendChild(badge);

            const actionCell = document.createElement('td');

            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'btn-secondary';
            editButton.style.cssText = 'padding:5px 10px;font-size:11px;';
            editButton.textContent = 'Edit';

            editButton.addEventListener('click', () => {
                window.editInventory(item.id);
            });

            actionCell.appendChild(editButton);

            row.append(
                nameCell,
                qtyCell,
                unitCell,
                reorderCell,
                statusCell,
                actionCell
            );

            tbody.appendChild(row);
        });
    }

    function applyInventoryFilters() {
        const searchInput = document.getElementById('inventorySearch');
        const filterInput = document.getElementById('inventoryFilter');

        const search = searchInput
            ? searchInput.value.toLowerCase().trim()
            : '';

        const selectedStatus = filterInput
            ? filterInput.value
            : 'All';

        const filtered = inventoryData.filter(item => {
            const matchesName = (item.name || '')
                .toLowerCase()
                .includes(search);

            const status = inventoryStatus(item);

            const matchesStatus =
                selectedStatus === 'All' ||
                selectedStatus === status;

            return matchesName && matchesStatus;
        });

        renderInventory(filtered);
    }

    function listenToInventory() {
        onSnapshot(
            collection(db, 'inventory'),

            snapshot => {
                inventoryData = snapshot.docs.map(itemDoc => ({
                    id: itemDoc.id,
                    ...itemDoc.data()
                }));

                console.log('Inventory loaded:', inventoryData.length);

                applyInventoryFilters();
            },

            error => {
                console.error('Inventory listener error:', error);
                showToast('Inventory error', 'Unable to load inventory. Check Firebase Rules.');
            }
        );
    }

    // ================= INVENTORY MODAL =================

    window.openInventoryModal = function() {
        currentInventoryId = null;

        const form = document.getElementById('inventoryForm');
        if (form) form.reset();

        const title = document.getElementById('inventoryModalTitle');
        if (title) title.textContent = 'Add ingredient';

        document.getElementById('inventoryModal')
            ?.classList.add('active');
    };

    window.editInventory = function(id) {
        const item = inventoryData.find(entry => entry.id === id);

        if (!item) {
            showToast('Error', 'Ingredient not found.');
            return;
        }

        currentInventoryId = id;

        document.getElementById('invName').value = item.name || '';
        document.getElementById('invQty').value = item.qty ?? 0;
        document.getElementById('invUnit').value = item.unit || 'kg';
        document.getElementById('invReorder').value = item.reorder ?? 0;

        const title = document.getElementById('inventoryModalTitle');
        if (title) title.textContent = 'Edit ingredient';

        document.getElementById('inventoryModal')
            ?.classList.add('active');
    };

    window.saveInventory = async function(event) {
        event.preventDefault();

        const name = document.getElementById('invName').value.trim();
        const qty = Number(document.getElementById('invQty').value);
        const unit = document.getElementById('invUnit').value;
        const reorder = Number(document.getElementById('invReorder').value);

        if (
            !name ||
            !unit ||
            !Number.isFinite(qty) ||
            !Number.isFinite(reorder) ||
            qty < 0 ||
            reorder < 0
        ) {
            showToast('Invalid input', 'Please enter valid ingredient details.');
            return;
        }

        const itemData = {
            name,
            qty,
            unit,
            reorder,
            updatedAt: new Date()
        };

        try {
            if (currentInventoryId) {
                await updateDoc(
                    doc(db, 'inventory', currentInventoryId),
                    itemData
                );

                showToast('Ingredient updated', 'Changes saved successfully.');
            } else {
                itemData.createdAt = new Date();

                await addDoc(
                    collection(db, 'inventory'),
                    itemData
                );

                showToast('Ingredient added', 'Ingredient saved successfully.');
            }

            currentInventoryId = null;

            window.closeModal('inventoryModal');
            document.getElementById('inventoryForm').reset();

        } catch (error) {
            console.error('Error saving inventory:', error);
            showToast('Save failed', 'Unable to save ingredient. Check Firebase Rules.');
        }
    };

    document.getElementById('addInventoryBtn')
        ?.addEventListener('click', window.openInventoryModal);

    document.getElementById('inventoryForm')
        ?.addEventListener('submit', window.saveInventory);

    document.getElementById('inventorySearch')
        ?.addEventListener('input', applyInventoryFilters);

    document.getElementById('inventoryFilter')
        ?.addEventListener('change', applyInventoryFilters);

    // ================= SALES =================

    function listenToSales() {
        onSnapshot(
            collection(db, 'sales'),

            snapshot => {
                salesData = snapshot.docs.map(saleDoc => ({
                    id: saleDoc.id,
                    ...saleDoc.data()
                }));

                console.log('Sales loaded:', salesData.length);

                renderSalesDashboard();
                renderSalesReport();
            },

            error => {
                console.error('Sales listener error:', error);
                showToast('Sales error', 'Unable to load sales records.');
            }
        );
    }

    // ================= DASHBOARD SALES =================

    function renderSalesDashboard() {
        const todayKey = localDateKey(new Date());

        const todaySales = salesData.filter(sale =>
            getSaleDateKey(sale) === todayKey
        );

        const totalSales = todaySales.reduce(
            (sum, sale) => sum + (Number(sale.total) || 0),
            0
        );

        const cards = document.querySelectorAll(
            '#dashboard .dashboard-grid .stat-card'
        );

        if (cards[0]) {
            const value = cards[0].querySelector('.stat-value');
            const desc = cards[0].querySelector('.stat-desc');

            if (value) value.textContent = formatCurrency(totalSales);
            if (desc) desc.textContent = `${todaySales.length} transactions`;
        }

        if (cards[1]) {
            const value = cards[1].querySelector('.stat-value');
            const desc = cards[1].querySelector('.stat-desc');

            if (value) value.textContent = todaySales.length;
            if (desc) desc.textContent = 'completed orders';
        }

        const productSales = {};

        todaySales.forEach(sale => {
            if (!Array.isArray(sale.items)) return;

            sale.items.forEach(item => {
                const name = item.name || 'Unknown product';
                productSales[name] =
                    (productSales[name] || 0) + (Number(item.qty) || 0);
            });
        });

        let topSeller = 'No sales yet';
        let topQuantity = 0;

        Object.entries(productSales).forEach(([name, quantity]) => {
            if (quantity > topQuantity) {
                topSeller = name;
                topQuantity = quantity;
            }
        });

        if (cards[3]) {
            const value = cards[3].querySelector('.stat-value');
            const desc = cards[3].querySelector('.stat-desc');

            if (value) value.textContent = topSeller;
            if (desc) {
                desc.textContent = topQuantity
                    ? `${topQuantity} sold today`
                    : 'No products sold today';
            }
        }

        renderDailySalesChart();
    }

    // ================= SALES CHART =================

    function renderDailySalesChart() {
        const bars = document.querySelectorAll(
            '#dashboard .bar-chart .bar'
        );

        if (!bars.length) return;

        const days = [];
        const today = new Date();

        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(today.getDate() - i);

            const key = localDateKey(date);

            const total = salesData
                .filter(sale => getSaleDateKey(sale) === key)
                .reduce((sum, sale) => sum + (Number(sale.total) || 0), 0);

            days.push({
                label: date.toLocaleDateString('en-US', { weekday: 'short' }),
                total
            });
        }

        const max = Math.max(...days.map(day => day.total), 0);

        bars.forEach((bar, index) => {
            const day = days[index];
            if (!day) return;

            bar.style.height = max > 0
                ? `${(day.total / max) * 100}%`
                : '0%';

            const label = bar.querySelector('span');
            if (label) label.textContent = day.label;

            bar.title = `${day.label}: ${formatCurrency(day.total)}`;
        });
    }

    // ================= SALES REPORT =================

    const salesSection = document.getElementById('sales');

    const reportDates = salesSection
        ? salesSection.querySelectorAll('input[type="date"]')
        : [];

    const reportFrom = reportDates[0];
    const reportTo = reportDates[1];

    const applyReportButton = salesSection
        ? salesSection.querySelector('.filters-row .btn-secondary')
        : null;

    const exportReportButton = salesSection
        ? salesSection.querySelector('.slide-header .btn-primary')
        : null;

    function initializeReportDates() {
        if (!reportFrom || !reportTo) return;

        const today = new Date();
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

        reportFrom.value = localDateKey(firstDay);
        reportTo.value = localDateKey(today);
    }

    function renderSalesReport() {
        if (!reportFrom || !reportTo) return;

        const from = reportFrom.value;
        const to = reportTo.value;

        if (!from || !to) return;

        if (from > to) {
            filteredReportSales = [];

            const totalElement = document.getElementById('reportTotalSales');
            const countElement = document.getElementById('reportTotalTxns');

            if (totalElement) totalElement.textContent = formatCurrency(0);
            if (countElement) countElement.textContent = '0';

            return;
        }

        filteredReportSales = salesData.filter(sale => {
            const dateKey = getSaleDateKey(sale);
            return dateKey && dateKey >= from && dateKey <= to;
        });

        const total = filteredReportSales.reduce(
            (sum, sale) => sum + (Number(sale.total) || 0),
            0
        );

        const totalElement = document.getElementById('reportTotalSales');
        const countElement = document.getElementById('reportTotalTxns');

        if (totalElement) totalElement.textContent = formatCurrency(total);
        if (countElement) countElement.textContent = filteredReportSales.length;
    }

    if (applyReportButton) {
        applyReportButton.addEventListener('click', () => {
            if (reportFrom.value > reportTo.value) {
                showToast('Invalid dates', 'From date cannot be later than To date.');
                return;
            }

            renderSalesReport();
            showToast('Report updated', 'Sales report filtered successfully.');
        });
    }

    // ================= EXPORT CSV =================

    function exportSalesCSV() {
        if (!filteredReportSales.length) {
            showToast('No records', 'No sales found in the selected date range.');
            return;
        }

        const headers = [
            'Order ID',
            'Date',
            'Cashier Email',
            'Payment Method',
            'Order Type',
            'Items',
            'Subtotal',
            'Discount',
            'Total'
        ];

        function escapeCSV(value) {
            return `"${String(value ?? '').replace(/"/g, '""')}"`;
        }

        const rows = filteredReportSales.map(sale => {
            const date = getSaleDate(sale);

            const items = Array.isArray(sale.items)
                ? sale.items.map(item =>
                    `${item.name || 'Item'} x${Number(item.qty) || 0}`
                ).join('; ')
                : '';

            return [
                sale.orderId || sale.id,
                date ? date.toLocaleString('en-PH') : '',
                sale.cashierEmail || '',
                sale.paymentMethod || '',
                sale.orderType || '',
                items,
                Number(sale.subtotal) || 0,
                Number(sale.discount) || 0,
                Number(sale.total) || 0
            ];
        });

        const csv = [
            headers.map(escapeCSV).join(','),
            ...rows.map(row => row.map(escapeCSV).join(','))
        ].join('\n');

        const blob = new Blob(
            ['\uFEFF' + csv],
            { type: 'text/csv;charset=utf-8;' }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = `Kanto_Noodles_Sales_${reportFrom.value}_to_${reportTo.value}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);

        showToast('CSV exported', 'Sales report downloaded successfully.');
    }

    if (exportReportButton) {
        exportReportButton.addEventListener('click', exportSalesCSV);
    }

    // ================= FIREBASE SUPPLIERS =================

    function renderSuppliers() {
        const tbody = document.getElementById('suppliersTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';

        if (!suppliersData.length) {
            renderEmptyTable(
                'suppliersTableBody',
                6,
                'No suppliers found. Click "+ Add supplier" to create one.'
            );
            return;
        }

        suppliersData.forEach(supplier => {
            const row = document.createElement('tr');

            const nameCell = document.createElement('td');
            const strong = document.createElement('strong');
            strong.textContent = supplier.name || '';
            nameCell.appendChild(strong);

            const contactCell = document.createElement('td');
            contactCell.textContent = supplier.contact || '';

            const emailCell = document.createElement('td');
            emailCell.textContent = supplier.email || '';

            const phoneCell = document.createElement('td');
            phoneCell.textContent = supplier.phone || '';

            const statusCell = document.createElement('td');
            const statusBadge = document.createElement('span');

            const isActive = supplier.status !== 'Inactive';

            statusBadge.className = `badge ${isActive ? 'success' : 'danger'}`;
            statusBadge.textContent = isActive ? 'Active' : 'Inactive';
            statusCell.appendChild(statusBadge);

            const actionsCell = document.createElement('td');

            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'btn-secondary';
            editButton.style.cssText = 'padding:5px 10px;font-size:11px;';
            editButton.textContent = 'Edit';
            editButton.addEventListener('click', () => window.editSupplier(supplier.id));

            const statusButton = document.createElement('button');
            statusButton.type = 'button';
            statusButton.className = 'btn-secondary';
            statusButton.style.cssText = 'padding:5px 10px;font-size:11px;margin-left:5px;';
            statusButton.textContent = isActive ? 'Deactivate' : 'Activate';
            statusButton.addEventListener('click', () => window.toggleSupplierStatus(supplier.id));

            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'btn-secondary';
            deleteButton.style.cssText = 'padding:5px 10px;font-size:11px;color:red;margin-left:5px;';
            deleteButton.textContent = 'Delete';
            deleteButton.addEventListener('click', () => window.deleteSupplier(supplier.id));

            actionsCell.append(editButton, statusButton, deleteButton);
            row.append(nameCell, contactCell, emailCell, phoneCell, statusCell, actionsCell);
            tbody.appendChild(row);
        });
    }

    function listenToSuppliers() {
        onSnapshot(
            collection(db, 'suppliers'),
            snapshot => {
                suppliersData = snapshot.docs.map(supplierDoc => ({
                    id: supplierDoc.id,
                    ...supplierDoc.data()
                }));

                suppliersData.sort((a, b) =>
                    String(a.name || '').localeCompare(String(b.name || ''))
                );

                console.log('Suppliers loaded:', suppliersData.length);
                renderSuppliers();
            },
            error => {
                console.error('Suppliers listener error:', error);
                showToast('Suppliers error', 'Unable to load suppliers. Check Firebase Rules.');
            }
        );
    }

    window.openSupplierModal = function() {
        currentSupplierId = null;

        const form = document.getElementById('supplierForm');
        if (form) form.reset();

        const title = document.getElementById('supplierModalTitle');
        if (title) title.textContent = 'Add supplier';

        const phoneError = document.getElementById('phoneError');
        if (phoneError) phoneError.style.display = 'none';

        document.getElementById('supplierModal')?.classList.add('active');
    };

    window.editSupplier = function(id) {
        const supplier = suppliersData.find(item => item.id === id);

        if (!supplier) {
            showToast('Error', 'Supplier not found.');
            return;
        }

        currentSupplierId = id;

        document.getElementById('supName').value = supplier.name || '';
        document.getElementById('supContact').value = supplier.contact || '';
        document.getElementById('supPhone').value = supplier.phone || '';
        document.getElementById('supEmail').value = supplier.email || '';

        const title = document.getElementById('supplierModalTitle');
        if (title) title.textContent = 'Edit supplier';

        const phoneError = document.getElementById('phoneError');
        if (phoneError) phoneError.style.display = 'none';

        document.getElementById('supplierModal')?.classList.add('active');
    };

    window.saveSupplier = async function(event) {
        event.preventDefault();

        const name = document.getElementById('supName').value.trim();
        const contact = document.getElementById('supContact').value.trim();
        const phone = document.getElementById('supPhone').value.trim();
        const email = document.getElementById('supEmail').value.trim().toLowerCase();
        const phoneError = document.getElementById('phoneError');

        const validPhone = /^09\d{9}$/.test(phone);
        if (phoneError) phoneError.style.display = validPhone ? 'none' : 'block';

        if (!name || !contact || !email || !validPhone) {
            showToast('Invalid details', 'Please complete all fields and enter a valid 11-digit mobile number (09XXXXXXXXX).');
            return;
        }

        const duplicateEmail = suppliersData.find(supplier =>
            String(supplier.email || '').toLowerCase() === email &&
            supplier.id !== currentSupplierId
        );

        if (duplicateEmail) {
            showToast('Duplicate email', 'This email address is already assigned to another supplier.');
            return;
        }

        const supplierData = {
            name,
            contact,
            phone,
            email,
            status: currentSupplierId
                ? (suppliersData.find(item => item.id === currentSupplierId)?.status || 'Active')
                : 'Active',
            updatedAt: new Date()
        };

        try {
            if (currentSupplierId) {
                await updateDoc(doc(db, 'suppliers', currentSupplierId), supplierData);
                showToast('Supplier updated', 'Supplier details saved successfully.');
            } else {
                supplierData.createdAt = new Date();
                await addDoc(collection(db, 'suppliers'), supplierData);
                showToast('Supplier added', 'Supplier saved successfully.');
            }

            currentSupplierId = null;
            window.closeModal('supplierModal');
            document.getElementById('supplierForm').reset();
            if (phoneError) phoneError.style.display = 'none';

        } catch (error) {
            console.error('Error saving supplier:', error);
            showToast('Save failed', 'Unable to save supplier. Check Firebase Rules and try again.');
        }
    };

    window.toggleSupplierStatus = async function(id) {
        const supplier = suppliersData.find(item => item.id === id);
        if (!supplier) return;

        const nextStatus = supplier.status === 'Inactive'
            ? 'Active'
            : 'Inactive';

        try {
            await updateDoc(doc(db, 'suppliers', id), {
                status: nextStatus,
                updatedAt: new Date()
            });

            showToast(
                'Supplier status updated',
                `${supplier.name} is now ${nextStatus.toLowerCase()}.`
            );

        } catch (error) {
            console.error('Error updating supplier status:', error);
            showToast('Update failed', 'Unable to change supplier status. Check Firebase Rules.');
        }
    };

    window.deleteSupplier = async function(id) {
        const supplier = suppliersData.find(item => item.id === id);
        if (!supplier) return;

        const confirmed = window.confirm(
            `Delete supplier "${supplier.name}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        try {
            await deleteDoc(doc(db, 'suppliers', id));
            showToast('Supplier deleted', 'Supplier was removed successfully.');

        } catch (error) {
            console.error('Error deleting supplier:', error);
            showToast('Delete failed', 'Unable to delete supplier. Check Firebase Rules.');
        }
    };

    document.getElementById('supplierForm')
        ?.addEventListener('submit', window.saveSupplier);
        // ================= OTHER MODULES =================

    function renderEmptyTable(tableId, colspan, message) {
        const tbody = document.getElementById(tableId);
        if (!tbody) return;

        tbody.innerHTML = `
            <tr>
                <td colspan="${colspan}" style="text-align:center;">
                    ${message}
                </td>
            </tr>
        `;
    }

    // ================= PURCHASE ORDERS =================

    
function listenToPurchaseOrders() {
    onSnapshot(
        collection(db, 'purchaseOrders'),

        snapshot => {
            purchaseOrdersData = snapshot.docs.map(poDoc => ({
                ...poDoc.data(),
                id: poDoc.id
            }));

            purchaseOrdersData.sort((a, b) => {
                const dateA = a.createdAt?.toDate
                    ? a.createdAt.toDate()
                    : new Date(a.createdAt || 0);

                const dateB = b.createdAt?.toDate
                    ? b.createdAt.toDate()
                    : new Date(b.createdAt || 0);

                return dateB - dateA;
            });

            console.log('Purchase orders loaded:', purchaseOrdersData.length);

            renderPurchaseOrders();
        },

        error => {
            console.error('Purchase orders listener error:', error);
            showToast(
                'Purchase Orders error',
                'Unable to load purchase orders. Check Firebase Rules.'
            );
        }
    );
}


    // ================= RENDER PURCHASE ORDERS =================

    


function renderPurchaseOrders() {
    const tbody = document.getElementById('purchasesTableBody');

    if (!tbody) return;

    tbody.innerHTML = '';

    if (!purchaseOrdersData.length) {
        renderEmptyTable(
            'purchasesTableBody',
            6,
            'No purchase orders yet.'
        );
        return;
    }

    purchaseOrdersData.forEach(po => {
        const row = document.createElement('tr');

        // PO ID
        const idCell = document.createElement('td');
        idCell.textContent = po.id;

        // Supplier
        const supplierCell = document.createElement('td');

        const supplier = suppliersData.find(
            item => item.id === po.supplierId
        );

        supplierCell.textContent =
            supplier?.name || po.supplierName || 'Unknown supplier';

        // Amount
        const totalCell = document.createElement('td');
        totalCell.textContent = formatCurrency(po.total);

        // Status
        const statusCell = document.createElement('td');
        const badge = document.createElement('span');

        const status = po.status || 'Pending';

        badge.className =
            status === 'Received'
                ? 'badge success'
                : status === 'Cancelled'
                    ? 'badge danger'
                    : 'badge warning';

        badge.textContent = status;
        statusCell.appendChild(badge);

        // Date
        const dateCell = document.createElement('td');
        dateCell.textContent = po.expectedDate || 'N/A';

        // Actions
        const actionsCell = document.createElement('td');

        const actionsWrapper = document.createElement('div');
        actionsWrapper.className = 'po-actions';

        // View Button
        const viewButton = document.createElement('button');
        viewButton.type = 'button';
        viewButton.className = 'btn-secondary po-action-btn';
        viewButton.textContent = 'View';

        viewButton.addEventListener('click', () => {
            window.viewPurchaseOrder(po.id);
        });

        actionsWrapper.appendChild(viewButton);

        // Pending Actions
        
        if (status === 'Pending') {
            const receiveButton = document.createElement('button');
            receiveButton.type = 'button';
            receiveButton.className =
                'btn-secondary po-action-btn po-receive-btn';
            receiveButton.textContent = 'Receive';

            receiveButton.addEventListener('click', () => {
                window.receivePurchaseOrder(po.id);
            });

            receiveSlot.appendChild(receiveButton);

            const cancelButton = document.createElement('button');
            cancelButton.type = 'button';
            cancelButton.className =
                'btn-secondary po-action-btn po-cancel-btn';
            cancelButton.textContent = 'Cancel';

            cancelButton.addEventListener('click', () => {
                window.cancelPurchaseOrder(po.id);
            });

            cancelSlot.appendChild(cancelButton);

        } else if (status === 'Received') {
            const receivedBadge = document.createElement('span');
            receivedBadge.className = 'badge success';
            receivedBadge.textContent = 'Received';

            receiveSlot.appendChild(receivedBadge);

        } else if (status === 'Cancelled') {
            const cancelledBadge = document.createElement('span');
            cancelledBadge.className = 'badge danger';
            cancelledBadge.textContent = 'Cancelled';

            cancelSlot.appendChild(cancelledBadge);
        }


    // ================= PURCHASE ORDER MODAL =================

    function buildPurchaseOrderForm() {
        const form = document.getElementById('poForm');

        if (!form) {
            showToast(
                'Missing form',
                'The poForm element was not found in your HTML.'
            );
            return null;
        }

        form.innerHTML = `
            <div class="form-group">
                <label for="poSupplier">Supplier</label>
                <select id="poSupplier" required>
                    <option value="">Select supplier</option>
                </select>
            </div>

            <div class="form-group">
                <label for="poExpectedDate">Expected delivery date</label>
                <input type="date" id="poExpectedDate" required>
            </div>

            <div class="form-group">
                <label>Order items</label>
                <div id="poItemsContainer"></div>

                <button
                    type="button"
                    id="addPoItemBtn"
                    class="btn-secondary"
                    style="margin-top:10px;"
                >
                    + Add item
                </button>
            </div>

            <div class="form-group">
                <label for="poNotes">Notes</label>
                <textarea
                    id="poNotes"
                    rows="3"
                    placeholder="Optional notes"
                ></textarea>
            </div>

            <div style="margin:15px 0;font-weight:bold;">
                Total: <span id="poTotal">₱0.00</span>
            </div>

            <button type="submit" class="btn-primary">
                Save Purchase Order
            </button>
        `;

        const supplierSelect = document.getElementById('poSupplier');

        const activeSuppliers = suppliersData.filter(
            supplier => supplier.status !== 'Inactive'
        );

        activeSuppliers.forEach(supplier => {
            const option = document.createElement('option');
            option.value = supplier.id;
            option.textContent = supplier.name || 'Unnamed supplier';
            supplierSelect.appendChild(option);
        });

        const container = document.getElementById('poItemsContainer');

        function updatePurchaseTotal() {
            let total = 0;

            container.querySelectorAll('.po-item-row').forEach(row => {
                const quantity = Number(
                    row.querySelector('.po-quantity')?.value
                ) || 0;

                const cost = Number(
                    row.querySelector('.po-cost')?.value
                ) || 0;

                total += quantity * cost;
            });

            const totalElement = document.getElementById('poTotal');

            if (totalElement) {
                totalElement.textContent = formatCurrency(total);
            }
        }

        function addPurchaseItem() {
            const row = document.createElement('div');
            row.className = 'po-item-row';

            row.style.cssText =
                'display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:8px;margin-bottom:10px;align-items:center;';

            const itemSelect = document.createElement('select');
            itemSelect.className = 'po-inventory';
            itemSelect.required = true;

            const defaultOption = document.createElement('option');
            defaultOption.value = '';
            defaultOption.textContent = 'Select ingredient';
            itemSelect.appendChild(defaultOption);

            inventoryData.forEach(item => {
                const option = document.createElement('option');
                option.value = item.id;
                option.textContent = `${item.name} (${item.unit || ''})`;
                itemSelect.appendChild(option);
            });

            const quantityInput = document.createElement('input');
            quantityInput.type = 'number';
            quantityInput.className = 'po-quantity';
            quantityInput.placeholder = 'Quantity';
            quantityInput.min = '0.01';
            quantityInput.step = 'any';
            quantityInput.required = true;

            const costInput = document.createElement('input');
            costInput.type = 'number';
            costInput.className = 'po-cost';
            costInput.placeholder = 'Unit cost';
            costInput.min = '0';
            costInput.step = '0.01';
            costInput.required = true;

            const removeButton = document.createElement('button');
            removeButton.type = 'button';
            removeButton.className = 'btn-secondary';
            removeButton.textContent = 'X';
            removeButton.style.cssText = 'color:red;padding:5px 10px;';

            quantityInput.addEventListener('input', updatePurchaseTotal);
            costInput.addEventListener('input', updatePurchaseTotal);

            removeButton.addEventListener('click', () => {
                row.remove();
                updatePurchaseTotal();
            });

            row.append(
                itemSelect,
                quantityInput,
                costInput,
                removeButton
            );

            container.appendChild(row);
        }

        document.getElementById('addPoItemBtn')
            .addEventListener('click', addPurchaseItem);

        addPurchaseItem();

        return form;
    }

    window.openPurchaseModal = function() {
        const modal = document.getElementById('poModal');

        if (!modal) {
            showToast(
                'Missing modal',
                'The poModal element was not found in your HTML.'
            );
            return;
        }

        const form = buildPurchaseOrderForm();

        if (!form) return;

        modal.classList.add('active');

        form.onsubmit = window.savePurchaseOrder;
    };

    // ================= SAVE PURCHASE ORDER =================

    window.savePurchaseOrder = async function(event) {
        event.preventDefault();

        const supplierId = document.getElementById('poSupplier').value;
        const expectedDate = document.getElementById('poExpectedDate').value;
        const notes = document.getElementById('poNotes').value.trim();

        const supplier = suppliersData.find(
            item => item.id === supplierId
        );

        if (!supplier) {
            showToast('Invalid supplier', 'Please select a valid supplier.');
            return;
        }

        if (!expectedDate) {
            showToast('Missing date', 'Please enter the expected delivery date.');
            return;
        }

        const rows = Array.from(
            document.querySelectorAll('#poItemsContainer .po-item-row')
        );

        if (!rows.length) {
            showToast('No items', 'Please add at least one ingredient.');
            return;
        }

        const items = [];

        for (const row of rows) {
            const inventoryId = row.querySelector('.po-inventory').value;
            const quantity = Number(row.querySelector('.po-quantity').value);
            const unitCost = Number(row.querySelector('.po-cost').value);

            const inventoryItem = inventoryData.find(
                item => item.id === inventoryId
            );

            if (
                !inventoryItem ||
                !Number.isFinite(quantity) ||
                !Number.isFinite(unitCost) ||
                quantity <= 0 ||
                unitCost < 0
            ) {
                showToast(
                    'Invalid item',
                    'Please check all ingredient quantities and unit costs.'
                );
                return;
            }

            items.push({
                inventoryId,
                name: inventoryItem.name,
                unit: inventoryItem.unit || '',
                quantity,
                unitCost,
                lineTotal: quantity * unitCost
            });
        }

        const total = items.reduce(
            (sum, item) => sum + item.lineTotal,
            0
        );

        const user = auth.currentUser;

        const purchaseOrderData = {
            supplierId,
            supplierName: supplier.name,
            items,
            total,
            expectedDate,
            notes,
            status: 'Pending',
            createdAt: new Date(),
            createdBy: user ? user.uid : null
        };

        try {
            await addDoc(
                collection(db, 'purchaseOrders'),
                purchaseOrderData
            );

            window.closeModal('poModal');

            showToast(
                'Purchase Order saved',
                'Purchase order created successfully.'
            );

        } catch (error) {
            console.error('Error saving purchase order:', error);

            showToast(
                'Save failed',
                'Unable to save purchase order. Check Firebase Rules.'
            );
        }
    };

    // ================= VIEW PURCHASE ORDER =================

    window.viewPurchaseOrder = function(id) {
        const po = purchaseOrdersData.find(item => item.id === id);

        if (!po) {
            showToast('Not found', 'Purchase order could not be found.');
            return;
        }

        const itemDetails = Array.isArray(po.items)
            ? po.items.map(item =>
                `${item.name} - ${item.quantity} ${item.unit || ''} x ${formatCurrency(item.unitCost)} = ${formatCurrency(item.lineTotal)}`
            ).join('\n')
            : 'No items';

        const details = [
            `Purchase Order: ${po.id}`,
            `Supplier: ${po.supplierName || 'N/A'}`,
            `Expected Date: ${po.expectedDate || 'N/A'}`,
            `Status: ${po.status || 'Pending'}`,
            '',
            'ITEMS:',
            itemDetails,
            '',
            `TOTAL: ${formatCurrency(po.total)}`,
            '',
            `Notes: ${po.notes || 'None'}`
        ].join('\n');

        alert(details);
    };

    // ================= RECEIVE PURCHASE ORDER =================

    window.receivePurchaseOrder = async function(id) {
        const confirmed = window.confirm(
            'Receive this purchase order? The quantities will be added to Inventory.'
        );

        if (!confirmed) return;

        const poRef = doc(db, 'purchaseOrders', id);

        try {
            await runTransaction(db, async transaction => {
                const poSnapshot = await transaction.get(poRef);

                if (!poSnapshot.exists()) {
                    throw new Error('Purchase order not found.');
                }

                const po = poSnapshot.data();

                if (po.status !== 'Pending') {
                    throw new Error('This purchase order is no longer pending.');
                }

                if (!Array.isArray(po.items) || !po.items.length) {
                    throw new Error('Purchase order has no items.');
                }

                const inventoryRefs = po.items.map(item => {
                    if (!item.inventoryId) {
                        throw new Error('An item has no inventory ID.');
                    }

                    return doc(db, 'inventory', item.inventoryId);
                });

                // Read all inventory documents before writing.
                const inventorySnapshots = [];

                for (const inventoryRef of inventoryRefs) {
                    inventorySnapshots.push(
                        await transaction.get(inventoryRef)
                    );
                }

                const updates = [];

                for (let index = 0; index < po.items.length; index++) {
                    const item = po.items[index];
                    const inventorySnapshot = inventorySnapshots[index];

                    if (!inventorySnapshot.exists()) {
                        throw new Error(
                            `Inventory item "${item.name}" no longer exists.`
                        );
                    }

                    const quantity = Number(item.quantity);

                    if (!Number.isFinite(quantity) || quantity <= 0) {
                        throw new Error(
                            `Invalid quantity for "${item.name}".`
                        );
                    }

                    const currentQty = Number(
                        inventorySnapshot.data().qty
                    ) || 0;

                    updates.push({
                        ref: inventoryRefs[index],
                        newQty: currentQty + quantity
                    });
                }

                updates.forEach(update => {
                    transaction.update(update.ref, {
                        qty: update.newQty,
                        updatedAt: new Date()
                    });
                });

                transaction.update(poRef, {
                    status: 'Received',
                    receivedAt: new Date(),
                    receivedBy: auth.currentUser
                        ? auth.currentUser.uid
                        : null
                });
            });

            showToast(
                'Purchase Order received',
                'Inventory quantities have been updated successfully.'
            );

        } catch (error) {
            console.error('Error receiving purchase order:', error);

            showToast(
                'Receive failed',
                error.message || 'Unable to receive purchase order. Check Firebase Rules.'
            );
        }
    };

    // ================= CANCEL PURCHASE ORDER =================

    window.cancelPurchaseOrder = async function(id) {
        const confirmed = window.confirm(
            'Are you sure you want to cancel this purchase order?'
        );

        if (!confirmed) return;

        const poRef = doc(db, 'purchaseOrders', id);

        try {
            await runTransaction(db, async transaction => {
                const poSnapshot = await transaction.get(poRef);

                if (!poSnapshot.exists()) {
                    throw new Error('Purchase order not found.');
                }

                const po = poSnapshot.data();

                if (po.status !== 'Pending') {
                    throw new Error(
                        'Only pending purchase orders can be cancelled.'
                    );
                }

                transaction.update(poRef, {
                    status: 'Cancelled',
                    cancelledAt: new Date(),
                    cancelledBy: auth.currentUser
                        ? auth.currentUser.uid
                        : null
                });
            });

            showToast(
                'Purchase Order cancelled',
                'Purchase order was cancelled successfully.'
            );

        } catch (error) {
            console.error('Error cancelling purchase order:', error);

            showToast(
                'Cancel failed',
                error.message || 'Unable to cancel purchase order. Check Firebase Rules.'
            );
        }
    };

    // ================= USER MANAGEMENT PLACEHOLDER =================

    renderEmptyTable(
        'usersTableBody',
        5,
        'User management is not yet connected.'
    );

    window.openUserModal = () =>
        showToast(
            'Coming soon',
            'User management will be connected next.'
        );

    // ================= HEADER BUTTONS =================

    const productAddButton = document.querySelector(
        '#products .slide-header .btn-primary'
    );

    productAddButton?.addEventListener(
        'click',
        window.openProductModal
    );

    const supplierAddButton = document.querySelector(
        '#suppliers .slide-header .btn-primary'
    );

    supplierAddButton?.addEventListener(
        'click',
        window.openSupplierModal
    );

    const purchaseAddButton = document.querySelector(
        '#purchases .slide-header .btn-primary'
    );

    purchaseAddButton?.addEventListener(
        'click',
        window.openPurchaseModal
    );

    const userAddButton = document.querySelector(
        '#users .slide-header .btn-primary'
    );

    userAddButton?.addEventListener(
        'click',
        window.openUserModal
    );

    // ================= DASHBOARD BUTTONS =================

    const dashboardSalesButton = document.querySelector(
        '#dashboard .slide-header .btn-primary'
    );

    dashboardSalesButton?.addEventListener('click', () => {
        showPage('sales');
    });

    const quickButtons = document.querySelectorAll(
        '#dashboard .quick-actions button'
    );

    if (quickButtons[1]) {
        quickButtons[1].addEventListener('click', () => {
            showPage('products');
            window.openProductModal();
        });
    }

    if (quickButtons[2]) {
        quickButtons[2].addEventListener('click', () => {
            showPage('users');
            window.openUserModal();
        });
    }

    // ================= SIGN OUT =================

    window.signOut = async function() {
        try {
            await firebaseSignOut(auth);

            localStorage.removeItem('userRole');

            window.location.href = 'login.html';

        } catch (error) {
            console.error('Sign out error:', error);

            showToast(
                'Sign out failed',
                'Please try again.'
            );
        }
    };

    // ================= INITIALIZE =================

    initializeReportDates();

    onAuthStateChanged(auth, user => {
        if (!user) {
            window.location.href = 'login.html';
            return;
        }

        console.log('Firebase authenticated user:', user.uid);

        fetchProducts();
        listenToSales();
        listenToInventory();
        listenToSuppliers();
        listenToPurchaseOrders();
    });

});
