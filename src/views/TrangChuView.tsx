import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Book,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FolderOpen,
  History,
  Landmark,
  Play,
  PlayCircle,
  Radio,
  Scale,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppRoute, Lesson } from '../types';
import { Vung4LogoBadge } from '../components/Vung4LogoBadge';

interface TrangChuViewProps {
  onNavigate: (route: AppRoute, category?: string) => void;
  onOpenLesson: (lesson: Lesson) => void;
  onOpenSavedDocs: () => void;
  onOpenRadio: () => void;
  onRequestLogin: () => void;
}

export const TrangChuView: React.FC<TrangChuViewProps> = ({
  onNavigate,
  onOpenLesson,
  onOpenSavedDocs,
  onOpenRadio,
  onRequestLogin,
}) => {
  const { userDoc, isAuthenticated, banners, courses, lessons, progressList, recentLessonIds, storageFiles, unreadCount } =
    useApp();
  const [bannerIdx, setBannerIdx] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => {
      setBannerIdx((i) => (i + 1) % banners.length);
    }, 4500);
    return () => clearInterval(t);
  }, [banners.length]);

  const completedLessonIds = useMemo(() => new Set(progressList.filter((p) => p.completed).map((p) => p.lessonId)), [progressList]);
  const incompleteCount = useMemo(() => lessons.filter((l) => !completedLessonIds.has(l.id)).length, [lessons, completedLessonIds]);

  const latestLessons = useMemo(
    () =>
      [...lessons]
        .sort((a, b) => Math.max(b.createdAt, b.updatedAt) - Math.max(a.createdAt, a.updatedAt))
        .slice(0, 4),
    [lessons]
  );

  const recentLessons = useMemo(() => {
    const map = new Map(lessons.map((l) => [l.id, l]));
    const ordered: Lesson[] = [];
    const seen = new Set<string>();
    for (const id of recentLessonIds) {
      const l = map.get(id);
      if (l && !seen.has(id)) {
        seen.add(id);
        ordered.push(l);
      }
    }
    [...progressList]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .forEach((p) => {
        const l = map.get(p.lessonId);
        if (l && !seen.has(p.lessonId)) {
          seen.add(p.lessonId);
          ordered.push(l);
        }
      });
    return ordered.slice(0, 10);
  }, [lessons, recentLessonIds, progressList]);

  const savedDocsCount = useMemo(
    () => storageFiles.filter((f) => f.downloadUrl).length + lessons.filter((l) => l.rawPptUrl).length,
    [storageFiles, lessons]
  );

  const utilities = [
    { id: 'gdct', title: 'GDCT', icon: Book, color: 'text-[#B91C1C] bg-red-50 border-red-100' },
    { id: 'gdpl', title: 'GDPL', icon: Scale, color: 'text-[#1E3A8A] bg-blue-50 border-blue-100' },
    { id: 'tu_sach_phap_luat', title: 'TỦ SÁCH PHÁP LUẬT', icon: BookOpen, color: 'text-teal-700 bg-teal-50 border-teal-100' },
    { id: 'bien_dao', title: 'BIỂN ĐẢO VIỆT NAM', icon: Compass, color: 'text-sky-700 bg-sky-50 border-sky-100' },
    { id: 'lich_su', title: 'LỊCH SỬ TRUYỀN THỐNG', icon: Landmark, color: 'text-purple-700 bg-purple-50 border-purple-100' },
    { id: 'kiem_tra', title: 'KIỂM TRA', icon: ClipboardCheck, color: 'text-orange-700 bg-orange-50 border-orange-100' },
    { id: 'tai_lieu_da_luu', title: 'TÀI LIỆU ĐÃ LƯU', icon: FolderOpen, color: 'text-emerald-700 bg-emerald-50 border-emerald-100', badge: savedDocsCount },
    { id: 'truyen_thanh', title: 'TRUYỀN THANH NỘI BỘ', icon: Radio, color: 'text-cyan-700 bg-cyan-50 border-cyan-100' },
  ];

  const currentBanner = banners[bannerIdx] || banners[0];

  return (
    <div className="space-y-6">
      {/* Welcome / Quick Header */}
      <div className="flex items-center justify-between gap-3 bg-white rounded-2xl p-4 shadow-xs border border-gray-100">
        <button
          onClick={() => (isAuthenticated ? onNavigate('ca_nhan') : onRequestLogin())}
          className="flex items-center gap-3 text-left group cursor-pointer min-w-0"
        >
          {userDoc?.avatarUrl ? (
            <img
              src={userDoc.avatarUrl}
              alt="Avatar"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#D4AF37] shrink-0"
            />
          ) : (
            <Vung4LogoBadge size={44} className="border-2 border-[#D4AF37]" />
          )}
          <div className="min-w-0">
            <p className="text-xs text-gray-500">Chào mừng đồng chí!</p>
            <p className="font-bold text-sm sm:text-base text-gray-900 truncate group-hover:text-[#B91C1C] transition">
              {isAuthenticated ? userDoc?.name || userDoc?.email : 'Khách (Nhấn để đăng nhập)'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onNavigate('hoc_tap')}
            className="p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 transition cursor-pointer"
            title="Tìm kiếm bài học"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            onClick={() => onNavigate('thong_bao')}
            className="relative p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 transition cursor-pointer"
            title="Thông báo"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 16:9 Banner Carousel */}
      {currentBanner && (
        <div
          onClick={() => {
            if (currentBanner.targetLessonId) {
              const found = lessons.find((l) => l.id === currentBanner.targetLessonId);
              if (found) onOpenLesson(found);
            } else if (currentBanner.linkUrl) {
              window.open(currentBanner.linkUrl, '_blank', 'noopener,noreferrer');
            }
          }}
          className="relative w-full aspect-[16/9] sm:aspect-[21/9] rounded-2xl overflow-hidden shadow-md bg-gradient-to-br from-[#B91C1C] via-[#7F1D1D] to-[#0F2C59] cursor-pointer group"
        >
          {currentBanner.imageUrl ? (
            <img
              src={currentBanner.imageUrl}
              alt={currentBanner.title}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 sm:p-10 text-white">
              <Vung4LogoBadge size={56} className="mb-3 border-2 border-[#D4AF37]" />
              <h2 className="text-lg sm:text-2xl font-extrabold tracking-wide text-[#FEF3C7] whitespace-pre-line">
                {currentBanner.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/85 mt-2 max-w-xl">{currentBanner.subtitle}</p>
            </div>
          )}

          {currentBanner.imageUrl && (currentBanner.title || currentBanner.subtitle) && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 sm:p-6 text-white">
              {currentBanner.title && <h3 className="font-bold text-sm sm:text-lg line-clamp-1">{currentBanner.title}</h3>}
              {currentBanner.subtitle && <p className="text-xs text-white/80 line-clamp-1">{currentBanner.subtitle}</p>}
            </div>
          )}

          {banners.length > 1 && (
            <div className="absolute bottom-3 right-4 flex items-center gap-1.5">
              {banners.map((b, idx) => (
                <button
                  key={b.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setBannerIdx(idx);
                  }}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === bannerIdx ? 'w-6 bg-[#D4AF37]' : 'w-2 bg-white/50'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Study Progress Reminder */}
      {incompleteCount > 0 && (
        <button
          onClick={() => onNavigate('thong_bao')}
          className="w-full text-left flex items-center gap-3.5 rounded-2xl bg-orange-50/90 hover:bg-orange-100/80 border border-orange-200 p-4 transition cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-orange-200/70 text-orange-800 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-orange-950">Nhắc nhở: Có {incompleteCount} bài học chưa hoàn thành</p>
            <p className="text-xs text-orange-800/80">Nhấn để xem thông báo quản trị và cập nhật tiến độ học tập.</p>
          </div>
          <ChevronRight className="w-5 h-5 text-orange-700 shrink-0" />
        </button>
      )}

      {/* 8 Utility Tiles */}
      <section>
        <h2 className="text-base sm:text-lg font-bold text-[#0F2C59] mb-3">Tiện ích học tập</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {utilities.map((util) => {
            const Icon = util.icon;
            return (
              <button
                key={util.id}
                onClick={() => {
                  if (util.id === 'tai_lieu_da_luu') onOpenSavedDocs();
                  else if (util.id === 'truyen_thanh') onOpenRadio();
                  else if (util.id === 'kiem_tra') onNavigate('kiem_tra');
                  else onNavigate('hoc_tap', util.id);
                }}
                className="relative bg-white rounded-2xl border border-gray-100 p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition flex flex-col items-center justify-center text-center gap-2.5 cursor-pointer"
              >
                <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${util.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] sm:text-xs font-bold text-gray-800 leading-tight">{util.title}</span>
                {util.badge ? (
                  <span className="absolute top-2.5 right-2.5 min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {util.badge > 99 ? '99+' : util.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* Latest Lessons */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base sm:text-lg font-bold text-[#0F2C59]">Bài học mới nhất</h2>
          <button
            onClick={() => onNavigate('hoc_tap')}
            className="text-xs sm:text-sm font-bold text-[#B91C1C] hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            Xem tất cả <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {latestLessons.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-gray-500 text-sm">
            Đang đồng bộ danh sách bài học từ hệ thống Quản trị Vùng 4...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {latestLessons.map((lesson) => {
              const done = completedLessonIds.has(lesson.id);
              const course = courses.find((c) => c.id === lesson.courseId);
              return (
                <button
                  key={lesson.id}
                  onClick={() => onOpenLesson(lesson)}
                  className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs hover:shadow-md hover:border-[#B91C1C]/30 transition flex items-center gap-3.5 text-left cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center shrink-0">
                    <PlayCircle className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 line-clamp-2">{lesson.title}</p>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-500">
                      <span className="truncate">{course?.title || 'Chuyên đề Vùng 4'}</span>
                      {done && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Đã học
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Viewed */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base sm:text-lg font-bold text-[#0F2C59] flex items-center gap-2">
            <History className="w-5 h-5 text-[#B91C1C]" />
            Xem gần đây {recentLessons.length > 0 ? `(${recentLessons.length})` : ''}
          </h2>
        </div>

        {recentLessons.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-5 text-sm text-gray-500 flex items-center justify-between">
            <span>Chưa có bài học xem gần đây. Hãy chọn một bài học để bắt đầu!</span>
            <button
              onClick={() => onNavigate('hoc_tap')}
              className="text-xs font-bold text-[#B91C1C] hover:underline shrink-0 ml-3 cursor-pointer"
            >
              Khám phá ngay
            </button>
          </div>
        ) : (
          <div className="flex gap-3.5 overflow-x-auto pb-2">
            {recentLessons.map((lesson) => {
              const done = completedLessonIds.has(lesson.id);
              const course = courses.find((c) => c.id === lesson.courseId);
              return (
                <button
                  key={lesson.id}
                  onClick={() => onOpenLesson(lesson)}
                  className="shrink-0 w-60 bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-xs hover:shadow-md transition text-left cursor-pointer flex flex-col"
                >
                  <div className="h-24 bg-gradient-to-br from-[#B91C1C] to-[#0F2C59] relative flex items-center justify-center">
                    <Vung4LogoBadge size={44} />
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold text-white ${
                        done ? 'bg-emerald-600' : 'bg-blue-700'
                      }`}
                    >
                      {done ? 'Đã học' : 'Đang học'}
                    </span>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                    <p className="text-xs font-bold text-gray-900 line-clamp-2">{lesson.title}</p>
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span className="truncate">{course?.title || 'Chuyên đề Vùng 4'}</span>
                      <Play className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
