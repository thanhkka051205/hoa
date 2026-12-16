import { authStore } from '../../stores/authStore.js';
import { requireStaff } from '../../guards/roleGuard.js';
import { esc } from '../../utils/dom.js';

const menu = [
  ['Tổng quan', '/staff/index.html', 'dashboard'],
  ['Bán hàng', '/staff/sales.html', 'sales'],
  ['Đơn hàng', '/staff/orders.html', 'orders'],
  ['Sản phẩm', '/staff/products.html', 'products'],
  ['Khách hàng', '/staff/customers.html', 'customers'],
  ['Chấm công', '/staff/attendance.html', 'attendance'],
  ['Lương & KPI', '/staff/kpi.html', 'kpi'],
  ['Hồ sơ', '/staff/profile.html', 'profile'],
];

if (requireStaff()) {
  const page = document.body.dataset.staffPage;
  const title = document.body.dataset.staffTitle || 'Khu vực nhân viên';
  const user = authStore.getUser() || {};
  const root = document.getElementById('staff-page');

  root.innerHTML = `
    <div class="flex min-h-screen bg-slate-50 text-slate-900">
      <aside class="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-5 md:block">
        <a class="text-lg font-black text-red-600" href="/staff/index.html">ĐIỆN MÁY PHA HẰNG</a>
        <p class="mb-6 mt-1 text-xs text-slate-500">CỔNG THÔNG TIN NHÂN VIÊN</p>
        <nav class="space-y-1">
          ${menu.map(([label, href, key]) => `
            <a class="block rounded-xl px-3 py-2.5 text-sm font-semibold ${key === page ? 'bg-red-50 text-red-600' : 'text-slate-600 hover:bg-slate-50'}" href="${href}">${label}</a>
          `).join('')}
        </nav>
      </aside>
      <div class="flex min-w-0 flex-1 flex-col">
        <header class="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <p class="text-xs font-semibold text-slate-500">Khu vực nhân viên</p>
            <h1 class="text-lg font-bold">${esc(title)}</h1>
          </div>
          <div class="flex items-center gap-4">
            <span class="hidden text-sm font-semibold text-slate-700 sm:inline">${esc(user.fullName || user.name || 'Nhân viên')}</span>
            <button id="staff-logout" class="rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">Đăng xuất</button>
          </div>
        </header>
        <nav class="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white p-3 md:hidden">
          ${menu.map(([label, href, key]) => `
            <a class="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${key === page ? 'bg-red-50 text-red-600' : 'text-slate-600'}" href="${href}">${label}</a>
          `).join('')}
        </nav>
        <main class="flex-1 p-5 md:p-8">
          ${page === 'profile' ? `
            <section class="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
              <h2 class="text-xl font-black">Hồ sơ nhân viên</h2>
              <dl class="mt-4 divide-y divide-slate-100">
                <div class="grid gap-1 py-3 sm:grid-cols-[160px_1fr]"><dt class="text-sm text-slate-500">Họ và tên</dt><dd class="text-sm font-semibold">${esc(user.fullName || user.name || 'Chưa có dữ liệu')}</dd></div>
                <div class="grid gap-1 py-3 sm:grid-cols-[160px_1fr]"><dt class="text-sm text-slate-500">Email</dt><dd class="text-sm font-semibold">${esc(user.email || 'Chưa có dữ liệu')}</dd></div>
                <div class="grid gap-1 py-3 sm:grid-cols-[160px_1fr]"><dt class="text-sm text-slate-500">Số điện thoại</dt><dd class="text-sm font-semibold">${esc(user.phone || 'Chưa có dữ liệu')}</dd></div>
                <div class="grid gap-1 py-3 sm:grid-cols-[160px_1fr]"><dt class="text-sm text-slate-500">Vai trò</dt><dd class="text-sm font-semibold">${esc(user.role || 'Chưa có dữ liệu')}</dd></div>
              </dl>
              <p class="mt-4 text-sm text-slate-500">Thông tin được lấy từ phiên đăng nhập. Backend chưa cung cấp chức năng cập nhật hồ sơ tại trang này.</p>
            </section>
          ` : `
            <section class="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <h2 class="text-xl font-black">Chưa có dữ liệu để hiển thị</h2>
              <p class="mt-3 text-sm leading-6 text-slate-600">
                Trang ${esc(title)} đã có đường dẫn, nhưng Backend hiện chưa cung cấp dữ liệu/chức năng tương ứng. Không có dữ liệu mẫu được hiển thị.
              </p>
              <a class="mt-6 inline-flex rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white" href="/staff/index.html">Về tổng quan</a>
            </section>
          `}
        </main>
      </div>
    </div>
  `;

  document.getElementById('staff-logout')?.addEventListener('click', () => {
    authStore.logout();
    window.location.replace('/login.html');
  });
}
