import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext(); // Create the context

export const useCart = () => { // Custom hook for easy access
    const context = useContext(CartContext);
    if (!context) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
};

const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const normalizeCartItem = (item) => {
    const price = Math.max(0, Number(item.price) || 0);
    const discount = Math.min(price, Math.max(0, Number(item.discount) || 0));
    return { ...item, price, discount };
};

export const CartProvider = ({ children }) => {
    const [cart, setCart] = useState(() => {
        const savedCart = localStorage.getItem('pos_cart');
        if (savedCart) {
            try {
                const parsedCart = JSON.parse(savedCart);
                return Array.isArray(parsedCart)
                    ? parsedCart.filter(item => item && typeof item === 'object').map(normalizeCartItem)
                    : [];
            } catch (e) {
                console.error("Failed to parse cart", e);
                return [];
            }
        }
        return [];
    });

    const [selectedCustomer, setSelectedCustomer] = useState(() => {
        const savedCart = localStorage.getItem('pos_cart');
        try {
            const cartItems = savedCart ? JSON.parse(savedCart) : null;
            if (!Array.isArray(cartItems) || cartItems.length === 0) return null;
        } catch {
            return null;
        }

        const savedCustomer = localStorage.getItem('pos_selected_customer');
        if (savedCustomer) {
            try {
                return JSON.parse(savedCustomer);
            } catch (e) {
                console.error("Failed to parse selected customer", e);
                return null;
            }
        }
        return null;
    });

    const [orderDiscountType, setOrderDiscountType] = useState(() => {
        try {
            const savedCart = JSON.parse(localStorage.getItem('pos_cart') || '[]');
            const savedType = localStorage.getItem('pos_order_discount_type');
            return savedCart.length && ['fixed', 'percentage'].includes(savedType) ? savedType : 'none';
        } catch {
            return 'none';
        }
    });
    const [orderDiscountValue, setOrderDiscountValue] = useState(() => {
        try {
            const savedCart = JSON.parse(localStorage.getItem('pos_cart') || '[]');
            return savedCart.length
                ? Math.max(0, Number(localStorage.getItem('pos_order_discount_value')) || 0)
                : 0;
        } catch {
            return 0;
        }
    });
    const [taxRate] = useState(0);

    // Save cart to local storage on change
    useEffect(() => {
        localStorage.setItem('pos_cart', JSON.stringify(cart));
    }, [cart]);

    // Save selected customer to local storage on change
    useEffect(() => {
        if (selectedCustomer) {
            localStorage.setItem('pos_selected_customer', JSON.stringify(selectedCustomer));
        } else {
            localStorage.removeItem('pos_selected_customer');
        }
    }, [selectedCustomer]);

    useEffect(() => {
        localStorage.setItem('pos_order_discount_type', orderDiscountType);
        localStorage.setItem('pos_order_discount_value', String(orderDiscountValue));
    }, [orderDiscountType, orderDiscountValue]);

    const addToCart = (product) => {
        if (!product || !product.id || product.stock <= 0) return;
        
        setCart((prevCart) => {
            const existingItemIndex = prevCart.findIndex((item) => String(item.id) === String(product.id));
            if (existingItemIndex > -1) {
                const newCart = [...prevCart];
                const existingItem = newCart[existingItemIndex];
                
                // Prevent adding more than available stock
                if (existingItem.quantity >= product.stock) {
                    return prevCart;
                }

                newCart[existingItemIndex] = { 
                    ...existingItem, 
                    quantity: (existingItem.quantity || 0) + 1 
                };
                return newCart;
            } else {
                return [...prevCart, { 
                    ...product, 
                    quantity: 1, 
                    price: parseFloat(product.price) || 0,
                    discount: Math.min(
                        Math.max(0, parseFloat(product.discount) || 0),
                        parseFloat(product.price) || 0,
                    )
                }];
            }
        });
    };

    const removeFromCart = (productId) => {
        setCart((prevCart) => prevCart.filter((item) => String(item.id) !== String(productId)));
    };

    const updateQuantity = (productId, delta) => {
        setCart((prevCart) => {
            return prevCart.map((item) => {
                if (String(item.id) === String(productId)) {
                    let newQuantity = (item.quantity || 0) + delta;
                    
                    // Prevent exceeding available stock
                    if (delta > 0 && newQuantity > item.stock) {
                        newQuantity = item.stock;
                    }

                    newQuantity = Math.max(0, newQuantity);
                    return { ...item, quantity: newQuantity };
                }
                return item;
            }).filter(item => item.quantity > 0);
        });
    };

    const updateItemDiscount = (productId, newDiscount) => {
        setCart((prevCart) => {
            return prevCart.map((item) => {
                if (item.id === productId) {
                    return {
                        ...item,
                        discount: Math.min(
                            Math.max(0, parseFloat(newDiscount) || 0),
                            Math.max(0, parseFloat(item.price) || 0),
                        ),
                    };
                }
                return item;
            });
        });
    };

    const clearCart = () => {
        setCart([]);
        setOrderDiscountType('none');
        setOrderDiscountValue(0);
        setSelectedCustomer(null);
    };

    const calculateTotal = () => {
        const subtotal = roundMoney(cart.reduce(
            (total, item) => total + (Math.max(0, Number(item.price) || 0) * item.quantity),
            0,
        ));
        const itemDiscounts = roundMoney(cart.reduce(
            (sum, item) => sum + (
                Math.min(Math.max(0, Number(item.discount) || 0), Math.max(0, Number(item.price) || 0))
                * item.quantity
            ),
            0,
        ));
        const discountableSubtotal = Math.max(0, roundMoney(subtotal - itemDiscounts));
        const discountValue = Math.max(0, Number(orderDiscountValue) || 0);
        const orderDiscountAmount = orderDiscountType === 'percentage'
            ? roundMoney(discountableSubtotal * Math.min(discountValue, 100) / 100)
            : orderDiscountType === 'fixed'
                ? Math.min(discountableSubtotal, roundMoney(discountValue))
                : 0;
        const tax = roundMoney(discountableSubtotal - orderDiscountAmount) * taxRate;
        const currentTotal = roundMoney(discountableSubtotal - orderDiscountAmount + tax);
        const previousBalance = selectedCustomer ? parseFloat(selectedCustomer.loan_balance || 0) : 0;

        return {
            subtotal,
            tax,
            itemDiscount: itemDiscounts,
            discount: roundMoney(itemDiscounts + orderDiscountAmount),
            discountType: orderDiscountType,
            discountValue,
            discountAmount: orderDiscountAmount,
            total: Math.max(0, currentTotal),
            previousBalance,
            finalTotal: Math.max(0, currentTotal)
        };
    };

    const value = {
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        updateItemDiscount,
        clearCart,
        calculateTotal,
        orderDiscountType,
        setOrderDiscountType,
        orderDiscountValue,
        setOrderDiscountValue,
        selectedCustomer,
        setSelectedCustomer
    };

    return (
        <CartContext.Provider value={value}>
            {children}
        </CartContext.Provider>
    );
};
