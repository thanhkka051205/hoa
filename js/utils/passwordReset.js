/**
 * Tiện ích quản lý trạng thái yêu cầu khôi phục mật khẩu & bắt buộc đổi mật khẩu
 * Hoạt động kết hợp với Backend (tự nhận trường resetRequestedAt / mustChangePassword nếu BE trả về).
 */

const RESET_REQUESTS_KEY = "ph_password_reset_requests";
const MUST_CHANGE_KEY = "ph_must_change_password";
const TEMP_PWD_SESSION_KEY = "ph_temp_pwd_check";

function readJsonMap(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeJsonMap(key, map) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {}
}

function normEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function getResetRequestMap() {
  return readJsonMap(RESET_REQUESTS_KEY);
}

export function hasPendingResetRequest(email, userObj = null) {
  if (userObj?.resetRequestedAt || userObj?.reset_requested_at) return true;
  const key = normEmail(email);
  return Boolean(key && getResetRequestMap()[key]);
}

export function saveResetRequest(email, phone) {
  const key = normEmail(email);
  if (!key) return;
  const map = readJsonMap(RESET_REQUESTS_KEY);
  map[key] = {
    email: key,
    phone: String(phone || "").trim(),
    requestedAt: new Date().toISOString(),
  };
  writeJsonMap(RESET_REQUESTS_KEY, map);
}

export function clearResetRequest(email) {
  const key = normEmail(email);
  if (!key) return;
  const map = readJsonMap(RESET_REQUESTS_KEY);
  if (key in map) {
    delete map[key];
    writeJsonMap(RESET_REQUESTS_KEY, map);
  }
}

export function isMustChangePassword(email, userObj = null) {
  if (userObj?.mustChangePassword === true || userObj?.must_change_password === true) {
    return true;
  }
  const key = normEmail(email);
  if (!key) return false;
  return Boolean(readJsonMap(MUST_CHANGE_KEY)[key]);
}

export function setMustChangePassword(email, required = true) {
  const key = normEmail(email);
  if (!key) return;
  const map = readJsonMap(MUST_CHANGE_KEY);
  if (required) {
    map[key] = true;
  } else {
    delete map[key];
  }
  writeJsonMap(MUST_CHANGE_KEY, map);
}

export function setSessionTempPassword(pwd) {
  try {
    if (pwd) sessionStorage.setItem(TEMP_PWD_SESSION_KEY, pwd);
    else sessionStorage.removeItem(TEMP_PWD_SESSION_KEY);
  } catch {}
}

export function getSessionTempPassword() {
  try {
    return sessionStorage.getItem(TEMP_PWD_SESSION_KEY) || "";
  } catch {
    return "";
  }
}

export function generateStrongTempPassword(length = 10) {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const specials = "@#$%&*!";
  const all = upper + lower + digits + specials;
  const pick = (str) => str[Math.floor(Math.random() * str.length)];

  const chars = [pick(upper), pick(lower), pick(digits), pick(specials)];
  while (chars.length < Math.max(8, length)) {
    chars.push(pick(all));
  }
  // Xáo trộn vị trí ngẫu nhiên
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const PHONE_VN_REGEX = /^0\d{9}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
