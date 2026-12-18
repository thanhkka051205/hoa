import './setup.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cartStore } from '../js/stores/cartStore.js';
import { initMockDB } from '../js/services/mockService.js';
import { tokenManager } from '../js/services/apiClient.js';

test('Thêm sản phẩm đã đăng nhập bằng variantId và đồng bộ lại giỏ từ Backend', async () => {
  const originalFetch = globalThis.fetch;
  const cartKey = 'ph_cart_items';
  localStorage.removeItem(cartKey);
  tokenManager.set('client-cart-token', 'client');
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    const body = options.method === 'POST'
      ? {}
      : {
          items: [{
            cartItemId: 88,
            productId: 12,
            variantId: 34,
            productName: 'Tivi mẫu',
            price: 2500000,
            quantity: 1
          }]
        };
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify(body);
      }
    };
  };

  try {
    const items = await cartStore.addItem({
      id: 12,
      productId: 12,
      variantId: 34,
      name: 'Tivi mẫu',
      quantity: 1
    });

    assert.equal(calls[0].options.method, 'POST');
    assert.deepEqual(JSON.parse(calls[0].options.body), {
      variantId: 34,
      quantity: 1
    });
    assert.equal(calls[1].options.method, 'GET');
    assert.equal(items[0].cartItemId, 88);
    assert.equal(items[0].variantId, 34);
  } finally {
    globalThis.fetch = originalFetch;
    tokenManager.clear('client');
    cartStore.reset();
  }
});

test('Quản lý giỏ hàng toàn cục (Cart Store)', async (t) => {
  initMockDB();
  await cartStore.clear();

  await t.test('Giỏ hàng ban đầu rỗng', () => {
    assert.equal(cartStore.count(), 0);
    assert.equal(cartStore.totalAmount(), 0);
    assert.deepEqual(cartStore.getItems(), []);
  });

  await t.test('Thêm sản phẩm vào giỏ hàng', async () => {
    // Thêm variant 101 (Tivi Samsung 55 inch - 9.890.000 ₫)
    await cartStore.addItem(101, 1);
    assert.equal(cartStore.count(), 1);
    assert.equal(cartStore.totalAmount(), 9890000);

    // Thêm tiếp 1 cái cùng loại -> số lượng tăng thành 2
    await cartStore.addItem(101, 1);
    assert.equal(cartStore.count(), 2);
    assert.equal(cartStore.totalAmount(), 9890000 * 2);
  });

  await t.test('Cập nhật số lượng sản phẩm', async () => {
    await cartStore.updateQuantity(101, 3);
    assert.equal(cartStore.count(), 3);
    assert.equal(cartStore.totalAmount(), 9890000 * 3);
  });

  await t.test('Xóa sản phẩm khỏi giỏ', async () => {
    await cartStore.removeItem(101);
    assert.equal(cartStore.count(), 0);
    assert.equal(cartStore.totalAmount(), 0);
  });

  await t.test('Làm trống toàn bộ giỏ hàng', async () => {
    await cartStore.addItem(101, 1);
    await cartStore.addItem(501, 1);
    assert.equal(cartStore.count(), 2);

    await cartStore.clear();
    assert.equal(cartStore.count(), 0);
    assert.equal(cartStore.totalAmount(), 0);
  });
});
