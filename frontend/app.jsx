// frontend/routes/app.jsx
import { useState } from 'react';
import {
  Page,
  Card,
  Button,
  Text,
  TextField,
  BlockStack,
  InlineStack,
  Banner,
  ResourceList,
  Spinner
} from '@shopify/polaris';

export default function App() {
  const [loading, setLoading] = useState(false);
  const [syncedCount, setSyncedCount] = useState(null);
  const [error, setError] = useState(null);
  const [sku, setSku] = useState('');
  const [inventory, setInventory] = useState(null);

  // Sync products from Honey's Place
  const syncProducts = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/sync/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();

      if (data.success) {
        setSyncedCount(data.products?.length || 0);
      } else {
        setError(data.error || 'Sync failed');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Check inventory by SKU
  const checkInventory = async () => {
    if (!sku) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/inventory/${sku}`);
      const data = await response.json();
      setInventory(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page title="Honey's Place Integration">
      <BlockStack gap="500">

        {/* Sync Products Section */}
        <Card>
          <BlockStack gap="400">
            <Text variant="headingMd" as="h2">
              Sync Products from Honey's Place
            </Text>
            <Text variant="bodyMd" as="p">
              Import products from Honey's Place to your Shopify store.
            </Text>

            <Button
              variant="primary"
              onClick={syncProducts}
              loading={loading}
            >
              Sync Products
            </Button>

            {syncedCount !== null && (
              <Banner tone="success">
                Successfully synced {syncedCount} products!
              </Banner>
            )}
          </BlockStack>
        </Card>

        {/* Check Inventory Section */}
        <Card>
          <BlockStack gap="400">
            <Text variant="headingMd" as="h2">
              Check Inventory
            </Text>

            <InlineStack gap="200">
              <TextField
                label="SKU"
                value={sku}
                onChange={setSku}
                autoComplete="off"
                placeholder="Enter product SKU"
              />
              <Button onClick={checkInventory} loading={loading}>
                Check
              </Button>
            </InlineStack>

            {inventory && (
              <Banner tone={inventory.available ? "success" : "critical"}>
                {inventory.available
                  ? `✅ In Stock - Quantity: ${inventory.quantity}`
                  : `❌ Out of Stock`}
              </Banner>
            )}
          </BlockStack>
        </Card>

        {/* Error Display */}
        {error && (
          <Banner tone="critical">
            Error: {error}
          </Banner>
        )}

        {/* Loading State */}
        {loading && !syncedCount && !inventory && (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <Spinner size="large" />
            <Text variant="bodyMd" as="p">Processing...</Text>
          </div>
        )}

      </BlockStack>
    </Page>
  );
}
