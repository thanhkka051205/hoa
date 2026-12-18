import { renderHeader } from "../../components/shared/header.js";
import { renderFooter } from "../../components/shared/footer.js";
import { requireCustomer } from "../../guards/roleGuard.js";
import { apiClient } from "../../services/apiClient.js";
import { esc } from "../../utils/dom.js";
import { formatVND } from "../../utils/format.js";
import { toast } from "../../components/shared/toast.js";

function unwrapList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.content)) return response.content;
  return [];
}

async function loadVouchers(content) {
  content.innerHTML =
    '<p class="text-sm text-slate-500">Đang tải voucher...</p>';
  try {
    const vouchers = unwrapList(await apiClient.getHuntableVouchers());
    content.innerHTML = `
      <div class="mx-auto max-w-4xl space-y-5">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Lấy Voucher Miễn Phí</h1>
          <p class="mt-1 text-sm text-slate-600">Lưu voucher vào ví để sử dụng khi đặt hàng.</p>
        </div>
        ${
          vouchers.length
            ? vouchers
                .map(
                  (voucher) => `
          <article class="rounded-xl border border-slate-200 bg-white p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="font-bold text-slate-900">${esc(voucher.name || voucher.code)}</h2>
                <p class="mt-1 text-sm text-slate-600">${esc(voucher.description || "")}</p>
                <p class="mt-2 text-xs text-slate-500">Mã: <strong class="font-mono">${esc(voucher.code)}</strong> · Đơn tối thiểu: ${formatVND(voucher.minOrderAmount || 0)}</p>
                <p class="mt-1 text-xs text-slate-500">Hạn dùng: ${voucher.endDate ? new Date(voucher.endDate).toLocaleDateString("vi-VN") : "Không giới hạn"}</p>
              </div>
              <button type="button" data-claim-code="${esc(voucher.code)}" ${voucher.claimed || !voucher.eligible ? "disabled" : ""}
                class="rounded-lg px-4 py-2 text-sm font-bold ${voucher.claimed || !voucher.eligible ? "bg-slate-100 text-slate-400" : "bg-blue-800 text-white hover:bg-blue-900"}">
                ${voucher.claimed ? "Đã có trong ví" : !voucher.eligible ? esc(voucher.ineligibleReason || "Không khả dụng") : "Lưu vào ví"}
              </button>
            </div>
          </article>
        `,
                )
                .join("")
            : '<p class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Hiện chưa có voucher khả dụng.</p>'
        }
      </div>
    `;
    content.querySelectorAll("[data-claim-code]").forEach((button) => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          await apiClient.claimMyVoucher(button.dataset.claimCode);
          toast.success("Đã lưu voucher vào ví của bạn.");
          await loadVouchers(content);
        } catch (error) {
          toast.error(error?.message || "Không thể lưu voucher.");
          button.disabled = false;
        }
      });
    });
  } catch (error) {
    content.innerHTML = `
      <section class="mx-auto max-w-3xl rounded-xl border border-red-200 bg-white p-8 text-center" role="alert">
        <h1 class="text-2xl font-bold text-slate-900">Lấy Voucher Miễn Phí</h1>
        <p class="mt-4 text-sm text-red-700">Không thể tải voucher từ Backend: ${esc(error?.message || "Vui lòng thử lại.")}</p>
        <button id="voucher-hunt-retry" type="button" class="mt-5 rounded-lg border border-slate-300 px-4 py-2 font-semibold">Thử lại</button>
      </section>
    `;
    content
      .querySelector("#voucher-hunt-retry")
      ?.addEventListener("click", () => loadVouchers(content));
  }
}

if (requireCustomer()) {
  renderHeader();
  renderFooter();
  const content = document.getElementById("voucher-hunt-content");
  if (content) loadVouchers(content);
}
