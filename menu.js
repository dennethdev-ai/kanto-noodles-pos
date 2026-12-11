
import {
    initializeApp,
    getApp,
    getApps
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
    getFirestore,
    collection,
    getDocs,
    doc,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAOMkMWyCqif3gjBtDA1R0pvxJ7p6jMNEQ",
    authDomain: "my-firebase1-project-2a323.firebaseapp.com",
    projectId: "my-firebase1-project-2a323",
    storageBucket: "my-firebase1-project-2a323.firebasestorage.app",
    messagingSenderId: "993619641",
    appId: "1:993619641:web:649bde41900dcc4b68b568",
    measurementId: "G-K8N8V7KR54"
};

const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

const db = getFirestore(app);

document.addEventListener('DOMContentLoaded', async () => {

    const categoryItems = document.querySelectorAll('.sub-item');
    const productGrid = document.getElementById('productGrid');
    const sectionTitle = document.querySelector('.section-header h2');
    const itemsCount = document.querySelector('.items-count');
    const searchInput = document.querySelector('.search-box input');

    let allProducts = [];

    function normalizeCategory(value) {
        return String(value || '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, ' ');
    }

    async function fetchProductsFromDB() {
        try {
            const querySnapshot = await getDocs(collection(db, "products"));

            allProducts = querySnapshot.docs
                .map(document => ({
                    id: document.id,
                    ...document.data()
                }))
                .filter(product => product.available === true);

            console.log("Products loaded:", allProducts);

            renderGrid('Noodles');

        } catch (error) {
            console.error("Error fetching products:", error);

            productGrid.innerHTML =
                '<p style="grid-column:1/-1;color:red;">Failed to load products from database.</p>';
        }
    }

    function createProductCard(item) {
        const stockQty = parseInt(item.stock) || 0;

        const card = document.createElement('div');
        card.className = 'product-card';

        if (stockQty === 0) {
            card.classList.add('disabled-card');
        }

        card.innerHTML = `
            <div class="product-image"></div>
            <h4 style="text-transform:capitalize;"></h4>
            <p></p>
            <div class="stock-badge ${stockQty === 0 ? 'out-of-stock' : ''}">
                ${stockQty === 0 ? 'Out' : stockQty + ' left'}
            </div>
        `;

        card.querySelector('h4').textContent = item.name || '';
        card.querySelector('p').textContent =
            `₱${(parseFloat(item.price) || 0).toFixed(2)}`;

        if (stockQty > 0) {
            card.onclick = () => window.addToCart(item);
        }

        productGrid.appendChild(card);
    }

    function renderGrid(categoryName) {
        sectionTitle.innerText = categoryName;
        productGrid.innerHTML = '';

        const selectedCategory = normalizeCategory(categoryName);

        const items = allProducts.filter(product =>
            normalizeCategory(product.category) === selectedCategory
        );

        const totalStock = items.reduce(
            (sum, item) => sum + (parseInt(item.stock) || 0),
            0
        );

        itemsCount.innerText = `${totalStock} available`;

        if (items.length === 0) {
            productGrid.innerHTML =
                '<p style="grid-column:1/-1;color:#666;">No items available in this category.</p>';
            return;
        }

        items.forEach(createProductCard);
    }

    // Sidebar category clicks
    categoryItems.forEach(item => {
        item.addEventListener('click', function(event) {
            const categoryName = this.innerText.trim();

            if (categoryName === 'Categories') return;

            event.preventDefault();
            event.stopImmediatePropagation();

            categoryItems.forEach(element =>
                element.classList.remove('active')
            );

            this.classList.add('active');

            if (searchInput) {
                searchInput.value = '';
            }

            renderGrid(categoryName);
        });
    });

    // Product search
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            const query = this.value.toLowerCase().trim();

            if (query === '') {
                const activeCategory =
                    document.querySelector('.sub-item.active')?.innerText.trim();

                renderGrid(activeCategory || 'Noodles');
                return;
            }

            sectionTitle.innerText = `Search Results: "${this.value}"`;
            productGrid.innerHTML = '';

            categoryItems.forEach(element =>
                element.classList.remove('active')
            );

            const results = allProducts.filter(product =>
                String(product.name || '').toLowerCase().includes(query)
            );

            const totalSearchStock = results.reduce(
                (sum, item) => sum + (parseInt(item.stock) || 0),
                0
            );

            itemsCount.innerText = `${totalSearchStock} available`;

            if (results.length === 0) {
                productGrid.innerHTML =
                    '<p style="grid-column:1/-1;color:#666;">No products found.</p>';
                return;
            }

            results.forEach(createProductCard);
        });
    }

    // Complete sale: deduct stock and save transaction atomically
    window.completeSaleInFirebase = async function(cartItems, saleDetails = {}) {

        if (!Array.isArray(cartItems) || cartItems.length === 0) {
            throw new Error("Your cart is empty.");
        }

        // Combine duplicate product entries
        const groupedItems = new Map();

        for (const item of cartItems) {
            const productId = item.id;
            const qty = Number(item.qty);

            if (!productId || !Number.isInteger(qty) || qty <= 0) {
                throw new Error("Invalid cart item or quantity.");
            }

            if (groupedItems.has(productId)) {
                groupedItems.get(productId).qty += qty;
            } else {
                groupedItems.set(productId, {
                    id: productId,
                    name: item.name,
                    price: Number(item.price),
                    qty
                });
            }
        }

        const items = Array.from(groupedItems.values());

        for (const item of items) {
            if (!Number.isFinite(item.price) || item.price < 0) {
                throw new Error(`Invalid price for ${item.name}.`);
            }
        }

        const saleRef = doc(collection(db, "sales"));

        await runTransaction(db, async (transaction) => {

            const productSnapshots = [];

            // Read all products first
            for (const item of items) {
                const productRef = doc(db, "products", item.id);
                const productSnapshot = await transaction.get(productRef);

                if (!productSnapshot.exists()) {
                    throw new Error(`Product not found: ${item.name}`);
                }

                productSnapshots.push({
                    item,
                    ref: productRef,
                    snapshot: productSnapshot
                });
            }

            // Validate stock before making any changes
            for (const product of productSnapshots) {
                const currentStock = Number(product.snapshot.data().stock);

                if (!Number.isInteger(currentStock) || currentStock < product.item.qty) {
                    throw new Error(
                        `Insufficient stock for ${product.item.name}. Available stock: ${currentStock || 0}`
                    );
                }
            }

            // Calculate sale totals
            const saleItems = items.map(item => ({
                productId: item.id,
                name: item.name || '',
                price: item.price,
                qty: item.qty,
                lineTotal: item.price * item.qty
            }));

            const calculatedSubtotal = saleItems.reduce(
                (sum, item) => sum + item.lineTotal,
                0
            );

            const subtotal = Number(
                saleDetails.subtotal ?? calculatedSubtotal
            );

            const discount = Number(saleDetails.discount ?? 0);
            const total = Number(saleDetails.total ?? (subtotal - discount));

            if (
                !Number.isFinite(subtotal) ||
                !Number.isFinite(discount) ||
                !Number.isFinite(total) ||
                subtotal < 0 ||
                discount < 0 ||
                total < 0
            ) {
                throw new Error("Invalid sale amount.");
            }

            const saleData = {
                orderId: saleRef.id,
                items: saleItems,
                subtotal,
                discount,
                total,

                paymentMethod: saleDetails.paymentMethod || '',
                orderType: saleDetails.orderType || '',

                cashierEmail: saleDetails.cashierEmail || '',
                cashierUid: saleDetails.cashierUid || '',

                referenceNumber: saleDetails.referenceNumber || '',
                amountTendered: Number(saleDetails.amountTendered || 0),
                change: Number(saleDetails.change || 0),

                createdAt: serverTimestamp()
            };

            // Deduct stock
            for (const product of productSnapshots) {
                const currentStock = Number(product.snapshot.data().stock);

                transaction.update(product.ref, {
                    stock: currentStock - product.item.qty
                });
            }

            // Save transaction
            transaction.set(saleRef, saleData);
        });

        // Update local product stock after successful transaction
        for (const item of items) {
            const product = allProducts.find(p => p.id === item.id);

            if (product) {
                product.stock = Number(product.stock) - item.qty;
            }
        }

        // Refresh the currently displayed category/search
        const searchQuery = searchInput?.value.trim();

        if (searchQuery) {
            searchInput.dispatchEvent(new Event('input'));
        } else {
            const activeCategory =
                document.querySelector('.sub-item.active')?.innerText.trim();

            renderGrid(activeCategory || 'Noodles');
        }

        console.log("Sale successfully saved:", saleRef.id);

        return {
            success: true,
            orderId: saleRef.id
        };
    };

    fetchProductsFromDB();
});
