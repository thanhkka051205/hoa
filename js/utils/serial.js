export const SERIAL_REGEX = /^[A-Z0-9]{6,20}$/;

function stripVietnamese(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .trim();
}

export function normalizeSerial(value) {
  return String(value || "").trim().toUpperCase();
}

export function isValidSerial(value) {
  return SERIAL_REGEX.test(normalizeSerial(value));
}

const KNOWN_BRANDS = [
  ["SAMSUNG", "SS"],
  ["XIAOMI", "XM"],
  ["PANASONIC", "PN"],
  ["DAIKIN", "DK"],
  ["CASPER", "CS"],
  ["TOSHIBA", "TS"],
  ["SHARP", "SH"],
  ["CUCKOO", "CK"],
  ["SUNHOUSE", "SU"],
  ["SENKO", "SK"],
  ["SONY", "SN"],
  ["AQUA", "AQ"],
  ["TCL", "TC"],
  ["LG", "LG"],
  ["MITSUBISHI", "MB"],
  ["ELECTROLUX", "EL"],
  ["HITACHI", "HT"],
  ["FUNIKI", "FN"],
  ["GREE", "GR"],
  ["COMFEE", "CF"],
];

function getCategoryPrefix(name) {
  const s = stripVietnamese(name);
  if (s.includes("TI VI") || s.includes("TIVI") || /\bTV\b/.test(s)) return "TV";
  if (s.includes("DIEU HOA") || s.includes("MAY LANH")) return "DH";
  if (s.includes("TU LANH")) return "TL";
  if (s.includes("QUAT")) return "QT";
  if (s.includes("NOI COM")) return "NC";
  const words = s.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).slice(0, 2);
  return (words[0] || "SP").slice(0, 2);
}

function getBrandCode(item) {
  const brand = stripVietnamese(item?.brand || "");
  if (brand) {
    for (const [key, code] of KNOWN_BRANDS) {
      if (brand.includes(key)) return code;
    }
    return brand.replace(/\s+/g, "").slice(0, 2);
  }
  const name = stripVietnamese(item?.productName || item?.name || "");
  for (const [key, code] of KNOWN_BRANDS) {
    if (new RegExp(`\\b${key}\\b`).test(name)) return code;
  }
  const firstWord = name.split(/\s+/).filter(Boolean)[0] || "PH";
  return firstWord.slice(0, 2);
}

function getSpecCode(spec) {
  const clean = stripVietnamese(spec).replace(/\s+/g, "");
  const digits = clean.match(/\d+/);
  if (digits) return digits[0].slice(0, 3);
  return clean.slice(0, 2);
}

function getColorCode(color) {
  const clean = stripVietnamese(color).replace(/\s+/g, "");
  return clean.slice(0, 2);
}

function randomChars(len = 2) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/**
 * Tự tạo số seri theo quy tắc: 6–20 ký tự chữ hoa và số, không dấu, không khoảng trắng.
 * Cấu trúc: [Loại 2][Hãng 2][Thông số tối đa 3][Màu 2][Mã đơn 2-3][STT 2][Ngẫu nhiên 2]
 * Ví dụ: TVTC55DE1101A4, TVXM55DE1102B7
 */
export function generateSkuSerial(item = {}, orderId = "", index = 0) {
  const prefix = getCategoryPrefix(item.productName || item.name || "");
  const brand = getBrandCode(item);
  const spec = getSpecCode(item.spec || item.variantSpec || "");
  const color = getColorCode(item.color || item.variantColor || "");
  const orderDigits = String(orderId || "")
    .replace(/\D/g, "")
    .slice(-3)
    .padStart(2, "0");
  const seq = String((Number(index) || 0) + 1).padStart(2, "0");
  const rand = randomChars(2);

  let code = `${prefix}${brand}${spec}${color}${orderDigits}${seq}${rand}`;
  code = code.replace(/[^A-Z0-9]/g, "").slice(0, 20);
  if (code.length < 6) {
    code = (code + randomChars(6)).slice(0, 6);
  }
  return code;
}
