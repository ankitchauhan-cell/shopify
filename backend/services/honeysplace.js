// backend/services/honeysplace.js
class HoneyPlaceAPI {
  constructor(apiKey, apiSecret) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.baseURL = process.env.HONEY_API_BASE_URL || 'https://api.honeysplace.com/v1';
  }

  // Generic request method
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const headers = {
      'X-API-Key': this.apiKey,
      'X-API-Secret': this.apiSecret,
      'Content-Type': 'application/json',
      ...options.headers
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Honey's Place API error (${response.status}): ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('HoneyPlace API request failed:', error);
      throw error;
    }
  }

  // Get products from Honey's Place
  async getProducts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const endpoint = `/products${queryString ? `?${queryString}` : ''}`;
    return this.request(endpoint, { method: 'GET' });
  }

  // Check inventory for a product
  async getInventory(productId) {
    return this.request(`/products/${productId}/inventory`, { method: 'GET' });
  }

  // Create order in Honey's Place
  async createOrder(orderData) {
    return this.request('/orders', {
      method: 'POST',
      body: JSON.stringify(orderData)
    });
  }

  // Get order status and tracking
  async getOrder(orderId) {
    return this.request(`/orders/${orderId}`, { method: 'GET' });
  }

  // Get tracking info for an order
  async getOrderTracking(orderId) {
    return this.request(`/orders/${orderId}/tracking`, { method: 'GET' });
  }
}

module.exports = HoneyPlaceAPI;
