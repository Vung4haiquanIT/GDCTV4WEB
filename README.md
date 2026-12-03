# GDCT V4 Web & PWA (Đa thiết bị)

Phiên bản Web App & Progressive Web App (PWA) của ứng dụng **GDCT V4** (Vùng 4 Hải Quân), kết nối trực tiếp tới cùng cơ sở dữ liệu Cloud Firestore (`gdctv4-4e1f3`) với App Android (`APPGDCT7.9`) và Web Quản trị (`WEBQUANTRIGDCT7.9`).

## Tính năng đồng bộ 100%
- **Tài khoản & Bảo mật**: Đăng nhập bằng tài khoản cấp từ Web Quản trị (`users`/`accounts`), kiểm tra khóa tài khoản và giới hạn 1 thiết bị đăng nhập theo thời gian thực (`currentSessionId`).
- **Kho học tập đa phương tiện**: Đồng bộ realtime Chuyên đề (`courses`), Bài học (`lessons`), Slide trình chiếu (`slides` - hỗ trợ zoom & toàn màn hình), Nội dung HTML (`contents`), Video (`videos` - MP4/YouTube/Drive), Audio (`audios`), Tài liệu đính kèm (`documents`).
- **Kiểm tra trắc nghiệm**: Đợt thi chính thức (`exam_sessions` & `exam_banks`) phân quyền đúng theo đối tượng (`SQ`, `QNCN`, `HSQ-BS`, đơn vị), Đề thi 20 câu ngẫu nhiên, Ngân hàng ôn tập bài học, nộp điểm về `ket_qua_thi` và đồng bộ tiến độ về `progress`.
- **Truyền thanh nội bộ**: Nghe các bản tin từ `radio_broadcasts` kèm điều chỉnh tốc độ phát (1x, 1.25x, 1.5x).
- **Thông báo & Phản hồi**: Nhận thông báo chung/cá nhân từ `notifications` và gửi góp ý kèm ảnh lên `feedbacks`.
- **PWA đa thiết bị**: Truy cập trên trình duyệt máy tính, iPhone/iPad (Safari -> Thêm vào MH chính) hoặc Android (Chrome -> Cài đặt ứng dụng).

## Chạy thử trên máy (Local)
```bash
npm install
npm run dev
```

## Build bản chính thức
```bash
npm run build
```

## Triển khai lên mạng (Deploy)
### Cách 1: Firebase Hosting (khuyên dùng, cùng dự án `gdctv4-4e1f3`)
```bash
npm run build
npx firebase-tools login
npx firebase-tools deploy --only hosting
```
*(Nếu dự án `gdctv4-4e1f3` đã dùng hosting chính cho Web Quản trị, bạn có thể tạo thêm 1 site phụ trong Firebase Console, ví dụ `gdctv4-app`, và thêm `"site": "gdctv4-app"` vào `firebase.json` để tránh ghi đè Web Quản trị.)*

### Cách 2: Vercel / Netlify
- Đẩy thư mục `GDCTV4_WEB` lên GitHub và import vào Vercel hoặc Netlify (đã có sẵn `vercel.json`).
- Build command: `npm run build`
- Output directory: `dist`
