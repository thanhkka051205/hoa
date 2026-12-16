import { authStore } from "../../stores/authStore.js";
import { apiClient } from "../../services/apiClient.js";
import { requireStaff } from "../../guards/roleGuard.js";

const sidebar = document.getElementById("staff-sidebar");
const topbar = document.getElementById("staff-topbar");
const content = document.getElementById("dashboard-content");

const menus = [
  {
    name: "Tổng quan",
    icon: "layout-dashboard",
    url: "/staff/index.html",
  },
  { name: "Bán hàng", icon: "shopping-cart", url: "/staff/sales.html" },
  { name: "Đơn hàng", icon: "package", url: "/staff/orders.html" },
  { name: "Sản phẩm", icon: "box", url: "/staff/products.html" },
  { name: "Khách hàng", icon: "users", url: "/staff/customers.html" },
  {
    name: "Chấm công",
    icon: "calendar-check",
    url: "/staff/attendance.html",
  },
  {
    name: "Lương & KPI",
    icon: "chart-no-axes-combined",
    url: "/staff/kpi.html",
  },
  { name: "Tài khoản", icon: "user-round", url: "/staff/profile.html" },
];

const formatMoney = (value) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value || 0);

const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

function refreshIcons() {
  window.lucide?.createIcons();
}

// SIDEBAR NHÂN VIÊN
function renderSidebar() {
  sidebar.className = `
    hidden md:flex fixed md:sticky top-0 left-0 z-40
    w-64 h-screen bg-white border-r border-slate-200
    flex-col shrink-0
  `;

  sidebar.innerHTML = `
    <div class="p-6 border-b border-slate-100">
      <div class="text-xl font-black text-red-600">
        ĐIỆN MÁY PHA HẰNG
      </div>
      <p class="text-xs text-slate-500 mt-1">
        CỔNG THÔNG TIN NHÂN VIÊN
      </p>
    </div>

    <nav class="flex-1 overflow-y-auto p-3 space-y-1">
      ${menus
        .map(
          (menu, index) => `
        <a href="${menu.url}"
           class="flex items-center gap-3 px-4 py-3 rounded-xl
           text-sm font-semibold transition
           ${
             index === 0
               ? "bg-red-50 text-red-600"
               : "text-slate-600 hover:bg-slate-100"
           }">
          <i data-lucide="${menu.icon}" class="w-5 h-5"></i>
          ${menu.name}
        </a>
      `,
        )
        .join("")}
    </nav>

    <div class="p-4 border-t border-slate-100">
      <button id="logout-btn"
        class="flex items-center gap-3 w-full px-4 py-3
        text-red-600 hover:bg-red-50 rounded-xl font-semibold">
        <i data-lucide="log-out" class="w-5 h-5"></i>
        Đăng xuất
      </button>
    </div>
  `;

  document.getElementById("logout-btn").addEventListener("click", logout);
}

// TOPBAR
function renderTopbar(staffMember = {}) {
  topbar.className = `
    sticky top-0 z-30 bg-white border-b border-slate-200
    px-4 md:px-6 py-4 flex items-center justify-between gap-3
  `;

  topbar.innerHTML = `
    <div class="flex items-center gap-3">
      <button id="menu-toggle" class="md:hidden p-2 rounded-lg">
        <i data-lucide="menu"></i>
      </button>

      <div>
        <h1 class="text-lg font-bold">Tổng quan nhân viên</h1>
        <p class="text-xs text-slate-500">
          ${new Date().toLocaleDateString("vi-VN", {
            weekday: "long",
            day: "numeric",
            month: "numeric",
            year: "numeric",
          })}
        </p>
      </div>
    </div>

    <div class="flex items-center gap-3">
      <a href="/staff/profile.html"
         class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-full bg-red-100
                    text-red-600 flex items-center justify-center">
          <i data-lucide="user-round" class="w-5 h-5"></i>
        </div>

        <div class="hidden sm:block">
          <p class="text-sm font-bold">
            ${escapeHTML(staffMember.name || "Nhân viên")}
          </p>
          <p class="text-xs text-slate-500">
            ${escapeHTML(staffMember.position || "Nhân viên bán hàng")}
          </p>
        </div>
      </a>
    </div>
  `;

  document.getElementById("menu-toggle").addEventListener("click", () => {
    sidebar.classList.toggle("hidden");
    sidebar.classList.toggle("flex");
  });
}

// THẺ THỐNG KÊ
function statCard(title, value, icon, color) {
  return `
    <div class="bg-white rounded-2xl border border-slate-200
                p-5 shadow-sm hover:shadow-md transition">
      <div class="flex justify-between items-center">
        <span class="text-sm font-semibold text-slate-500">
          ${title}
        </span>
        <div class="p-3 rounded-xl ${color}">
          <i data-lucide="${icon}" class="w-5 h-5"></i>
        </div>
      </div>
      <h3 class="text-2xl font-black mt-4">
        ${escapeHTML(value)}
      </h3>
    </div>
  `;
}

// TRẠNG THÁI ĐƠN HÀNG
function orderStatus(status) {
  const statuses = {
    completed: ["Hoàn thành", "bg-green-100 text-green-700"],
    pending: ["Chờ xử lý", "bg-yellow-100 text-yellow-700"],
    shipping: ["Đang giao", "bg-blue-100 text-blue-700"],
    cancelled: ["Đã hủy", "bg-red-100 text-red-700"],
  };

  const [label, color] = statuses[status] || [
    "Chưa xác định",
    "bg-slate-100 text-slate-600",
  ];

  return `
    <span class="px-3 py-1 rounded-full text-xs font-bold ${color}">
      ${label}
    </span>
  `;
}

// DASHBOARD
function renderDashboard(data = {}) {
  const staffMember = data.employee || {};
  const stats = data.stats || {};
  const orders = Array.isArray(data.orders) ? data.orders : [];

  const target = Number(stats.target || 0);
  const revenue = Number(stats.revenue || 0);
  const progress =
    target > 0 ? Math.max(0, Math.round((revenue / target) * 100)) : 0;

  content.innerHTML = `
    <!-- Lời chào -->
    <section class="bg-gradient-to-r from-red-700 to-red-500
                    rounded-2xl p-6 md:p-8 text-white">
      <p class="text-sm text-red-100">CHÀO MỪNG TRỞ LẠI</p>

      <h2 class="text-2xl md:text-3xl font-black mt-2">
        Xin chào, ${escapeHTML(staffMember.name || "nhân viên")}!
      </h2>

      <p class="mt-2 text-red-100 text-sm">
        Chúc bạn một ngày làm việc hiệu quả cùng Điện Máy Pha Hằng.
      </p>

      <a href="/staff/sales.html"
         class="inline-flex items-center gap-2 mt-5 bg-white
                text-red-600 px-5 py-3 rounded-xl font-bold">
        <i data-lucide="plus-circle" class="w-5 h-5"></i>
        Tạo đơn hàng mới
      </a>
    </section>

    <!-- Thống kê cá nhân -->
    <section class="grid grid-cols-1 sm:grid-cols-2
                    xl:grid-cols-4 gap-4">
      ${statCard(
        "Doanh số cá nhân",
        formatMoney(stats.revenue),
        "wallet",
        "bg-green-100 text-green-600",
      )}

      ${statCard(
        "Đơn hàng hôm nay",
        stats.ordersToday || 0,
        "shopping-cart",
        "bg-blue-100 text-blue-600",
      )}

      ${statCard(
        "Hoa hồng cá nhân",
        formatMoney(stats.commission),
        "banknote",
        "bg-amber-100 text-amber-600",
      )}

      ${statCard(
        "Đơn chờ xử lý",
        stats.pendingOrders || 0,
        "clipboard-list",
        "bg-red-100 text-red-600",
      )}
    </section>

    <!-- KPI cá nhân -->
    <section class="bg-white border border-slate-200
                    rounded-2xl p-6 shadow-sm">
      <div class="flex justify-between items-center">
        <h3 class="font-bold text-lg">Tiến độ KPI tháng</h3>
        <span class="text-red-600 font-black">${progress}%</span>
      </div>

      <div class="h-3 bg-slate-100 rounded-full mt-5 overflow-hidden">
        <div class="h-full bg-red-600 rounded-full"
             style="width:${Math.min(progress, 100)}%">
        </div>
      </div>

      <div class="flex flex-wrap justify-between gap-2
                  mt-3 text-sm text-slate-500">
        <span>Đạt được: ${formatMoney(revenue)}</span>
        <span>Mục tiêu: ${formatMoney(target)}</span>
      </div>
    </section>

    <!-- Chức năng nhanh -->
    <section>
      <h3 class="text-lg font-bold mb-4">Chức năng nhanh</h3>

      <div class="grid grid-cols-2 sm:grid-cols-3
                  xl:grid-cols-6 gap-4">
        ${menus
          .slice(1, 7)
          .map(
            (menu) => `
          <a href="${menu.url}"
             class="bg-white rounded-2xl border border-slate-200
                    p-5 flex flex-col items-center gap-3
                    hover:border-red-500 hover:text-red-600
                    hover:shadow-md transition">
            <div class="p-3 rounded-xl bg-red-50 text-red-600">
              <i data-lucide="${menu.icon}" class="w-6 h-6"></i>
            </div>
            <span class="text-sm font-bold">${menu.name}</span>
          </a>
        `,
          )
          .join("")}
      </div>
    </section>

    <!-- Đơn hàng gần đây -->
    <section class="bg-white rounded-2xl border
                    border-slate-200 shadow-sm overflow-hidden">
      <div class="p-5 flex justify-between items-center">
        <h3 class="text-lg font-bold">Đơn hàng của tôi</h3>

        <a href="/staff/orders.html"
           class="text-sm font-bold text-red-600">
          Xem tất cả
        </a>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left whitespace-nowrap">
          <thead class="bg-slate-50 text-slate-500">
            <tr>
              <th class="p-4">Mã đơn</th>
              <th class="p-4">Khách hàng</th>
              <th class="p-4">Tổng tiền</th>
              <th class="p-4">Trạng thái</th>
            </tr>
          </thead>

          <tbody>
            ${
              orders.length
                ? orders
                    .map(
                      (order) => `
              <tr class="border-t border-slate-100 hover:bg-slate-50">
                <td class="p-4 font-bold">
                  ${escapeHTML(order.code)}
                </td>
                <td class="p-4">
                  ${escapeHTML(order.customer)}
                </td>
                <td class="p-4 font-bold text-red-600">
                  ${formatMoney(order.total)}
                </td>
                <td class="p-4">
                  ${orderStatus(order.status)}
                </td>
              </tr>
            `,
                    )
                    .join("")
                : `
              <tr>
                <td colspan="4" class="p-12 text-center text-slate-400">
                  <i data-lucide="inbox"
                     class="w-10 h-10 mx-auto mb-3"></i>
                  Chưa có đơn hàng
                </td>
              </tr>
            `
            }
          </tbody>
        </table>
      </div>
    </section>

    <footer class="text-center text-xs text-slate-400 py-4">
      © ${new Date().getFullYear()} Điện Máy Pha Hằng
      · Hệ thống quản lý nhân viên
    </footer>
  `;

  refreshIcons();
}

// ĐĂNG XUẤT
async function logout() {
  if (!confirm("Bạn có muốn đăng xuất không?")) return;
  authStore.logout();
  window.location.replace("/login.html");
}

// TẢI DỮ LIỆU TỪ BACKEND
async function initDashboard() {
  if (!requireStaff()) return;

  renderSidebar();
  renderTopbar();
  refreshIcons();

  try {
    const response = await apiClient.get("/employee/dashboard");
    const data = response?.data || response;

    renderTopbar(data.employee);
    renderDashboard(data);
  } catch (error) {
    if (error?.status === 401) {
      authStore.logout();
      window.location.replace("/login.html");
      return;
    }

    if (error?.status === 403) {
      error.message = "Bạn không có quyền truy cập.";
    }

    content.innerHTML = `
      <div class="bg-white rounded-2xl border border-red-200
                  p-8 text-center">
        <i data-lucide="alert-circle"
           class="w-10 h-10 text-red-600 mx-auto mb-3"></i>

        <h3 class="font-bold text-red-600">
          Không thể tải Dashboard
        </h3>

        <p class="text-sm text-slate-500 mt-2">
          ${escapeHTML(error.message)}
        </p>

        <button id="retry-btn"
                class="mt-4 px-5 py-3 rounded-xl
                       bg-red-600 text-white font-bold">
          Thử lại
        </button>
      </div>
    `;

    document
      .getElementById("retry-btn")
      .addEventListener("click", initDashboard);

    refreshIcons();
  }
}

initDashboard();
