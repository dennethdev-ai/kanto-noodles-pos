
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

    let inventoryData = [
        {
            id: 1,
            name: 'Fresh noodles',
            qty: 2,
            unit: 'kg',
            reorder: 5,
            status: 'Low'
        },
        {
            id: 2,
            name: 'Pancit noodles',
            qty: 3,
            unit: 'kg',
            reorder: 10,
            status: 'Low'
        }
    ];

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

    // ================= MOCK TABLES =================

    function renderInventory() {
        const tbody = document.getElementById('inventoryTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';

        inventoryData.forEach(i => {
            const badge = i.status === 'Low'
                ? '<span class="badge danger">Low stock</span>'
                : '<span class="badge success">OK</span>';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${i.name}</strong></td>
                    <td>${i.qty}</td>
                    <td>${i.unit}</td>
                    <td>${i.reorder}</td>
                    <td>${badge}</td>
                    <td>
                        <button class="btn-secondary"
                            style="padding:5px 10px; font-size:11px;">
                            Edit
                        </button>
                    </td>
                </tr>
            `;
        });
    }

    function renderPurchases() {
        const tbody = document.getElementById('purchasesTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';

        purchasesData.forEach(p => {
            const badge = p.status === 'Delivered'
                ? '<span class="badge success">Delivered</span>'
                : '<span class="badge warning">Pending</span>';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${p.id}</strong></td>
                    <td>${p.supplier}</td>
                    <td>${p.amount}</td>
                    <td>${badge}</td>
                    <td>${p.date}</td>
                    <td>
                        <button class="btn-secondary"
                            style="padding:5px 10px; font-size:11px;">
                            View
                        </button>
                    </td>
                </tr>
            `;
        });
    }

    function renderSuppliers() {
        const tbody = document.getElementById('suppliersTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';

        suppliersData.forEach(s => {
            tbody.innerHTML += `
                <tr>
                    <td><strong>${s.name}</strong></td>
                    <td>${s.contact}</td>
                    <td>${s.email}</td>
                    <td>${s.phone}</td>
                    <td>
                        <span class="badge success">${s.status}</span>
                    </td>
                    <td>
                        <button class="btn-secondary"
                            style="padding:5px 10px; font-size:11px;"
                            onclick="editSupplier(${s.id})">
                            Edit
                        </button>
                    </td>
                </tr>
            `;
        });
    }

    function renderUsers() {
        const tbody = document.getElementById('usersTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';

        usersData.forEach(u => {
            const badge = u.status === 'Active'
                ? '<span class="badge success">Active</span>'
                : '<span class="badge danger">Disabled</span>';

            const disableBtn = u.status === 'Active'
                ? `<button class="btn-secondary"
                    style="padding:5px 10px; font-size:11px;"
                    onclick='promptDisableUser(${u.id}, ${JSON.stringify(u.name)})'>
                    Disable
                   </button>`
                : '';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${u.name}</strong></td>
                    <td>${u.user}</td>
                    <td>${u.role}</td>
                    <td>${badge}</td>
                    <td>
                        <button class="btn-secondary"
                            style="padding:5px 10px; font-size:11px;"
                            onclick="editUser(${u.id})">
                            Edit
                        </button>
                        ${disableBtn}
                    </td>
                </tr>
            `;
        });
    }

    // ================= INITIALIZE =================

    initializeReportDates();

    renderInventory();
    renderPurchases();
    renderSuppliers();
    renderUsers();

    // Wait for Firebase Authentication before reading Firestore
    onAuthStateChanged(auth, (user) => {

        if (!user) {
            console.error("No Firebase authenticated user found.");

            showToast(
                'Login required',
                'Please sign in again using your Admin account.'
            );

            return;
        }

        console.log("Firebase authenticated user:", user.uid);

        fetchProducts();
        listenToSales();

    });

    // ================= MODAL CONTROLS =================

    window.closeModal = function(modalId) {
        const modal = document.getElementById(modalId);

        if (modal) {
            modal.classList.remove('active');
        }
    };

    // ================= PRODUCTS =================

    window.openProductModal = function() {
        actionType = 'add';

        document.getElementById('productModalTitle').innerText = 'Add product';
        document.getElementById('productForm').reset();
        document.getElementById('productModal').classList.add('active');
    };

    window.editProduct = function(id) {
        actionType = 'edit';
        currentId = id;

        const p = productsData.find(x => x.id === id);
        if (!p) return;

        document.getElementById('productModalTitle').innerText = 'Edit product';
        document.getElementById('prodName').value = p.name || '';
        document.getElementById('prodPrice').value = p.price || 0;
        document.getElementById('prodSku').value = p.sku || '';
        document.getElementById('prodCategory').value = p.category || 'Noodles';
        document.getElementById('prodStock').value = p.stock || 0;
        document.getElementById('prodAvailable').checked = p.available === true;

        document.getElementById('productModal').classList.add('active');
    };

    window.saveProduct = async function(e) {
        e.preventDefault();

        const pData = {
            name: document.getElementById('prodName').value.trim(),
            price: parseFloat(document.getElementById('prodPrice').value),
            sku: document.getElementById('prodSku').value.trim(),
            category: document.getElementById('prodCategory').value,
            stock: parseInt(document.getElementById('prodStock').value) || 0,
            available: document.getElementById('prodAvailable').checked
        };

        try {
            if (actionType === 'add') {
                await addDoc(collection(db, "products"), pData);

                showToast(
                    'Product added',
                    'The product was saved to the database.'
                );

            } else {
                const productRef = doc(db, "products", currentId);
                await updateDoc(productRef, pData);

                showToast(
                    'Product updated',
                    'The product changes were saved.'
                );
            }

            closeModal('productModal');
            await fetchProducts();

        } catch (error) {
            console.error("Error saving product:", error);
            showToast('Error', 'Failed to save product.');
        }
    };

    window.promptDeleteProduct = function(id, name) {
        currentId = id;

        document.getElementById('deleteItemName').innerText = name;
        document.getElementById('deleteModal').classList.add('active');
    };

    window.confirmDelete = async function() {
        try {
            await deleteDoc(doc(db, "products", currentId));

            closeModal('deleteModal');
            await fetchProducts();

            showToast(
                'Product deleted',
                'Product has been removed from the database.'
            );

        } catch (error) {
            console.error("Error deleting product:", error);
            showToast('Error', 'Failed to delete product.');
        }
    };

    // ================= SUPPLIERS (MOCK) =================

    window.openSupplierModal = function() {
        actionType = 'add';

        document.getElementById('supplierModalTitle').innerText = 'Add supplier';
        document.getElementById('supplierForm').reset();
        document.getElementById('phoneError').style.display = 'none';
        document.getElementById('supplierModal').classList.add('active');
    };

    window.editSupplier = function(id) {
        actionType = 'edit';
        currentId = id;

        const s = suppliersData.find(x => x.id === id);
        if (!s) return;

        document.getElementById('supplierModalTitle').innerText = 'Edit supplier';
        document.getElementById('supName').value = s.name;
        document.getElementById('supContact').value = s.contact;
        document.getElementById('supPhone').value = s.phone;
        document.getElementById('supEmail').value = s.email;
        document.getElementById('phoneError').style.display = 'none';

        document.getElementById('supplierModal').classList.add('active');
    };

    window.saveSupplier = function(e) {
        e.preventDefault();

        const phone = document.getElementById('supPhone').value;

        if (phone.length < 11) {
            document.getElementById('phoneError').style.display = 'block';
            return;
        }

        const sData = {
            name: document.getElementById('supName').value,
            contact: document.getElementById('supContact').value,
            phone,
            email: document.getElementById('supEmail').value,
            status: 'Active'
        };

        if (actionType === 'add') {
            sData.id = Date.now();
            suppliersData.push(sData);

            showToast(
                'Supplier saved',
                'Contact is ready to use for purchase orders.'
            );

        } else {
            const index = suppliersData.findIndex(x => x.id === currentId);

            if (index !== -1) {
                suppliersData[index] = {
                    ...suppliersData[index],
                    ...sData
                };
            }

            showToast('Supplier updated', 'Supplier details saved.');
        }

        closeModal('supplierModal');
        renderSuppliers();
    };

    // ================= USERS (MOCK) =================

    window.openUserModal = function() {
        actionType = 'add';

        document.getElementById('userModalTitle').innerText = 'Add user';
        document.getElementById('userForm').reset();
        document.getElementById('userModal').classList.add('active');
    };

    window.editUser = function(id) {
        actionType = 'edit';
        currentId = id;

        const u = usersData.find(x => x.id === id);
        if (!u) return;

        document.getElementById('userModalTitle').innerText = 'Edit user';
        document.getElementById('userName').value = u.name;
        document.getElementById('userUsername').value = u.user;
        document.getElementById('userRole').value = u.role;

        document.getElementById('userModal').classList.add('active');
    };

    window.saveUser = function(e) {
        e.preventDefault();

        const uData = {
            name: document.getElementById('userName').value,
            user: document.getElementById('userUsername').value,
            role: document.getElementById('userRole').value,
            status: 'Active'
        };

        if (actionType === 'add') {
            uData.id = Date.now();
            usersData.push(uData);

            showToast('User saved', 'A new account has been created.');

        } else {
            const index = usersData.findIndex(x => x.id === currentId);

            if (index !== -1) {
                usersData[index] = {
                    ...usersData[index],
                    ...uData
                };
            }

            showToast('User saved', 'User details have been updated.');
        }

        closeModal('userModal');
        renderUsers();
    };

    window.promptDisableUser = function(id, name) {
        currentId = id;

        document.getElementById('disableUserName').innerText = name;
        document.getElementById('disableModal').classList.add('active');
    };

    window.confirmDisable = function() {
        const index = usersData.findIndex(x => x.id === currentId);

        if (index !== -1) {
            usersData[index].status = 'Disabled';
        }

        closeModal('disableModal');
        renderUsers();

        showToast(
            'Account disabled',
            'This demo user has been disabled locally.'
        );
    };

    // ================= PURCHASE ORDERS (MOCK) =================

    window.openPOModal = function() {
        document.getElementById('poForm').reset();
        document.getElementById('poModal').classList.add('active');
    };

    window.savePO = function(e) {
        e.preventDefault();

        const newPO = {
            id: `PO-${Math.floor(Math.random() * 1000)}`,
            supplier: 'Luzon Food Supply',
            amount: '₱1,300.00',
            status: 'Pending',
            date: new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            })
        };

        purchasesData.unshift(newPO);

        closeModal('poModal');
        renderPurchases();

        showToast(
            'PO Created',
            `${newPO.id} created and saved as pending.`
        );
    };

    // ================= HEADER BUTTONS =================

    document.querySelector('#products .btn-primary')
        ?.addEventListener('click', window.openProductModal);

    document.querySelector('#suppliers .btn-primary')
        ?.addEventListener('click', window.openSupplierModal);

    document.querySelector('#users .btn-primary')
        ?.addEventListener('click', window.openUserModal);

    document.querySelector('#purchases .btn-primary')
        ?.addEventListener('click', window.openPOModal);

    document.querySelector('#inventory .btn-primary')
        ?.addEventListener('click', () => {
            showToast('Notice', 'Add ingredient form coming soon.');
        });

    document.querySelector('#dashboard .slide-header .btn-primary')
        ?.addEventListener('click', () => {
            openPage('sales');
        });

    // ================= QUICK ACTIONS =================

    const quickActionBtns = document.querySelectorAll(
        '.quick-actions .action-buttons button'
    );

    if (quickActionBtns.length >= 3) {
        quickActionBtns[0].addEventListener('click', () => {
            showToast('Notice', 'New order interface coming soon.');
        });

        quickActionBtns[1].addEventListener('click', window.openProductModal);
        quickActionBtns[2].addEventListener('click', window.openUserModal);
    }

    // ================= SIGN OUT =================

    window.signOut = function() {
        localStorage.removeItem('userRole');
        localStorage.removeItem('userEmail');

        window.location.href = 'login.html';
    };

    // ================= PRODUCT FORM =================

    document.getElementById('productForm')
        ?.addEventListener('submit', window.saveProduct);

    // ================= SEARCH & FILTER =================

    const searchInput = document.getElementById('searchInput');
    const categoryFilter = document.getElementById('categoryFilter');

    function applyFilters() {
        if (!searchInput || !categoryFilter) return;

        const searchTerm = searchInput.value.toLowerCase().trim();
        const selectedCategory = categoryFilter.value;

        const filteredData = productsData.filter(p => {
            const productName = (p.name || '').toLowerCase();
            const productSku = (p.sku || '').toLowerCase();

            const matchesSearch =
                productName.includes(searchTerm) ||
                productSku.includes(searchTerm);

            const matchesCategory =
                selectedCategory === 'All categories' ||
                p.category === selectedCategory;

            return matchesSearch && matchesCategory;
        });

        renderProducts(filteredData);
    }

    if (searchInput && categoryFilter) {
        searchInput.addEventListener('input', applyFilters);
        categoryFilter.addEventListener('change', applyFilters);
    }

});
