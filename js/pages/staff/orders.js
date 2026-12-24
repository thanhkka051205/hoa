/**
 * Script Quản Lý Đơn Hàng (staff/orders.html)
 * Tái tạo 100% diện mạo và class Tailwind từ OrderListView.vue (commit 1a9e3c2)
 * Bổ sung quy trình gán số seri xuất kho tự động sinh bảo hành điện tử (FR-07.5, Wireframe Hình 13)
 */
import { mountStaffLayout } from "../../components/staff/staffLayout.js";
import { apiClient } from "../../services/apiClient.js";
import { formatVND, formatDate, formatDateTime } from "../../utils/format.js";
import { normalizeSerial, isValidSerial, generateSkuSerial } from "../../utils/serial.js";
import { esc } from "../../utils/dom.js";
import { openModal } from "../../components/shared/modal.js";
import { toast } from "../../components/shared/toast.js";
import {
  renderSearchBar,
  bindSearchBar,
} from "../../components/shared/searchBar.js";

let allOrders = [];
let orders = [];
let currentPage = 1;
const pageSize = 12;
let totalOrders = 0;
let totalPages = 1;
let filterStatus = "ALL";
let searchKeyword = "";

const ORDER_STATUS_LABELS = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  SHIPPING: "Đang giao & lắp",
  COMPLETED: "Đã hoàn tất",
  CANCELLED: "Đã hủy",
};

const ALLOWED_ORDER_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

function canTransitionOrderStatus(fromStatus, toStatus) {
  const from = String(fromStatus || "").toUpperCase();
  const to = String(toStatus || "").toUpperCase();
  if (from === to) return true;
  return (ALLOWED_ORDER_TRANSITIONS[from] || []).includes(to);
}

function formatOrderStatusError(rawMessage, fromStatus, toStatus) {
  const from = String(fromStatus || "").toUpperCase();
  const to = String(toStatus || "").toUpperCase();
  if (from && to && !canTransitionOrderStatus(from, to)) {
    const fromLabel = ORDER_STATUS_LABELS[from] || from;
    const toLabel = ORDER_STATUS_LABELS[to] || to;
    return `Không thể chuyển trạng thái từ "${fromLabel}" sang "${toLabel}".`;
  }
  const msg = String(rawMessage || "").trim();
  if (!msg) return "Không thể cập nhật trạng thái đơn hàng. Vui lòng thử lại.";
  return msg
    .replace(/\bpending\b/gi, ORDER_STATUS_LABELS.PENDING)
    .replace(/\bconfirmed\b/gi, ORDER_STATUS_LABELS.CONFIRMED)
    .replace(/\bshipping\b/gi, ORDER_STATUS_LABELS.SHIPPING)
    .replace(/\bcompleted\b/gi, ORDER_STATUS_LABELS.COMPLETED)
    .replace(/\bcancelled\b/gi, ORDER_STATUS_LABELS.CANCELLED);
}

export async function initStaffOrdersPage() {
  const allowed = mountStaffLayout("orders", "Xử lý đơn hàng");
  if (!allowed) return;

  await loadOrders();
}

function extractOrderList(response) {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (Array.isArray(response.content)) return response.content;
  if (Array.isArray(response.result)) return response.result;
  if (Array.isArray(response.items)) return response.items;
  if (response.data) {
    if (Array.isArray(response.data)) return response.data;
    if (Array.isArray(response.data.content)) return response.data.content;
    if (Array.isArray(response.data.result)) return response.data.result;
    if (Array.isArray(response.data.items)) return response.data.items;
  }
  return [];
}

function mapOrderDto(o) {
  const rawItems = Array.isArray(o.items)
    ? o.items
    : Array.isArray(o.orderItems)
      ? o.orderItems
      : Array.isArray(o.orderDetails)
        ? o.orderDetails
        : [];
  const items = rawItems.map((item) => ({
    ...item,
    orderItemId: item.orderItemId ?? item.orderDetailId ?? item.id,
    price: Number(item.unitPrice ?? item.price ?? 0),
    trackSerial: item.trackSerial === true,
    serialNo: item.serialNo || item.serialNumber || "",
  }));

  return {
    ...o,
    id: o.orderId ?? o.id,
    orderCode: o.orderCode || "",
    status: String(o.status || "PENDING").trim().toUpperCase(),
    customerName: o.receiverName || o.customerName || "Khách hàng",
    phone: o.receiverPhone || o.phone || "",
    address: o.shipAddress || o.shippingAddress || o.address || "",
    serialNumber: items
      .map((item) => item.serialNo)
      .filter(Boolean)
      .join(", "),
    items,
  };
}

function getFilteredOrders() {
  const kw = searchKeyword.trim().toLowerCase();
  return allOrders.filter((order) => {
    const status = String(order.status || "PENDING").trim().toUpperCase();
    if (filterStatus !== "ALL" && status !== filterStatus) return false;
    if (!kw) return true;
    const hay = [
      order.orderCode || `DH${order.id ?? ""}`,
      order.customerName,
      order.receiverName,
      order.phone,
      order.receiverPhone,
      order.address,
      order.shipAddress,
      order.shippingAddress,
      order.serialNumber,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(kw);
  });
}

function applyOrdersPagination() {
  const filtered = getFilteredOrders();
  totalOrders = filtered.length;
  totalPages = Math.max(1, Math.ceil(totalOrders / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;
  const start = (currentPage - 1) * pageSize;
  orders = filtered.slice(start, start + pageSize);
}

function setOrderRowLoading(orderId, loading) {
  const row = document.querySelector(
    `tr[data-order-row="${CSS.escape(String(orderId))}"]`,
  );
  if (!row) return;
  row.classList.toggle("opacity-50", loading);
  row.classList.toggle("pointer-events-none", loading);
}

async function loadOrders() {
  const content = document.getElementById("staff-main");
  if (content && allOrders.length === 0) {
    content.innerHTML = `
      <div style="min-height:62vh;width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:48px 16px;color:#64748b;"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:24px;height:24px;flex-shrink:0;" class="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><span style="font-size:14px;font-weight:600;color:#64748b;">Đang tải danh sách đơn hàng...</span></div>
    `;
    window.lucide?.createIcons();
  }

  try {
    const first = await apiClient.getOrders({
      current: 1,
      pageSize: 100,
    });
    const orderList = [...extractOrderList(first)];
    const meta = first?.data?.meta || first?.meta || first?.data || first;
    const rawPages = Number(meta?.totalPages ?? meta?.pages ?? 1);
    const bePages = Number.isFinite(rawPages)
      ? Math.min(Math.max(1, Math.floor(rawPages)), 20)
      : 1;

    if (bePages > 1) {
      const rest = await Promise.allSettled(
        Array.from({ length: bePages - 1 }, (_, i) =>
          apiClient.getOrders({ current: i + 2, pageSize: 100 }),
        ),
      );
      rest.forEach((r) => {
        if (r.status === "fulfilled")
          orderList.push(...extractOrderList(r.value));
      });
    }

    // Khử trùng theo ID phòng trường hợp BE trả lặp khi phân trang
    const seen = new Set();
    allOrders = orderList.map(mapOrderDto).filter((o) => {
      const key = String(o.id ?? o.orderCode);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    applyOrdersPagination();
    renderOrdersTable();
  } catch (error) {
    console.error("Lỗi tải danh sách đơn hàng:", error);
    if (error?.status === 401) {
      window.location.replace("/login.html");
      return;
    }
    const msg =
      error?.status === 403
        ? "Không có quyền truy cập"
        : error?.message || "Không thể tải danh sách đơn hàng.";
    toast.error(msg);
    if (content) {
      content.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
          <p class="text-sm font-bold text-red-600">${esc(msg)}</p>
          <button type="button" id="staff-order-retry" class="mt-3 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer">
            Thử lại
          </button>
        </div>
      `;
      document
        .getElementById("staff-order-retry")
        ?.addEventListener("click", loadOrders);
    }
  }
}

function renderOrdersTable() {
  const content = document.getElementById("staff-main");
  if (!content) return;

  const statusMeta = {
    PENDING: {
      label: "Chờ xác nhận",
      color: "bg-amber-100 text-amber-800 border-amber-200",
    },
    CONFIRMED: {
      label: "Đã xác nhận",
      color: "bg-indigo-100 text-indigo-800 border-indigo-200",
    },
    SHIPPING: {
      label: "Đang giao & lắp",
      color: "bg-blue-100 text-blue-800 border-blue-200",
    },
    COMPLETED: {
      label: "Đã hoàn tất",
      color: "bg-emerald-100 text-emerald-800 border-emerald-200",
    },
    CANCELLED: {
      label: "Đã hủy",
      color: "bg-rose-100 text-rose-800 border-rose-200",
    },
  };

  content.innerHTML = `
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <i data-lucide="shopping-bag" class="w-6 h-6 text-[#DC2626]"></i>
          <span>Quản Lý Đơn Hàng & Xuất Kho (${totalOrders || orders.length})</span>
        </h1>
        <p class="text-xs text-slate-500 mt-1">
          Xử lý đơn đặt hàng, bàn giao kỹ thuật viên và gán số seri kích hoạt bảo hành điện tử
        </p>
      </div>
    </div>

    <!-- Thanh tìm kiếm & lọc trạng thái (dùng chung với trang quản trị) -->
    ${renderSearchBar({
      prefix: "staff-order",
      searchValue: searchKeyword,
      placeholder: "Tìm theo mã đơn, tên khách, số điện thoại...",
      selectPlaceholder: "Tất cả trạng thái",
      selectValue: filterStatus === "ALL" ? "" : filterStatus,
      selectOptions: [
        { value: "PENDING", label: "Chờ xác nhận" },
        { value: "CONFIRMED", label: "Đã xác nhận" },
        { value: "SHIPPING", label: "Đang giao & lắp" },
        { value: "COMPLETED", label: "Đã hoàn tất" },
        { value: "CANCELLED", label: "Đã hủy" },
      ],
    })}

    <!-- Bảng danh sách đơn hàng -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider text-[11px]">
              <th class="p-3.5 text-center w-12">STT</th>
              <th class="p-3.5">Mã Đơn</th>
              <th class="p-3.5">Khách Hàng & SĐT</th>
              <th class="p-3.5">Địa Chỉ Lắp Đặt</th>
              <th class="p-3.5 text-right">Tổng Tiền</th>
              <th class="p-3.5 text-center">Thanh Toán</th>
              <th class="p-3.5 text-center">Số Seri Xuất Kho</th>
              <th class="p-3.5 text-center">Trạng Thái Đơn</th>
              <th class="p-3.5 text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${orders.length === 0
              ? `<tr><td colspan="9" class="p-12 text-center text-slate-400">
                  <i data-lucide="inbox" class="w-10 h-10 mx-auto mb-2"></i>
                  <p class="text-sm font-semibold">Không có đơn hàng phù hợp.</p>
                </td></tr>`
              : orders
              .map((o, idx) => {
                const stt = (currentPage - 1) * pageSize + idx + 1;
                const meta = statusMeta[o.status] || statusMeta.PENDING;
                return `
                <tr data-order-row="${esc(o.id)}" class="hover:bg-slate-50/60 transition-opacity">
                  <td class="p-3.5 text-center font-mono text-[11px] font-semibold text-slate-500">${stt}</td>
                  <td class="p-3.5 font-mono font-bold text-[#DC2626]">
                    ${esc(o.orderCode || `DH${o.id}`)}
                  </td>
                  <td class="p-3.5">
                    <p class="font-bold text-slate-900">${esc(o.customerName || o.receiverName || "Khách hàng")}</p>
                    <p class="text-slate-400 font-mono text-[11px]">${esc(o.phone || o.receiverPhone || "")}</p>
                  </td>
                  <td class="p-3.5 text-slate-600 max-w-[200px] truncate" title="${esc(o.address || o.shipAddress || "")}">
                    ${esc(o.address || o.shipAddress || "Tại Showroom")}
                  </td>
                  <td class="p-3.5 text-right font-mono font-black text-slate-900">
                    ${formatVND(o.totalAmount || 0)}
                  </td>
                  <td class="p-3.5 text-center">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${o.paymentMethod === "VIETQR" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}">
                      ${o.paymentMethod === "VIETQR" ? "VietQR" : "COD"}
                    </span>
                  </td>
                  <td class="p-3.5 text-center">
                    ${(() => {
                      const serialItems = (o.items || []).filter(
                        (item) => item.trackSerial,
                      );

                      const assignedItems = serialItems.filter(
                        (item) => item.serialNo,
                      );

                      const unassignedItems = serialItems.filter(
                        (item) => !item.serialNo,
                      );

                      if (serialItems.length === 0) {
                        return `<span class="text-slate-400 text-[11px]">
                          Không cần seri
                        </span>`;
                      }

                      return `
                        <div class="flex flex-col gap-1 items-center">
                          ${assignedItems
                            .map(
                              (item) => `
                            <span class="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold text-[11px]">
                              ${esc(item.serialNo)}
                            </span>
                          `,
                            )
                            .join("")}

                          ${
                            unassignedItems.length > 0
                              ? o.status !== "CANCELLED"
                                ? `
                                  <button
                                    type="button"
                                    class="btn-assign-serial px-2.5 py-1 rounded-lg bg-red-50 hover:bg-[#DC2626] text-[#DC2626] hover:text-white font-bold text-[11px] cursor-pointer border border-red-200"
                                    data-id="${o.id}"
                                  >
                                    + Gán ${unassignedItems.length} Seri
                                  </button>
                                `
                                : `<span class="text-red-600 text-[11px]">
                                    Còn ${unassignedItems.length} seri chưa gán
                                  </span>`
                              : `<span class="text-emerald-600 text-[11px]">
                                  Đã gán đủ seri
                                </span>`
                          }
                        </div>
                      `;
                    })()}
                  </td>
                  <td class="p-3.5 text-center">
                    ${(() => {
                      const nextAllowed =
                        ALLOWED_ORDER_TRANSITIONS[o.status] || [];
                      const isLocked = nextAllowed.length === 0;
                      const options = [
                        "PENDING",
                        "CONFIRMED",
                        "SHIPPING",
                        "COMPLETED",
                        "CANCELLED",
                      ];
                      return `
                        <select
                          class="order-status-select h-8 px-2 rounded-lg border text-xs font-bold outline-hidden ${isLocked ? "opacity-75 cursor-not-allowed" : "cursor-pointer"} ${meta.color}"
                          data-id="${o.id}"
                          ${isLocked ? "disabled" : ""}
                        >
                          ${options
                            .map((opt) => {
                              const allowed =
                                opt === o.status || nextAllowed.includes(opt);
                              return `<option value="${opt}" ${o.status === opt ? "selected" : ""} ${!allowed ? "disabled" : ""}>${ORDER_STATUS_LABELS[opt]}</option>`;
                            })
                            .join("")}
                        </select>
                      `;
                    })()}
                  </td>
                  <td class="p-3.5 text-right">
                    <button
                      type="button"
                      class="btn-view-order px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                      data-id="${o.id}"
                    >
                      Chi tiết
                    </button>
                  </td>
                </tr>
              `;
              })
              .join("")}
          </tbody>
        </table>
      </div>

      <!-- Phân trang -->
      <div class="flex items-center justify-end gap-2 px-4 py-4 border-t border-slate-200">
        <div class="flex items-center gap-2">
          <button
            type="button"
            id="btn-orders-prev"
            ${currentPage <= 1 ? "disabled" : ""}
            class="px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 ${currentPage <= 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-slate-100 cursor-pointer"}"
          >
            ← Trang trước
          </button>
          <span class="px-3 py-2 text-xs font-bold text-slate-700">${currentPage} / ${totalPages}</span>
          <button
            type="button"
            id="btn-orders-next"
            ${currentPage >= totalPages ? "disabled" : ""}
            class="px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 ${currentPage >= totalPages ? "opacity-40 cursor-not-allowed" : "hover:bg-slate-100 cursor-pointer"}"
          >
            Trang sau →
          </button>
        </div>
      </div>
    </div>
  `;

  bindOrderTableEvents();
  window.lucide?.createIcons();
}

function bindOrderTableEvents() {
  bindSearchBar({
    prefix: "staff-order",
    onSearch: ({ keyword, selectValue }) => {
      searchKeyword = keyword;
      filterStatus = selectValue || "ALL";
      currentPage = 1;
      applyOrdersPagination();
      renderOrdersTable();
    },
    onReset: () => {
      searchKeyword = "";
      filterStatus = "ALL";
      currentPage = 1;
      applyOrdersPagination();
      renderOrdersTable();
    },
  });

  document.getElementById("btn-orders-prev")?.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage--;
      applyOrdersPagination();
      renderOrdersTable();
    }
  });
  document.getElementById("btn-orders-next")?.addEventListener("click", () => {
    if (currentPage < totalPages) {
      currentPage++;
      applyOrdersPagination();
      renderOrdersTable();
    }
  });

  // 1. Đổi trạng thái đơn hàng
  document.querySelectorAll(".order-status-select").forEach((sel) => {
    sel.onchange = async () => {
      const id = Number(sel.dataset.id);
      const newStatus = sel.value;

      const order = allOrders.find((o) => Number(o.id) === id);
      const oldStatus = order?.status || "PENDING";

      if (newStatus === oldStatus) return;

      if (!canTransitionOrderStatus(oldStatus, newStatus)) {
        toast.warning(formatOrderStatusError("", oldStatus, newStatus));
        sel.value = oldStatus;
        return;
      }

      try {
        sel.disabled = true;
        setOrderRowLoading(id, true);

        await apiClient.updateOrderStatus(id, newStatus);

        if (order) {
          order.status = newStatus;
          if (newStatus === "COMPLETED") {
            order.paymentStatus = "PAID";
            order.paid = true;
          }
        }

        toast.success(
          `Đã cập nhật trạng thái đơn hàng ${order?.orderCode || id}`,
        );

        applyOrdersPagination();
        renderOrdersTable();
      } catch (error) {
        console.error("Lỗi cập nhật trạng thái đơn hàng:", error);

        toast.error(
          formatOrderStatusError(error?.message, oldStatus, newStatus),
        );

        // Khôi phục trạng thái cũ khi từ chối
        setOrderRowLoading(id, false);
        sel.value = oldStatus;
        sel.disabled =
          (ALLOWED_ORDER_TRANSITIONS[oldStatus] || []).length === 0;
      }
    };
  });

  // 2. Gán số seri (FR-07.5)
  document.querySelectorAll(".btn-assign-serial").forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.dataset.id);
      openAssignSerialModal(id);
    };
  });

  // 3. Xem chi tiết đơn
  document.querySelectorAll(".btn-view-order").forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.dataset.id);
      const order = allOrders.find((o) => Number(o.id) === id);
      if (!order) return;

      const items = order.items || [];
      const subtotal = items.reduce(
        (sum, i) => sum + Number(i.price || 0) * Number(i.quantity || 0),
        0,
      );
      const discountAmount = Number(order.discountAmount ?? order.discount ?? 0) || 0;
      const couponCode = order.couponCode || order.voucherCode || order.coupon?.code || "";
      const isTransfer = ["VIETQR", "TRANSFER", "BANK", "CHUYEN"].some((k) =>
        String(order.paymentMethod || "").toUpperCase().includes(k),
      );
      const isPaid =
        ["PAID", "COMPLETED"].includes(String(order.paymentStatus || "").toUpperCase()) ||
        order.paid === true;
      const createdText = order.createdAt ? formatDateTime(order.createdAt) : "-";
      const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;

      openModal({
        title: `Chi Tiết Đơn Hàng ${order.orderCode || `DH${order.id}`}`,
        bodyHtml: `
          <div class="space-y-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 bg-slate-50 rounded-xl border border-slate-200 font-medium">
              <p><span class="text-slate-500">Mã đơn:</span> <strong class="text-slate-900 font-mono">${esc(order.orderCode || `DH${order.id}`)}</strong></p>
              <p><span class="text-slate-500">Trạng thái đơn:</span> <strong class="text-slate-900">${esc(statusLabel)}</strong></p>
              <p><span class="text-slate-500">Ngày đặt:</span> <strong class="text-slate-900 font-mono">${esc(createdText)}</strong></p>
              <p><span class="text-slate-500">Voucher:</span> <strong class="text-slate-900 font-mono">${couponCode ? esc(couponCode) : "Không dùng"}</strong></p>
              <p><span class="text-slate-500">Người nhận:</span> <strong class="text-slate-900">${esc(order.customerName || order.receiverName || "Khách hàng")}</strong></p>
              <p><span class="text-slate-500">Số điện thoại:</span> <strong class="text-slate-900 font-mono">${esc(order.phone || order.receiverPhone || "")}</strong></p>
              <p class="sm:col-span-2"><span class="text-slate-500">Địa chỉ giao:</span> <strong class="text-slate-900">${esc(order.address || order.shipAddress || "Tại Showroom")}</strong></p>
              <p><span class="text-slate-500">Thanh toán:</span> <strong class="text-slate-900">${isTransfer ? "Chuyển khoản" : "COD"}</strong></p>
              <p><span class="text-slate-500">Trạng thái TT:</span> <strong class="${isPaid ? "text-emerald-700" : "text-slate-700"}">${isPaid ? "Đã thanh toán" : "Chưa thanh toán"}</strong></p>
            </div>

            <div class="border border-slate-200 rounded-xl overflow-hidden">
              <table class="w-full text-xs text-left">
                <thead class="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th class="px-3 py-2">Sản phẩm</th>
                    <th class="px-3 py-2 text-center">SL</th>
                    <th class="px-3 py-2">Số seri</th>
                    <th class="px-3 py-2 text-right">Đơn giá</th>
                    <th class="px-3 py-2 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${
                    items.length
                      ? items
                          .map((i) => {
                            const variantText =
                              i.variantName ||
                              [i.spec, i.color].filter(Boolean).join(" - ");
                            const serialText = i.serialNo
                              ? i.serialNo
                              : i.trackSerial
                                ? "Chưa gán"
                                : "Không cần seri";
                            const unitPrice = Number(i.price || 0);
                            const qty = Number(i.quantity || 0);
                            return `
                      <tr>
                        <td class="px-3 py-2.5">
                          <p class="font-bold text-slate-800">${esc(i.productName || "Sản phẩm")}</p>
                          ${variantText ? `<p class="text-[11px] text-slate-500">${esc(variantText)}</p>` : ""}
                        </td>
                        <td class="px-3 py-2.5 text-center font-semibold">${qty}</td>
                        <td class="px-3 py-2.5 font-mono text-[11px] ${i.serialNo ? "text-emerald-700 font-bold" : "text-slate-500"}">${esc(serialText)}</td>
                        <td class="px-3 py-2.5 text-right font-mono text-slate-700">${formatVND(unitPrice)}</td>
                        <td class="px-3 py-2.5 text-right font-mono font-bold text-slate-900">${formatVND(unitPrice * qty)}</td>
                      </tr>
                    `;
                          })
                          .join("")
                      : `<tr><td colspan="5" class="px-3 py-4 text-center text-slate-400">Không có chi tiết sản phẩm.</td></tr>`
                  }
                </tbody>
              </table>
            </div>

            <div class="space-y-1.5 pt-2 border-t border-slate-200 text-xs">
              <div class="flex justify-between text-slate-600">
                <span>Tạm tính:</span>
                <span class="font-mono font-semibold">${formatVND(subtotal)}</span>
              </div>
              ${
                discountAmount > 0
                  ? `<div class="flex justify-between text-emerald-700">
                      <span>Giảm giá${couponCode ? ` (${esc(couponCode)})` : ""}:</span>
                      <span class="font-mono font-semibold">-${formatVND(discountAmount)}</span>
                    </div>`
                  : ""
              }
              <div class="flex justify-between items-center pt-1.5 border-t border-slate-100 text-sm">
                <span class="font-bold text-slate-800">Tổng thu tiền:</span>
                <span class="font-black font-mono text-[#DC2626] text-base">${formatVND(order.totalAmount || 0)}</span>
              </div>
            </div>
          </div>
        `,
        maxWidth: "720px",
      });
    };
  });
}

async function openAssignSerialModal(orderId) {
  const order = allOrders.find((o) => Number(o.id) === Number(orderId));

  if (!order) {
    toast.error("Không tìm thấy đơn hàng.");
    return;
  }

  if (order.status !== "CONFIRMED") {
    toast.warning("Chỉ được nhập seri cho đơn đã xác nhận.");
    return;
  }

  const itemsNeedSerial = (order.items || []).filter(
    (item) => item.trackSerial && !item.serialNo,
  );

  if (itemsNeedSerial.length === 0) {
    toast.warning("Không còn sản phẩm nào cần nhập seri.");
    return;
  }

  const usedAuto = new Set();
  const autoSerials = itemsNeedSerial.map((item, idx) => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const code = generateSkuSerial(item, order.id, idx);
      if (!usedAuto.has(code)) {
        usedAuto.add(code);
        return code;
      }
    }
    return generateSkuSerial(item, order.id, idx);
  });

  const modal = openModal({
    title: `Gán Số Seri - ${esc(order.orderCode || `DH${orderId}`)}`,

    bodyHtml: `
      <div class="space-y-4 text-xs">
        <p class="text-slate-600 leading-relaxed">
          Hệ thống đã tự tạo sẵn số seri (chữ hoa và số, 6–20 ký tự, không dấu, không khoảng trắng). Bạn có thể sửa lại nếu cần đối chiếu tem máy.
        </p>

        ${itemsNeedSerial
          .map((item, index) => {
            const variantText = [item.spec, item.color].filter(Boolean).join(" / ");
            return `
          <div class="p-3 border border-slate-200 rounded-xl space-y-1.5" data-serial-row="${index}">
            <p class="font-bold text-slate-900">
              ${esc(item.productName || "Sản phẩm")}
              <span class="font-normal text-slate-500">(${index + 1}/${itemsNeedSerial.length})</span>
            </p>
            ${variantText ? `<p class="text-slate-500 text-[11px]">Phân loại: ${esc(variantText)}</p>` : ""}

            <input
              type="text"
              value="${esc(autoSerials[index])}"
              class="manual-serial-input w-full h-10 px-3 border border-emerald-500 rounded-lg font-mono text-xs uppercase focus:outline-none focus:ring-2 focus:ring-red-200"
              data-order-item-id="${item.orderItemId}"
              data-row-index="${index}"
              placeholder="Nhập số seri..."
              maxlength="20"
              autocomplete="off"
            />
            <p class="serial-field-msg text-[11px] min-h-[16px] text-emerald-600">Hợp lệ</p>
          </div>
        `;
          })
          .join("")}
      </div>
    `,

    footerHtml: `
      <button
        type="button"
        id="btn-save-serial"
        class="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs cursor-pointer"
      >
        Lưu Seri
      </button>
    `,

    maxWidth: "520px",
  });

  const saveBtn = modal.element.querySelector("#btn-save-serial");
  const inputs = [...modal.element.querySelectorAll(".manual-serial-input")];

  function validateAllInputs(showEmptyError = false) {
    const seen = new Map();
    let allValid = true;

    inputs.forEach((input, idx) => {
      const normalized = normalizeSerial(input.value);
      input.value = normalized;
      const msgEl = modal.element.querySelector(`[data-serial-row="${idx}"] .serial-field-msg`);

      const setErr = (text) => {
        input.classList.remove("border-emerald-500", "border-slate-300");
        input.classList.add("border-red-500");
        if (msgEl) {
          msgEl.className = "serial-field-msg text-[11px] min-h-[16px] text-red-600";
          msgEl.textContent = text;
        }
        allValid = false;
      };

      const setOk = () => {
        input.classList.remove("border-red-500", "border-slate-300");
        input.classList.add("border-emerald-500");
        if (msgEl) {
          msgEl.className = "serial-field-msg text-[11px] min-h-[16px] text-emerald-600";
          msgEl.textContent = "Hợp lệ";
        }
      };

      if (!normalized) {
        if (showEmptyError) {
          setErr(`Vui lòng nhập số seri cho chiếc ${idx + 1}/${itemsNeedSerial.length}.`);
        } else {
          input.classList.remove("border-red-500", "border-emerald-500");
          input.classList.add("border-slate-300");
          if (msgEl) {
            msgEl.className = "serial-field-msg text-[11px] min-h-[16px] text-slate-400";
            msgEl.textContent = "";
          }
          allValid = false;
        }
        return;
      }

      if (!isValidSerial(normalized)) {
        setErr("Số seri gồm 6 đến 20 ký tự chữ và số, không dấu, không khoảng trắng.");
        return;
      }

      if (seen.has(normalized)) {
        setErr("Số seri này đã nhập ở chiếc khác trong đơn.");
        return;
      }

      seen.set(normalized, idx);
      setOk();
    });

    return allValid;
  }

  inputs.forEach((input, idx) => {
    input.addEventListener("blur", () => validateAllInputs(false));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        validateAllInputs(false);
        const next = inputs[idx + 1];
        if (next) next.focus();
      }
    });
  });

  if (!saveBtn) return;

  saveBtn.onclick = async () => {
    if (!validateAllInputs(true)) {
      toast.warning("Vui lòng kiểm tra lại các ô số seri.");
      return;
    }

    const assignments = inputs.map((input, idx) => ({
      orderItemId: Number(input.dataset.orderItemId),
      serialNo: normalizeSerial(input.value),
      name: itemsNeedSerial[idx]?.productName || `Sản phẩm ${idx + 1}`,
    }));

    const summary = assignments
      .map((a, i) => `${i + 1}. ${a.name}: ${a.serialNo}`)
      .join("\n");
    const ok = window.confirm(
      `Đối chiếu lại số seri trước khi lưu:\n\n${summary}\n\nNhấn OK để xác nhận lưu.`,
    );
    if (!ok) return;

    saveBtn.disabled = true;
    saveBtn.textContent = "Đang lưu...";

    let successCount = 0;

    try {
      for (const item of assignments) {
        await apiClient.assignSerialManually(item.orderItemId, item.serialNo);
        const target = (order.items || []).find(
          (i) => Number(i.orderItemId) === Number(item.orderItemId),
        );
        if (target) target.serialNo = item.serialNo;
        successCount++;
      }
      order.serialNumber = (order.items || [])
        .map((i) => i.serialNo)
        .filter(Boolean)
        .join(", ");

      toast.success("Gán số seri thành công.");
      modal.close();
      applyOrdersPagination();
      renderOrdersTable();
    } catch (error) {
      console.error("Lỗi gán seri:", error);

      if (successCount > 0) {
        toast.error(
          `Đã gán ${successCount}/${assignments.length} sản phẩm. Hãy kiểm tra lại đơn hàng.`,
        );
        await loadOrders();
      } else {
        toast.error(error.message || "Không thể gán số seri.");
      }

      saveBtn.disabled = false;
      saveBtn.textContent = "Lưu Seri";
    }
  };
}

initStaffOrdersPage();
