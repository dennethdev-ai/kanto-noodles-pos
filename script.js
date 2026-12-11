
import {
    initializeApp,
    getApp,
    getApps
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
    getAuth,
    signInWithEmailAndPassword,
    signOut as firebaseSignOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc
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

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ================= FIREBASE LOGIN =================

if (document.getElementById('loginForm')) {
    document.getElementById('loginForm').addEventListener('submit', async function(e) {
        e.preventDefault();

        const email = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const submitButton = this.querySelector('button[type="submit"]');

        submitButton.disabled = true;
        submitButton.textContent = 'Signing in...';

        try {
            const credential = await signInWithEmailAndPassword(auth, email, password);

            const userDoc = await getDoc(doc(db, 'users', credential.user.uid));

            if (!userDoc.exists()) {
                await firebaseSignOut(auth);
                throw new Error('No role assigned to this account. Contact your administrator.');
            }

            const role = String(userDoc.data().role || '').toLowerCase();

            if (role !== 'admin' && role !== 'cashier') {
                await firebaseSignOut(auth);
                throw new Error('This account does not have an authorized POS role.');
            }

            localStorage.setItem('userRole', role === 'cashier' ? 'seller' : 'admin');
            localStorage.setItem('userEmail', credential.user.email || email);

            window.location.href = role === 'admin' ? 'admin.html' : 'index.html';

        } catch (error) {
            console.error('Login error:', error);
            alert(error.message || 'Unable to sign in. Check your email and password.');
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'Sign In';
        }
    });
}

// ================= SIGN OUT =================

window.signOut = async function() {
    try {
        await firebaseSignOut(auth);
    } catch (error) {
        console.error('Sign out error:', error);
    }

    localStorage.removeItem('userRole');
    localStorage.removeItem('userEmail');

    window.location.href = 'login.html';
};

// ================= POS SYSTEM LOGIC =================

if (document.getElementById('productGrid')) {

    let cart = [];
    let isDiscountActive = false;
    let currentPaymentType = '';
    let currentTotal = 0;
    let currentOrderType = 'Dine in';
    let isProcessingPayment = false;

    // --- Order Type Logic ---

    window.setOrderType = function(type, btnElement) {
        currentOrderType = type;

        const buttons = document.querySelectorAll('.toggle-btn');
        buttons.forEach(btn => btn.classList.remove('active'));

        btnElement.classList.add('active');

        document.querySelectorAll('.modal-order-type').forEach(span => {
            span.innerText = type;
        });

        const receiptSpan = document.querySelector('.receipt-order-type');

        if (receiptSpan) {
            receiptSpan.innerText = type;
        }
    };

    // --- Initialization ---

    function init() {
        updateOrderUI();
    }

    // --- Cart Logic ---

    function addToCart(product) {
        const existingItem = cart.find(item => item.id === product.id);

        const maxStock = product.stock !== undefined
            ? parseInt(product.stock)
            : 9999;

        if (existingItem) {
            if (existingItem.qty >= maxStock) {
                alert(`Cannot add more. Only ${maxStock} stocks available for ${product.name}.`);
                return;
            }

            existingItem.qty += 1;

        } else {
            if (maxStock <= 0) return;

            cart.push({ ...product, qty: 1 });
        }

        updateOrderUI();
    }

    window.addToCart = addToCart;

    window.updateQty = function(index, change) {
        if (cart[index]) {
            const maxStock = cart[index].stock !== undefined
                ? parseInt(cart[index].stock)
                : 9999;

            if (change > 0 && cart[index].qty >= maxStock) {
                alert(`Cannot add more. Only ${maxStock} stocks available.`);
                return;
            }

            cart[index].qty += change;

            if (cart[index].qty <= 0) {
                cart.splice(index, 1);
            }

            updateOrderUI();
        }
    };

    function updateOrderUI() {
        const orderItemsContainer = document.getElementById('orderItems');

        orderItemsContainer.innerHTML = '';

        if (cart.length === 0) {
            orderItemsContainer.innerHTML =
                '<div class="empty-cart-msg">Your cart is empty. Add a product to get started.</div>';

        } else {
            cart.forEach((item, index) => {
                const itemEl = document.createElement('div');
                itemEl.className = 'cart-item';

                itemEl.innerHTML = `
                    <div class="cart-item-info">
                        <h4>${item.name}</h4>
                        <p>₱${Number(item.price).toFixed(2)}</p>
                    </div>
                    <div class="cart-controls">
                        <button onclick="updateQty(${index}, -1)">-</button>
                        <span>${item.qty}</span>
                        <button onclick="updateQty(${index}, 1)">+</button>
                        <span class="cart-price">₱${(item.price * item.qty).toFixed(2)}</span>
                    </div>
                `;

                orderItemsContainer.appendChild(itemEl);
            });
        }

        calculateTotals();
    }

    function calculateTotals() {
        const subtotal = cart.reduce(
            (sum, item) => sum + (item.price * item.qty),
            0
        );

        let discount = 0;

        if (isDiscountActive && subtotal > 0) {
            discount = subtotal * 0.20;
        }

        const total = subtotal - discount;

        currentTotal = total;

        document.getElementById('subtotal').innerText =
            `₱${subtotal.toFixed(2)}`;

        document.getElementById('totalAmount').innerText =
            `₱${total.toFixed(2)}`;

        if (isDiscountActive && subtotal > 0) {
            document.getElementById('discountRow').style.display = 'flex';

            document.getElementById('discountAmount').innerText =
                `-₱${discount.toFixed(2)}`;

        } else {
            document.getElementById('discountRow').style.display = 'none';
        }
    }

    // --- Discount Logic ---

    window.toggleDiscount = function() {
        isDiscountActive = !isDiscountActive;

        const btn = document.getElementById('discountBtn');

        if (isDiscountActive) {
            btn.classList.add('active');
            btn.innerText = 'Remove Senior/PWD - 20%';

        } else {
            btn.classList.remove('active');
            btn.innerText = 'Apply Senior/PWD - 20%';
        }

        calculateTotals();
    };

    // --- Modal Control ---

    window.openPaymentModal = function(type) {
        if (cart.length === 0) {
            alert("Cart is empty.");
            return;
        }

        if (isProcessingPayment) return;

        currentPaymentType = type;

        if (type === 'cash') {
            document.getElementById('cashModal').classList.add('active');

            document.getElementById('modalTotalCash').innerText =
                `₱${currentTotal.toFixed(2)}`;

            document.getElementById('amountTendered').value = '';
            document.getElementById('changeAmount').innerText = '₱0.00';
            document.getElementById('cashError').style.display = 'none';
            document.getElementById('confirmCashBtn').disabled = false;

        } else {
            document.getElementById('ewalletModal').classList.add('active');

            document.getElementById('ewalletTitle').innerText =
                type === 'gcash' ? 'Pay with GCash' : 'Pay with Maya';

            document.getElementById('modalTotalEwallet').innerText =
                `₱${currentTotal.toFixed(2)}`;

            document.getElementById('referenceNumber').value = '';
            document.getElementById('refError').style.display = 'none';
        }
    };

    window.closeModal = function(modalId) {
        document.getElementById(modalId).classList.remove('active');
    };

    // --- Cash Logic ---

    window.calculateChange = function() {
        const tendered =
            parseFloat(document.getElementById('amountTendered').value) || 0;

        const change = tendered - currentTotal;

        const changeEl = document.getElementById('changeAmount');
        const errorEl = document.getElementById('cashError');
        const confirmBtn = document.getElementById('confirmCashBtn');

        if (change < 0) {
            changeEl.innerText = '₱0.00';

            errorEl.style.display = 'block';
            errorEl.innerText =
                `Insufficient cash. Please collect ₱${Math.abs(change).toFixed(2)} more from the customer.`;

            confirmBtn.disabled = true;

        } else {
            changeEl.innerText = `₱${change.toFixed(2)}`;

            errorEl.style.display = 'none';
            confirmBtn.disabled = false;
        }
    };

    // --- Process Payment and Save Sale ---

    window.processPayment = async function(method) {

        if (isProcessingPayment) return;

        if (cart.length === 0) {
            alert("Cart is empty.");
            return;
        }

        let amountTendered = 0;
        let change = 0;
        let referenceNumber = '';

        if (method === 'cash') {
            amountTendered =
                parseFloat(document.getElementById('amountTendered').value) || 0;

            if (amountTendered < currentTotal) {
                alert("Insufficient cash payment.");
                return;
            }

            change = amountTendered - currentTotal;

        } else if (method === 'gcash' || method === 'maya') {
            referenceNumber =
                document.getElementById('referenceNumber').value.trim();

            if (!referenceNumber) {
                document.getElementById('refError').style.display = 'block';
                return;
            }

        } else {
            alert("Invalid payment method.");
            return;
        }

        const subtotal = cart.reduce(
            (sum, item) => sum + (Number(item.price) * item.qty),
            0
        );

        const discount = isDiscountActive ? subtotal * 0.20 : 0;
        const total = subtotal - discount;

        const saleDetails = {
            subtotal: subtotal,
            discount: discount,
            total: total,

            paymentMethod: method,
            orderType: currentOrderType,

            cashierEmail: auth.currentUser?.email ||
                localStorage.getItem('userEmail') || '',

            cashierUid: auth.currentUser?.uid || '',

            referenceNumber: referenceNumber,
            amountTendered: amountTendered,
            change: change
        };

        try {
            isProcessingPayment = true;

            if (!auth.currentUser) {
                throw new Error("Your session has expired. Please log in again.");
            }

            if (typeof window.completeSaleInFirebase !== 'function') {
                throw new Error(
                    "Sale function is not available. Please check that menu.js is loaded correctly."
                );
            }

            // Save transaction and deduct stock together
            const result = await window.completeSaleInFirebase(
                cart,
                saleDetails
            );

            if (!result || !result.success) {
                throw new Error("Transaction was not completed.");
            }

            console.log("Transaction saved:", result.orderId);

            closeModal(
                method === 'cash' ? 'cashModal' : 'ewalletModal'
            );

            showReceipt(method);

        } catch (error) {
            console.error('Checkout failed:', error);

            alert(
                "Checkout failed. No transaction was completed. Please check your internet connection, stock availability, and Firebase Rules.\n\nError: " +
                error.message
            );

        } finally {
            isProcessingPayment = false;
        }
    };

    // --- Receipt Logic ---

    window.printReceipt = function() {
        window.print();
    };

    // --- Void Logic ---

    window.openVoidModal = function() {
        if (cart.length === 0 || isProcessingPayment) return;

        document.getElementById('voidModal').classList.add('active');
        document.getElementById('adminPin').value = '';
        document.getElementById('pinError').style.display = 'none';
    };

    window.confirmVoid = function() {
        const pin = document.getElementById('adminPin').value;

        if (pin === '0000') {
            closeModal('voidModal');
            resetOrder();

        } else {
            document.getElementById('pinError').style.display = 'block';
        }
    };

    // --- Receipt Logic ---

    function showReceipt(method) {
        const list = document.getElementById('receiptItemsList');

        list.innerHTML = '';

        let subtotal = 0;

        cart.forEach(item => {
            const li = document.createElement('li');

            li.innerHTML = `
                <span>${item.qty}x ${item.name}</span>
                <span>₱${(item.price * item.qty).toFixed(2)}</span>
            `;

            list.appendChild(li);

            subtotal += item.price * item.qty;
        });

        const discount = isDiscountActive ? subtotal * 0.20 : 0;

        document.getElementById('receiptSubtotal').innerText =
            `₱${subtotal.toFixed(2)}`;

        document.getElementById('receiptDiscount').innerText =
            `-₱${discount.toFixed(2)}`;

        document.getElementById('receiptTotal').innerText =
            `₱${(subtotal - discount).toFixed(2)}`;

        document.getElementById('receiptPaymentType').innerText =
            method === 'cash'
                ? 'Cash'
                : (method === 'gcash' ? 'GCash' : 'Maya');

        document.getElementById('receiptModal').classList.add('active');
    }

    // --- Reset Order ---

    window.resetOrder = function() {
        if (isProcessingPayment) return;

        cart = [];
        isDiscountActive = false;
        currentOrderType = 'Dine in';

        const discBtn = document.getElementById('discountBtn');

        if (discBtn) {
            discBtn.classList.remove('active');
            discBtn.innerText = 'Apply Senior/PWD - 20%';
        }

        const buttons = document.querySelectorAll('.toggle-btn');

        buttons.forEach(btn => btn.classList.remove('active'));

        if (buttons[0]) {
            buttons[0].classList.add('active');
        }

        document.querySelectorAll('.modal-order-type').forEach(span => {
            span.innerText = 'Dine in';
        });

        const receiptSpan = document.querySelector('.receipt-order-type');

        if (receiptSpan) {
            receiptSpan.innerText = 'Dine in';
        }

        updateOrderUI();
    };

    init();
}
