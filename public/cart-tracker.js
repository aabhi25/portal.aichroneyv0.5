// Hi Chroney Cart Tracker SDK v1.0
// For non-Shopify stores to track cart abandonment

(function(window) {
  'use strict';

  const HiChroneyCartTracker = {
    config: null,
    sessionId: null,
    cartCheckInterval: null,
    lastCartState: null,

    init: function(options) {
      if (!options || !options.businessAccountId) {
        console.error('[Hi Chroney Cart Tracker] businessAccountId is required');
        return;
      }

      this.config = {
        businessAccountId: options.businessAccountId,
        checkIntervalMs: options.checkIntervalMs || 30000, // Check every 30 seconds
        apiUrl: options.apiUrl || this.getDefaultApiUrl(),
        getCartData: options.getCartData, // Function to get cart data from site
        onCartTracked: options.onCartTracked || function() {},
      };

      if (typeof this.config.getCartData !== 'function') {
        console.error('[Hi Chroney Cart Tracker] getCartData function is required');
        return;
      }

      // Generate or restore session ID
      this.sessionId = this.getOrCreateSessionId();

      // Start tracking
      this.startTracking();
      console.log('[Hi Chroney Cart Tracker] Initialized and tracking carts');
    },

    getDefaultApiUrl: function() {
      const scripts = document.getElementsByTagName('script');
      for (let i = 0; i < scripts.length; i++) {
        const src = scripts[i].src;
        if (src && src.includes('/cart-tracker.js')) {
          try {
            const url = new URL(src);
            return `${url.protocol}//${url.host}`;
          } catch (e) {
            console.error('[Hi Chroney Cart Tracker] Failed to parse script URL:', e);
          }
        }
      }
      return window.location.origin;
    },

    getOrCreateSessionId: function() {
      let sessionId = localStorage.getItem('hichroney_cart_session');
      if (!sessionId) {
        sessionId = this.generateSessionId();
        localStorage.setItem('hichroney_cart_session', sessionId);
      }
      return sessionId;
    },

    generateSessionId: function() {
      return 'cart_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    },

    startTracking: function() {
      // Track immediately
      this.trackCart();

      // Then track periodically
      this.cartCheckInterval = setInterval(() => {
        this.trackCart();
      }, this.config.checkIntervalMs);

      // Track when user leaves page
      window.addEventListener('beforeunload', () => {
        this.trackCart(true);
      });
    },

    stopTracking: function() {
      if (this.cartCheckInterval) {
        clearInterval(this.cartCheckInterval);
        this.cartCheckInterval = null;
      }
    },

    trackCart: async function(isPageUnload = false) {
      try {
        // Get cart data from the customer's implementation
        const cartData = this.config.getCartData();

        if (!cartData || !cartData.items || cartData.items.length === 0) {
          // Empty cart - don't track
          this.lastCartState = null;
          return;
        }

        // Check if cart has changed
        const cartStateHash = JSON.stringify(cartData.items);
        if (this.lastCartState === cartStateHash && !isPageUnload) {
          // Cart hasn't changed, skip tracking
          return;
        }

        this.lastCartState = cartStateHash;

        // Prepare tracking payload
        const payload = {
          businessAccountId: this.config.businessAccountId,
          sessionId: this.sessionId,
          items: cartData.items.map(item => ({
            productId: item.productId || item.id || null,
            name: item.name || item.title,
            price: parseFloat(item.price) || 0,
            quantity: parseInt(item.quantity) || 1,
            imageUrl: item.imageUrl || item.image || null,
          })),
          customerEmail: cartData.customerEmail || null,
          customerName: cartData.customerName || null,
          customerPhone: cartData.customerPhone || null,
          conversationId: this.getConversationId(),
        };

        // Send to API
        const response = await fetch(`${this.config.apiUrl}/api/cart/track`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          // Use keepalive for beforeunload tracking
          keepalive: isPageUnload,
        });

        if (response.ok) {
          const result = await response.json();
          this.config.onCartTracked(result);
          console.log('[Hi Chroney Cart Tracker] Cart tracked successfully');
        }
      } catch (error) {
        console.error('[Hi Chroney Cart Tracker] Error tracking cart:', error);
      }
    },

    getConversationId: function() {
      // Try to get conversation ID from widget if it exists
      try {
        const conversationId = localStorage.getItem('hichroney_conversation_id');
        return conversationId || null;
      } catch {
        return null;
      }
    },

    // Manual tracking method for checkout events
    trackCheckout: function(checkoutData) {
      if (checkoutData && checkoutData.items && checkoutData.items.length > 0) {
        this.trackCart(true);
      }
    },

    // Call this when a purchase is completed
    clearCart: function() {
      this.lastCartState = null;
      // Optionally clear session to start fresh
      // localStorage.removeItem('hichroney_cart_session');
    },
  };

  // Expose to window
  window.HiChroneyCartTracker = HiChroneyCartTracker;

  // Auto-initialize if config exists
  if (window.hichroneyCartConfig) {
    HiChroneyCartTracker.init(window.hichroneyCartConfig);
  }

})(window);
