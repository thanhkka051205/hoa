/**
 * Tra cứu & danh sách bảo hành điện tử - Cổng Nhân viên
 */
import { mountStaffLayout } from "../../components/staff/staffLayout.js";
import { apiClient } from "../../services/apiClient.js";
import { toWarranty } from "../../services/adapters.js";
import { formatDate } from "../../utils/format.js";
import { esc } from "../../utils/dom.js";
import {
  renderSearchBar,
  bindSearchBar,
} from "../../components/shared/searchBar.js";

const SERIAL_REGEX = /^[a-zA-Z0-9]{6,20}$/;
const PHONE_REGEX = /^(0[35789][0-9]{8}|\+84[35789][0-9]{8})$/;

let warranties = [];
let searchKeyword = "";
let filterStatus = "";

function isWarrantyActive(record) {
  const rawStatus = String(record.status || record.statusText || "").toUpperCase();
  if (rawStatus === "ACTIVE" || rawStatus === "VALID" || rawStatus.includes("CÒN HẠN")) {
    return true;
  }
  if (rawStatus === "EXPIRED" || rawStatus.includes("HẾT HẠN")) {
    return false;
  }
  const end = record.expireDate || record.endDate || record.expiredAt || record.expiryDate;
  if (!end) return true;
  return new Date(end).getTime() >= Date.now();
}

function extractWarrantyList(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.content)) return res.content;
  if (Array.isArray(res.result)) return res.result;
  if (Array.isArray(res.items)) return res.items;
  if (res.data) {
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data.content)) return res.data.content;
    if (Array.isArray(res.data.result)) return res.data.result;
    if (Array.isArray(res.data.items)) return res.data.items;
    if (res.data.serialNo || res.data.serialNumber || res.data.id) return [res.data];
  }
  if (res.serialNo || res.serialNumber || res.id) return [res];
  return [];
}

function normalizeRecord(raw) {
  const mapped = toWarranty ? toWarranty(raw) : raw;
  return {
    ...raw,
    ...mapped,
    serialNumber:
      mapped?.serialNumber || raw?.serialNo || raw?.serialNumber || "-",
    productName: mapped?.productName || raw?.productName || raw?.name || "-",
    customerName:
      mapped?.customerName ||
      raw?.customerName ||
      raw?.buyerName ||
      raw?.receiverName ||
      "-",
    customerPhone:
      mapped?.customerPhone || raw?.phone || raw?.customerPhone || "",
    orderCode:
      raw?.orderCode ||
      (mapped?.orderId || raw?.orderId ? `DH${mapped?.orderId || raw?.orderId}` : "-"),
    activatedDate:
      mapped?.activatedDate || raw?.startDate || raw?.activatedAt || raw?.createdAt || "",
    expireDate:
      mapped?.expireDate || raw?.endDate || raw?.expiredAt || raw?.expiryDate || "",
  };
}

function renderPolicyBlock() {
  return `
    <div class="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 space-y-2">
      <h3 class="font-bold text-slate-900 flex items-center gap-2">
        <i data-lucide="shield-check" class="w-4 h-4 text-[#DC2626]"></i>
        <span>Chính sách bảo hành Điện Máy Pha Hằng</span>
      </h3>
      <ul class="list-disc pl-5 space-y-1 text-xs leading-relaxed text-slate-600">
        <li>Sản phẩm được bảo hành điện tử theo số seri gắn trên đơn hàng khi giao và lắp đặt.</li>
        <li>Thời hạn bảo hành tính từ ngày hoàn tất đơn hàng (0–60 tháng tùy sản phẩm theo thông tin trên phiếu bảo hành).</li>
        <li>Không bảo hành đối với hư hỏng do rơi vỡ, vào nước, chập điện ngoài ý muốn hoặc tự ý tháo lắp.</li>
        <li>Khi hỗ trợ khách hàng tại quầy, vui lòng đối chiếu đúng số seri trên máy và mã đơn hàng.</li>
      </ul>
    </div>
  `;
}

function renderLoading(main) {
  main.innerHTML = `
    <div style="min-height:62vh;width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:48px 16px;color:#64748b;"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:24px;height:24px;flex-shrink:0;" class="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><span style="font-size:14px;font-weight:600;color:#64748b;">Đang tải danh sách bảo hành...</span></div>
  `;
}

function getFilteredWarranties(list = warranties) {
  const kw = searchKeyword.trim().toLowerCase();
  return list.filter((r) => {
    const active = isWarrantyActive(r);
    if (filterStatus === "ACTIVE" && !active) return false;
    if (filterStatus === "EXPIRED" && active) return false;
    if (!kw) return true;
    const hay = [
      r.serialNumber,
      r.productName,
      r.customerName,
      r.customerPhone,
      r.orderCode,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(kw);
  });
}

function renderTable(records) {
  const wrap = document.getElementById("staff-warranty-table-wrap");
  const totalEl = document.getElementById("staff-warranty-total");
  if (!wrap) return;
  if (totalEl) totalEl.textContent = String(records.length);

  if (!records.length) {
    wrap.innerHTML = `
      <div class="py-12 text-center text-slate-400">
        <i data-lucide="search-x" class="w-9 h-9 mx-auto mb-2"></i>
        <p class="text-sm font-semibold">Không có bản ghi bảo hành phù hợp</p>
      </div>
    `;
    window.lucide?.createIcons();
    return;
  }

  wrap.innerHTML = `
    <table class="w-full text-sm text-left min-w-[780px]">
      <thead class="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide border-b border-slate-200">
        <tr>
          <th class="px-3 py-3 text-center w-12">STT</th>
          <th class="px-4 py-3">Số seri</th>
          <th class="px-4 py-3">Sản phẩm</th>
          <th class="px-4 py-3">Người mua</th>
          <th class="px-4 py-3">Mã đơn</th>
          <th class="px-4 py-3">Ngày bắt đầu</th>
          <th class="px-4 py-3">Ngày hết hạn</th>
          <th class="px-4 py-3">Trạng thái</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        ${records
          .map((r, idx) => {
            const active = isWarrantyActive(r);
            return `
              <tr class="hover:bg-slate-50/80">
                <td class="px-3 py-3 text-center font-mono text-xs font-semibold text-slate-500">${idx + 1}</td>
                <td class="px-4 py-3 font-mono font-bold text-slate-900">${esc(r.serialNumber)}</td>
                <td class="px-4 py-3 font-semibold text-slate-800">${esc(r.productName)}</td>
                <td class="px-4 py-3">
                  <div class="font-semibold text-slate-900">${esc(r.customerName)}</div>
                  <div class="text-xs text-slate-500 font-mono">${esc(r.customerPhone)}</div>
                </td>
                <td class="px-4 py-3 font-mono text-slate-700">${esc(r.orderCode)}</td>
                <td class="px-4 py-3 text-slate-600 whitespace-nowrap">${esc(formatDate(r.activatedDate) || "-")}</td>
                <td class="px-4 py-3 text-slate-600 whitespace-nowrap">${esc(formatDate(r.expireDate) || "-")}</td>
                <td class="px-4 py-3">
                  <span class="inline-flex px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                    active
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }">${active ? "Còn hạn" : "Hết hạn"}</span>
                </td>
              </tr>
            `;
          })
          .join("")}
      </tbody>
    </table>
  `;
  window.lucide?.createIcons();
}

function renderShell(main) {
  main.innerHTML = `
    <div class="space-y-4">
      ${renderSearchBar({
        prefix: "staff-warranty",
        searchValue: searchKeyword,
        placeholder: "Tìm theo số seri, tên khách, tên máy, số điện thoại...",
        selectPlaceholder: "Tất cả trạng thái",
        selectValue: filterStatus,
        selectOptions: [
          { value: "ACTIVE", label: "Còn hạn" },
          { value: "EXPIRED", label: "Hết hạn" },
        ],
      })}

      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500 font-semibold">
          <span>Tổng hồ sơ bảo hành: <strong class="text-slate-900" id="staff-warranty-total">${warranties.length}</strong> bản ghi</span>
        </div>
        <div id="staff-warranty-table-wrap" class="overflow-x-auto"></div>
      </section>

      ${renderPolicyBlock()}
    </div>
  `;

  bindSearchBar({
    prefix: "staff-warranty",
    onSearch: async ({ keyword, selectValue }) => {
      searchKeyword = keyword;
      filterStatus = selectValue || "";
      const filtered = getFilteredWarranties();
      if (filtered.length > 0 || !keyword) {
        renderTable(filtered);
        return;
      }

      // Nếu không thấy trong danh sách đã tải và đúng định dạng SĐT/seri, tra cứu trực tiếp BE
      const isPhone = PHONE_REGEX.test(keyword);
      const isSerial = SERIAL_REGEX.test(keyword);
      if (!isPhone && !isSerial) {
        renderTable([]);
        return;
      }

      const wrap = document.getElementById("staff-warranty-table-wrap");
      if (wrap) {
        wrap.innerHTML = `
          <div style="width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:48px 16px;color:#64748b;"><svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:22px;height:22px;flex-shrink:0;" class="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><span style="font-size:14px;font-weight:600;color:#64748b;">Đang tra cứu bảo hành...</span></div>
        `;
      }
      try {
        const res = await apiClient.lookupWarranty(
          isPhone ? { phone: keyword } : { serialNo: keyword },
        );
        const found = extractWarrantyList(res).map(normalizeRecord);
        renderTable(getFilteredWarranties(found));
      } catch (err) {
        if (err?.status === 404) {
          renderTable([]);
        } else {
          renderTable([]);
        }
      }
    },
    onReset: () => {
      searchKeyword = "";
      filterStatus = "";
      renderTable(warranties);
    },
  });

  renderTable(getFilteredWarranties());
}

async function loadWarranties(main) {
  renderLoading(main);
  try {
    const res = await apiClient.getWarranties({ current: 1, pageSize: 25 });
    warranties = extractWarrantyList(res).map(normalizeRecord);
    renderShell(main);
  } catch (err) {
    if (err?.status === 401) {
      window.location.replace("/login.html");
      return;
    }
    const msg =
      err?.status === 403
        ? "Không có quyền truy cập"
        : err?.message || "Không thể tải danh sách bảo hành.";
    main.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs space-y-3">
        <p class="text-sm font-bold text-red-600">${esc(msg)}</p>
        <button type="button" id="staff-warranty-retry" class="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold cursor-pointer">
          Thử lại
        </button>
      </div>
    `;
    document
      .getElementById("staff-warranty-retry")
      ?.addEventListener("click", () => loadWarranties(main));
  }
}

export async function initStaffWarrantiesPage() {
  if (!mountStaffLayout("warranties", "Tra cứu bảo hành")) return;

  const main = document.getElementById("staff-main");
  if (!main) return;

  await loadWarranties(main);
}

initStaffWarrantiesPage();
