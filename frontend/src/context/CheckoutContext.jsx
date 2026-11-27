import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';

const CheckoutModal = lazy(() => import('../pages/CheckoutModal'));

const CheckoutContext = createContext(null);
const PENDING_KEY = 'pk_pending_checkout';

/**
 * Global "Order Now" entry point. Any component can call
 *   openCheckout({ type: 'hosting', plan, billingCycle })
 *   openCheckout({ type: 'domain', domain: { domain, tld, registerPricePKR, ... } })
 * If the visitor logs in mid-checkout, the order is resumed automatically.
 */
export function CheckoutProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [order, setOrder] = useState(null);

  const openCheckout = useCallback((nextOrder) => setOrder(nextOrder), []);
  const closeCheckout = useCallback(() => setOrder(null), []);

  /** Called by the modal before redirecting an anonymous user to /login. */
  const savePendingCheckout = useCallback((pending) => {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  }, []);

  // Resume after login/register.
  useEffect(() => {
    if (!isAuthenticated) return;
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return;
    sessionStorage.removeItem(PENDING_KEY);
    try {
      setOrder(JSON.parse(raw));
    } catch {
      /* ignore corrupt data */
    }
  }, [isAuthenticated]);

  const value = useMemo(
    () => ({ openCheckout, closeCheckout, savePendingCheckout, hasPendingCheckout: () => Boolean(sessionStorage.getItem(PENDING_KEY)) }),
    [openCheckout, closeCheckout, savePendingCheckout]
  );

  return (
    <CheckoutContext.Provider value={value}>
      {children}
      {order && (
        <Suspense fallback={null}>
          <CheckoutModal order={order} onClose={closeCheckout} />
        </Suspense>
      )}
    </CheckoutContext.Provider>
  );
}

export const useCheckout = () => {
  const ctx = useContext(CheckoutContext);
  if (!ctx) throw new Error('useCheckout must be used inside <CheckoutProvider>');
  return ctx;
};
