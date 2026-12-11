```javascript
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
    serverTimestamp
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

    let inventoryData = [];
    let editingInventoryId = null;

    // These sections remain local/demo data for now.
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
        { id: 1, name: 'Ana Santos', user: 'anas', role: 'Admin', status: 'Active' },
        { id: 2, name: 'Jose Dela Cruz', user: 'josedc', role: 'Seller', status: 'Active' }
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

        document.getElementById('toastTitle').innerText = title;
        document.getElementById('toastMsg').innerText = msg;

        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }

    function formatCurrency(amount) {
        return Number(amount || 0).toLocaleString('en-PH', {
            style: 'currency',
            currency: 'PHP'
        });
    }

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[char]);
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
        menuToggle.addEventListener('click', e => {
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

        document.querySelector(`.nav-item[data-target="${targetId}"]`)
            ?.classList.add('active');

        document.getElementById(targetId)?.classList.add('active');

        if (targetId === 'sales') renderSalesReport();

        if (window.innerWidth <= 768 && sidebar && sidebarOverlay) {
            sidebar.classList.remove('mobile-open');
            sidebarOverlay.classList.remove('active');
        }
    }

    navItems.forEach(item => {
        item.addEventListener('click', e => {
            e.preventDefault();
            openPage(item.getAttribute('data-target'));
        });
    });

    // ================= FIREBASE: PRODUCTS =================

    async function fetchProducts() {
        try {
            const snapshot = await getDocs(collection(db, "products"));

            productsData = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            applyProductFilters();
            renderDashboardAlerts();

            console.log("Products loaded:", productsData.length);

        } catch (error) {
            console.error("Error fetching products:", error);
            showToast('Error', 'Unable to load products. Check Firebase permissions.');
        }
    }

    function renderProducts(data = productsData) {
        const tbody = document.getElementById('productsTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';

        if (!data.length) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">No products found.</td></tr>';
            return;
        }

        data.forEach(p => {
            const stock = Number(p.stock) || 0;
            const price = Number(p.price) || 0;

            let badge = stock === 0
                ? '<span class="badge danger">Out of Stock</span>'
                : stock <= 10
                    ? '<span class="badge warning">Low</span>'
                    : '<span class="badge success">Good</span>';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${escapeHTML(p.name)}</strong></td>
                    <td>${escapeHTML(p.category)}</td>
                    <td>${escapeHTML(p.sku || 'N/A')}</td>
                    <td>₱${price.toFixed(2)}</td>
                    <td>${stock}</td>
                    <td>${badge}</td>
                    <td>
                        <button class="btn-secondary"
                            style="padding:5px 10px;font-size:11px;"
                            onclick="editProduct('${p.id}')">Edit</button>
                        <button class="btn-secondary"
                            style="padding:5px 10px;font-size:11px;color:red;"
                            onclick="promptDeleteProduct('${p.id}')">Delete</button>
                    </td>
                </tr>
            `;
        });
    }

    function applyProductFilters() {
        const search = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
        const category = document.getElementById('categoryFilter')?.value || 'All categories';

        const filtered = productsData.filter(p => {
            const name = (p.name || '').toLowerCase();
            const sku = (p.sku || '').toLowerCase();

            return (name.includes(search) || sku.includes(search)) &&
                (category === 'All categories' || p.category === category);
        });

        renderProducts(filtered);
    }

    document.getElementById('searchInput')?.addEventListener('input', applyProductFilters);
    document.getElementById('categoryFilter')?.addEventListener('change', applyProductFilters);

    // ================= DASHBOARD LOW STOCK =================

    function renderDashboardAlerts() {
        const list = document.getElementById('dashboardLowStockList');
        const count = document.getElementById('dashboardLowStockCount');
        const desc = document.getElementById('dashboardLowStockDesc');

        if (!list) return;

        const low = productsData.filter(p => (Number(p.stock) || 0) <= 10);

        if (count) count.innerText = low.length;
        if (desc) desc.innerText = low.length === 1
            ? 'product needs attention'
            : 'products need attention';

        list.innerHTML = '';

        if (!low.length) {
            list.innerHTML = '<p class="text-light" style="font-size:13px;">All products have healthy stock levels.</p>';
            return;
        }

        low.forEach(p => {
            const stock = Number(p.stock) || 0;
            const badge = stock <= 5 ? 'danger' : 'warning';

            list.innerHTML += `
                <div class="alert-item" style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:13px;">
                    <span>${escapeHTML(p.name)}</span>
                    <span class="badge ${badge}">${stock === 0 ? 'Out of stock' : stock + ' left'}</span>
                </div>
            `;
        });
    }

    // ================= FIREBASE: SALES =================

    function listenToSales() {
        onSnapshot(collection(db, "sales"), snapshot => {
            salesData = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            console.log("Sales loaded:", salesData.length);
            renderSalesDashboard();
            renderSalesReport();

        }, error => {
            console.error("Sales listener error:", error);
            showToast('Sales loading failed', 'Check Firebase Rules and admin access.');
        });
    }

    function renderSalesDashboard() {
        const todayKey = getLocalDateKey(new Date());

        const todaySales = salesData.filter(sale => getSaleDateKey(sale) === todayKey);

        const total = todaySales.reduce((sum, sale) => sum + (Number(sale.total) || 0), 0);
        const cards = document.querySelectorAll('#dashboard .dashboard-grid .stat-card');

        if (cards[0]) {
            cards[0].querySelector('.stat-value').innerText = formatCurrency(total);
            cards[0].querySelector('.stat-desc').innerText = `${todaySales.length} transactions`;
        }

        if (cards[1]) {
            cards[1].querySelector('.stat-value').innerText = todaySales.length;
            cards[1].querySelector('.stat-desc').innerText = 'completed orders';
        }

        const productSales = {};

        todaySales.forEach(sale => {
            if (!Array.isArray(sale.items)) return;

            sale.items.forEach(item => {
                const name = item.name || 'Unknown product';
                productSales[name] = (productSales[name] || 0) + (Number(item.qty) || 0);
            });
        });

        let topName = 'No sales yet';
        let topQty = 0;

        Object.entries(productSales).forEach(([name, qty]) => {
            if (qty > topQty) {
                topName = name;
                topQty = qty;
            }
        });

        if (cards[3]) {
            cards[3].querySelector('.stat-value').innerText = topName;
            cards[3].querySelector('.stat-desc').innerText =
                topQty ? `${topQty} sold today` : 'No products sold today';
        }

        renderDailySalesChart();
    }

    function renderDailySalesChart() {
        const bars = document.querySelectorAll('#dashboard .bar-chart .bar');
        if (!bars.length) return;

        const days = [];
        const today = new Date();

        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(today.getDate() - i);
            const key = getLocalDateKey(date);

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

            bar.style.height = max ? `${(day.total / max) * 100}%` : '0%';
            const label = bar.querySelector('span');
            if (label) label.innerText = day.label;
            bar.title = `${day.label}: ${formatCurrency(day.total)}`;
        });
    }

    // ================= SALES REPORT =================

    const salesSection = document.getElementById('sales');
    const dateInputs = salesSection?.querySelectorAll('.filters-row input[type="date"]') || [];
    const reportFromInput = dateInputs[0];
    const reportToInput = dateInputs[1];
    const reportApplyButton = salesSection?.querySelector('.filters-row .btn-secondary');
    const reportExportButton = salesSection?.querySelector('.slide-header .btn-primary');

    function initializeReportDates() {
        if (!reportFromInput || !reportToInput) return;

        const today = new Date();
        const first = new Date(today.getFullYear(), today.getMonth(), 1);

        reportFromInput.value = getLocalDateKey(first);
        reportToInput.value = getLocalDateKey(today);
    }

    function renderSalesReport() {
        if (!reportFromInput || !reportToInput) return;

        const from = reportFromInput.value;
        const to = reportToInput.value;

        if (!from || !to || from > to) {
            filteredReportSales = [];
            document.getElementById('reportTotalSales').innerText = formatCurrency(0);
            document.getElementById('reportTotalTxns').innerText = '0';
            return;
        }

        filteredReportSales = salesData.filter(sale => {
            const date = getSaleDateKey(sale);
            return date && date >= from && date <= to;
        });

        const total = filteredReportSales.reduce((sum, sale) => sum + (Number(sale.total) || 0), 0);

        document.getElementById('reportTotalSales').innerText = formatCurrency(total);
        document.getElementById('reportTotalTxns').innerText = filteredReportSales.length;
    }

    reportApplyButton?.addEventListener('click', () => {
        if (reportFromInput.value > reportToInput.value) {
            showToast('Invalid date range', 'The From date must not be later than the To date.');
            return;
        }

        renderSalesReport();
        showToast('Report updated', 'Sales report has been filtered successfully.');
    });

    function exportSalesCSV() {
        if (!filteredReportSales.length) {
            showToast('No sales records', 'There are no transactions in the selected date range.');
            return;
        }

        const headers = [
            'Order ID', 'Date', 'Cashier Email', 'Payment Method',
            'Order Type', 'Items', 'Subtotal', 'Discount', 'Total'
        ];

        function csv(value) {
            return `"${String(value ?? '').replace(/"/g, '""')}"`;
        }

        const rows = filteredReportSales.map(sale => {
            const date = getSaleDate(sale);
            const items = Array.isArray(sale.items)
                ? sale.items.map(item => `${item.name || 'Item'} x${Number(item.qty) || 0}`).join('; ')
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

        const content = [
            headers.map(csv).join(','),
            ...rows.map(row => row.map(csv).join(','))
        ].join('\n');

        const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = `Kanto_Noodles_Sales_${reportFromInput.value}_to_${reportToInput.value}.csv`;

        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);

        showToast('CSV exported', 'Your sales report has been downloaded.');
    }

    reportExportButton?.addEventListener('click', exportSalesCSV);

    // =====================================================
    // FIRESTORE INVENTORY - ADD / EDIT / DELETE / SEARCH
    // =====================================================

    function getInventoryStatus(item) {
        const qty = Number(item.qty) || 0;
        const reorder = Number(item.reorder) || 0;

        if (qty <= 0) return 'Out';
        if (qty <= reorder) return 'Low';
        return 'Good';
    }

    function listenToInventory() {
        onSnapshot(collection(db, "inventory"), snapshot => {
            inventoryData = snapshot.docs.map(itemDoc => ({
                id: itemDoc.id,
                ...itemDoc.data()
            }));

            renderInventory();
            console.log("Inventory loaded:", inventoryData.length);

        }, error => {
            console.error("Inventory listener error:", error);
            showToast('Inventory loading failed', 'Check Firestore Rules and admin access.');
        });
    }

    function renderInventory(data = inventoryData) {
        const tbody = document.getElementById('inventoryTableBody');
        if (!tbody) return;

        tbody.innerHTML = '';

        if (!data.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;">No inventory items found.</td>
                </tr>
            `;
            return;
        }

        data.forEach(item => {
            const status = getInventoryStatus(item);

            let badge = status === 'Out'
                ? '<span class="badge danger">Out of stock</span>'
                : status === 'Low'
                    ? '<span class="badge warning">Low stock</span>'
                    : '<span class="badge success">Good</span>';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${escapeHTML(item.name)}</strong></td>
                    <td>${Number(item.qty) || 0}</td>
                    <td>${escapeHTML(item.unit || '')}</td>
                    <td>${Number(item.reorder) || 0}</td>
                    <td>${badge}</td>
                    <td>
                        <button class="btn-secondary"
                            style="padding:5px 10px;font-size:11px;"
                            onclick="editInventory('${item.id}')">Edit</button>
                        <button class="btn-secondary"
                            style="padding:5px 10px;font-size:11px;color:red;"
                            onclick="deleteInventory('${item.id}')">Delete</button>
                    </td>
                </tr>
            `;
        });
    }

    function applyInventoryFilters() {
        const search = (document.getElementById('inventorySearch')?.value || '')
            .toLowerCase().trim();

        const filter = document.getElementById('inventoryFilter')?.value || 'All';

        const filtered = inventoryData.filter(item => {
            const matchesSearch = (item.name || '').toLowerCase().includes(search);
            const matchesStatus = filter === 'All' || getInventoryStatus(item) === filter;
            return matchesSearch && matchesStatus;
        });

        renderInventory(filtered);
    }

    document.getElementById('inventorySearch')
        ?.addEventListener('input', applyInventoryFilters);

    document.getElementById('inventoryFilter')
        ?.addEventListener('change', applyInventoryFilters);

    window.openInventoryModal = function() {
        editingInventoryId = null;

        document.getElementById('inventoryModalTitle').innerText = 'Add ingredient';
        document.getElementById('inventoryForm').reset();
        document.getElementById('inventoryModal').classList.add('active');
    };

    window.editInventory = function(id) {
        const item = inventoryData.find(x => x.id === id);
        if (!item) return;

        editingInventoryId = id;

        document.getElementById('inventoryModalTitle').innerText = 'Edit ingredient';
        document.getElementById('invName').value = item.name || '';
        document.getElementById('invQty').value = Number(item.qty) || 0;
        document.getElementById('invUnit').value = item.unit || 'kg';
        document.getElementById('invReorder').value = Number(item.reorder) || 0;

        document.getElementById('inventoryModal').classList.add('active');
    };

    window.saveInventory = async function(event) {
        event.preventDefault();

        const name = document.getElementById('invName').value.trim();
        const qty = Number(document.getElementById('invQty').value);
        const unit = document.getElementById('invUnit').value;
        const reorder = Number(document.getElementById('invReorder').value);

        if (!name || !Number.isFinite(qty) || !Number.isFinite(reorder) ||
            qty < 0 || reorder < 0) {
            showToast('Invalid input', 'Please enter valid ingredient details and quantities.');
            return;
        }

        const inventoryItem = {
            name,
            qty,
            unit,
            reorder,
            updatedAt: serverTimestamp()
        };

        try {
            if (editingInventoryId) {
                await updateDoc(doc(db, "inventory", editingInventoryId), inventoryItem);
                showToast('Ingredient updated', 'Inventory changes were saved.');
            } else {
                inventoryItem.createdAt = serverTimestamp();
                await addDoc(collection(db, "inventory"), inventoryItem);
                showToast('Ingredient added', 'New ingredient was saved to Firestore.');
            }

            closeModal('inventoryModal');

        } catch (error) {
            console.error("Error saving inventory:", error);
            showToast('Save failed', 'Could not save ingredient. Check Firebase Rules.');
        }
    };

    window.deleteInventory = async function(id) {
        const item = inventoryData.find(x => x.id === id);
        if (!item) return;

        const confirmed = confirm(`Delete "${item.name}" from inventory?`);
        if (!confirmed) return;

        try {
            await deleteDoc(doc(db, "inventory", id));
            showToast('Ingredient deleted', `${item.name} was removed from inventory.`);
        } catch (error) {
            console.error("Error deleting inventory:", error);
            showToast('Delete failed', 'Could not delete ingredient. Check Firebase Rules.');
        }
    };

    document.getElementById('inventoryForm')
        ?.addEventListener('submit', window.saveInventory);

    // ================= MOCK TABLES =================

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
                    <td><strong>${escapeHTML(p.id)}</strong></td>
                    <td>${escapeHTML(p.supplier)}</td>
                    <td>${escapeHTML(p.amount)}</td>
                    <td>${badge}</td>
                    <td>${escapeHTML(p.date)}</td>
                    <td><button class="btn-secondary" style="padding:5px 10px;font-size:11px;">View</button></td>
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
                    <td><strong>${escapeHTML(s.name)}</strong></td>
                    <td>${escapeHTML(s.contact)}</td>
                    <td>${escapeHTML(s.email)}</td>
                    <td>${escapeHTML(s.phone)}</td>
                    <td><span class="badge success">${escapeHTML(s.status)}</span></td>
                    <td>
                        <button class="btn-secondary"
                            style="padding:5px 10px;font-size:11px;"
                            onclick="editSupplier(${s.id})">Edit</button>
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

            const disableButton = u.status === 'Active'
                ? `<button class="btn-secondary" style="padding:5px 10px;font-size:11px;"
                    onclick="promptDisableUser(${u.id})">Disable</button>`
                : '';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${escapeHTML(u.name)}</strong></td>
                    <td>${escapeHTML(u.user)}</td>
                    <td>${escapeHTML(u.role)}</td>
                    <td>${badge}</td>
                    <td>
                        <button class="btn-secondary" style="padding:5px 10px;font-size:11px;"
                            onclick="editUser(${u.id})">Edit</button>
                        ${disableButton}
                    </td>
                </tr>
            `;
        });
    }

    // ================= INITIALIZE =================

    initializeReportDates();
    renderPurchases();
    renderSuppliers();
    renderUsers();

    // Wait for Firebase Authentication before accessing Firestore.
    onAuthStateChanged(auth, user => {
        if (!user) {
            console.error("No Firebase authenticated user found.");

            showToast('Login required', 'Please sign in again using your Admin account.');
            return;
        }

        console.log("Firebase authenticated user:", user.uid);

        fetchProducts();
        listenToSales();
        listenToInventory();
    });

    // ================= MODAL CONTROLS =================

    window.closeModal = function(id) {
        document.getElementById(id)?.classList.remove('active');
    };

    // ================= PRODUCTS =================

    window.openProductModal = function() {
        actionType = 'add';
        currentId = null;

        document.getElementById('productModalTitle').innerText = 'Add product';
        document.getElementById('productForm').reset();
        document.getElementById('productModal').classList.add('active');
    };

    window.editProduct = function(id) {
        const p = productsData.find(x => x.id === id);
        if (!p) return;

        actionType = 'edit';
        currentId = id;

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

        const data = {
            name: document.getElementById('prodName').value.trim(),
            price: Number(document.getElementById('prodPrice').value),
            sku: document.getElementById('prodSku').value.trim(),
            category: document.getElementById('prodCategory').value,
            stock: Number(document.getElementById('prodStock').value),
            available: document.getElementById('prodAvailable').checked
        };

        if (!data.name || !data.sku || !Number.isFinite(data.price) ||
            !Number.isFinite(data.stock) || data.price < 0 || data.stock < 0) {
            showToast('Invalid product', 'Please check the product details and values.');
            return;
        }

        try {
            if (actionType === 'add') {
                await addDoc(collection(db, "products"), data);
                showToast('Product added', 'The product was saved to the database.');
            } else {
                await updateDoc(doc(db, "products", currentId), data);
                showToast('Product updated', 'The product changes were saved.');
            }

            closeModal('productModal');
            await fetchProducts();

        } catch (error) {
            console.error("Error saving product:", error);
            showToast('Error', 'Failed to save product.');
        }
    };

    window.promptDeleteProduct = function(id) {
        currentId = id;
        const product = productsData.find(p => p.id === id);

        document.getElementById('deleteItemName').innerText = product?.name || '';
        document.getElementById('deleteModal').classList.add('active');
    };

    window.confirmDelete = async function() {
        if (!currentId) return;

        try {
            await deleteDoc(doc(db, "products", currentId));
            closeModal('deleteModal');
            currentId = null;
            await fetchProducts();

            showToast('Product deleted', 'Product has been removed from the database.');
        } catch (error) {
            console.error("Error deleting product:", error);
            showToast('Error', 'Failed to delete product.');
        }
    };

    document.getElementById('productForm')
        ?.addEventListener('submit', window.saveProduct);

    // ================= SUPPLIERS (LOCAL DEMO) =================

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

        const phone = document.getElementById('supPhone').value.trim();

        if (!/^09\d{9}$/.test(phone)) {
            document.getElementById('phoneError').style.display = 'block';
            return;
        }

        const data = {
            name: document.getElementById('supName').value.trim(),
            contact: document.getElementById('supContact').value.trim(),
            phone,
            email: document.getElementById('supEmail').value.trim(),
            status: 'Active'
        };

        if (actionType === 'add') {
            data.id = Date.now();
            suppliersData.push(data);
            showToast('Supplier saved', 'Supplier added locally.');
        } else {
            const index = suppliersData.findIndex(x => x.id === currentId);
            if (index !== -1) suppliersData[index] = { ...suppliersData[index], ...data };
            showToast('Supplier updated', 'Supplier details saved locally.');
        }

        closeModal('supplierModal');
        renderSuppliers();
    };

    document.getElementById('supplierForm')
        ?.addEventListener('submit', window.saveSupplier);

    // ================= USERS (LOCAL DEMO) =================

    window.openUserModal = function() {
        actionType = 'add';

        document.getElementById('userModalTitle').innerText = 'Add user';
        document.getElementById('userForm').reset();
        document.getElementById('userPassword').required = true;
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
        document.getElementById('userPassword').value = '';
        document.getElementById('userPassword').required = false;
        document.getElementById('userModal').classList.add('active');
    };

    window.saveUser = function(e) {
        e.preventDefault();

        const data = {
            name: document.getElementById('userName').value.trim(),
            user: document.getElementById('userUsername').value.trim(),
            role: document.getElementById('userRole').value,
            status: 'Active'
        };

        if (actionType === 'add') {
            data.id = Date.now();
            usersData.push(data);
            showToast('User saved', 'Demo user added locally.');
        } else {
            const index = usersData.findIndex(x => x.id === currentId);
            if (index !== -1) usersData[index] = { ...usersData[index], ...data };
            showToast('User updated', 'Demo user details updated locally.');
        }

        closeModal('userModal');
        renderUsers();
    };

    document.getElementById('userForm')
        ?.addEventListener('submit', window.saveUser);

    window.promptDisableUser = function(id) {
        currentId = id;
        const user = usersData.find(x => x.id === id);

        document.getElementById('disableUserName').innerText = user?.name || '';
        document.getElementById('disableModal').classList.add('active');
    };

    window.confirmDisable = function() {
        const index = usersData.findIndex(x => x.id === currentId);

        if (index !== -1) usersData[index].status = 'Disabled';

        closeModal('disableModal');
        renderUsers();
        showToast('Account disabled', 'Demo user disabled locally.');
    };

    // ================= PURCHASE ORDERS (LOCAL DEMO) =================

    window.openPOModal = function() {
        document.getElementById('poForm').reset();
        document.getElementById('poModal').classList.add('active');
    };

    window.savePO = function(e) {
        e.preventDefault();

        const newPO = {
            id: `PO-${Date.now().toString().slice(-6)}`,
            supplier: document.getElementById('poSupplier').value,
            amount: '₱0.00',
            status: 'Pending',
            date: document.getElementById('poDate').value || new Date().toLocaleDateString('en-GB'),
            ingredient: document.getElementById('poIngredient').value.trim()
        };

        purchasesData.unshift(newPO);
        closeModal('poModal');
        renderPurchases();

        showToast('PO Created', `${newPO.id} created locally as pending.`);
    };

    document.getElementById('poForm')
        ?.addEventListener('submit', window.savePO);

    // ================= HEADER BUTTONS =================

    document.querySelector('#products .slide-header .btn-primary')
        ?.addEventListener('click', window.openProductModal);

    document.querySelector('#inventory .slide-header .btn-primary')
        ?.addEventListener('click', window.openInventoryModal);

    document.querySelector('#suppliers .slide-header .btn-primary')
        ?.addEventListener('click', window.openSupplierModal);

    document.querySelector('#users .slide-header .btn-primary')
        ?.addEventListener('click', window.openUserModal);

    document.querySelector('#purchases .slide-header .btn-primary')
        ?.addEventListener('click', window.openPOModal);

    document.querySelector('#dashboard .slide-header .btn-primary')
        ?.addEventListener('click', () => openPage('sales'));

    // ================= QUICK ACTIONS =================

    const quickButtons = document.querySelectorAll('.quick-actions .action-buttons button');

    if (quickButtons.length >= 3) {
        quickButtons[0].addEventListener('click', () => {
            showToast('Notice', 'New order interface coming soon.');
        });

        quickButtons[1].addEventListener('click', window.openProductModal);
        quickButtons[2].addEventListener('click', window.openUserModal);
    }

    // ================= SIGN OUT =================

    window.signOut = async function() {
        try {
            await firebaseSignOut(auth);
            localStorage.removeItem('userRole');
            localStorage.removeItem('userEmail');
            window.location.href = 'login.html';
        } catch (error) {
            console.error("Sign out error:", error);
            showToast('Sign out failed', 'Please try again.');
        }
    };

});
```
