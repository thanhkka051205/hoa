/**
 * Script Quản Lý Sản Phẩm (admin/products.html)
 * Quản lý sản phẩm, hình ảnh và biến thể
 */

import { mountAdminLayout } from '../../components/admin/adminLayout.js';
import { mockService } from '../../services/mockService.js';
import { apiClient } from '../../services/apiClient.js';
import { toProduct } from '../../services/adapters.js';
import { formatVND } from '../../utils/format.js';
import { esc } from '../../utils/dom.js';
import { openModal, confirmDialog } from '../../components/shared/modal.js';
import { toast } from '../../components/shared/toast.js';

let allProducts = [];
let products = [];
let currentPage = 1;
let pageSize = 12;
let totalProducts = 0;
let totalPages = 1;
let searchKeyword = '';
let selectedCategoryId = '';

const categoryNameMap = {
  1: 'Ti vi',
  2: 'Điều hòa',
  3: 'Tủ lạnh',
  4: 'Quạt',
  5: 'Nồi cơm điện'
};

export async function initAdminProductsPage() {
  const allowed = mountAdminLayout('products');
  if (!allowed) return;

  await loadProducts();
}

function applyProductFilterAndPage() {
  const kw = searchKeyword.trim().toLowerCase();
  const filtered = allProducts.filter((p) => {
    const matchCat =
      !selectedCategoryId || String(p.categoryId) === String(selectedCategoryId);
    const matchKw =
      !kw ||
      String(p.name || '').toLowerCase().includes(kw) ||
      String(p.brand || '').toLowerCase().includes(kw);
    return matchCat && matchKw;
  });

  totalProducts = filtered.length;
  totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;
  products = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  renderProductsTable();
}

async function loadProducts(forceRefresh = true) {
  if (forceRefresh || allProducts.length === 0) {
    const res = await apiClient.getAdminProducts();
    const body = res?.data || res;
    const rawList = Array.isArray(body)
      ? body
      : [body?.result, body?.content, body?.items].find(Array.isArray) || [];
    allProducts = rawList.map((dto) => toProduct(dto)).filter(Boolean);
  }

  applyProductFilterAndPage();
}

function renderProductsTable() {
  const content = document.getElementById('products-content');
  if (!content) return;

  content.innerHTML = `
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <i data-lucide="box" class="w-6 h-6 text-[#DC2626]"></i>
          <span>Quản Lý Sản Phẩm & Thiết Bị Pha Hằng (${totalProducts})</span>
        </h1>

        <p class="text-xs text-slate-500 mt-1">
          Theo dõi danh mục, thương hiệu, thời hạn bảo hành, quản lý seri và trạng thái hiển thị
        </p>
      </div>

      <button
        type="button"
        id="btn-add-product"
        class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-btn-brand transition-all cursor-pointer"
      >
        <i data-lucide="plus" class="w-4 h-4"></i>
        <span>Thêm Thiết Bị Mới</span>
      </button>
    </div>

    <!-- Thanh tìm kiếm & lọc danh mục -->
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
      <div class="relative flex-1">
        <input
          type="text"
          id="admin-product-search"
          value="${esc(searchKeyword)}"
          placeholder="Tìm theo tên thiết bị hoặc thương hiệu..."
          class="w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 text-xs font-medium outline-hidden focus:border-[#DC2626]"
        />
      </div>

      <select
        id="admin-product-category"
        class="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 outline-hidden focus:border-[#DC2626]"
      >
        <option value="">Tất cả danh mục</option>
        ${Object.entries(categoryNameMap)
          .map(
            ([id, label]) =>
              `<option value="${id}" ${String(selectedCategoryId) === String(id) ? 'selected' : ''}>${esc(label)}</option>`
          )
          .join('')}
      </select>

      <button
        type="button"
        id="admin-product-search-btn"
        class="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
      >
        Tìm kiếm
      </button>

      <button
        type="button"
        id="admin-product-reset-btn"
        class="h-10 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
      >
        Đặt lại
      </button>
    </div>

    <!-- Bảng danh sách sản phẩm -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider text-[11px]">
              <th class="p-3.5">Ảnh</th>
              <th class="p-3.5">Tên Thiết Bị & Hãng</th>
              <th class="p-3.5">Ngành Hàng</th>
              <th class="p-3.5 text-right">Giá Bán Thấp Nhất</th>
              <th class="p-3.5 text-center">Tồn Kho</th>
              <th class="p-3.5 text-center">Bảo Hành</th>
              <th class="p-3.5 text-center">Quản Lý Seri</th>
              <th class="p-3.5 text-center">Trạng Thái</th>
              <th class="p-3.5 text-right">Thao Tác</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            ${products.map(p => {
              const lowestPrice = p.variants && p.variants.length > 0
                ? Math.min(...p.variants.map(v => v.price))
                : (p.price || 0);

              const totalStock = p.variants
                ? p.variants.reduce((s, v) => s + (v.stockQty || 0), 0)
                : 10;

              return `
                <tr class="hover:bg-slate-50/60 transition-colors">
                  <td class="p-3.5">
                    <div class="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 p-1 flex items-center justify-center shrink-0">
                      <img
                        src="${esc(p.images?.[0] || '')}"
                        alt="${esc(p.name)}"
                        class="max-w-full max-h-full object-contain"
                      />
                    </div>
                  </td>

                  <td class="p-3.5">
                    <p class="font-bold text-slate-900 leading-tight">
                      ${esc(p.name)}
                    </p>

                    <span class="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                      ${esc(p.brand)}
                    </span>
                  </td>

                  <td class="p-3.5 font-semibold text-slate-700">
                    ${categoryNameMap[p.categoryId] || 'Khác'}
                  </td>

                  <td class="p-3.5 text-right font-mono font-bold text-[#DC2626]">
                    ${lowestPrice > 0 ? formatVND(lowestPrice) : 'Liên hệ'}
                  </td>

                  <td class="p-3.5 text-center font-mono">
                    <span class="px-2 py-0.5 rounded-full text-xs font-bold ${totalStock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}">
                      ${totalStock}
                    </span>
                  </td>

                  <td class="p-3.5 text-center font-semibold text-slate-600">
                    ${p.warrantyMonths || 0} Tháng
                  </td>

                  <td class="p-3.5 text-center">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${p.trackSerial ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-slate-100 text-slate-500'}">
                      ${p.trackSerial ? 'Có Seri' : 'Không'}
                    </span>
                  </td>

                  <td class="p-3.5 text-center">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${p.isVisible !== false ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}">
                      ${p.isVisible !== false ? 'Hiển thị' : 'Đang ẩn'}
                    </span>
                  </td>

                  <td class="p-3.5 text-right">
                    <div class="flex items-center justify-end gap-1.5">

                      <!-- Nút sửa -->
                      <button
                        type="button"
                        class="btn-edit-product p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                        data-id="${p.id}"
                        title="Chỉnh sửa sản phẩm"
                      >
                        <i data-lucide="edit-3" class="w-4 h-4"></i>
                      </button>

                      <!-- Nút ẩn / hiện -->
                      <button
                        type="button"
                        class="btn-toggle-product p-1.5 rounded-lg border border-amber-200 hover:bg-amber-50 text-amber-600"
                        data-id="${p.id}"
                        data-visible="${p.isVisible !== false}"
                        data-name="${esc(p.name)}"
                        title="${p.isVisible !== false ? 'Ẩn sản phẩm' : 'Hiện sản phẩm'}"
                      >
                        <i data-lucide="${p.isVisible !== false ? 'eye-off' : 'eye'}"
                          class="w-4 h-4"></i>
                      </button>

                      <!-- Nút xóa -->
                      <button
                        type="button"
                        class="btn-delete-product p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600"
                        data-id="${p.id}"
                        data-name="${esc(p.name)}"
                        title="Xóa sản phẩm"
                      >
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                      </button>

                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      </div>

      <!-- Phân trang -->
      <div class="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-4 border-t border-slate-200">

        <p class="text-xs text-slate-500">
          Tổng cộng <strong>${totalProducts}</strong> sản phẩm
          · Trang ${currentPage}/${totalPages}
        </p>

        <div class="flex items-center gap-2">

          <button
            type="button"
            id="btn-prev-page"
            ${currentPage <= 1 ? 'disabled' : ''}
            class="px-3 py-2 text-xs font-bold rounded-lg border border-slate-200
            ${currentPage <= 1
              ? 'opacity-40 cursor-not-allowed'
              : 'hover:bg-slate-100 cursor-pointer'}"
          >
            ← Trang trước
          </button>

          <span class="px-3 py-2 text-xs font-bold text-slate-700">
            ${currentPage} / ${totalPages}
          </span>

          <button
            type="button"
            id="btn-next-page"
            ${currentPage >= totalPages ? 'disabled' : ''}
            class="px-3 py-2 text-xs font-bold rounded-lg border border-slate-200
            ${currentPage >= totalPages
              ? 'opacity-40 cursor-not-allowed'
              : 'hover:bg-slate-100 cursor-pointer'}"
          >
            Trang sau →
          </button>

        </div>
      </div>
    </div>
 `;

  bindProductEvents();
  window.lucide?.createIcons();
}

function bindProductEvents() {
  const runSearch = () => {
    searchKeyword = document.getElementById('admin-product-search')?.value || '';
    selectedCategoryId = document.getElementById('admin-product-category')?.value || '';
    currentPage = 1;
    applyProductFilterAndPage();
  };

  document.getElementById('admin-product-search-btn')?.addEventListener('click', runSearch);
  document.getElementById('admin-product-search')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
    }
  });
  document.getElementById('admin-product-category')?.addEventListener('change', runSearch);
  document.getElementById('admin-product-reset-btn')?.addEventListener('click', () => {
    searchKeyword = '';
    selectedCategoryId = '';
    currentPage = 1;
    applyProductFilterAndPage();
  });

  // Trang trước
  document.getElementById('btn-prev-page')?.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      applyProductFilterAndPage();
    }
  });

  // Trang sau
  document.getElementById('btn-next-page')?.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage++;
      applyProductFilterAndPage();
    }
  });
  document.getElementById('btn-add-product')?.addEventListener('click', () => {
    openProductModal();
  });

  document.querySelectorAll('.btn-edit-product').forEach(btn => {
    btn.onclick = () => {
      const id = Number(btn.dataset.id);
      const prod = products.find(p => p.id === id);

      if (prod) openProductModal(prod);
    };
  });

  // Ẩn hoặc hiện sản phẩm
  document.querySelectorAll('.btn-toggle-product').forEach(btn => {
    btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      const name = btn.dataset.name;
      const isVisible = btn.dataset.visible === 'true';

      const action = isVisible ? 'ẩn' : 'hiện';

      const ok = await confirmDialog({
        title: `${isVisible ? 'Ẩn' : 'Hiện'} sản phẩm`,
        message: `Bạn có chắc chắn muốn ${action} sản phẩm "${name}"?`,
        confirmText: `Xác nhận ${action}`,
        cancelText: 'Hủy'
      });

      if (!ok) return;

      try {
        await mockService.setProductVisibility(id, !isVisible);

        toast.success(`Đã ${action} sản phẩm "${name}"`);

        await loadProducts();
      } catch (error) {
        toast.error(error.message || 'Không thể cập nhật trạng thái sản phẩm');
      }
    };
  });

  // Xóa sản phẩm
  document.querySelectorAll('.btn-delete-product').forEach(btn => {
    btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      const name = btn.dataset.name;

      const ok = await confirmDialog({
        title: 'Xóa sản phẩm khỏi hệ thống',
        message: `Bạn có chắc chắn muốn xóa sản phẩm "${name}"? Sản phẩm đã có đơn hàng hoặc còn số seri sẽ không được phép xóa.`,
        confirmText: 'Xác nhận xóa',
        cancelText: 'Giữ lại',
        danger: true
      });

      if (!ok) return;

      try {
        await mockService.deleteProduct(id);

        toast.success(`Đã xóa sản phẩm "${name}"`);

        await loadProducts();
      } catch (error) {
        toast.error(error.message || 'Không thể xóa sản phẩm');
      }
    };
  });
}

function renderVariantRows(variants = []) {
  const items = variants.length > 0
    ? variants
    : [{
        spec: '',
        color: '',
        price: 0,
        stockQty: 0
      }];

  return items.map((v, index) => `
    <div
      class="variant-row border border-slate-200 rounded-xl p-3 space-y-2"
      data-variant-row
      data-variant-id="${v.variantId ?? v.id ?? ''}"
    >

      <div class="flex justify-between items-center">
        <span class="variant-title font-bold text-slate-700">
          Biến thể ${index + 1}
        </span>

        <button
          type="button"
          class="btn-remove-variant text-rose-600 font-bold"
          ${items.length === 1 ? 'disabled' : ''}
        >
          Xóa
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block font-semibold mb-1">
            Thông số kỹ thuật
          </label>

          <input
            type="text"
            class="v-spec w-full h-10 px-3 border border-slate-200 rounded-xl"
            value="${esc(v.spec || '')}"
            placeholder="Ví dụ: 55 inch - 4K OLED"
            required
          />
        </div>

        <div>
          <label class="block font-semibold mb-1">
            Màu sắc
          </label>

          <input
            type="text"
            class="v-color w-full h-10 px-3 border border-slate-200 rounded-xl"
            value="${esc(v.color || '')}"
            placeholder="Ví dụ: Đen"
            required
          />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block font-semibold mb-1">
            Giá bán (VND)
          </label>

          <input
            type="number"
            class="v-price w-full h-10 px-3 border border-slate-200 rounded-xl"
            value="${v.price ?? 0}"
            min="0"
            step="1"
            required
          />
        </div>

        <div>
          <label class="block font-semibold mb-1">
            Tồn kho
          </label>

          <input
            type="number"
            class="v-stock w-full h-10 px-3 border border-slate-200 rounded-xl"
            value="${v.stockQty ?? 0}"
            min="0"
            required
          />
        </div>
      </div>
    </div>
  `).join('');
}

function openProductModal(editing = null) {
  const isEdit = Boolean(editing);

  const modal = openModal({
    title: isEdit
      ? `Chỉnh Sửa Sản Phẩm #${editing.id}`
      : 'Thêm Thiết Bị Điện Máy Mới',

    bodyHtml: `
      <form id="product-form-modal" class="space-y-3.5 text-xs">

        <!-- Tên sản phẩm -->
        <div>
          <label class="block font-bold text-slate-700 mb-1">
            Tên thiết bị điện máy
            <span class="text-[#DC2626]">*</span>:
          </label>

          <input
            type="text"
            id="p-name"
            value="${esc(editing?.name || '')}"
            placeholder="Ví dụ: Smart Tivi OLED Sony 4K 55 inch"
            class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
            required
          />
        </div>

        <!-- Ngành hàng và thương hiệu -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">

          <div>
            <label class="block font-bold text-slate-700 mb-1">
              Ngành hàng:
            </label>

            <select
              id="p-category"
              class="w-full h-10 px-3 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
            >
              <option value="1" ${editing?.categoryId === 1 ? 'selected' : ''}>
                Ti vi
              </option>

              <option value="2" ${editing?.categoryId === 2 ? 'selected' : ''}>
                Điều hòa
              </option>

              <option value="3" ${editing?.categoryId === 3 ? 'selected' : ''}>
                Tủ lạnh
              </option>

              <option value="4" ${editing?.categoryId === 4 ? 'selected' : ''}>
                Quạt
              </option>

              <option value="5" ${editing?.categoryId === 5 ? 'selected' : ''}>
                Nồi cơm điện
              </option>
            </select>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">
              Thương hiệu:
            </label>

            <input
              type="text"
              id="p-brand"
              value="${esc(editing?.brand || 'Sony')}"
              class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
              required
            />
          </div>
        </div>

        <!-- Bảo hành -->
        <div>
          <label class="block font-bold text-slate-700 mb-1">
            Bảo hành (tháng):
          </label>

          <input
            type="number"
            id="p-warranty"
            value="${editing?.warrantyMonths ?? 24}"
            min="0"
            class="w-full h-10 px-3.5 border border-slate-200 rounded-xl font-semibold"
          />
        </div>

        <!-- Upload ảnh sản phẩm -->
        <div class="space-y-2">
          <label class="block font-bold text-slate-700">
            Ảnh sản phẩm (tối đa 5 ảnh):
          </label>

          <input
            type="file"
            id="p-images"
            accept="image/jpeg,image/png"
            multiple
            class="w-full p-2.5 border border-slate-200 rounded-xl"
          />

          <div
            id="p-image-preview"
            class="grid grid-cols-2 sm:grid-cols-5 gap-2"
          ></div>

          ${isEdit ? `
            <div class="mt-3">
              <p class="font-bold text-slate-700 mb-2">
                Ảnh đang lưu trên hệ thống:
              </p>

              <div
                id="p-existing-images"
                class="grid grid-cols-2 sm:grid-cols-5 gap-3"
              >
                <p class="text-slate-400 text-xs">Đang tải ảnh...</p>
              </div>
            </div>
          ` : ''}

          <p class="text-[10px] text-slate-500">
            JPG, PNG. Mỗi ảnh tối đa 2MB.
          </p>

          ${Array.isArray(editing?.images) && editing.images.length ? `
            <p class="text-[10px] text-slate-500">
              Ảnh hiện tại: ${editing.images.length}.
              Chọn ảnh mới sẽ tải thêm, không tự xóa ảnh cũ.
            </p>
          ` : ''}
        </div>

        <!-- Cấu hình biến thể -->
        <div class="space-y-3">

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label class="font-bold text-slate-700">
              Cấu hình biến thể sản phẩm
            </label>

            <button
              type="button"
              id="btn-add-variant"
              class="self-start px-3 py-2 bg-red-50 text-red-600 rounded-lg font-bold hover:bg-red-100"
            >
              + Thêm biến thể
            </button>
          </div>

          <div
            id="product-variant-list"
            class="space-y-3"
          >
            ${renderVariantRows(editing?.variants || [])}
          </div>
        </div>

        <!-- Quản lý Seri và trạng thái -->
        <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">

          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              id="p-track-serial"
              ${editing?.trackSerial ? 'checked' : ''}
              class="w-4 h-4 rounded text-[#DC2626] focus:ring-[#DC2626]"
            />

            <span class="font-bold text-slate-700">
              Quản lý theo Số Seri chính hãng (trackSerial)
            </span>
          </label>

          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              id="p-visible"
              ${editing?.isVisible !== false ? 'checked' : ''}
              class="w-4 h-4 rounded text-[#DC2626] focus:ring-[#DC2626]"
            />

            <span class="font-bold text-slate-700">
              Hiển thị sản phẩm trên website (isVisible)
            </span>
          </label>
        </div>

        <!-- Mô tả -->
        <div>
          <label class="block font-bold text-slate-700 mb-1">
            Mô tả sản phẩm chi tiết (Backend PhaHang):
          </label>

          <textarea
            id="p-desc"
            rows="3"
            class="w-full p-3 border border-slate-200 rounded-xl font-semibold focus:border-[#DC2626] outline-hidden"
          >${esc(editing?.description || '')}</textarea>
        </div>

      </form>
    `,

    footerHtml: `
      <button
        type="button"
        id="btn-save-prod"
        class="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
      >
        ${isEdit ? 'Lưu Thay Đổi' : 'Thêm Sản Phẩm'}
      </button>
    `,

    maxWidth: '760px'
  });

  const saveBtn = modal.element.querySelector('#btn-save-prod');

  const imageInput = modal.element.querySelector('#p-images');
  const imagePreview = modal.element.querySelector('#p-image-preview');

  let selectedImages = [];

  let existingProductImages = [];

  const existingImagesContainer =
    modal.element.querySelector('#p-existing-images');

  // Hiển thị danh sách ảnh hiện tại
  function renderExistingProductImages() {
    if (!existingImagesContainer) return;

    if (!existingProductImages.length) {
      existingImagesContainer.innerHTML = `
        <p class="text-slate-400 text-xs">
          Sản phẩm chưa có ảnh.
        </p>
      `;
      return;
    }

    existingImagesContainer.innerHTML = existingProductImages
      .map(image => `
        <div class="border border-slate-200 rounded-xl p-2">
          <img
            src="${esc(image.imagePath || '')}"
            alt="Ảnh sản phẩm"
            class="w-full h-24 object-contain rounded-lg bg-slate-50"
          />

          <div class="flex flex-col gap-1 mt-2">
            <button
              type="button"
              data-replace-image="${image.imageId}"
              class="px-2 py-1.5 rounded-lg bg-blue-50 text-blue-600 font-bold hover:bg-blue-100"
            >
              Thay ảnh
            </button>

            <button
              type="button"
              data-delete-image="${image.imageId}"
              class="px-2 py-1.5 rounded-lg bg-red-50 text-red-600 font-bold hover:bg-red-100"
            >
              Xóa ảnh
            </button>
          </div>
        </div>
      `)
      .join('');
  }

  // Lấy danh sách ảnh từ Backend
  async function loadExistingProductImages() {
    if (!isEdit || !editing?.id || !existingImagesContainer) return;

    try {
      existingProductImages =
        await mockService.getProductImages(editing.id);

      renderExistingProductImages();

    } catch (error) {
      console.error('Lỗi tải ảnh sản phẩm:', error);

      existingImagesContainer.innerHTML = `
        <p class="text-red-500 text-xs">
          Không tải được danh sách ảnh.
        </p>
      `;
    }
  }

  // Tải ảnh ngay khi mở form sửa sản phẩm
  if (isEdit) {
    loadExistingProductImages();
  }

  // Xử lý nút thay ảnh và xóa ảnh
  existingImagesContainer?.addEventListener('click', async event => {

    // THAY ẢNH
    const replaceButton = event.target.closest('[data-replace-image]');

    if (replaceButton) {
      const imageId = Number(replaceButton.dataset.replaceImage);

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/jpeg,image/png';

      fileInput.onchange = async () => {
        const file = fileInput.files?.[0];

        if (!file) return;

        if (
          !['image/jpeg', 'image/png'].includes(file.type) ||
          file.size > 2 * 1024 * 1024
        ) {
          toast.warning('Ảnh phải là JPG/PNG và không quá 2MB!');
          return;
        }

        try {
          replaceButton.disabled = true;
          replaceButton.textContent = 'Đang thay...';

          await mockService.updateProductImage(imageId, {
            file: file
          });

          toast.success('Đã thay ảnh thành công!');

          await loadExistingProductImages();
          await loadProducts();

        } catch (error) {
          console.error('Lỗi thay ảnh:', error);

          toast.warning(
            error.message || 'Không thể thay ảnh. Vui lòng thử lại.'
          );

          replaceButton.disabled = false;
          replaceButton.textContent = 'Thay ảnh';
        }
      };

      fileInput.click();
      return;
    }

    // XÓA ẢNH
    const deleteButton = event.target.closest('[data-delete-image]');

    if (deleteButton) {
      const imageId = Number(deleteButton.dataset.deleteImage);

      const confirmed = window.confirm(
        'Bạn có chắc chắn muốn xóa ảnh này không?'
      );

      if (!confirmed) return;

      try {
        deleteButton.disabled = true;
        deleteButton.textContent = 'Đang xóa...';

        await mockService.deleteProductImage(imageId);

        toast.success('Đã xóa ảnh sản phẩm!');

        await loadExistingProductImages();
        await loadProducts();

      } catch (error) {
        console.error('Lỗi xóa ảnh:', error);

        toast.warning(
          error.message || 'Không thể xóa ảnh. Vui lòng thử lại.'
        );

        deleteButton.disabled = false;
        deleteButton.textContent = 'Xóa ảnh';
      }
    }
  });

  imageInput?.addEventListener('change', () => {
    selectedImages = Array.from(imageInput.files || []);

    if (existingProductImages.length + selectedImages.length > 5) {
      toast.warning(`Sản phẩm chỉ được có tối đa 5 ảnh. Hiện có ${existingProductImages.length} ảnh.`
    );

      selectedImages = [];
      imageInput.value = '';
    }

    const invalid = selectedImages.find(file =>
      !['image/jpeg', 'image/png'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    );

    if (invalid) {
      toast.warning('Ảnh phải là JPG/PNG và không quá 2MB!');

      selectedImages = [];
      imageInput.value = '';
    }

    imagePreview.innerHTML = '';

    selectedImages.forEach(file => {
      const url = URL.createObjectURL(file);

      imagePreview.insertAdjacentHTML('beforeend', `
        <div class="border border-slate-200 rounded-lg p-1">
          <img
            src="${url}"
            alt="Ảnh xem trước"
            class="w-full h-20 object-cover rounded"
          />
          <p class="text-[9px] text-slate-500 truncate mt-1">
            ${esc(file.name)}
          </p>
        </div>
      `);
    });
  });

  const variantList = modal.element.querySelector('#product-variant-list');

  modal.element.querySelector('#btn-add-variant')?.addEventListener('click', () => {
    const count = variantList.querySelectorAll('[data-variant-row]').length;

    if (count >= 20) {
      toast.warning('Tối đa 20 biến thể cho mỗi sản phẩm!');
      return;
    }

    variantList.insertAdjacentHTML('beforeend', renderVariantRows([{
      spec: '',
      color: '',
      price: 0,
      stockQty: 0
    }]));

    updateRemoveButtons();
  });

  variantList?.addEventListener('click', event => {
    if (event.target.closest('.btn-remove-variant')) {
      const row = event.target.closest('[data-variant-row]');

      if (row?.dataset.variantId) {
        toast.warning('Không thể xóa biến thể đã lưu. Chức năng xóa Backend chưa được xác minh.');
        return;
      }

      const rows = variantList.querySelectorAll('[data-variant-row]');

      if (rows.length <= 1) {
        toast.warning('Sản phẩm phải có ít nhất một biến thể!');
        return;
      }

      event.target.closest('[data-variant-row]').remove();

      updateRemoveButtons();
    }
  });

  function updateRemoveButtons() {
    const rows = variantList.querySelectorAll('[data-variant-row]');

    rows.forEach((row, index) => {
      const removeButton = row.querySelector('.btn-remove-variant');

      removeButton.disabled = rows.length === 1;

      removeButton.textContent =
        rows.length === 1 ? 'Biến thể chính' : 'Xóa';

      removeButton.classList.toggle(
        'opacity-40',
        rows.length === 1
      );

      const title = row.querySelector('.variant-title');

      if (title) {
        title.textContent = `Biến thể ${index + 1}`;
      }
    });
  }

  if (saveBtn) {
    saveBtn.onclick = async () => {
      if (saveBtn.disabled) return;

      const name = modal.element.querySelector('#p-name')?.value?.trim();

      const catId = Number(
        modal.element.querySelector('#p-category')?.value
      );

      const brand = modal.element.querySelector('#p-brand')?.value?.trim();

      const warrantyMonths = Number(
        modal.element.querySelector('#p-warranty')?.value ?? 0
      );

      const trackSerial =
        modal.element.querySelector('#p-track-serial')?.checked || false;

      const isVisible =
        modal.element.querySelector('#p-visible')?.checked !== false;

      const desc =
        modal.element.querySelector('#p-desc')?.value?.trim() || '';

      // Lấy toàn bộ biến thể
      const variants = Array.from(
        variantList.querySelectorAll('[data-variant-row]')
      ).map(row => ({
        id: row.dataset.variantId
          ? Number(row.dataset.variantId)
          : undefined,

        spec: row.querySelector('.v-spec')?.value?.trim() || '',

        color: row.querySelector('.v-color')?.value?.trim() || '',

        price: Number(row.querySelector('.v-price')?.value),

        stockQty: Number(row.querySelector('.v-stock')?.value)
      }));

      // Kiểm tra thông tin sản phẩm
      if (!name) {
        toast.warning('Tên sản phẩm không được để trống!');
        return;
      }

      if (!Number.isInteger(catId) || catId <= 0) {
        toast.warning('Vui lòng chọn ngành hàng hợp lệ!');
        return;
      }

      if (!brand) {
        toast.warning('Thương hiệu không được để trống!');
        return;
      }

      if (!Number.isInteger(warrantyMonths) || warrantyMonths < 0) {
        toast.warning('Thời hạn bảo hành phải là số nguyên không âm!');
        return;
      }

      // Kiểm tra biến thể
      if (!variants.length) {
        toast.warning('Sản phẩm phải có ít nhất một biến thể!');
        return;
      }

      const invalidVariant = variants.some(v =>
        !v.spec ||
        !v.color ||
        !Number.isFinite(v.price) ||
        v.price <= 0 ||
        !Number.isInteger(v.stockQty) ||
        v.stockQty < 0
      );

      if (invalidVariant) {
        toast.warning(
          'Kiểm tra thông số, màu sắc, giá bán và tồn kho của từng biến thể!'
        );
        return;
      }

      // Kiểm tra ảnh
      if (existingProductImages.length + selectedImages.length > 5) {
        toast.warning('Tổng số ảnh của sản phẩm không được vượt quá 5!');
        return;
      }

      const productData = {
        name,
        categoryId: catId,
        brand,
        warrantyMonths,
        trackSerial,
        isVisible,
        description: desc,
        variants
      };

      saveBtn.disabled = true;
      saveBtn.textContent = 'Đang lưu...';

      try {
        if (isEdit) {
          await mockService.updateProduct(
            editing.id,
            productData,
            selectedImages
          );

          toast.success(
            `Đã cập nhật sản phẩm và các biến thể "$${name}"`
          );
        } else {
          await mockService.createProduct(productData, selectedImages);

          toast.success(
            `Đã tạo thông tin cơ bản của sản phẩm "${name}"`
          );
        }

        modal.close();

        await loadProducts();

      } catch (error) {
        console.error('Lỗi lưu sản phẩm:', error);

        toast.warning(
          error.message || 'Không thể lưu sản phẩm. Vui lòng thử lại.'
        );

        saveBtn.disabled = false;

        saveBtn.textContent = isEdit
          ? 'Lưu Thay Đổi'
          : 'Thêm Sản Phẩm';
      }
    };
  }
}

initAdminProductsPage();