/**
 * Script Quản Lý Đơn Hàng (admin/orders.html)
 * Tái tạo 100% diện mạo và class Tailwind từ OrderListView.vue (commit 1a9e3c2)
 * Bổ sung quy trình gán số seri xuất kho tự động sinh bảo hành điện tử (FR-07.5, Wireframe Hình 13)
 */
import { mountAdminLayout } from "../../components/admin/adminLayout.js";
import { apiClient } from "../../services/apiClient.js";
import { formatVND, formatDate } from "../../utils/format.js";
import { esc } from "../../utils/dom.js";
import { openModal } from "../../components/shared/modal.js";
import { toast } from "../../components/shared/toast.js";

let orders = [];
let orderSearchKeyword = '';
let selectedOrderStatus = 'ALL';

export async function initAdminOrdersPage() {
  const allowed = mountAdminLayout("orders");
  if (!allowed) return;

  await loadOrders();
}

async function loadOrders() {
  try {
    const response = await apiClient.getOrders({
      current: 1,
      pageSize: 25,
    });

    // Backend Spring Boot trả về Page<OrderResponseDTO>
    const orderList = Array.isArray(response)
      ? response
      : Array.isArray(response?.content)
        ? response.content
        : Array.isArray(response?.result)
          ? response.result
          : [];

    // Ánh xạ DTO Backend sang cấu trúc Frontend đang sử dụng
    orders = orderList.map((o) => ({
      ...o,

      id: o.orderId ?? o.id,
      orderCode: o.orderCode || "",
      status: String(o.status || "pending").toUpperCase(),

      customerName: o.receiverName || "Khách hàng",
      phone: o.receiverPhone || "",
      address: o.shipAddress || "",

      // Backend trả serialNo theo từng sản phẩm
      serialNumber: (o.items || [])
        .map((item) => item.serialNo)
        .filter(Boolean)
        .join(", "),

      // Backend sử dụng unitPrice thay vì price
      items: (o.items || []).map((item) => ({
        ...item,
        price: Number(item.unitPrice ?? item.price ?? 0),
        trackSerial: item.trackSerial === true,
        serialNo: item.serialNo || "",
      })),
    }));

    renderOrdersTable();
  } catch (error) {
    console.error("Lỗi tải danh sách đơn hàng:", error);
    toast.error(error.message || "Không thể tải danh sách đơn hàng.");
  }
}

function renderOrdersTable() {
  const content = document.getElementById("orders-content");
  if (!content) return;

  const keyword = orderSearchKeyword.trim().toLowerCase();

  const filteredOrders = orders.filter(o => {
    const searchableText = [
      o.orderCode,
      o.customerName,
      o.phone,
      o.address
    ]
      .join(' ')
      .toLowerCase();

    const matchKeyword = searchableText.includes(keyword);

    const matchStatus =
      selectedOrderStatus === 'ALL' ||
      o.status === selectedOrderStatus;

    return matchKeyword && matchStatus;
  });

  const statusCounts = {
    PENDING: orders.filter(o => o.status === 'PENDING').length,
    CONFIRMED: orders.filter(o => o.status === 'CONFIRMED').length,
    SHIPPING: orders.filter(o => o.status === 'SHIPPING').length,
    COMPLETED: orders.filter(o => o.status === 'COMPLETED').length,
    CANCELLED: orders.filter(o => o.status === 'CANCELLED').length
  };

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
          <span>Quản Lý Đơn Hàng & Xuất Kho (${orders.length})</span>
        </h1>
        <p class="text-xs text-slate-500 mt-1">
          Xử lý đơn đặt hàng, bàn giao kỹ thuật viên và gán số seri kích hoạt bảo hành điện tử
        </p>
      </div>
    </div>

    <!-- Hộp hướng dẫn quy trình màu vàng-->
    <div class="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 sm:p-5 text-xs text-amber-900 space-y-1.5 shadow-xs">
      <div class="flex items-center gap-2 font-bold text-amber-950">
        <i data-lucide="alert-triangle" class="w-4 h-4 text-amber-700"></i>
        <span>Quy Trình Xử Lý Đơn Hàng Showroom Pha Hằng:</span>
      </div>
      <p class="leading-relaxed">
        Sau khi xác nhận đơn hàng (CONFIRMED), nhân viên showroom bấm nút <strong>"Gán Số Seri"</strong> để chọn số seri cho từng sản phẩm cần quản lý seri. Hệ thống chỉ cho phép chuyển sang <strong>Đang giao & lắp đặt (SHIPPING)</strong> khi tất cả sản phẩm bắt buộc đã được gán seri.
      </p>
    </div>

    <!-- Thanh tìm kiếm và lọc trạng thái đơn hàng -->
      <div class="bg-white border border-slate-200 rounded-2xl p-4
            flex flex-row items-center gap-3">

        <!-- Ô tìm kiếm -->
        <div class="relative w-full min-w-0">
          <i data-lucide="search"
            class="absolute left-3 top-1/2 -translate-y-1/2
                    w-4 h-4 text-slate-400 pointer-events-none">
          </i>

          <input
            type="text"
            id="order-search-input"
            value="${esc(orderSearchKeyword)}"
            placeholder="Tìm theo mã đơn, tên khách, SĐT..."
            class="block w-full h-11 pl-10 pr-4 bg-slate-50
                  border border-slate-200 rounded-xl text-sm
                  text-slate-800 outline-none
                  focus:bg-white focus:border-red-400
                  focus:ring-2 focus:ring-red-100"
            autocomplete="off"
          />
        </div>

        <!-- Bộ lọc trạng thái -->
        <select
          id="order-status-filter"
          class="w-48 shrink-0 h-11 px-3 bg-white
                border border-slate-200 rounded-xl text-xs
                font-semibold text-slate-700 outline-none
                focus:border-red-400 cursor-pointer"
        >
          <option value="ALL" ${selectedOrderStatus === 'ALL' ? 'selected' : ''}>Tất cả trạng thái</option>
          <option value="PENDING" ${selectedOrderStatus === 'PENDING' ? 'selected' : ''}>Chờ xác nhận</option>
          <option value="CONFIRMED" ${selectedOrderStatus === 'CONFIRMED' ? 'selected' : ''}>Đã xác nhận</option>
          <option value="SHIPPING" ${selectedOrderStatus === 'SHIPPING' ? 'selected' : ''}>Đang giao & lắp</option>
          <option value="COMPLETED" ${selectedOrderStatus === 'COMPLETED' ? 'selected' : ''}>Đã hoàn tất</option>
          <option value="CANCELLED" ${selectedOrderStatus === 'CANCELLED' ? 'selected' : ''}>Đã hủy</option>
        </select>

        <!-- Số lượng đơn -->
        <div class="text-xs text-slate-500 whitespace-nowrap">
          <strong class="text-slate-800">
            ${filteredOrders.length} / ${orders.length}
          </strong>
          đơn hàng
        </div>

      </div>

    <!-- Bảng danh sách đơn hàng -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider text-[11px]">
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
            ${filteredOrders.length === 0 ? `
              <tr>
                <td colspan="8" class="p-10 text-center text-slate-400">
                  <i data-lucide="search-x" class="w-8 h-8 mx-auto mb-2"></i>
                  <p class="font-semibold">Không tìm thấy đơn hàng phù hợp</p>
                  <p class="text-xs mt-1">Thử tìm bằng mã đơn hoặc số điện thoại khác.</p>
                </td>
              </tr>
            ` : ''}
            ${filteredOrders.map(o => {
              const meta = statusMeta[o.status] || statusMeta.PENDING;
              return `
                <tr class="hover:bg-slate-50/60 transition-colors">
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
                              ? o.status === "CONFIRMED"
                                ? `
                                  <button
                                    type="button"
                                    class="btn-assign-serial px-2.5 py-1 rounded-lg bg-red-50 hover:bg-[#DC2626] text-[#DC2626] hover:text-white font-bold text-[11px] cursor-pointer border border-red-200"
                                    data-id="${o.id}"
                                  >
                                    + Gán ${unassignedItems.length} Seri
                                  </button>
                                `
                                : `<span class="text-amber-600 text-[11px]">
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
                    <select
                      class="order-status-select h-8 px-2 rounded-lg border text-xs font-bold cursor-pointer outline-hidden ${meta.color}"
                      data-id="${o.id}"
                    >
                      <option value="PENDING" ${o.status === "PENDING" ? "selected" : ""}>Chờ xác nhận</option>
                      <option value="CONFIRMED" ${o.status === "CONFIRMED" ? "selected" : ""}>Đã xác nhận</option>
                      <option value="SHIPPING" ${o.status === "SHIPPING" ? "selected" : ""}>Đang giao & lắp</option>
                      <option value="COMPLETED" ${o.status === "COMPLETED" ? "selected" : ""}>Đã hoàn tất</option>
                      <option value="CANCELLED" ${o.status === "CANCELLED" ? "selected" : ""}>Đã hủy</option>
                    </select>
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
    </div>
  `;

  bindOrderTableEvents();
  window.lucide?.createIcons();
}

function bindOrderTableEvents() {
  // Tìm kiếm đơn hàng
  const searchInput = document.getElementById('order-search-input');
  const clearSearchBtn = document.getElementById('clear-order-search');

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      orderSearchKeyword = searchInput.value;

      const cursorPosition = searchInput.selectionStart;

      renderOrdersTable();

      const newInput = document.getElementById('order-search-input');

      if (newInput) {
        newInput.focus();
        newInput.setSelectionRange(cursorPosition, cursorPosition);
      }
    });
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      orderSearchKeyword = '';
      renderOrdersTable();

      document.getElementById('order-search-input')?.focus();
    });
  }

  // Lọc đơn hàng theo trạng thái
  const statusFilter = document.getElementById('order-status-filter');

  if (statusFilter) {
    statusFilter.addEventListener('change', () => {
      selectedOrderStatus = statusFilter.value;
      renderOrdersTable();
    });
  }
  // 1. Đổi trạng thái đơn hàng
  document.querySelectorAll(".order-status-select").forEach((sel) => {
    sel.onchange = async () => {
      const id = Number(sel.dataset.id);
      const newStatus = sel.value;

      const order = orders.find((o) => Number(o.id) === id);
      const oldStatus = order?.status || "PENDING";

      try {
        sel.disabled = true;

        await apiClient.updateOrderStatus(id, newStatus);

        toast.success(
          `Đã cập nhật trạng thái đơn hàng ${order?.orderCode || id}`,
        );

        // Lấy lại dữ liệu thật từ Database
        await loadOrders();
      } catch (error) {
        console.error("Lỗi cập nhật trạng thái đơn hàng:", error);

        toast.error(error.message || "Không thể cập nhật trạng thái đơn hàng.");

        // Khôi phục trạng thái cũ khi Backend từ chối
        sel.value = oldStatus;
        sel.disabled = false;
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
      const order = orders.find((o) => o.id === id);
      if (!order) return;

      openModal({
        title: `Chi Tiết Đơn Hàng ${order.orderCode || `DH${order.id}`}`,
        bodyHtml: `
          <div class="space-y-4 text-xs">
            <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 font-medium">
              <p><span class="text-slate-500">Khách hàng:</span> <strong class="text-slate-900">${esc(order.customerName || order.receiverName || "Khách hàng")}</strong></p>
              <p><span class="text-slate-500">Số điện thoại:</span> <strong class="text-slate-900 font-mono">${esc(order.phone || order.receiverPhone || "")}</strong></p>
              <p><span class="text-slate-500">Địa chỉ giao:</span> <strong class="text-slate-900">${esc(order.address || order.shipAddress || "Tại Showroom")}</strong></p>
              <p><span class="text-slate-500">Hình thức thanh toán:</span> <strong class="text-slate-900">${order.paymentMethod}</strong></p>
              <p><span class="text-slate-500">Số seri kích hoạt:</span> <strong class="text-emerald-700 font-mono">${esc(order.serialNumber || "Chưa gán")}</strong></p>
            </div>

            <div class="border border-slate-200 rounded-xl divide-y divide-slate-100 p-2">
              ${(order.items || [])
                .map(
                  (i) => `
                <div class="p-2 flex justify-between items-center">
                  <div>
                    <p class="font-bold text-slate-800">${esc(i.productName)}</p>
                    <p class="text-slate-400 text-[11px]">SL: ${i.quantity}</p>
                  </div>
                  <span class="font-mono font-bold text-slate-900">${formatVND((i.price || 0) * i.quantity)}</span>
                </div>
              `,
                )
                .join("")}
            </div>

            <div class="flex justify-between items-center pt-2 border-t border-slate-200 text-sm">
              <span class="font-bold text-slate-800">Tổng thu tiền:</span>
              <span class="font-black font-mono text-[#DC2626] text-base">${formatVND(order.totalAmount || 0)}</span>
            </div>
          </div>
        `,
        maxWidth: "460px",
      });
    };
  });
}

async function openAssignSerialModal(orderId) {
  const order = orders.find((o) => Number(o.id) === Number(orderId));

  if (!order) {
    toast.error("Không tìm thấy đơn hàng.");
    return;
  }

  if (order.status !== "CONFIRMED") {
    toast.warning("Chỉ được nhập seri cho đơn đã xác nhận.");
    return;
  }

  // Lấy sản phẩm cần nhập seri
  const itemsNeedSerial = (order.items || []).filter(
    (item) => item.trackSerial && !item.serialNo,
  );

  if (itemsNeedSerial.length === 0) {
    toast.warning("Không còn sản phẩm nào cần nhập seri.");
    return;
  }

  // Mở modal nhập seri bằng tay
  const modal = openModal({
    title: `Gán Số Seri - ${esc(order.orderCode || `DH${orderId}`)}`,

    bodyHtml: `
      <div class="space-y-4 text-xs">

        <p class="text-slate-600 leading-relaxed">
          Nhập số seri thực tế của từng sản phẩm.
          Mỗi sản phẩm cần một số seri riêng.
        </p>

        ${itemsNeedSerial
          .map(
            (item, index) => `
          <div class="p-3 border border-slate-200 rounded-xl space-y-2">

            <p class="font-bold text-slate-900">
              ${esc(item.productName || "Sản phẩm")}
            </p>

            <p class="text-slate-500 text-[11px]">
              Mã chi tiết đơn hàng: ${item.orderItemId}
            </p>

            <label class="block font-bold text-slate-700">
              Số seri sản phẩm ${index + 1}
            </label>

            <input
              type="text"
              class="manual-serial-input w-full h-10 px-3 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:ring-2 focus:ring-red-200"
              data-order-item-id="${item.orderItemId}"
              placeholder="Nhập số seri..."
              maxlength="20"
              autocomplete="off"
            />

          </div>
        `,
          )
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

  if (!saveBtn) return;

  saveBtn.onclick = async () => {
    const inputs = [...modal.element.querySelectorAll(".manual-serial-input")];

    const assignments = inputs.map((input) => ({
      orderItemId: Number(input.dataset.orderItemId),
      serialNo: input.value.trim(),
    }));

    // Kiểm tra đủ số ô nhập
    if (assignments.length !== itemsNeedSerial.length) {
      toast.warning("Không tìm thấy đầy đủ ô nhập seri.");
      return;
    }

    // Kiểm tra không để trống
    if (assignments.some((item) => !item.orderItemId || !item.serialNo)) {
      toast.warning("Vui lòng nhập seri cho tất cả sản phẩm.");
      return;
    }

    // Kiểm tra định dạng
    if (
      assignments.some((item) => !/^[a-zA-Z0-9]{6,20}$/.test(item.serialNo))
    ) {
      toast.warning("Seri phải có từ 6 đến 20 ký tự chữ hoặc số.");
      return;
    }

    // Kiểm tra trùng seri trong cùng đơn
    const serialNumbers = assignments.map((item) =>
      item.serialNo.toUpperCase(),
    );

    if (new Set(serialNumbers).size !== serialNumbers.length) {
      toast.warning("Không được nhập trùng số seri.");
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = "Đang lưu...";

    let successCount = 0;

    try {
      for (const item of assignments) {
        await apiClient.assignSerialManually(item.orderItemId, item.serialNo);

        successCount++;
      }

      toast.success("Gán số seri thành công.");

      modal.close();

      await loadOrders();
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

initAdminOrdersPage();
