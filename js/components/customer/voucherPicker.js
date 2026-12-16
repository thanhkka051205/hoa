import { openModal } from '../shared/modal.js';
import { toast } from '../shared/toast.js';
import { apiClient } from '../../services/apiClient.js';
import { esc } from '../../utils/dom.js';
import { formatVND } from '../../utils/format.js';

function unwrapList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.content)) return response.content;
  return [];
}

export async function applyVoucherCode(code, subtotal) {
  const response = await apiClient.applyCoupon(code, subtotal);
  const data = response?.data && typeof response.data === 'object'
    ? response.data
    : response?.result && typeof response.result === 'object'
      ? response.result
      : response;
  const amount = Number(data?.discountAmount ?? data?.discount);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(data?.message || 'Mã voucher không hợp lệ.');
  }
  return {
    code: String(data?.code || code).trim().toUpperCase(),
    discountAmount: Math.min(Number(subtotal) || 0, amount),
  };
}

function renderVoucherList(vouchers) {
  if (vouchers.length === 0) {
    return '<p class="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">Ví voucher chưa có mã chưa sử dụng.</p>';
  }

  return `<div class="space-y-3">${vouchers.map((voucher) => {
    const disabled = !voucher.eligible;
    const expiry = voucher.endDate
      ? new Date(voucher.endDate).toLocaleDateString('vi-VN')
      : 'Không giới hạn';
    const discount = voucher.discountAmount == null
      ? voucher.discountType === 'PERCENT'
        ? `${voucher.discountValue}%`
        : formatVND(voucher.discountValue)
      : formatVND(voucher.discountAmount);
    return `
      <article class="rounded-xl border p-4 ${disabled ? 'border-slate-200 bg-slate-100 text-slate-500' : 'border-blue-200 bg-white'}">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <h4 class="font-bold ${disabled ? 'text-slate-500' : 'text-slate-900'}">${esc(voucher.name || voucher.code)}</h4>
            <p class="mt-1">${esc(voucher.description || '')}</p>
            <p class="mt-2 text-xs">Mã: <strong class="font-mono">${esc(voucher.code)}</strong> · Đơn tối thiểu: ${formatVND(voucher.minOrderAmount || 0)}</p>
            <p class="mt-1 text-xs">Hạn dùng: ${expiry}</p>
            ${disabled ? `<p class="mt-2 text-xs font-semibold text-slate-600">${esc(voucher.ineligibleReason || 'Voucher chưa đủ điều kiện.')}</p>` : ''}
          </div>
          <div class="flex shrink-0 flex-col items-end gap-2">
            <strong class="text-base ${disabled ? 'text-slate-500' : 'text-red-600'}">${esc(discount)}</strong>
            ${disabled
              ? '<button type="button" disabled class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-400">Chưa đủ điều kiện</button>'
              : `<button type="button" data-voucher-code="${esc(voucher.code)}" class="rounded-lg bg-blue-800 px-3 py-2 text-xs font-bold text-white hover:bg-blue-900">Áp dụng</button>`}
          </div>
        </div>
      </article>
    `;
  }).join('')}</div>`;
}

export function openVoucherPicker({ subtotal, onChoose }) {
  const modal = openModal({
    title: 'Chọn voucher',
    maxWidth: '680px',
    bodyHtml: `
      <div class="space-y-4">
        <p id="voucher-picker-status" role="status">Đang tải ví voucher...</p>
        <div id="voucher-picker-list"></div>
        <a href="/customer/voucher-hunt.html" target="_blank" rel="noopener noreferrer"
          class="inline-flex font-bold text-blue-800 hover:underline">Săn thêm voucher</a>
      </div>
    `,
  });

  const list = modal.element.querySelector('#voucher-picker-list');
  apiClient.getMyVouchers(subtotal).then((response) => {
    const vouchers = unwrapList(response);
    modal.element.querySelector('#voucher-picker-status')?.remove();
    list.innerHTML = renderVoucherList(vouchers);
    list.querySelectorAll('[data-voucher-code]').forEach((button) => {
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          await onChoose(button.dataset.voucherCode);
          modal.close();
        } catch (error) {
          button.disabled = false;
          toast.error(error?.message || 'Không thể áp dụng voucher.');
        }
      });
    });
  }).catch((error) => {
    const status = modal.element.querySelector('#voucher-picker-status');
    if (status) {
      status.textContent = `Không thể tải ví voucher: ${error?.message || 'Vui lòng thử lại.'}`;
      status.className = 'text-red-700';
    }
  });

  return modal;
}
