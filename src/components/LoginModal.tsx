import React, { useState } from 'react';
import { AlertTriangle, Eye, EyeOff, Lock, LogIn, User, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Vung4LogoBadge } from './Vung4LogoBadge';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  warningBanner?: string | null;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, warningBanner }) => {
  const { login, authLoading } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await login(identifier, password);
    if (res.ok) {
      setIdentifier('');
      setPassword('');
      onClose();
    } else {
      setError(res.error || 'Đăng nhập thất bại');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-gradient-to-r from-[#B91C1C] to-[#0F2C59] px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Vung4LogoBadge size={44} className="border-2 border-[#D4AF37]" />
            <div>
              <h2 className="text-lg font-bold leading-tight">Đăng nhập GDCT V4</h2>
              <p className="text-xs text-white/80">Đồng bộ tài khoản từ Web Quản trị Vùng 4</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {warningBanner && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{warningBanner}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Tài khoản / Email / Số điện thoại / Mã học viên
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Nhập email hoặc tên đăng nhập..."
                className="w-full rounded-xl border border-gray-200 bg-gray-50/70 pl-10 pr-4 py-2.5 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B91C1C]/15"
                autoFocus
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Mật khẩu</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu..."
                className="w-full rounded-xl border border-gray-200 bg-gray-50/70 pl-10 pr-10 py-2.5 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B91C1C]/15"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={authLoading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold py-3 text-sm shadow-md shadow-[#B91C1C]/20 transition disabled:opacity-60 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {authLoading ? 'Đang xác thực...' : 'Đăng nhập hệ thống'}
          </button>

          <p className="text-[11px] text-center text-gray-500">
            Lưu ý: Mỗi tài khoản chỉ đăng nhập hoạt động trên một thiết bị tại một thời điểm để bảo đảm an toàn thông tin.
          </p>
        </form>
      </div>
    </div>
  );
};
