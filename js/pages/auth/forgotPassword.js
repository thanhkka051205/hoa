import { renderHeader } from "../../components/shared/header.js?v=11";
import { renderFooter } from "../../components/shared/footer.js?v=11";
import { showToast } from "../../components/shared/toast.js?v=11";
import { apiClient } from "../../services/apiClient.js?v=11";

renderHeader();
renderFooter();

const EYE_OPEN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>`;

function passwordFieldHtml({ id, name, label, placeholder }) {
  return `
    <div style="margin-bottom:14px;">
      <label for="${id}" style="display:block;font-size:13px;font-weight:700;color:#0f172a;margin-bottom:6px;">
        ${label} <span style="color:#dc2626;">*</span>
      </label>
      <div style="position:relative;">
        <input
          type="password"
          id="${id}"
          name="${name}"
          placeholder="${placeholder}"
          style="width:100%;height:42px;padding:0 42px 0 14px;border-radius:11px;border:1px solid #cbd5e1;font-size:14px;color:#0f172a;outline:none;box-sizing:border-box;"
        />
        <button
          type="button"
          data-toggle-pwd="${id}"
          aria-label="Hiện hoặc ẩn mật khẩu"
          style="position:absolute;right:8px;top:50%;transform:translateY(-50%);width:32px;height:32px;border:none;background:transparent;color:#64748b;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;"
        >
          ${EYE_OPEN_SVG}
        </button>
      </div>
      <div id="err-${id}" style="display:none;font-size:12px;font-weight:600;color:#dc2626;margin-top:5px;"></div>
    </div>
  `;
}

function renderForgotPasswordPage() {
  const container =
    document.getElementById("app-forgot-password") ||
    document.querySelector("main") ||
    document.body;

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;padding:48px 20px;">
      <div style="width:100%;max-width:440px;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;padding:32px 28px;box-shadow:0 12px 32px rgba(15,23,42,0.06);">
        <div style="text-align:center;margin-bottom:22px;">
          <a href="./index.html" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;margin-bottom:12px;">
            <div style="width:42px;height:42px;border-radius:12px;background:linear-gradient(135deg,#ef4444 0%,#b91c1c 100%);color:#ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(220,38,38,0.25);">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect width="20" height="15" x="2" y="7" rx="2.5" ry="2.5"/>
                <polyline points="17 2 12 7 7 2"/>
                <line x1="8" y1="12" x2="16" y2="12"/>
              </svg>
            </div>
            <span style="font-weight:800;font-size:18px;letter-spacing:-0.02em;color:#0f172a;">
              ĐIỆN MÁY <span style="color:#dc2626;">PHA HẰNG</span>
            </span>
          </a>
          <h1 style="font-size:21px;font-weight:800;color:#0f172a;margin:0 0 4px;">Quên mật khẩu</h1>
          <p style="font-size:13px;color:#64748b;margin:0;">Nhập email, mật khẩu hiện tại và mật khẩu mới</p>
        </div>

        <form id="ph-forgot-password-form" novalidate>
          <div style="margin-bottom:14px;">
            <label for="fp-email" style="display:block;font-size:13px;font-weight:700;color:#0f172a;margin-bottom:6px;">
              Email <span style="color:#dc2626;">*</span>
            </label>
            <input
              type="email"
              id="fp-email"
              name="email"
              placeholder="Nhập email"
              style="width:100%;height:42px;padding:0 14px;border-radius:11px;border:1px solid #cbd5e1;font-size:14px;color:#0f172a;outline:none;box-sizing:border-box;"
            />
            <div id="err-fp-email" style="display:none;font-size:12px;font-weight:600;color:#dc2626;margin-top:5px;"></div>
          </div>

          ${passwordFieldHtml({
            id: "fp-currentPassword",
            name: "currentPassword",
            label: "Mật khẩu hiện tại",
            placeholder: "Nhập mật khẩu hiện tại",
          })}

          ${passwordFieldHtml({
            id: "fp-newPassword",
            name: "newPassword",
            label: "Mật khẩu mới",
            placeholder: "Tối thiểu 8 ký tự...",
          })}

          ${passwordFieldHtml({
            id: "fp-confirmPassword",
            name: "confirmPassword",
            label: "Xác nhận mật khẩu mới",
            placeholder: "Nhập lại mật khẩu mới",
          })}

          <div id="err-fp-form" style="display:none;font-size:12px;font-weight:600;color:#dc2626;margin-bottom:12px;padding:9px 12px;border-radius:10px;background:#fef2f2;border:1px solid #f87171;"></div>

          <button
            type="submit"
            id="fp-submit-btn"
            style="width:100%;height:44px;border-radius:12px;border:none;background:#dc2626;color:#ffffff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(220,38,38,0.22);"
          >
            Đổi mật khẩu
          </button>
        </form>

        <div style="text-align:center;margin-top:18px;">
          <a href="./login.html" style="font-size:13px;font-weight:700;color:#dc2626;text-decoration:none;">
            ← Quay lại đăng nhập
          </a>
        </div>
      </div>
    </div>
  `;

  bindEvents();
}

function setError(id, msg) {
  const errEl = document.getElementById(`err-${id}`);
  const inputEl = document.getElementById(id);
  if (errEl) {
    errEl.textContent = msg || "";
    errEl.style.display = msg ? "block" : "none";
  }
  if (inputEl) {
    inputEl.style.borderColor = msg ? "#dc2626" : "#cbd5e1";
  }
}

function setFormError(msg) {
  const el = document.getElementById("err-fp-form");
  if (!el) return;
  el.textContent = msg || "";
  el.style.display = msg ? "block" : "none";
}

function bindEvents() {
  document.querySelectorAll("[data-toggle-pwd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.togglePwd;
      const input = document.getElementById(targetId);
      if (!input) return;
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.innerHTML = isHidden ? EYE_OFF_SVG : EYE_OPEN_SVG;
    });
  });

  [
    "fp-email",
    "fp-currentPassword",
    "fp-newPassword",
    "fp-confirmPassword",
  ].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      setError(id, "");
      setFormError("");
    });
  });

  const form = document.getElementById("ph-forgot-password-form");
  const submitBtn = document.getElementById("fp-submit-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError("");

    const email = document.getElementById("fp-email")?.value?.trim() || "";
    const currentPassword =
      document.getElementById("fp-currentPassword")?.value || "";
    const newPassword = document.getElementById("fp-newPassword")?.value || "";
    const confirmPassword =
      document.getElementById("fp-confirmPassword")?.value || "";

    let valid = true;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const strongPwdRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    if (!email) {
      setError("fp-email", "Vui lòng nhập email.");
      valid = false;
    } else if (!emailRegex.test(email)) {
      setError("fp-email", "Email không đúng định dạng.");
      valid = false;
    }

    if (!currentPassword) {
      setError("fp-currentPassword", "Vui lòng nhập mật khẩu hiện tại.");
      valid = false;
    }

    if (!newPassword) {
      setError("fp-newPassword", "Mật khẩu mới không được để trống.");
      valid = false;
    } else if (!strongPwdRegex.test(newPassword)) {
      setError(
        "fp-newPassword",
        "Mật khẩu mới tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
      );
      valid = false;
    }

    if (!confirmPassword) {
      setError("fp-confirmPassword", "Xác nhận mật khẩu không được để trống.");
      valid = false;
    } else if (newPassword && confirmPassword !== newPassword) {
      setError("fp-confirmPassword", "Mật khẩu không khớp");
      valid = false;
    }

    if (!valid) return;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Đang xử lý...";
    }

    try {
      await apiClient.put("/auth/forgot-password", {
        email,
        currentPassword,
        newPassword,
        confirmPassword,
      });
      showToast(
        "success",
        "Thành công",
        "Đổi mật khẩu thành công. Vui lòng đăng nhập lại.",
      );
      setTimeout(() => {
        window.location.href = "./login.html";
      }, 900);
    } catch (err) {
      const data = err?.data || {};
      const rawMsg =
        (data.message && data.message !== "Validation Error"
          ? data.message
          : "") ||
        (data.error && data.error !== "Validation Error" ? data.error : "") ||
        (err?.message && err.message !== "Validation Error" ? err.message : "");

      let handledField = false;
      const fieldMap = {
        email: "fp-email",
        currentPassword: "fp-currentPassword",
        oldPassword: "fp-currentPassword",
        newPassword: "fp-newPassword",
        confirmPassword: "fp-confirmPassword",
      };

      if (rawMsg && rawMsg.includes(":")) {
        rawMsg.split(";").forEach((part) => {
          const idx = part.indexOf(":");
          if (idx === -1) return;
          const field = part.slice(0, idx).trim();
          const detail = part.slice(idx + 1).trim();
          if (fieldMap[field] && detail) {
            setError(fieldMap[field], detail);
            handledField = true;
          }
        });
      }

      if (!handledField) {
        const displayMsg =
          rawMsg || "Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.";
        setFormError(displayMsg);
        showToast("error", "Đổi mật khẩu thất bại", displayMsg);
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Đổi mật khẩu";
      }
    }
  });
}

renderForgotPasswordPage();
