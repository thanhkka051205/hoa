/**
 * Script trang Đặt Hàng Thành Công (order-success.html)
 * Tái tạo 100% diện mạo và class Tailwind từ OrderSuccessView.vue (commit 1a9e3c2)
 */
import { mountHeader } from '../../components/shared/header.js';
import { mountFooter } from '../../components/shared/footer.js';
import { formatVND, formatDate } from '../../utils/format.js';
import { esc, getQueryParam } from '../../utils/dom.js';
import { apiClient } from '../../services/apiClient.js';

export async function initOrderSuccessPage() {
  mountHeader();
  mountFooter();

  const container = document.getElementById('order-success-container');
  if (!container) return;

  const orderId = getQueryParam('orderId');
  let orderData = null;

  try {
    const raw = sessionStorage.getItem('last_created_order');
    if (raw) orderData = JSON.parse(raw);
  } catch (error) {
    console.error('Không thể đọc thông tin đơn hàng vừa tạo:', error);
  }

  // Lấy mã đơn hàng do Backend tạo
  const orderId = Number(getQueryParam('orderId'));
  if ((!orderData?.orderCode && !orderData?.order_code) && Number.isInteger(orderId) && orderId > 0) {
    try {
      orderData = await apiClient.getOrderById(orderId);
    } catch (error) {
      console.error('Không thể tải lại đơn hàng vừa tạo:', error);
    }
  }
  const orderCode = orderData?.orderCode || orderData?.order_code || null;
  const paymentMethod = String(orderData?.paymentMethod || '').toUpperCase();
  const bankTransfer = paymentMethod === 'VIETQR' || paymentMethod === 'BANK_TRANSFER';
  const transferContent = `DIENMAY ${orderCode || orderId}`;

  if (!orderCode) {
    console.error('Backend chưa trả về orderCode:', orderData);
  }

  container.innerHTML = `
    <div class="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs text-center space-y-6">
      <div class="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
        <i data-lucide="check-circle-2" class="w-10 h-10"></i>
      </div>

      <div class="space-y-2">
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Đặt Hàng Thành Công!
        </h1>
        <p class="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          Cảm ơn quý khách đã tin tưởng mua sắm thiết bị tại <strong>Điện Máy Pha Hằng</strong>. Kỹ thuật viên showroom sẽ liên hệ trong 15 phút để xác nhận lịch giao và lắp đặt tận nhà.
        </p>
      </div>

      <!-- Khung tóm tắt đơn -->
      <div class="bg-slate-50 rounded-2xl border border-slate-200 p-4 text-xs space-y-2.5 text-left font-medium">
        <div class="flex justify-between items-center pb-2 border-b border-slate-200">
          <span class="text-slate-500">Mã đơn hàng:</span>
          <span class="font-bold font-mono text-[#DC2626] text-sm">
            ${orderCode ? esc(orderCode) : 'Chưa nhận được mã đơn hàng'}
          </span>
        </div>
        <div class="flex justify-between items-center">
          <span class="text-slate-500">Người nhận:</span>
          <span class="font-bold text-slate-900">${esc(orderData?.receiverName || orderData?.customerName || 'Chưa có dữ liệu')}</span>
        </div>
        <div class="flex justify-between items-center">
          <span class="text-slate-500">Số điện thoại:</span>
          <span class="font-bold font-mono text-slate-900">${esc(orderData?.receiverPhone || orderData?.phone || 'Chưa có dữ liệu')}</span>
        </div>
        <div class="flex justify-between items-center">
          <span class="text-slate-500">Địa chỉ giao:</span>
          <span class="font-bold text-slate-900 text-right truncate max-w-xs">${esc(orderData?.shipAddress || orderData?.address || 'Chưa có dữ liệu')}</span>
        </div>
        <div class="flex justify-between items-center">
          <span class="text-slate-500">Phương thức:</span>
          <span class="font-bold text-slate-900">${bankTransfer ? 'Chuyển khoản ngân hàng' : 'Thanh toán khi nhận hàng (COD)'}</span>
        </div>
        <div class="flex justify-between items-center pt-2 border-t border-slate-200 text-sm">
          <span class="font-bold text-slate-900">Tổng thanh toán:</span>
          <span class="font-black font-mono text-[#DC2626]">${formatVND(orderData?.totalAmount || 0)}</span>
        </div>
      </div>

      ${bankTransfer ? `
        <section class="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left">
          <h2 class="font-bold text-amber-950">Thông tin chuyển khoản</h2>
          <div class="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
            <img src="https://img.vietqr.io/image/MB-0988123456-compact2.png?amount=${encodeURIComponent(Number(orderData?.totalAmount) || 0)}&addInfo=${encodeURIComponent(transferContent)}&accountName=DIEN%20MAY%20PHA%20HANG"
              alt="Mã QR chuyển khoản" class="h-36 w-36 rounded-lg border border-amber-200 bg-white object-contain p-1">
            <dl class="space-y-2 text-sm text-slate-700">
              <div><dt class="inline">Ngân hàng:</dt> <dd class="inline font-bold">MB Bank</dd></div>
              <div><dt class="inline">Số tài khoản:</dt> <dd class="inline font-mono font-bold text-red-700">0988 123 456</dd></div>
              <div><dt class="inline">Chủ tài khoản:</dt> <dd class="inline font-bold">CỬA HÀNG ĐIỆN MÁY PHA HẰNG</dd></div>
              <div><dt class="inline">Số tiền:</dt> <dd class="inline font-mono font-bold text-red-700">${formatVND(orderData?.totalAmount || 0)}</dd></div>
              <div><dt class="inline">Nội dung chuyển khoản:</dt> <dd class="inline font-mono font-bold">${esc(transferContent)}</dd></div>
            </dl>
          </div>
        </section>
      ` : ''}

      <!-- Nút hành động -->
      <div class="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <a
          href="/customer/my-orders.html"
          class="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-2"
        >
          <i data-lucide="package-check" class="w-4 h-4"></i>
          <span>Xem Lịch Sử Đơn Hàng</span>
        </a>

        <a
          href="/index.html"
          class="w-full sm:w-auto px-6 py-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs transition-colors flex items-center justify-center gap-2"
        >
          <i data-lucide="arrow-left" class="w-4 h-4"></i>
          <span>Tiếp Tục Mua Sắm</span>
        </a>
      </div>
    </div>
  `;

  window.lucide?.createIcons();
}

initOrderSuccessPage();
