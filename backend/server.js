// backend/server.js
// Existing imports ke baad yeh add karo:

import HoneyPlaceAPI from './services/honeysplace.js';

// ============ HONEY'S PLACE API ENDPOINTS ============

// 1. Products sync endpoint
app.post('/api/sync/products', async (req, res) => {
  try {
    const { session } = res.locals;

    const honeyApi = new HoneyPlaceAPI(
      process.env.HONEY_API_KEY,
      process.env.HONEY_API_SECRET
    );

    // Fetch products from Honey's Place
    const honeyProducts = await honeyApi.getProducts({ limit: 50 });

    const syncedProducts = [];

    // Sync each product to Shopify
    for (const product of honeyProducts) {
      const shopifyProduct = {
        title: product.name,
        body_html: product.description || '',
        vendor: "Honey's Place",
        product_type: product.category || 'Adult Products',
        variants: [{
          price: product.price || '0.00',
          sku: product.sku,
          inventory_quantity: product.stock_quantity || 0,
          requires_shipping: true
        }]
      };

      const response = await fetch(`https://${session.shop}/admin/api/2024-01/products.json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': session.accessToken
        },
        body: JSON.stringify({ product: shopifyProduct })
      });

      const data = await response.json();
      syncedProducts.push(data.product);
    }

    res.json({
      success: true,
      message: `Synced ${syncedProducts.length} products`,
      products: syncedProducts
    });
  } catch (error) {
    console.error('Sync error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 2. Check inventory endpoint
app.get('/api/inventory/:sku', async (req, res) => {
  try {
    const { session } = res.locals;
    const { sku } = req.params;

    const honeyApi = new HoneyPlaceAPI(
      process.env.HONEY_API_KEY,
      process.env.HONEY_API_SECRET
    );

    // First find product by SKU
    const products = await honeyApi.getProducts({ sku });

    if (products.length === 0) {
      return res.json({ available: false, message: 'Product not found' });
    }

    const inventory = await honeyApi.getInventory(products[0].id);
    res.json({
      sku,
      available: inventory.quantity > 0,
      quantity: inventory.quantity
    });
  } catch (error) {
    console.error('Inventory check error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 3. Order webhook - when Shopify order is created
app.post('/webhooks/orders/create', async (req, res) => {
  try {
    const { session } = res.locals;
    const order = req.body;

    const honeyApi = new HoneyPlaceAPI(
      process.env.HONEY_API_KEY,
      process.env.HONEY_API_SECRET
    );

    // Convert Shopify order to Honey's Place format
    const honeyOrder = {
      reference_id: order.id.toString(),
      shipping_address: {
        name: `${order.shipping_address?.first_name || ''} ${order.shipping_address?.last_name || ''}`.trim(),
        address1: order.shipping_address?.address1 || '',
        address2: order.shipping_address?.address2 || '',
        city: order.shipping_address?.city || '',
        state: order.shipping_address?.province_code || '',
        zip: order.shipping_address?.zip || '',
        country: order.shipping_address?.country_code || 'US',
        phone: order.shipping_address?.phone || ''
      },
      items: order.line_items.map(item => ({
        sku: item.sku,
        quantity: item.quantity,
        price: item.price
      }))
    };

    // Send order to Honey's Place
    const honeyResponse = await honeyApi.createOrder(honeyOrder);

    // Save Honey's Place order ID to Shopify order note
    await fetch(`https://${session.shop}/admin/api/2024-01/orders/${order.id}.json`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': session.accessToken
      },
      body: JSON.stringify({
        order: {
          id: order.id,
          note: `Honey's Place Order ID: ${honeyResponse.order_id || honeyResponse.id}`
        }
      })
    });

    res.status(200).send('OK');
  } catch (error) {
    console.error('Order webhook error:', error);
    res.status(500).send('Error');
  }
});

// 4. Honey's Place incoming webhook for tracking updates
app.post('/webhooks/honeysplace/tracking', async (req, res) => {
  try {
    const { session } = res.locals;
    const { honey_order_id, tracking_number, carrier, tracking_url } = req.body;

    // First find Shopify order by note (contains Honey's Place order ID)
    const ordersResponse = await fetch(`https://${session.shop}/admin/api/2024-01/orders.json?status=any`, {
      headers: {
        'X-Shopify-Access-Token': session.accessToken
      }
    });

    const { orders } = await ordersResponse.json();
    const shopifyOrder = orders.find(order =>
      order.note && order.note.includes(`Honey's Place Order ID: ${honey_order_id}`)
    );

    if (!shopifyOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Add fulfillment with tracking
    await fetch(`https://${session.shop}/admin/api/2024-01/orders/${shopifyOrder.id}/fulfillments.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': session.accessToken
      },
      body: JSON.stringify({
        fulfillment: {
          tracking_number: tracking_number,
          tracking_company: carrier,
          tracking_url: tracking_url,
          notify_customer: true
        }
      })
    });

    res.status(200).send('OK');
  } catch (error) {
    console.error('Tracking webhook error:', error);
    res.status(500).send('Error');
  }
});

console.log('Honey\'s Place integration endpoints loaded');
