import { renderHeader } from "../../components/shared/header.js";
import { renderFooter } from "../../components/shared/footer.js";
import { requireCustomer } from "../../guards/roleGuard.js";
import { apiClient } from "../../services/apiClient.js";
import { esc } from "../../utils/dom.js";
import { formatVND } from "../../utils/format.js";

function unwrapList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.content)) return response.content;
  return [];
}

async function loadWallet(content) {
  content.innerHTML =
    '<p class="text-sm text-slate-500">Đang tải ví voucher...</p>';
  try {
    const vouchers = unwrapList(await apiClient.getMyVouchers());
    content.innerHTML = `
      <div class="mx-auto max-w-4xl space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-2xl font-bold text-slate-900">Ví voucher của tôi</h1>
            <p class="mt-1 text-sm text-slate-600">Các voucher chưa sử dụng trong tài khoản.</p>
          </div>
          <a href="/customer/voucher-hunt.html" class="rounded-lg bg-blue-800 px-4 py-2 text-sm font-bold text-white" target="_self" rel="noopener noreferrer">Săn thêm voucher</a>
        </div>
        ${
          vouchers.length
            ? vouchers
                .map(
                  (voucher) => `
          <article class="rounded-xl border border-slate-200 bg-white p-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="font-bold text-slate-900">${esc(voucher.name || voucher.code)}</h2>
                <p class="mt-1 text-sm text-slate-600">${esc(voucher.description || "")}</p>
                <p class="mt-2 text-xs text-slate-500">Mã: <strong class="font-mono">${esc(voucher.code)}</strong> · Đơn tối thiểu: ${formatVND(voucher.minOrderAmount || 0)}</p>
                <p class="mt-1 text-xs text-slate-500">Hạn dùng: ${voucher.endDate ? new Date(voucher.endDate).toLocaleDateString("vi-VN") : "Không giới hạn"}</p>
              </div>
              <span class="rounded-lg bg-red-50 px-3 py-2 font-bold text-red-700">${voucher.discountType === "PERCENT" ? `${esc(voucher.discountValue)}%` : formatVND(voucher.discountValue || 0)}</span>
            </div>
          </article>
        `,
                )
                .join("")
            : '<p class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Ví voucher chưa có mã chưa sử dụng.</p>'
        }
      </div>
    `;
  } catch (error) {
    content.innerHTML = `
      <section class="mx-auto max-w-3xl rounded-xl border border-red-200 bg-white p-8 text-center" role="alert">
        <h1 class="text-2xl font-bold text-slate-900">Ví voucher của tôi</h1>
        <p class="mt-4 text-sm text-red-700">Không thể tải ví voucher từ Backend: ${esc(error?.message || "Vui lòng thử lại.")}</p>
        <button id="voucher-wallet-retry" type="button" class="mt-5 rounded-lg border border-slate-300 px-4 py-2 font-semibold">Thử lại</button>
      </section>
    `;
    content
      .querySelector("#voucher-wallet-retry")
      ?.addEventListener("click", () => loadWallet(content));
  }
}

if (requireCustomer()) {
  renderHeader();
  renderFooter();

  const content = document.getElementById("voucher-content");
  if (content) loadWallet(content);
}
