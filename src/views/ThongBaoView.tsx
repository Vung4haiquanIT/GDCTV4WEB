import React from 'react';
import { Bell, CheckCheck, ChevronRight, Megaphone, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Lesson } from '../types';

interface ThongBaoViewProps {
  onOpenLesson: (lesson: Lesson) => void;
}

export const ThongBaoView: React.FC<ThongBaoViewProps> = ({ onOpenLesson }) => {
  const { notifications, unreadCount, lessons, markNotificationAsRead, markAllNotificationsAsRead } = useApp();

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F2C59]">Thông báo & Chỉ thị</h1>
            <p className="text-xs text-gray-500">
              {unreadCount > 0 ? `Có ${unreadCount} thông báo chưa đọc` : 'Đã đọc tất cả thông báo'}
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllNotificationsAsRead}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600" /> Đánh dấu đã đọc tất cả
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-500 text-sm">
          Chưa có thông báo mới nào.
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const isReminder = n.type === 'reminder';
            return (
              <div
                key={n.id}
                onClick={() => {
                  markNotificationAsRead(n.id);
                  if (n.targetLessonId) {
                    const l = lessons.find((x) => x.id === n.targetLessonId);
                    if (l) onOpenLesson(l);
                  }
                }}
                className={`bg-white rounded-2xl border p-4 transition cursor-pointer flex items-start gap-3.5 ${
                  n.isRead ? 'border-gray-100 opacity-85' : 'border-[#B91C1C]/30 shadow-xs'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isReminder
                      ? 'bg-orange-100 text-orange-700'
                      : n.priority.toLowerCase() === 'urgent'
                      ? 'bg-red-100 text-[#B91C1C]'
                      : 'bg-blue-50 text-[#0F2C59]'
                  }`}
                >
                  {isReminder ? <Sparkles className="w-5 h-5" /> : <Megaphone className="w-5 h-5" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className={`text-sm ${n.isRead ? 'font-semibold text-gray-800' : 'font-bold text-gray-950'}`}>
                      {n.title}
                    </h3>
                    {!n.isRead && <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C] shrink-0" />}
                  </div>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">{n.message}</p>
                  {n.images.length > 0 && (
                    <div className="flex gap-2 mt-2 overflow-x-auto">
                      {n.images.map((img, i) => (
                        <img key={i} src={img} alt="Đính kèm" className="h-20 rounded-lg object-cover border border-gray-200" />
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-gray-400 mt-2">
                    {new Date(n.timestamp).toLocaleString('vi-VN')}
                  </p>
                </div>

                {n.targetLessonId && <ChevronRight className="w-4 h-4 text-gray-400 shrink-0 mt-1" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
