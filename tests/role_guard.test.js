import './setup.js';
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { authStore } from '../js/stores/authStore.js';
import { requireAdmin, requireCustomer, requireStaff } from '../js/guards/roleGuard.js';

let redirectTo = '';
const originalReplace = window.location.replace;

beforeEach(() => {
  authStore.logout();
  redirectTo = '';
  window.location.replace = (path) => {
    redirectTo = path;
  };
});

afterEach(() => {
  authStore.logout();
  window.location.replace = originalReplace;
});

test('Admin route dùng trang đăng nhập chung khi chưa xác thực', () => {
  assert.equal(requireAdmin(), false);
  assert.equal(redirectTo, '/login.html');
});

test('Staff route chỉ cho Staff và chuyển Admin về dashboard Admin', () => {
  authStore.setAuth('staff-token', { role: 'ROLE_STAFF' });
  assert.equal(requireStaff(), true);

  authStore.setAuth('admin-token', { role: 'ROLE_ADMIN' });
  assert.equal(requireStaff(), false);
  assert.equal(redirectTo, '/admin/index.html');
});

test('Customer route vẫn yêu cầu đăng nhập và cho phép Customer', () => {
  assert.equal(requireCustomer(), false);
  assert.match(redirectTo, /^\/login\.html\?redirect=/);

  authStore.setAuth('customer-token', { role: 'ROLE_CUSTOM' });
  assert.equal(requireCustomer(), true);
});
