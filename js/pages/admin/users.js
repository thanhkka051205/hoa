/**
 * Script Tài Khoản & Phân Quyền (admin/users.html)
 * Tái tạo 100% diện mạo và class Tailwind từ UserListView.vue (commit 1a9e3c2)
 * Nâng cấp: Modal thêm nhân viên đầy đủ trường thông tin, khóa sửa Email khi Update, chặn xóa ADMIN
 */
import { mountAdminLayout } from '../../components/admin/adminLayout.js';
import { mockService } from '../../services/mockService.js';
import { apiClient } from '../../services/apiClient.js';
import { API_CONFIG } from '../../config/apiConfig.js';
import { toUser, unwrapPaginated } from '../../services/adapters.js';
import { authStore } from '../../stores/authStore.js';
import { formatDate } from '../../utils/format.js';
import { validateEmail, validatePhone } from '../../utils/validate.js';
import { esc } from '../../utils/dom.js';
import { openModal, confirmDialog } from '../../components/shared/modal.js';
import { toast } from '../../components/shared/toast.js';
import {
  hasPendingResetRequest,
  clearResetRequest,
  setMustChangePassword,
  generateStrongTempPassword,
} from '../../utils/passwordReset.js';

let users = [];
let roleFilter = 'ALL'; // 'ALL' | 'ADMIN' | 'STAFF' | 'CUSTOMER'
let currentPage = 1;
const pageSize = 12;

function getFilteredUsers() {
  if (roleFilter === 'ALL') return users;
  return users.filter(u => String(u?.role || '').trim().toUpperCase() === roleFilter);
}

function getRoleCounts() {
  const counts = { ALL: users.length, ADMIN: 0, STAFF: 0, CUSTOMER: 0 };
  users.forEach(u => {
    const role = String(u?.role || '').trim().toUpperCase();
    if (role in counts) counts[role] += 1;
  });
  return counts;
}

function isUsersApiEnabled() {
  return API_CONFIG.DOMAINS?.users !== 'local';
}

function shouldFallbackToMock(err) {
  return Boolean(err?.isNetworkError && API_CONFIG.FALLBACK_TO_MOCK);
}

// Kiểm tra tài khoản Admin được bảo vệ không cho xóa
function isProtectedAdmin(u) {
  const role = String(u?.role || '').trim().toUpperCase();
  const id = Number(u?.id ?? u?.userId);
  return role === 'ADMIN' || id === 4 || id === 37;
}

// Helper gọi API xóa user
async function callDeleteUserApi(id) {
  if (typeof apiClient.deleteUser === 'function') {
    return await apiClient.deleteUser(id);
  }
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('accessToken') ||
    localStorage.getItem('jwt');
  const baseUrl = (
    apiClient?.baseUrl ||
    apiClient?.BASE_URL ||
    import.meta?.env?.VITE_API_BASE_URL ||
    'https://hoa-backend-xzak.onrender.com'
  ).replace(/\/$/, '');

  const res = await fetch(`${baseUrl}/api/users/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody.message ||
        'Không thể xóa tài khoản (tài khoản có thể đang liên kết với đơn hàng hoặc được bảo vệ).'
    );
  }
  return true;
}

export async function initAdminUsersPage() {
  const allowed = mountAdminLayout('users');
  if (!allowed) return;

  await loadUsers();
}

async function loadUsers() {
  try {
    if (isUsersApiEnabled()) {
      try {
        const pageSize = 100;
        const firstPage = unwrapPaginated(
          await apiClient.getUsers({ current: 1, pageSize }),
          toUser,
        );
        users = [...firstPage.items.filter(Boolean)];

        for (let current = 2; current <= firstPage.meta.pages; current += 1) {
          const page = unwrapPaginated(
            await apiClient.getUsers({ current, pageSize }),
            toUser,
          );
          if (page.items.length === 0) break;
          users.push(...page.items.filter(Boolean));
        }
      } catch (err) {
        if (shouldFallbackToMock(err)) {
          users = await mockService.getUsers();
        } else {
          throw err;
        }
      }
    } else {
      users = await mockService.getUsers();
    }
  } catch (err) {
    users = [];
    toast.error(err?.message || 'Không thể tải danh sách người dùng.');
  }
  renderUsersTable();
}

function renderUsersTable() {
  const content = document.getElementById('users-content');
  if (!content) return;

  const filteredUsers = getFilteredUsers();
  const totalUsers = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;
  const start = (currentPage - 1) * pageSize;
  const pagedUsers = filteredUsers.slice(start, start + pageSize);
  const counts = getRoleCounts();
  const filterTabs = [
    { key: 'ALL', label: 'Tất cả', count: counts.ALL },
    { key: 'ADMIN', label: 'Quản trị viên', count: counts.ADMIN },
    { key: 'STAFF', label: 'Nhân viên', count: counts.STAFF },
    { key: 'CUSTOMER', label: 'Khách hàng', count: counts.CUSTOMER },
  ];

  content.innerHTML = `
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <i data-lucide="users" class="w-6 h-6 text-[#DC2626]"></i>
          <span>Tài Khoản & Phân Quyền Hệ Thống (${users.length})</span>
        </h1>
        <p class="text-xs text-slate-500 mt-1">
          Quản lý tài khoản khách hàng, nhân viên showroom và phân quyền vai trò (Admin, Staff, Customer)
        </p>
      </div>

      <button
        type="button"
        id="btn-add-staff"
        class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-btn-brand transition-all cursor-pointer"
      >
        <i data-lucide="user-plus" class="w-4 h-4"></i>
        <span>Thêm Nhân Viên Mới</span>
      </button>
    </div>

    <!-- Bộ lọc vai trò -->
    <div class="flex flex-wrap items-center gap-2">
      ${filterTabs.map(tab => {
        const active = roleFilter === tab.key;
        return `
          <button
            type="button"
            data-role-filter="${tab.key}"
            class="btn-role-filter inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              active
                ? 'bg-[#DC2626] text-white border-[#DC2626] shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }"
          >
            <span>${tab.label}</span>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
              active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }">${tab.count}</span>
          </button>
        `;
      }).join('')}
    </div>

    <!-- Bảng danh sách tài khoản -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider text-[11px]">
              <th class="p-3.5">Họ & Tên</th>
              <th class="p-3.5">Email & SĐT</th>
              <th class="p-3.5">Địa Chỉ Khu Vực</th>
              <th class="p-3.5 text-center">Vai Trò (Phân Quyền)</th>
              <th class="p-3.5 text-center">Trạng Thái</th>
              <th class="p-3.5 text-center">Ngày Tạo</th>
              <th class="p-3.5 text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${
              filteredUsers.length === 0
                ? `<tr>
                    <td colspan="7" class="p-8 text-center text-slate-400">
                      ${roleFilter === 'ALL' ? 'Chưa có tài khoản nào trong hệ thống.' : 'Không có tài khoản nào thuộc vai trò này.'}
                    </td>
                  </tr>`
                : pagedUsers
                    .map(u => {
                      const uid = u.id ?? u.userId;
                      const protectedAdmin = isProtectedAdmin(u);
                      const isActive = u.status !== false && u.isActive !== false;
                      const pendingReset = hasPendingResetRequest(u.email, u);

                      return `
              <tr class="hover:bg-slate-50/60 transition-colors">
                <td class="p-3.5 font-bold text-slate-900">
                  <div class="flex items-center gap-2.5">
                    <div class="w-7 h-7 rounded-full ${protectedAdmin ? 'bg-red-100 text-[#DC2626]' : 'bg-slate-100 text-slate-700'} flex items-center justify-center font-bold text-xs shrink-0">
                      ${esc((u.fullName || 'U').charAt(0).toUpperCase())}
                    </div>
                    <div>
                      <span class="block">${esc(u.fullName)}</span>
                      ${protectedAdmin ? '<span class="text-[10px] font-semibold text-[#DC2626]">Quản trị hệ thống</span>' : ''}
                      ${pendingReset ? '<span class="inline-flex mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Yêu cầu cấp lại MK</span>' : ''}
                    </div>
                  </div>
                </td>
                <td class="p-3.5">
                  <p class="text-slate-900 font-medium">${esc(u.email)}</p>
                  <p class="text-slate-400 font-mono text-[11px]">${esc(u.phone || 'Chưa cập nhật')}</p>
                </td>
                <td class="p-3.5 text-slate-600">
                  ${esc(u.address || 'Showroom Đình Xuyên, Gia Lâm')}
                </td>
                <td class="p-3.5 text-center">
                  <select
                    class="user-role-select h-8 px-2 rounded-lg border text-xs font-bold cursor-pointer outline-hidden ${u.role === 'ADMIN' ? 'bg-red-50 text-[#DC2626] border-red-200' : u.role === 'STAFF' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-50 text-slate-700 border-slate-200'}"
                    data-id="${uid}"
                    data-prev-role="${esc(u.role)}"
                    data-name="${esc(u.fullName)}"
                    ${protectedAdmin ? 'disabled title="Không thể hạ quyền tài khoản Admin được bảo vệ"' : ''}
                  >
                    <option value="CUSTOMER" ${u.role === 'CUSTOMER' ? 'selected' : ''}>Khách hàng (Customer)</option>
                    <option value="STAFF" ${u.role === 'STAFF' ? 'selected' : ''}>Nhân viên (Staff)</option>
                    <option value="ADMIN" ${u.role === 'ADMIN' ? 'selected' : ''}>Quản trị viên (Admin)</option>
                  </select>
                </td>
                <td class="p-3.5 text-center">
                  <button
                    type="button"
                    class="btn-toggle-status px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'}"
                    data-id="${uid}"
                    data-status="${isActive}"
                    ${protectedAdmin ? 'disabled title="Không thể khóa tài khoản Admin"' : 'title="Bấm để đổi trạng thái tài khoản"'}
                  >
                    ${isActive ? '● Hoạt động' : '○ Đã khóa'}
                  </button>
                </td>
                <td class="p-3.5 text-center font-mono text-slate-500">
                  ${formatDate(u.createdAt)}
                </td>
                <td class="p-3.5 text-right">
                  <div class="inline-flex items-center justify-end gap-1.5 flex-wrap">
                    ${
                      !protectedAdmin
                        ? `<button
                            type="button"
                            class="btn-issue-temp-pwd inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg ${pendingReset ? 'bg-amber-500 hover:bg-amber-600 text-white border border-amber-500' : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'} font-bold text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                            data-id="${uid}"
                            data-email="${esc(u.email)}"
                            data-name="${esc(u.fullName)}"
                            title="Cấp mật khẩu tạm cho tài khoản này"
                          >
                            <i data-lucide="key-round" class="w-3.5 h-3.5"></i>
                            <span>Cấp mật khẩu tạm</span>
                          </button>`
                        : ''
                    }
                    <button
                      type="button"
                      class="btn-edit-user inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold text-[11px] transition-colors cursor-pointer"
                      data-id="${uid}"
                      title="Sửa thông tin tài khoản"
                    >
                      <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                      <span>Sửa</span>
                    </button>

                    ${
                      protectedAdmin
                        ? `<span
                            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 text-slate-400 border border-slate-200 font-bold text-[11px] cursor-not-allowed select-none"
                            title="Tài khoản Quản trị viên được bảo vệ, không thể xóa"
                          >
                            <i data-lucide="shield-check" class="w-3.5 h-3.5"></i>
                            <span>Bảo vệ</span>
                          </span>`
                        : `<button
                            type="button"
                            class="btn-delete-user inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-[#DC2626] border border-red-200 font-bold text-[11px] transition-colors cursor-pointer"
                            data-id="${uid}"
                            data-name="${esc(u.fullName)}"
                            title="Xóa tài khoản này"
                          >
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            <span>Xóa</span>
                          </button>`
                    }
                  </div>
                </td>
              </tr>
            `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <!-- Phân trang -->
      <div class="flex items-center justify-between gap-2 px-4 py-4 border-t border-slate-200">
        <span class="text-xs text-slate-500 font-medium">
          Hiển thị <strong class="text-slate-800">${totalUsers === 0 ? 0 : start + 1}–${Math.min(start + pageSize, totalUsers)}</strong> / <strong class="text-slate-800">${totalUsers}</strong> tài khoản
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            id="btn-users-prev"
            ${currentPage <= 1 ? 'disabled' : ''}
            class="px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 ${currentPage <= 1 ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-100 cursor-pointer'}"
          >
            ← Trang trước
          </button>
          <span class="px-3 py-2 text-xs font-bold text-slate-700">${currentPage} / ${totalPages}</span>
          <button
            type="button"
            id="btn-users-next"
            ${currentPage >= totalPages ? 'disabled' : ''}
            class="px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 ${currentPage >= totalPages ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-100 cursor-pointer'}"
          >
            Trang sau →
          </button>
        </div>
      </div>
    </div>
  `;

  bindUserEvents();
  window.lucide?.createIcons();
}

function bindUserEvents() {
  // 0. Bộ lọc vai trò
  document.querySelectorAll('.btn-role-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      roleFilter = btn.dataset.roleFilter || 'ALL';
      currentPage = 1;
      renderUsersTable();
    });
  });

  // Phân trang danh sách người dùng
  document.getElementById('btn-users-prev')?.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      renderUsersTable();
    }
  });
  document.getElementById('btn-users-next')?.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(getFilteredUsers().length / pageSize));
    if (currentPage < totalPages) {
      currentPage += 1;
      renderUsersTable();
    }
  });

  // 0.5. Cấp mật khẩu tạm cho tài khoản
  document.querySelectorAll('.btn-issue-temp-pwd').forEach(btn => {
    btn.onclick = async () => {
      const email = btn.dataset.email || '';
      const name = btn.dataset.name || email;
      if (!email) {
        toast.error('Tài khoản chưa có email hợp lệ.');
        return;
      }

      const confirmed = await confirmDialog({
        title: 'Cấp mật khẩu tạm',
        message: `Cấp mật khẩu tạm mới cho tài khoản "${name}" (${email})? Mật khẩu cũ sẽ bị thay thế và người dùng phải đặt mật khẩu mới ngay khi đăng nhập.`,
        confirmText: 'Cấp mật khẩu tạm',
        cancelText: 'Hủy',
      });
      if (!confirmed) return;

      const tempPassword = generateStrongTempPassword(10);
      btn.disabled = true;
      try {
        await apiClient.forgotPassword({
          email,
          newPassword: tempPassword,
          confirmPassword: tempPassword,
        });

        setMustChangePassword(email, true);
        clearResetRequest(email);

        const copyModal = openModal({
          title: 'Đã cấp mật khẩu tạm',
          bodyHtml: `
            <div class="space-y-3 text-xs">
              <p class="text-slate-600 leading-relaxed">
                Mật khẩu tạm chỉ hiển thị <strong>một lần duy nhất</strong>. Vui lòng đọc hoặc gửi cho người dùng <strong>${esc(name)}</strong> (${esc(email)}):
              </p>
              <div class="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
                <code id="temp-pwd-value" class="flex-1 text-base font-mono font-black tracking-wider text-slate-900 select-all">${esc(tempPassword)}</code>
                <button
                  type="button"
                  id="btn-copy-temp-pwd"
                  class="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Sao chép
                </button>
              </div>
              <p class="text-[11px] text-slate-500">
                Khi đăng nhập bằng mật khẩu tạm này, người dùng sẽ được chuyển thẳng đến màn hình đặt mật khẩu mới.
              </p>
            </div>
          `,
          maxWidth: '460px',
        });

        copyModal.element.querySelector('#btn-copy-temp-pwd')?.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(tempPassword);
            toast.success('Đã sao chép mật khẩu tạm.');
          } catch {
            toast.info('Vui lòng bôi đen và sao chép mật khẩu tạm thủ công.');
          }
        });

        renderUsersTable();
      } catch (err) {
        toast.error(err?.message || 'Không thể cấp mật khẩu tạm lúc này.');
        btn.disabled = false;
      }
    };
  });

  // 1. Đổi vai trò tài khoản
  document.querySelectorAll('.user-role-select').forEach(sel => {
    sel.onchange = async () => {
      const id = Number(sel.dataset.id);
      const prevRole = sel.dataset.prevRole || 'CUSTOMER';
      const newRole = sel.value;
      const userName = sel.dataset.name || `#${id}`;
      const currentAdmin = authStore.getUser();

      if (currentAdmin?.id != null && Number(currentAdmin.id) === id) {
        sel.value = prevRole;
        toast.warning('Bạn không thể tự thay đổi vai trò của chính mình.');
        return;
      }

      const confirmed = await confirmDialog({
        title: 'Xác nhận đổi vai trò',
        message: `Bạn có chắc chắn muốn đổi vai trò tài khoản "${userName}" từ ${prevRole} sang ${newRole}?`,
        confirmText: 'Xác nhận',
        cancelText: 'Hủy bỏ',
        danger: newRole === 'ADMIN'
      });

      if (!confirmed) {
        sel.value = prevRole;
        return;
      }

      try {
        if (isUsersApiEnabled()) {
          try {
            await apiClient.updateUserRole(id, newRole);
          } catch (err) {
            if (shouldFallbackToMock(err)) {
              await mockService.updateUserRole(id, newRole);
            } else {
              throw err;
            }
          }
        } else {
          await mockService.updateUserRole(id, newRole);
        }

        toast.success(`Đã cập nhật phân quyền người dùng sang ${newRole}!`);
        await loadUsers();
      } catch (err) {
        sel.value = prevRole;
        toast.error(err?.message || 'Không thể cập nhật phân quyền người dùng.');
      }
    };
  });

  // 2. Đổi trạng thái hoạt động tài khoản (status: boolean)
  document.querySelectorAll('.btn-toggle-status').forEach(btn => {
    btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      const targetUser = users.find(u => Number(u.id ?? u.userId) === id);
      if (isProtectedAdmin(targetUser)) {
        toast.warning('Không thể khóa tài khoản Quản trị viên!');
        return;
      }

      const currentStatus = btn.dataset.status === 'true';
      const newStatus = !currentStatus;

      try {
        if (isUsersApiEnabled()) {
          const payload = targetUser
            ? {
                fullName: targetUser.fullName,
                email: targetUser.email,
                phone: targetUser.phone,
                role: (targetUser.role || 'CUSTOMER').toLowerCase(),
                status: newStatus
              }
            : { status: newStatus };

          try {
            await apiClient.updateUser(id, payload);
          } catch (err) {
            if (shouldFallbackToMock(err)) {
              await mockService.updateUserStatus(id, newStatus);
            } else {
              throw err;
            }
          }
        } else {
          await mockService.updateUserStatus(id, newStatus);
        }

        toast.info(`Tài khoản đã được chuyển sang trạng thái: ${newStatus ? 'Hoạt động' : 'Tạm khóa'}`);
        await loadUsers();
      } catch (err) {
        toast.error(err?.message || 'Không thể cập nhật trạng thái tài khoản.');
      }
    };
  });

  // 3. Sửa thông tin tài khoản (KHÔNG CHO SỬA EMAIL)
  document.querySelectorAll('.btn-edit-user').forEach(btn => {
    btn.onclick = () => {
      const id = Number(btn.dataset.id);
      const targetUser = users.find(u => Number(u.id ?? u.userId) === id);
      if (!targetUser) return;

      const protectedAdmin = isProtectedAdmin(targetUser);
      const isActive = targetUser.status !== false && targetUser.isActive !== false;

      const modal = openModal({
        title: `Cập Nhật Tài Khoản #${id}`,
        bodyHtml: `
          <form id="edit-user-form" class="space-y-3.5 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">
                Email đăng nhập <span class="text-[10px] font-normal text-slate-400">(Cố định, không thể thay đổi)</span>:
              </label>
              <input
                type="email"
                id="edit-user-email"
                value="${esc(targetUser.email || '')}"
                readonly
                disabled
                class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold bg-slate-100 text-slate-500 cursor-not-allowed select-none"
                required
              />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Họ và tên <span class="text-[#DC2626]">*</span>:</label>
              <input
                type="text"
                id="edit-user-name"
                value="${esc(targetUser.fullName || '')}"
                placeholder="Nhập họ và tên..."
                class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
                required
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Số điện thoại <span class="text-[#DC2626]">*</span>:</label>
                <input
                  type="tel"
                  id="edit-user-phone"
                  value="${esc(targetUser.phone || '')}"
                  placeholder="Ví dụ: 0988123456"
                  class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden font-mono"
                />
              </div>

              <div>
                <label class="block font-bold text-slate-700 mb-1">Khu vực / Cơ sở:</label>
                <input
                  type="text"
                  id="edit-user-address"
                  value="${esc(targetUser.address || 'Showroom Đình Xuyên, Gia Lâm')}"
                  placeholder="Nhập địa chỉ..."
                  class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Vai trò phân quyền:</label>
                <select
                  id="edit-user-role"
                  ${protectedAdmin ? 'disabled' : ''}
                  class="w-full h-10 px-3 border border-slate-200 rounded-xl font-semibold bg-white focus:border-[#DC2626] outline-hidden disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="CUSTOMER" ${targetUser.role === 'CUSTOMER' ? 'selected' : ''}>Khách hàng (Customer)</option>
                  <option value="STAFF" ${targetUser.role === 'STAFF' ? 'selected' : ''}>Nhân viên (Staff)</option>
                  <option value="ADMIN" ${targetUser.role === 'ADMIN' ? 'selected' : ''}>Quản trị viên (Admin)</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Trạng thái tài khoản:</label>
                <select
                  id="edit-user-status"
                  ${protectedAdmin ? 'disabled' : ''}
                  class="w-full h-10 px-3 border border-slate-200 rounded-xl font-semibold bg-white focus:border-[#DC2626] outline-hidden disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="true" ${isActive ? 'selected' : ''}>● Hoạt động</option>
                  <option value="false" ${!isActive ? 'selected' : ''}>○ Tạm khóa</option>
                </select>
              </div>
            </div>
          </form>
        `,
        footerHtml: `
          <button type="button" id="btn-update-user-submit" class="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer">
            Lưu Thay Đổi
          </button>
        `,
        maxWidth: '480px'
      });

      const updateBtn = modal.element.querySelector('#btn-update-user-submit');
      updateBtn?.addEventListener('click', async () => {
        const fullName = modal.element.querySelector('#edit-user-name')?.value?.trim();
        const phone = modal.element.querySelector('#edit-user-phone')?.value?.trim();
        const address = modal.element.querySelector('#edit-user-address')?.value?.trim();
        const role = modal.element.querySelector('#edit-user-role')?.value || targetUser.role;
        const statusVal = modal.element.querySelector('#edit-user-status')?.value === 'true';

        if (!fullName) {
          toast.warning('Vui lòng nhập họ và tên!');
          return;
        }
        if (!phone) {
            toast.warning('Vui lòng nhập số điện thoại!');
            return;
        }
        if (phone && !validatePhone(phone)) {
          toast.warning('Số điện thoại không hợp lệ (cần đúng 10 số, đầu số VN)!');
          return;
        }

        // Luôn giữ nguyên targetUser.email, tuyệt đối không lấy từ input
        const payload = {
          fullName,
          email: targetUser.email,
          phone,
          address,
          role: protectedAdmin ? 'ADMIN' : role.toLowerCase(),
          status: protectedAdmin ? true : statusVal
        };

        updateBtn.disabled = true;
        try {
          if (isUsersApiEnabled()) {
            await apiClient.updateUser(id, payload);
          } else {
            await mockService.updateUser?.(id, payload);
          }
          toast.success(`Đã cập nhật thông tin tài khoản "${fullName}"!`);
          modal.close();
          await loadUsers();
        } catch (err) {
          toast.error(err?.message || 'Không thể cập nhật thông tin tài khoản.');
        } finally {
          updateBtn.disabled = false;
        }
      });
    };
  });

  // 4. Xóa tài khoản (chặn xóa ADMIN)
  document.querySelectorAll('.btn-delete-user').forEach(btn => {
    btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      const userName = btn.dataset.name || `#${id}`;
      const targetUser = users.find(u => Number(u.id ?? u.userId) === id);

      if (isProtectedAdmin(targetUser)) {
        toast.error('Không được phép xóa tài khoản Quản trị viên (ADMIN)!');
        return;
      }

      const confirmed = await confirmDialog({
        title: 'Xác nhận xóa tài khoản',
        message: `Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản "${userName}"? Thao tác này không thể hoàn tác.`,
        confirmText: 'Xóa vĩnh viễn',
        cancelText: 'Hủy bỏ',
        danger: true
      });

      if (!confirmed) return;

      btn.disabled = true;
      try {
        if (isUsersApiEnabled()) {
          await callDeleteUserApi(id);
        } else {
          await mockService.deleteUser?.(id);
        }
        toast.success(`Đã xóa tài khoản "${userName}" thành công!`);
        await loadUsers();
      } catch (err) {
        toast.error(err?.message || 'Không thể xóa tài khoản này.');
      } finally {
        btn.disabled = false;
      }
    };
  });

  // 5. Thêm tài khoản nhân viên mới (Đầy đủ thông tin chi tiết)
  document.getElementById('btn-add-staff')?.addEventListener('click', () => {
    const modal = openModal({
      title: 'Thêm Tài Khoản Nhân Viên Mới',
      bodyHtml: `
        <form id="new-staff-form" class="space-y-3.5 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Họ và tên nhân viên <span class="text-[#DC2626]">*</span>:</label>
              <input
                type="text"
                id="staff-name"
                placeholder="Ví dụ: Lê Thị Mai"
                class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
                required
              />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Số điện thoại <span class="text-[#DC2626]">*</span>:</label>
              <input
                type="tel"
                id="staff-phone"
                placeholder="Ví dụ: 0988111222"
                class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden font-mono"
                required
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Email đăng nhập <span class="text-[#DC2626]">*</span>:</label>
              <input
                type="email"
                id="staff-email"
                placeholder="nhanvien@phahang.vn"
                class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
                required
              />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Mật khẩu khởi tạo <span class="text-[#DC2626]">*</span>:</label>
              <div class="relative">
                <input
                  type="password"
                  id="staff-pass"
                  placeholder="Tối thiểu 8 ký tự..."
                  minlength="8"
                  class="w-full h-10 pl-3.5 pr-9 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden font-mono"
                  required
                />
                <button
                  type="button"
                  id="btn-toggle-staff-pass"
                  title="Hiện / Ẩn mật khẩu"
                  class="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <i data-lucide="eye" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Vai trò phân quyền <span class="text-[#DC2626]">*</span>:</label>
              <select
                id="staff-role"
                class="w-full h-10 px-3 border border-slate-200 rounded-xl font-semibold bg-white focus:border-[#DC2626] outline-hidden"
              >
                <option value="STAFF" selected>Nhân viên (Staff)</option>
                <option value="CUSTOMER">Khách hàng (Customer)</option>
                <option value="ADMIN">Quản trị viên (Admin)</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Trạng thái kích hoạt:</label>
              <select
                id="staff-status"
                class="w-full h-10 px-3 border border-slate-200 rounded-xl font-semibold bg-white focus:border-[#DC2626] outline-hidden"
              >
                <option value="true" selected>● Kích hoạt ngay</option>
                <option value="false">○ Tạm khóa</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Địa chỉ / Cơ sở làm việc:</label>
            <input
              type="text"
              id="staff-address"
              value="Showroom Đình Xuyên, Gia Lâm"
              placeholder="Nhập địa chỉ làm việc..."
              class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
            />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" id="btn-save-staff" class="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer">
          Khởi Tạo Tài Khoản
        </button>
      `,
      maxWidth: '520px'
    });

    window.lucide?.createIcons();

    // Nút ẩn/hiện mật khẩu trong modal thêm nhân viên
    const passInput = modal.element.querySelector('#staff-pass');
    const togglePassBtn = modal.element.querySelector('#btn-toggle-staff-pass');
    togglePassBtn?.addEventListener('click', () => {
      if (!passInput) return;
      const isHidden = passInput.type === 'password';
      passInput.type = isHidden ? 'text' : 'password';
      togglePassBtn.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
      window.lucide?.createIcons();
    });

    const saveBtn = modal.element.querySelector('#btn-save-staff');
    saveBtn?.addEventListener('click', async () => {
      const name = modal.element.querySelector('#staff-name')?.value?.trim();
      const phone = modal.element.querySelector('#staff-phone')?.value?.trim();
      const email = modal.element.querySelector('#staff-email')?.value?.trim();
      const password = modal.element.querySelector('#staff-pass')?.value?.trim() || '';
      const role = modal.element.querySelector('#staff-role')?.value || 'STAFF';
      const status = modal.element.querySelector('#staff-status')?.value === 'true';
      const address = modal.element.querySelector('#staff-address')?.value?.trim() || 'Showroom Đình Xuyên, Gia Lâm';

      if (!name) {
        toast.warning('Vui lòng nhập họ và tên nhân viên!');
        return;
      }
      if (!phone || !validatePhone(phone)) {
        toast.warning('Vui lòng nhập số điện thoại hợp lệ (10 số, đầu số VN)!');
        return;
      }
      if (!email || !validateEmail(email)) {
        toast.warning('Vui lòng nhập địa chỉ email hợp lệ!');
        return;
      }
      if (password.length < 8) {
        toast.warning('Mật khẩu khởi tạo phải có tối thiểu 8 ký tự!');
        return;
      }

      const payload = {
        fullName: name,
        email,
        phone,
        password,
        role: role.toLowerCase(),
        status,
        address
      };

      saveBtn.disabled = true;
      try {
        if (isUsersApiEnabled()) {
          try {
            await apiClient.createUser(payload);
          } catch (err) {
            if (shouldFallbackToMock(err)) {
              await mockService.createUser(payload);
            } else {
              throw err;
            }
          }
        } else {
          await mockService.createUser(payload);
        }

        toast.success(`Đã tạo tài khoản ${name} (${role}) thành công!`);
        modal.close();
        await loadUsers();
      } catch (err) {
        toast.error(err?.message || 'Không thể khởi tạo tài khoản.');
      } finally {
        saveBtn.disabled = false;
      }
    });
  });
}

initAdminUsersPage();