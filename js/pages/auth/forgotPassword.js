import { renderHeader } from "../../components/shared/header.js?v=11";
import { renderFooter } from "../../components/shared/footer.js?v=11";
import { showToast } from "../../components/shared/toast.js?v=11";
import { apiClient } from "../../services/apiClient.js?v=11";
import { authStore } from "../../stores/authStore.js?v=11";
import {
  EMAIL_REGEX,
  PHONE_VN_REGEX,
  STRONG_PASSWORD_REGEX,
  saveResetRequest,
  setMustChangePassword,
  clearResetRequest,
  getSessionTempPassword,
  setSessionTempPassword,
} from "../../utils/passwordReset.js";

renderHeader();
renderFooter();

const EYE_OPEN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>`;

function brandHeaderHtml(title, subtitle) {
  return `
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
      <h1 style="font-size:21px;font-weight:800;color:#0f172a;margin:0 0 6px;">${title}</h1>
      <p style="font-size:13px;color:#64748b;margin:0;line-height:1.5;">${subtitle}</p>
    </div>
  `;
}

function passwordFieldHtml({ id, name, label, placeholder, autocomplete = "new-password" }) {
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
          autocomplete="${autocomplete}"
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

function setError(id, msg) {
  const errEl = document.getElementById(`err-${id}`);
  const inputEl = document.getElementById(id);
  if (errEl) {
    errEl.textContent = msg || "";
    errEl.style.display = msg ? "block" : "none";
  }
  if (inputEl) {
    inputEl.style.borderColor = msg ? "#dc2626" : "#cbd5e1";
    inputEl.style.background = msg ? "#fef2f2" : "#ffffff";
  }
}

function setFormError(msg) {
  const el = document.getElementById("err-fp-form");
  if (!el) return;
  el.textContent = msg || "";
  el.style.display = msg ? "block" : "none";
}

function renderRequestResetPage(container) {
  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;padding:48px 20px;">
      <div style="width:100%;max-width:440px;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;padding:32px 28px;box-shadow:0 12px 32px rgba(15,23,42,0.06);">
        ${brandHeaderHtml(
          "Khôi phục mật khẩu",
          "Nhập email và số điện thoại đã đăng ký để gửi yêu cầu cấp mật khẩu tạm",
        )}

        <div id="fp-success-box" style="display:none;margin-bottom:16px;padding:14px 16px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13px;line-height:1.55;">
          <p style="font-weight:700;margin:0 0 6px;">Yêu cầu đã được ghi nhận</p>
          <p style="margin:0;">Vui lòng liên hệ cửa hàng qua số điện thoại hoặc Zalo của cửa hàng để được xác minh và cấp mật khẩu tạm.</p>
        </div>

        <form id="ph-forgot-request-form" novalidate>
          <div style="margin-bottom:14px;">
            <label for="fp-email" style="display:block;font-size:13px;font-weight:700;color:#0f172a;margin-bottom:6px;">
              Email đã đăng ký <span style="color:#dc2626;">*</span>
            </label>
            <input
              type="email"
              id="fp-email"
              name="email"
              autocomplete="email"
              placeholder="email@example.com"
              style="width:100%;height:42px;padding:0 14px;border-radius:11px;border:1px solid #cbd5e1;font-size:14px;color:#0f172a;outline:none;box-sizing:border-box;"
            />
            <div id="err-fp-email" style="display:none;font-size:12px;font-weight:600;color:#dc2626;margin-top:5px;"></div>
          </div>

          <div style="margin-bottom:16px;">
            <label for="fp-phone" style="display:block;font-size:13px;font-weight:700;color:#0f172a;margin-bottom:6px;">
              Số điện thoại đã đăng ký <span style="color:#dc2626;">*</span>
            </label>
            <input
              type="tel"
              id="fp-phone"
              name="phone"
              autocomplete="tel"
              maxlength="10"
              placeholder="0912345678"
              style="width:100%;height:42px;padding:0 14px;border-radius:11px;border:1px solid #cbd5e1;font-size:14px;color:#0f172a;outline:none;box-sizing:border-box;"
            />
            <div id="err-fp-phone" style="display:none;font-size:12px;font-weight:600;color:#dc2626;margin-top:5px;"></div>
          </div>

          <div id="err-fp-form" style="display:none;font-size:12px;font-weight:600;color:#dc2626;margin-bottom:12px;padding:9px 12px;border-radius:10px;background:#fef2f2;border:1px solid #f87171;"></div>

          <button
            type="submit"
            id="fp-submit-btn"
            style="width:100%;height:44px;border-radius:12px;border:none;background:#dc2626;color:#ffffff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(220,38,38,0.22);"
          >
            Gửi yêu cầu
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

  ["fp-email", "fp-phone"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      setError(id, "");
      setFormError("");
    });
  });

  const form = document.getElementById("ph-forgot-request-form");
  const submitBtn = document.getElementById("fp-submit-btn");
  const successBox = document.getElementById("fp-success-box");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError("");
    if (successBox) successBox.style.display = "none";

    const email = document.getElementById("fp-email")?.value?.trim() || "";
    const phone = document.getElementById("fp-phone")?.value?.trim() || "";

    let valid = true;
    if (!email) {
      setError("fp-email", "Vui lòng nhập email đã đăng ký.");
      valid = false;
    } else if (!EMAIL_REGEX.test(email)) {
      setError("fp-email", "Email không đúng định dạng.");
      valid = false;
    }

    if (!phone) {
      setError("fp-phone", "Vui lòng nhập số điện thoại đã đăng ký.");
      valid = false;
    } else if (!PHONE_VN_REGEX.test(phone)) {
      setError("fp-phone", "Số điện thoại phải gồm đúng 10 chữ số, bắt đầu bằng 0.");
      valid = false;
    }

    if (!valid) return;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Đang gửi yêu cầu...";
    }

    try {
      // Nếu Backend đã hỗ trợ endpoint ghi yêu cầu khôi phục thì gọi trực tiếp
      let handledByBackend = false;
      try {
        await apiClient.requestPasswordReset?.({ email, phone });
        if (typeof apiClient.requestPasswordReset === "function") {
          handledByBackend = true;
        }
      } catch (err) {
        if (err?.status && err.status !== 404 && err.status !== 405 && err.status !== 501) {
          const msg = err?.data?.message || err?.message || "";
          if (err.status === 403 || msg.toLowerCase().includes("khóa")) {
            setFormError("Tài khoản đã bị khóa, vui lòng liên hệ cửa hàng.");
            return;
          }
          setFormError("Email hoặc số điện thoại không đúng.");
          return;
        }
      }

      if (!handledByBackend) {
        saveResetRequest(email, phone);
      }

      if (successBox) successBox.style.display = "block";
      showToast(
        "Yêu cầu đã được ghi nhận. Vui lòng liên hệ cửa hàng qua số điện thoại hoặc Zalo của cửa hàng để được xác minh và cấp mật khẩu tạm.",
        "success",
      );
      form.reset();
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Gửi yêu cầu";
      }
    }
  });
}

function renderSetNewPasswordPage(container) {
  const user = authStore.getUser();
  const userEmail = user?.email || "";
  if (!user || !userEmail) {
    window.location.replace("./login.html");
    return;
  }

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;padding:48px 20px;">
      <div style="width:100%;max-width:440px;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;padding:32px 28px;box-shadow:0 12px 32px rgba(15,23,42,0.06);">
        ${brandHeaderHtml(
          "Đặt mật khẩu mới",
          "Bạn đang dùng mật khẩu tạm. Vui lòng đặt mật khẩu mới để tiếp tục sử dụng tài khoản.",
        )}

        <form id="ph-set-new-password-form" novalidate>
          ${passwordFieldHtml({
            id: "fp-newPassword",
            name: "newPassword",
            label: "Mật khẩu mới",
            placeholder: "Tối thiểu 8 ký tự...",
          })}

          ${passwordFieldHtml({
            id: "fp-confirmPassword",
            name: "confirmPassword",
            label: "Nhập lại mật khẩu mới",
            placeholder: "Nhập lại mật khẩu mới",
          })}

          <div id="err-fp-form" style="display:none;font-size:12px;font-weight:600;color:#dc2626;margin-bottom:12px;padding:9px 12px;border-radius:10px;background:#fef2f2;border:1px solid #f87171;"></div>

          <button
            type="submit"
            id="fp-submit-btn"
            style="width:100%;height:44px;border-radius:12px;border:none;background:#dc2626;color:#ffffff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(220,38,38,0.22);"
          >
            Lưu và tiếp tục
          </button>
        </form>
      </div>
    </div>
  `;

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

  ["fp-newPassword", "fp-confirmPassword"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      setError(id, "");
      setFormError("");
    });
  });

  const form = document.getElementById("ph-set-new-password-form");
  const submitBtn = document.getElementById("fp-submit-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError("");

    const newPassword = document.getElementById("fp-newPassword")?.value || "";
    const confirmPassword =
      document.getElementById("fp-confirmPassword")?.value || "";
    const tempPwd = getSessionTempPassword();

    let valid = true;
    if (!newPassword) {
      setError("fp-newPassword", "Vui lòng nhập mật khẩu mới.");
      valid = false;
    } else if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
      setError(
        "fp-newPassword",
        "Mật khẩu tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
      );
      valid = false;
    } else if (tempPwd && newPassword === tempPwd) {
      setError("fp-newPassword", "Mật khẩu mới không được trùng mật khẩu tạm.");
      valid = false;
    }

    if (!confirmPassword) {
      setError("fp-confirmPassword", "Vui lòng nhập lại mật khẩu mới.");
      valid = false;
    } else if (newPassword && confirmPassword !== newPassword) {
      setError("fp-confirmPassword", "Mật khẩu nhập lại không khớp.");
      valid = false;
    }

    if (!valid) return;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Đang lưu...";
    }

    try {
      await apiClient.forgotPassword({
        email: userEmail,
        newPassword,
        confirmPassword,
      });

      setMustChangePassword(userEmail, false);
      clearResetRequest(userEmail);
      setSessionTempPassword("");

      // Cập nhật trạng thái local của user đang đăng nhập
      const updatedUser = {
        ...user,
        mustChangePassword: false,
        must_change_password: false,
      };
      authStore.setAuth(authStore.getToken(), updatedUser);

      showToast("Đặt mật khẩu mới thành công.", "success");

      const role = String(updatedUser?.role || "")
        .toUpperCase()
        .replace(/^ROLE_/, "");
      const dest =
        role === "ADMIN"
          ? "./admin/index.html"
          : role === "STAFF"
            ? "./staff/index.html"
            : "./index.html";
      setTimeout(() => {
        window.location.href = dest;
      }, 600);
    } catch (err) {
      const displayMsg = !err?.status
        ? "Không thể kết nối máy chủ Backend."
        : err?.message || "Không thể cập nhật mật khẩu. Vui lòng thử lại.";
      setFormError(displayMsg);
      showToast(displayMsg, "error");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Lưu và tiếp tục";
      }
    }
  });
}

function initForgotPasswordPage() {
  const container =
    document.getElementById("app-forgot-password") ||
    document.querySelector("main") ||
    document.body;

  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  if (mode === "change-password") {
    renderSetNewPasswordPage(container);
  } else {
    renderRequestResetPage(container);
  }
}

initForgotPasswordPage();
