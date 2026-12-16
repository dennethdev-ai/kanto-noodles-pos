import {
    initializeApp,
    getApp,
    getApps
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    getDocs,
    deleteDoc,
    doc,
    updateDoc,
    onSnapshot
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
    let filteredReportSales = [];

    let suppliersData = [
        {
            id: 1,
            name: 'LionFood Supply',
            contact: 'Lina Cruz',
            email: 'lina@lionfood.ph',
            phone: '0917 111 2222',
            status: 'Active'
        }
    ];

    let usersData = [
        {
            id: 1,
            name: 'Ana Santos',
            user: 'anas',
            role: 'Admin',
            status: 'Active'
        },
        {
            id: 2,
            name: 'Jose Dela Cruz',
            user: 'josedc',
            role: 'Seller',
            status: 'Active'
        }
    ];

    let inventoryData = [];

    let purchasesData = [
        {
            id: 'PO-027',
            supplier: 'Luzon Food Supply',
            amount: '₱1,300.00',
            status: 'Delivered',
            date: '02 Nov 2026'
        }
    ];

    let actionType = 'add';
    let currentId = null;

    // ================= HELPERS =================

    function showToast(title, msg) {
        const toast = document.getElementById('toast');

        if (!toast) return;

        const titleElement = document.getElementById('toastTitle');
        const msgElement = document.getElementById('toastMsg');

        if (titleElement) titleElement.innerText = title;
        if (msgElement) msgElement.innerText = msg;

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

    function getLocalDateKey(date) {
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
        return date ? getLocalDateKey(date) : null;
    }

    // ================= MOBILE NAVIGATION =================

    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');

    if (menuToggle && sidebar && sidebarOverlay) {
        menuToggle.addEventListener('click', (e) => {
            e.preventDefault();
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

    function openPage(targetId) {
        navItems.forEach(nav => nav.classList.remove('active'));
        slides.forEach(slide => slide.classList.remove('active'));

        const selectedNav = document.querySelector(
            `.nav-item[data-target="${targetId}"]`
        );

        const selectedSlide = document.getElementById(targetId);

        if (selectedNav) selectedNav.classList.add('active');
        if (selectedSlide) selectedSlide.classList.add('active');

        if (targetId === 'sales') {
            renderSalesReport();
        }

        if (window.innerWidth <= 768 && sidebar && sidebarOverlay) {
            sidebar.classList.remove('mobile-open');
            sidebarOverlay.classList.remove('active');
        }
    }

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            openPage(item.getAttribute('data-target'));
        });
    });

    // ================= FIREBASE: PRODUCTS =================

    async function fetchProducts() {
        try {
            const querySnapshot = await getDocs(collection(db, "products"));

            productsData = querySnapshot.docs.map(productDoc => ({
                id: productDoc.id,
                ...productDoc.data()
            }));

            renderProducts();
            renderDashboardAlerts();

            console.log("Products loaded:", productsData.length);

        } catch (error) {
            console.error("Error fetching products:", error);

            showToast(
                'Error',
                'Unable to load products. Check Firebase permissions.'
            );
        }
    }

    function renderProducts(dataToRender = productsData) {
        const tbody = document.getElementById('productsTableBody');

        if (!tbody) return;

        tbody.innerHTML = '';

        if (dataToRender.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;">
                        No products found.
                    </td>
                </tr>
            `;
            return;
        }

        dataToRender.forEach(p => {
            const skuDisplay = p.sku || 'N/A';
            const stockValue = Number(p.stock) || 0;
            const priceValue = Number(p.price) || 0;

            let badge = '';

            if (stockValue === 0) {
                badge = '<span class="badge danger">Out of Stock</span>';
            } else if (stockValue <= 10) {
                badge = '<span class="badge warning">Low</span>';
            } else {
                badge = '<span class="badge success">Good</span>';
            }

            tbody.innerHTML += `
                <tr>
                    <td><strong>${p.name || ''}</strong></td>
                    <td>${p.category || ''}</td>
                    <td>${skuDisplay}</td>
                    <td>₱${priceValue.toFixed(2)}</td>
                    <td>${stockValue}</td>
                    <td>${badge}</td>
                    <td>
                        <button
                            class="btn-secondary"
                            style="padding:5px 10px; font-size:11px;"
                            onclick="editProduct('${p.id}')">
                            Edit
                        </button>

                        <button
                            class="btn-secondary"
                            style="padding:5px 10px; font-size:11px; color:red;"
                            onclick='promptDeleteProduct("${p.id}", ${JSON.stringify(p.name || '')})'>
                            Delete
                        </button>
                    </td>
                </tr>
            `;
        });
    }

    // ================= DASHBOARD LOW STOCK =================

    function renderDashboardAlerts() {
        const alertList = document.getElementById('dashboardLowStockList');
        const countDisplay = document.getElementById('dashboardLowStockCount');
        const descDisplay = document.getElementById('dashboardLowStockDesc');

        if (!alertList) return;

        const lowStockProducts = productsData.filter(p => {
            return (Number(p.stock) || 0) <= 10;
        });

        if (countDisplay) {
            countDisplay.innerText = lowStockProducts.length;
        }

        if (descDisplay) {
            descDisplay.innerText =
                lowStockProducts.length === 1
                    ? 'product needs attention'
                    : 'products need attention';
        }

        alertList.innerHTML = '';

        if (lowStockProducts.length === 0) {
            alertList.innerHTML = `
                <p class="text-light" style="font-size:13px;">
                    All products have healthy stock levels.
                </p>
            `;
            return;
        }

        lowStockProducts.forEach(p => {
            const currentStock = Number(p.stock) || 0;
            const badgeClass = currentStock <= 5 ? 'danger' : 'warning';

            const stockText = currentStock === 0
                ? 'Out of stock'
                : `${currentStock} left`;

            alertList.innerHTML += `
                <div class="alert-item"
                    style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:13px;">

                    <span>${p.name || ''}</span>

                    <span class="badge ${badgeClass}">
                        ${stockText}
                    </span>
                </div>
            `;
        });
    }

    // ================= FIREBASE: SALES =================

    function listenToSales() {
        onSnapshot(
            collection(db, "sales"),

            snapshot => {
                salesData = snapshot.docs.map(saleDoc => ({
                    id: saleDoc.id,
                    ...saleDoc.data()
                }));

                console.log("Sales loaded:", salesData.length);

                renderSalesDashboard();
                renderSalesReport();
            },

            error => {
                console.error("Sales listener error:", error);

                showToast(
                    'Sales loading failed',
                    'Check Firebase Rules and admin access.'
                );
            }
        );
    }

    // ================= DASHBOARD SALES TODAY =================

    function renderSalesDashboard() {
        const todayKey = getLocalDateKey(new Date());

        const todaySales = salesData.filter(sale => {
            return getSaleDateKey(sale) === todayKey;
        });

        const totalSales = todaySales.reduce((sum, sale) => {
            return sum + (Number(sale.total) || 0);
        }, 0);

        const totalOrders = todaySales.length;

        const dashboardCards = document.querySelectorAll(
            '#dashboard .dashboard-grid .stat-card'
        );

        if (dashboardCards[0]) {
            const value = dashboardCards[0].querySelector('.stat-value');
            const desc = dashboardCards[0].querySelector('.stat-desc');

            if (value) value.innerText = formatCurrency(totalSales);
            if (desc) desc.innerText = `${totalOrders} transactions`;
        }

        if (dashboardCards[1]) {
            const value = dashboardCards[1].querySelector('.stat-value');
            const desc = dashboardCards[1].querySelector('.stat-desc');

            if (value) value.innerText = totalOrders;
            if (desc) desc.innerText = 'completed orders';
        }

        const productSales = {};

        todaySales.forEach(sale => {
            if (!Array.isArray(sale.items)) return;

            sale.items.forEach(item => {
                const name = item.name || 'Unknown product';
                const quantity = Number(item.qty) || 0;

                productSales[name] = (productSales[name] || 0) + quantity;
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

        if (dashboardCards[3]) {
            const value = dashboardCards[3].querySelector('.stat-value');
            const desc = dashboardCards[3].querySelector('.stat-desc');

            if (value) value.innerText = topSeller;

            if (desc) {
                desc.innerText = topQuantity > 0
                    ? `${topQuantity} sold today`
                    : 'No products sold today';
            }
        }

        renderDailySalesChart();
    }

    // ================= LAST 7 DAYS SALES CHART =================

    function renderDailySalesChart() {
        const bars = document.querySelectorAll(
            '#dashboard .bar-chart .bar'
        );

        if (!bars.length) return;

        const dailyTotals = [];
        const today = new Date();

        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(today.getDate() - i);

            const dateKey = getLocalDateKey(date);

            const total = salesData
                .filter(sale => getSaleDateKey(sale) === dateKey)
                .reduce((sum, sale) => {
                    return sum + (Number(sale.total) || 0);
                }, 0);

            dailyTotals.push({
                label: date.toLocaleDateString('en-US', {
                    weekday: 'short'
                }),
                total
            });
        }

        const maxTotal = Math.max(
            ...dailyTotals.map(day => day.total),
            0
        );

        bars.forEach((bar, index) => {
            const day = dailyTotals[index];

            if (!day) return;

            const height = maxTotal > 0
                ? (day.total / maxTotal) * 100
                : 0;

            bar.style.height = `${height}%`;

            const label = bar.querySelector('span');

            if (label) label.innerText = day.label;

            bar.title = `${day.label}: ${formatCurrency(day.total)}`;
        });
    }

    // ================= SALES REPORT DATE FILTER =================

    const salesSection = document.getElementById('sales');

    const reportDateInputs = salesSection
        ? salesSection.querySelectorAll('.filters-row input[type="date"]')
        : [];

    const reportApplyButton = salesSection
        ? salesSection.querySelector('.filters-row .btn-secondary')
        : null;

    const reportExportButton = salesSection
        ? salesSection.querySelector('.slide-header .btn-primary')
        : null;

    const reportFromInput = reportDateInputs[0];
    const reportToInput = reportDateInputs[1];

    function initializeReportDates() {
        if (!reportFromInput || !reportToInput) return;

        const today = new Date();

        const firstDay = new Date(
            today.getFullYear(),
            today.getMonth(),
            1
        );

        reportFromInput.value = getLocalDateKey(firstDay);
        reportToInput.value = getLocalDateKey(today);
    }

    function renderSalesReport() {
        if (!reportFromInput || !reportToInput) return;

        const fromDate = reportFromInput.value;
        const toDate = reportToInput.value;

        if (!fromDate || !toDate) return;

        if (fromDate > toDate) {
            filteredReportSales = [];

            const salesDisplay = document.getElementById('reportTotalSales');
            const transactionsDisplay = document.getElementById('reportTotalTxns');

            if (salesDisplay) salesDisplay.innerText = formatCurrency(0);
            if (transactionsDisplay) transactionsDisplay.innerText = '0';

            return;
        }

        filteredReportSales = salesData.filter(sale => {
            const saleDate = getSaleDateKey(sale);
            return saleDate && saleDate >= fromDate && saleDate <= toDate;
        });

        const totalSales = filteredReportSales.reduce((sum, sale) => {
            return sum + (Number(sale.total) || 0);
        }, 0);

        const totalTransactions = filteredReportSales.length;

        const salesDisplay = document.getElementById('reportTotalSales');
        const transactionsDisplay = document.getElementById('reportTotalTxns');

        if (salesDisplay) {
            salesDisplay.innerText = formatCurrency(totalSales);
        }

        if (transactionsDisplay) {
            transactionsDisplay.innerText = totalTransactions;
        }
    }

    if (reportApplyButton) {
        reportApplyButton.addEventListener('click', () => {
            if (
                reportFromInput &&
                reportToInput &&
                reportFromInput.value > reportToInput.value
            ) {
                showToast(
                    'Invalid date range',
                    'The From date must not be later than the To date.'
                );
                return;
            }

            renderSalesReport();

            showToast(
                'Report updated',
                'Sales report has been filtered successfully.'
            );
        });
    }

    // ================= EXPORT SALES CSV =================

    function exportSalesCSV() {
        if (!filteredReportSales.length) {
            showToast(
                'No sales records',
                'There are no transactions in the selected date range.'
            );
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

        const rows = filteredReportSales.map(sale => {
            const date = getSaleDate(sale);

            const itemNames = Array.isArray(sale.items)
                ? sale.items.map(item => {
                    return `${item.name || 'Item'} x${Number(item.qty) || 0}`;
                }).join('; ')
                : '';

            return [
                sale.orderId || sale.id,
                date ? date.toLocaleString('en-PH') : '',
                sale.cashierEmail || '',
                sale.paymentMethod || '',
                sale.orderType || '',
                itemNames,
                Number(sale.subtotal) || 0,
                Number(sale.discount) || 0,
                Number(sale.total) || 0
            ];
        });

        function escapeCSV(value) {
            const text = String(value ?? '');
            return `"${text.replace(/"/g, '""')}"`;
        }

        const csvContent = [
            headers.map(escapeCSV).join(','),
            ...rows.map(row => row.map(escapeCSV).join(','))
        ].join('\n');

        const blob = new Blob(
            ['\uFEFF' + csvContent],
            { type: 'text/csv;charset=utf-8;' }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = `Kanto_Noodles_Sales_${reportFromInput.value}_to_${reportToInput.value}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);

        showToast(
            'CSV exported',
            'Your sales report has been downloaded.'
        );
    }

    if (reportExportButton) {
        reportExportButton.addEventListener('click', exportSalesCSV);
    }
        // ================= FIREBASE INVENTORY =================

    function inventoryStatus(item) {
        const qty = Number(item.qty) || 0;
        const reorder = Number(item.reorder) || 0;

        if (qty <= 0) return 'Out';
        if (qty <= reorder) return 'Low';

        return 'Good';
    }

    function renderInventory(dataToRender = inventoryData) {
        const tbody = document.getElementById('inventoryTableBody');

        if (!tbody) return;

        tbody.innerHTML = '';

        if (dataToRender.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;">
                        No ingredients found.
                    </td>
                </tr>
            `;
            return;
        }

        dataToRender.forEach(item => {
            const status = inventoryStatus(item);

            let badge = '';

            if (status === 'Out') {
                badge = '<span class="badge danger">Out of Stock</span>';
            } else if (status === 'Low') {
                badge = '<span class="badge warning">Low Stock</span>';
            } else {
                badge = '<span class="badge success">Good</span>';
            }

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
            statusCell.innerHTML = badge;

            const actionCell = document.createElement('td');

            const editButton = document.createElement('button');
            editButton.className = 'btn-secondary';
            editButton.style.padding = '5px 10px';
            editButton.style.fontSize = '11px';
            editButton.textContent = 'Edit';

            editButton.addEventListener('click', () => {
                window.editInventory(item.id);
            });

            actionCell.appendChild(editButton);

            row.appendChild(nameCell);
            row.appendChild(qtyCell);
            row.appendChild(unitCell);
            row.appendChild(reorderCell);
            row.appendChild(statusCell);
            row.appendChild(actionCell);

            tbody.appendChild(row);
        });
    }

    function applyInventoryFilters() {
        const searchInput = document.getElementById('inventorySearch');
        const filterInput = document.getElementById('inventoryFilter');

        const searchTerm = searchInput
            ? searchInput.value.toLowerCase().trim()
            : '';

        const selectedStatus = filterInput
            ? filterInput.value
            : 'All';

        const filteredData = inventoryData.filter(item => {
            const name = (item.name || '').toLowerCase();

            const matchesSearch = name.includes(searchTerm);

            const status = inventoryStatus(item);

            const matchesStatus =
                selectedStatus === 'All' ||
                selectedStatus === status;

            return matchesSearch && matchesStatus;
        });

        renderInventory(filteredData);
    }

    function listenToInventory() {
        onSnapshot(
            collection(db, 'inventory'),

            snapshot => {
                inventoryData = snapshot.docs.map(itemDoc => ({
                    id: itemDoc.id,
                    ...itemDoc.data()
                }));

                console.log(
                    'Inventory loaded:',
                    inventoryData.length
                );

                applyInventoryFilters();
            },

            error => {
                console.error(
                    'Inventory listener error:',
                    error
                );

                showToast(
                    'Inventory loading failed',
                    'Check Firebase Rules and admin access.'
                );
            }
        );
    }

    // ================= INVENTORY MODAL =================

    window.openInventoryModal = function() {
        actionType = 'add';
        currentId = null;

        document.getElementById('inventoryModalTitle').innerText =
            'Add ingredient';

        document.getElementById('inventoryForm').reset();

        document.getElementById('inventoryModal').classList.add('active');
    };

    window.editInventory = function(id) {
        actionType = 'edit';
        currentId = id;

        const item = inventoryData.find(x => x.id === id);

        if (!item) return;

        document.getElementById('inventoryModalTitle').innerText =
            'Edit ingredient';

        document.getElementById('invName').value = item.name || '';
        document.getElementById('invQty').value = item.qty ?? 0;
        document.getElementById('invUnit').value = item.unit || '';
        document.getElementById('invReorder').value = item.reorder ?? 0;

        document.getElementById('inventoryModal').classList.add('active');
    };

    window.saveInventory = async function(e) {
        e.preventDefault();

        const name = document.getElementById('invName').value.trim();

        const qty = Number(document.getElementById('invQty').value);

        const unit = document.getElementById('invUnit').value.trim();

        const reorder = Number(
            document.getElementById('invReorder').value
        );

        if (!name || !unit || !Number.isFinite(qty) ||
            !Number.isFinite(reorder) || qty < 0 || reorder < 0) {

            showToast(
                'Invalid input',
                'Please enter valid ingredient details.'
            );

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
            if (actionType === 'add') {
                itemData.createdAt = new Date();

                await addDoc(
                    collection(db, 'inventory'),
                    itemData
                );

                showToast(
                    'Ingredient added',
                    'Ingredient saved to the database.'
                );

            } else {
                await updateDoc(
                    doc(db, 'inventory', currentId),
                    itemData
                );

                showToast(
                    'Ingredient updated',
                    'Ingredient changes have been saved.'
                );
            }

            closeModal('inventoryModal');

            document.getElementById('inventoryForm').reset();

        } catch (error) {
            console.error(
                'Error saving inventory:',
                error
            );

            showToast(
                'Save failed',
                'Unable to save ingredient. Check Firebase Rules.'
            );
        }
    };
        // ================= MOCK TABLES =================

    function renderPurchases() {
        const tbody = document.getElementById('purchasesTableBody');
        if (!tbody) return;

        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    No purchase orders yet.
                </td>
            </tr>
        `;
    }

    function renderSuppliers() {
        const tbody = document.getElementById('suppliersTableBody');
        if (!tbody) return;

        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    No suppliers available yet.
                </td>
            </tr>
        `;
    }

    function renderUsers() {
        const tbody = document.getElementById('usersTableBody');
        if (!tbody) return;

        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    User management will be available here.
                </td>
            </tr>
        `;
    }


    // ================= INITIALIZE =================

    initializeReportDates();

    renderPurchases();
    renderSuppliers();
    renderUsers();

    onAuthStateChanged(auth, (user) => {
        if (user) {
            console.log('Firebase authenticated user:', user.uid);

            fetchProducts();
            listenToSales();
            listenToInventory();
        }
    });


    // ================= MODAL CONTROLS =================

    window.closeModal = function (modalId) {
        const modal = document.getElementById(modalId);

        if (modal) {
            modal.style.display = 'none';
        }
    };


    // ================= PRODUCT CRUD =================

    window.openProductModal = function () {
        const modal = document.getElementById('productModal');
        const form = document.getElementById('productForm');

        if (form) {
            form.reset();
            document.getElementById('productId').value = '';
        }

        const title = document.getElementById('productModalTitle');

        if (title) {
            title.textContent = 'Add New Product';
        }

        if (modal) {
            modal.style.display = 'flex';
        }
    };


    window.editProduct = function (id) {
        const product = products.find(item => item.id === id);

        if (!product) {
            alert('Product not found.');
            return;
        }

        document.getElementById('productId').value = product.id;
        document.getElementById('productName').value = product.name || '';
        document.getElementById('productCategory').value = product.category || '';
        document.getElementById('productPrice').value = product.price || 0;
        document.getElementById('productStock').value = product.stock || 0;

        const title = document.getElementById('productModalTitle');

        if (title) {
            title.textContent = 'Edit Product';
        }

        const modal = document.getElementById('productModal');

        if (modal) {
            modal.style.display = 'flex';
        }
    };


    window.saveProduct = async function (e) {
        e.preventDefault();

        const id = document.getElementById('productId').value;
        const name = document.getElementById('productName').value.trim();
        const category = document.getElementById('productCategory').value;
        const price = Number(document.getElementById('productPrice').value);
        const stock = Number(document.getElementById('productStock').value);

        if (!name || !category || price < 0 || stock < 0) {
            alert('Please enter valid product details.');
            return;
        }

        const productData = {
            name,
            category,
            price,
            stock
        };

        try {
            if (id) {
                await updateDoc(doc(db, 'products', id), productData);
                alert('Product updated successfully.');
            } else {
                await addDoc(collection(db, 'products'), productData);
                alert('Product added successfully.');
            }

            window.closeModal('productModal');
            await fetchProducts();

        } catch (error) {
            console.error('Error saving product:', error);
            alert('Failed to save product. Please check Firebase permissions.');
        }
    };


    window.promptDeleteProduct = function (id) {
        const product = products.find(item => item.id === id);

        if (!product) {
            alert('Product not found.');
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to delete "${product.name}"?`
        );

        if (confirmed) {
            window.confirmDelete(id);
        }
    };


    window.confirmDelete = async function (id) {
        try {
            await deleteDoc(doc(db, 'products', id));

            alert('Product deleted successfully.');

            await fetchProducts();

        } catch (error) {
            console.error('Error deleting product:', error);
            alert('Failed to delete product. Please check Firebase permissions.');
        }
    };
        // ================= SUPPLIERS =================

    window.openSupplierModal = function () {
        alert('Supplier management will be added in the next development stage.');
    };


    window.editSupplier = function () {
        alert('Supplier editing will be added in the next development stage.');
    };


    window.deleteSupplier = function () {
        alert('Supplier deletion will be added in the next development stage.');
    };


    // ================= USERS =================

    window.openUserModal = function () {
        alert('User management will be added in the next development stage.');
    };


    window.editUser = function () {
        alert('User editing will be added in the next development stage.');
    };


    window.deleteUser = function () {
        alert('User deletion will be added in the next development stage.');
    };


    // ================= PURCHASE ORDERS =================

    window.openPurchaseModal = function () {
        alert('Purchase order management will be added in the next development stage.');
    };


    window.viewPurchase = function () {
        alert('Purchase order details will be added in the next development stage.');
    };


    // ================= HEADER BUTTONS =================

    document.getElementById('addProductBtn')
        ?.addEventListener('click', window.openProductModal);

    document.getElementById('addSupplierBtn')
        ?.addEventListener('click', window.openSupplierModal);

    document.getElementById('addUserBtn')
        ?.addEventListener('click', window.openUserModal);

    document.getElementById('createPurchaseBtn')
        ?.addEventListener('click', window.openPurchaseModal);


    // ================= INVENTORY BUTTONS =================

    document.querySelector('#inventory .btn-primary')
        ?.addEventListener('click', window.openInventoryModal);

    document.getElementById('inventoryForm')
        ?.addEventListener('submit', window.saveInventory);

    document.getElementById('inventorySearch')
        ?.addEventListener('input', applyInventoryFilters);

    document.getElementById('inventoryFilter')
        ?.addEventListener('change', applyInventoryFilters);


    // ================= PRODUCT SEARCH AND FILTER =================

    const productSearch = document.getElementById('productSearch');
    const productFilter = document.getElementById('productFilter');

    if (productSearch) {
        productSearch.addEventListener('input', () => {
            const searchTerm = productSearch.value.toLowerCase();

            const filtered = products.filter(product =>
                (product.name || '').toLowerCase().includes(searchTerm)
            );

            renderProducts(filtered);
        });
    }

    if (productFilter) {
        productFilter.addEventListener('change', () => {
            const category = productFilter.value;

            const filtered = category === 'All'
                ? products
                : products.filter(product =>
                    product.category === category
                );

            renderProducts(filtered);
        });
    }


    // ================= DASHBOARD QUICK ACTIONS =================

    document.getElementById('quickAddProduct')
        ?.addEventListener('click', () => {
            window.openProductModal();
            showPage('products');
        });

    document.getElementById('quickViewSales')
        ?.addEventListener('click', () => {
            showPage('reports');
        });


    // ================= SIGN OUT =================

    const logoutBtn = document.getElementById('logoutBtn');

    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            const confirmed = confirm('Are you sure you want to sign out?');

            if (!confirmed) return;

            try {
                await signOut(auth);
                window.location.href = 'login.html';
            } catch (error) {
                console.error('Sign out error:', error);
                alert('Unable to sign out. Please try again.');
            }
        });
    }


    // ================= PRODUCT FORM =================

    const productForm = document.getElementById('productForm');

    if (productForm) {
        productForm.addEventListener('submit', window.saveProduct);
    }

});
