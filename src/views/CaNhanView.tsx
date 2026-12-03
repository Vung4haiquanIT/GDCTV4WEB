import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Send,
  Shield,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Vung4LogoBadge } from '../components/Vung4LogoBadge';

interface CaNhanViewProps {
  onRequestLogin: () => void;
}

async function compressImageFile(file: File, maxDim = 256, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas error'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const CaNhanView: React.FC<CaNhanViewProps> = ({ onRequestLogin }) => {
  const {
    userDoc,
    isAuthenticated,
    lessons,
    progressList,
    userExamResults,
    firebaseStatus,
    logout,
    updateAvatar,
    resetAvatar,
    changePassword,
    sendFeedback,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Change password modal
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passError, setPassError] = useState<string | null>(null);

  // Feedback modal
  const [fbModalOpen, setFbModalOpen] = useState(false);
  const [fbTitle, setFbTitle] = useState('');
  const [fbType, setFbType] = useState('Góp ý chung');
  const [fbContent, setFbContent] = useState('');
  const [fbImages, setFbImages] = useState<string[]>([]);
  const [fbSubmitting, setFbSubmitting] = useState(false);

  const completedCount = useMemo(() => progressList.filter((p) => p.completed).length, [progressList]);
  const totalLessons = Math.max(lessons.length, 1);
  const completionPct = Math.round((completedCount * 100) / totalLessons);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 256, 0.8);
      const res = await updateAvatar(compressed);
      setStatusMsg(res.ok ? 'Đã cập nhật ảnh đại diện đồng bộ trên tất cả thiết bị!' : res.error || 'Lỗi cập nhật ảnh');
    } catch {
      setStatusMsg('Không thể xử lý tệp hình ảnh đã chọn.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    if (newPass !== confirmPass) {
      setPassError('Mật khẩu xác nhận không khớp');
      return;
    }
    const res = await changePassword(oldPass, newPass);
    if (res.ok) {
      setPassModalOpen(false);
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      setStatusMsg('Đổi mật khẩu thành công!');
    } else {
      setPassError(res.error || 'Lỗi đổi mật khẩu');
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbContent.trim()) return;
    setFbSubmitting(true);
    const res = await sendFeedback({
      title: fbTitle,
      content: fbContent,
      type: fbType,
      images: fbImages,
    });
    setFbSubmitting(false);
    if (res.ok) {
      setFbModalOpen(false);
      setFbTitle('');
      setFbContent('');
      setFbImages([]);
      setStatusMsg('Đã gửi góp ý/phản ánh về Web Quản trị Vùng 4!');
    } else {
      setStatusMsg(res.error || 'Lỗi gửi phản hồi');
    }
  };

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl p-3.5 text-xs font-semibold flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Profile Card */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs flex flex-col sm:flex-row items-center gap-5">
        <div className="relative">
          {userDoc?.avatarUrl ? (
            <img
              src={userDoc.avatarUrl}
              alt="Avatar"
              className="w-24 h-24 rounded-full object-cover border-3 border-[#D4AF37] shadow-md"
            />
          ) : (
            <Vung4LogoBadge size={96} className="border-3 border-[#D4AF37] shadow-md" />
          )}
          {isAuthenticated && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#B91C1C] text-white flex items-center justify-center border-2 border-white shadow cursor-pointer"
              title="Đổi ảnh đại diện"
            >
              <Camera className="w-4 h-4" />
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-1.5">
          <h1 className="text-xl font-extrabold text-gray-900">
            {isAuthenticated ? userDoc?.name || userDoc?.email : 'Chế độ Khách (Chưa đăng nhập)'}
          </h1>
          {isAuthenticated ? (
            <>
              <p className="text-xs sm:text-sm text-gray-600">
                {userDoc?.rank ? `${userDoc.rank} • ` : ''}
                {userDoc?.unit || 'Vùng 4 Hải Quân'}
              </p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-[#B91C1C] text-[11px] font-bold">
                  Đối tượng: {userDoc?.targetGroup || 'Đồng chí'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1">
                  <Shield className="w-3 h-3" /> {firebaseStatus}
                </span>
              </div>
            </>
          ) : (
            <p className="text-xs text-gray-500">
              Đăng nhập bằng tài khoản được cấp từ Web Quản trị để đồng bộ tiến độ học tập và kết quả kiểm tra giữa điện thoại Android & Web.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 w-full sm:w-auto">
          {isAuthenticated ? (
            <>
              <button
                onClick={() => setPassModalOpen(true)}
                className="px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#0F2C59]" /> Đổi mật khẩu
              </button>
              {userDoc?.avatarUrl && (
                <button
                  onClick={resetAvatar}
                  className="px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Khôi phục huy hiệu mặc định
                </button>
              )}
              <button
                onClick={logout}
                className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-[#B91C1C] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Đăng xuất
              </button>
            </>
          ) : (
            <button
              onClick={onRequestLogin}
              className="px-5 py-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4" /> Đăng nhập ngay
            </button>
          )}
        </div>
      </div>

      {/* Achievements & Progress */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Bài học đã hoàn thành</p>
            <p className="text-lg font-extrabold text-gray-900">
              {completedCount} / {lessons.length}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0F2C59] flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Tỷ lệ hoàn thành</p>
            <p className="text-lg font-extrabold text-[#0F2C59]">{completionPct}%</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Lượt kiểm tra đã nộp</p>
            <p className="text-lg font-extrabold text-gray-900">{userExamResults.length}</p>
          </div>
        </div>
      </div>

      {/* Feedback CTA */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center shrink-0">
            <MessageSquarePlus className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-gray-900">Gửi phản ánh, góp ý về Ban Tuyên huấn</h3>
            <p className="text-xs text-gray-500">Ý kiến và hình ảnh đính kèm sẽ được gửi trực tiếp lên Web Quản trị.</p>
          </div>
        </div>
        <button
          onClick={() => (isAuthenticated ? setFbModalOpen(true) : onRequestLogin())}
          className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#1E3A8A] text-white text-xs font-bold shrink-0 cursor-pointer"
        >
          Viết phản hồi
        </button>
      </div>

      {/* Exam History */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-3">
        <h3 className="font-bold text-sm sm:text-base text-[#0F2C59] flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#B91C1C]" />
          Lịch sử kết quả kiểm tra ({userExamResults.length})
        </h3>
        {userExamResults.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">Chưa có lịch sử làm bài kiểm tra.</p>
        ) : (
          <div className="space-y-2">
            {userExamResults.slice(0, 15).map((r) => (
              <div key={r.id} className="p-3.5 rounded-xl border border-gray-100 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">{r.examName}</p>
                  <p className="text-[11px] text-gray-500">
                    {new Date(r.timestamp).toLocaleString('vi-VN')} • {r.isOfficial ? 'Chính thức' : 'Luyện tập'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-extrabold ${r.passed ? 'text-emerald-700' : 'text-[#B91C1C]'}`}>
                    {r.score}/{r.totalQuestions} ({r.scorePercentage}%)
                  </p>
                  <span className="text-[10px] font-bold text-gray-500">{r.passed ? 'Đạt' : 'Chưa đạt'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Change Password Modal */}
      {passModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onSubmit={handleChangePassword} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#0F2C59]">Đổi mật khẩu tài khoản</h3>
              <button type="button" onClick={() => setPassModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            {passError && <p className="text-xs text-red-600 font-semibold">{passError}</p>}
            <input
              type="password"
              value={oldPass}
              onChange={(e) => setOldPass(e.target.value)}
              placeholder="Mật khẩu hiện tại"
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              required
            />
            <input
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Mật khẩu mới"
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              required
            />
            <input
              type="password"
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              required
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#B91C1C] text-white font-bold text-sm cursor-pointer">
              Lưu mật khẩu mới
            </button>
          </form>
        </div>
      )}

      {/* Feedback Modal */}
      {fbModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onSubmit={handleFeedbackSubmit} className="w-full max-w-lg bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#0F2C59]">Gửi góp ý / phản ánh</h3>
              <button type="button" onClick={() => setFbModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <select
              value={fbType}
              onChange={(e) => setFbType(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
            >
              <option>Góp ý chung</option>
              <option>Nội dung bài giảng</option>
              <option>Câu hỏi kiểm tra</option>
              <option>Lỗi kỹ thuật</option>
            </select>
            <input
              type="text"
              value={fbTitle}
              onChange={(e) => setFbTitle(e.target.value)}
              placeholder="Tiêu đề phản ánh..."
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
            />
            <textarea
              rows={4}
              value={fbContent}
              onChange={(e) => setFbContent(e.target.value)}
              placeholder="Nhập nội dung chi tiết..."
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              required
            />
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1">Ảnh minh họa (tùy chọn)</label>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []).slice(0, 3);
                  const compressed = await Promise.all(files.map((f) => compressImageFile(f, 800, 0.75)));
                  setFbImages(compressed);
                }}
                className="text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={fbSubmitting}
              className="w-full py-2.5 rounded-xl bg-[#B91C1C] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" /> {fbSubmitting ? 'Đang gửi...' : 'Gửi phản hồi'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
