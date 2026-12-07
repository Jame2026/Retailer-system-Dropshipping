import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface CartItem {
  id: string;
  sku: string;
  variantId?: string;
  variantName?: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  quantity: number;
  category?: string;
}

interface CartContextValue {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>, qty?: number, openDrawer?: boolean) => void;
  removeFromCart: (id: string, variantId?: string) => void;
  updateQuantity: (id: string, qty: number, variantId?: string) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CART_STORAGE_KEY = 'voisen_cart';
const CartContext = createContext<CartContextValue | undefined>(undefined);

function isSameLine(a: { id: string; sku: string; variantId?: string }, b: { id: string; sku: string; variantId?: string }) {
  if (a.variantId || b.variantId) {
    return a.id === b.id && a.variantId === b.variantId;
  }
  return a.id === b.id || a.sku === b.sku;
}

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  const addToCart = (item: Omit<CartItem, 'quantity'>, qty: number = 1, openDrawer: boolean = true) => {
    setCart((prev) => {
      const existing = prev.find((i) => isSameLine(i, item));
      if (existing) {
        return prev.map((i) => (isSameLine(i, item) ? { ...i, quantity: i.quantity + qty } : i));
      }
      return [...prev, { ...item, quantity: qty }];
    });
    if (openDrawer) setIsCartOpen(true);
  };

  const isExactItem = (i: CartItem, id: string, variantId?: string) =>
    i.id === id && (i.variantId || undefined) === (variantId || undefined);

  const removeFromCart = (id: string, variantId?: string) => {
    setCart((prev) => prev.filter((i) => !isExactItem(i, id, variantId)));
  };

  const updateQuantity = (id: string, qty: number, variantId?: string) => {
    if (qty <= 0) {
      removeFromCart(id, variantId);
      return;
    }
    setCart((prev) =>
      prev.map((i) => (isExactItem(i, id, variantId) ? { ...i, quantity: qty } : i))
    );
  };

  const clearCart = () => setCart([]);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItems,
        subtotal,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}
