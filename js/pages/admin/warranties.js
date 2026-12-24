/**
 * Script Sổ Cái Bảo Hành (admin/warranties.html)
 * Tái tạo 100% diện mạo và class Tailwind từ WarrantyListView.vue (commit 1a9e3c2)
 */
import { mountAdminLayout } from "../../components/admin/adminLayout.js";
import { apiClient } from "../../services/apiClient.js";
import { mockService } from "../../services/mockService.js";
import { toWarranty } from "../../services/adapters.js";
import { formatDate } from "../../utils/format.js";
import { esc } from "../../utils/dom.js";
import {
  renderSearchBar,
  bindSearchBar,
} from "../../components/shared/searchBar.js";

let warranties = [];
let searchQuery = "";
let filterStatus = "";

function isWarrantyActive(w) {
  const st = String(w.status || w.statusText || "").toUpperCase();
  if (st.includes("EXPIRED") || st.includes("HẾT HẠN")) return false;
  if (st.includes("ACTIVE") || st.includes("VALID") || st.includes("CÒN HẠN")) return true;
  if (!w.expireDate) return true;
  return new Date(w.expireDate).getTime() >= Date.now();
}

export async function initAdminWarrantiesPage() {
  const allowed = mountAdminLayout("warranties");
  if (!allowed) return;

  await loadWarranties();
}

async function loadWarranties() {
  const content = document.getElementById("warranties-content");
  if (content && warranties.length === 0) {
    content.innerHTML = `
      <div style="min-height:62vh;width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:48px 16px;color:#64748b;"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:24px;height:24px;flex-shrink:0;" class="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><span style="font-size:14px;font-weight:600;color:#64748b;">Đang tải danh sách bảo hành...</span></div>
    `;
  }
  try {
    const res = await apiClient.getWarranties({ current: 1, pageSize: 25 });
    const list = Array.isArray(res)
      ? res
      : res?.data || res?.result || res?.content || res?.items || [];
    warranties = list.map(toWarranty).filter(Boolean);
  } catch (err) {
    // Chỉ fallback mock nếu lỗi mạng và cấu hình cho phép; nếu 401/403 thì báo rõ
    if (err?.isNetworkError) {
      const fallback = await mockService.getWarranties();
      warranties = (fallback || []).map(toWarranty).filter(Boolean);
    } else {
      warranties = [];
      console.error("Lỗi tải danh sách bảo hành:", err);
    }
  }
  renderWarrantiesTable();
}

function renderWarrantiesTable() {
  const content = document.getElementById("warranties-content");
  if (!content) return;

  const filtered = warranties.filter((w) => {
    const active = isWarrantyActive(w);
    if (filterStatus === "ACTIVE" && !active) return false;
    if (filterStatus === "EXPIRED" && active) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const serial = (w.serialNumber || "").toLowerCase();
    const c = (w.customerName || "").toLowerCase();
    const prod = (w.productName || "").toLowerCase();
    const phone = w.customerPhone || "";
    return serial.includes(q) || c.includes(q) || prod.includes(q) || phone.includes(q);
  });

  content.innerHTML = `
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <i data-lucide="shield-check" class="w-6 h-6 text-[#DC2626]"></i>
          <span>Sổ Cái Bảo Hành Thiết Bị Điện Máy (${warranties.length})</span>
        </h1>
        <p class="text-xs text-slate-500 mt-1">
          Hồ sơ toàn bộ thiết bị đã kích hoạt bảo hành theo Số seri duy nhất khi xuất kho giao hàng
        </p>
      </div>
    </div>

    <!-- Thanh tìm kiếm & lọc trạng thái -->
    ${renderSearchBar({
      prefix: "admin-warranty",
      searchValue: searchQuery,
      placeholder: "Tìm theo số seri, tên khách, tên máy, SĐT...",
      selectPlaceholder: "Tất cả trạng thái",
      selectValue: filterStatus,
      selectOptions: [
        { value: "ACTIVE", label: "Còn hạn" },
        { value: "EXPIRED", label: "Hết hạn" },
      ],
    })}

    <!-- Bảng Sổ Cái Bảo Hành -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider text-[11px]">
              <th class="p-3.5 text-center w-12">STT</th>
              <th class="p-3.5">Số Seri Thiết Bị</th>
              <th class="p-3.5">Tên Thiết Bị & Mã Đơn</th>
              <th class="p-3.5">Khách Hàng Đăng Ký</th>
              <th class="p-3.5 text-center">Ngày Kích Hoạt</th>
              <th class="p-3.5 text-center">Ngày Hết Hạn</th>
              <th class="p-3.5 text-center">Trạng Thái</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${filtered.length === 0
              ? `<tr><td colspan="7" class="p-10 text-center text-slate-400 text-sm font-semibold">Không có bản ghi bảo hành phù hợp.</td></tr>`
              : filtered
              .map(
                (w, idx) => `
              <tr class="hover:bg-slate-50/60 transition-colors">
                <td class="p-3.5 text-center font-mono text-[11px] font-semibold text-slate-500">${idx + 1}</td>
                <td class="p-3.5 font-mono font-bold text-slate-900">
                  <div class="flex items-center gap-1.5">
                    <i data-lucide="shield-check" class="w-4 h-4 text-emerald-600"></i>
                    <span class="text-emerald-700 tracking-wider">${esc(w.serialNumber)}</span>
                  </div>
                </td>
                <td class="p-3.5">
                  <p class="font-bold text-slate-900">${esc(w.productName)}</p>
                  <p class="text-[11px] text-[#DC2626] font-mono">Đơn hàng #DH${w.orderId}</p>
                </td>
                <td class="p-3.5">
                  <p class="font-bold text-slate-900">${esc(w.customerName)}</p>
                  <p class="text-slate-500 font-mono text-[11px]">${esc(w.customerPhone)}</p>
                </td>
                <td class="p-3.5 text-center font-mono text-slate-600">
                  ${formatDate(w.activatedDate)}
                </td>
                <td class="p-3.5 text-center font-mono font-bold text-amber-700">
                  ${formatDate(w.expireDate)}
                </td>
                <td class="p-3.5 text-center">
                  <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    ${esc(w.statusText || "Bảo Hành Chính Hãng")}
                  </span>
                </td>
              </tr>
            `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  bindSearchBar({
    prefix: "admin-warranty",
    onSearch: ({ keyword, selectValue }) => {
      searchQuery = keyword;
      filterStatus = selectValue || "";
      renderWarrantiesTable();
    },
    onReset: () => {
      searchQuery = "";
      filterStatus = "";
      renderWarrantiesTable();
    },
  });

  window.lucide?.createIcons();
}

initAdminWarrantiesPage();
