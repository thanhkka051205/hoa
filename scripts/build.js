import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');

console.log('--- BẮT ĐẦU BUILD WEBSITE ĐIỆN MÁY PHA HẰNG (MPA) ---');

// 1. Biên dịch Tailwind CSS
console.log('1. Đang biên dịch Tailwind CSS...');
execSync('npm run build:css', { stdio: 'inherit' });

// 2. Dọn dẹp và tạo thư mục dist/
console.log('2. Tạo thư mục dist sạch...');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

// Hàm copy an toàn trên Windows
function safeCopyFileSync(src, dest) {
  try {
    fs.copyFileSync(src, dest);
  } catch (err) {
    fs.writeFileSync(dest, fs.readFileSync(src));
  }
}

// Hàm copy thư mục đệ quy
function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      safeCopyFileSync(srcPath, destPath);
    }
  }
}

// 3. Sao chép các tệp HTML gốc
console.log('3. Sao chép toàn bộ tệp HTML gốc...');
const rootFiles = fs.readdirSync(rootDir);
let htmlCount = 0;
for (const file of rootFiles) {
  if (file.endsWith('.html')) {
    safeCopyFileSync(path.join(rootDir, file), path.join(distDir, file));
    htmlCount++;
    console.log(`   + ${file}`);
  }
}

// 4. Sao chép thư mục admin/
console.log('4. Sao chép phân hệ admin/...');
for (const directory of ['admin', 'customer', 'staff', 'css', 'js', 'assets']) {
  const source = path.join(rootDir, directory);
  if (fs.existsSync(source)) {
    copyDirSync(source, path.join(distDir, directory));
    console.log(`   + ${directory}/`);
  }
}

console.log('--- HOÀN TẤT BUILD THÀNH CÔNG CHO VERCEL VÀ PRODUCTION ---');
console.log(`Đã xuất website và tài nguyên theo vai trò vào ${distDir}`);
