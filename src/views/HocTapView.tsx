import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Filter, PlayCircle, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Course, Lesson } from '../types';
import { filterAndRank } from '../utils/searchUtils';

interface HocTapViewProps {
  initialCategory?: string | null;
  onOpenLesson: (lesson: Lesson) => void;
}

const CATEGORIES = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'CAT_GDCT', label: 'GDCT' },
  { key: 'CAT_GDPL', label: 'GDPL' },
  { key: 'CAT_TUSACHPL', label: 'Tủ sách Pháp luật' },
  { key: 'CAT_BIENDAO', label: 'Biển đảo Việt Nam' },
  { key: 'CAT_LICHSU', label: 'Lịch sử Truyền thống' },
];

export const HocTapView: React.FC<HocTapViewProps> = ({ initialCategory, onOpenLesson }) => {
  const { courses, lessons, progressList } = useApp();
  const [selectedFilter, setSelectedFilter] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!initialCategory) {
      setSelectedFilter('ALL');
      return;
    }
    const low = initialCategory.toLowerCase().trim();
    if (low === 'gdct' || low === 'cat_gdct') setSelectedFilter('CAT_GDCT');
    else if (low === 'gdpl' || low === 'cat_gdpl') setSelectedFilter('CAT_GDPL');
    else if (low.includes('tu_sach') || low.includes('tusach')) setSelectedFilter('CAT_TUSACHPL');
    else if (low.includes('lich_su') || low.includes('lichsu')) setSelectedFilter('CAT_LICHSU');
    else if (low.includes('bien_dao') || low.includes('biendao')) setSelectedFilter('CAT_BIENDAO');
    else setSelectedFilter('ALL');
  }, [initialCategory]);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const completedIds = useMemo(() => new Set(progressList.filter((p) => p.completed).map((p) => p.lessonId)), [progressList]);

  const getLessonYear = (lesson: Lesson, course?: Course): string => {
    const raw = (lesson.courseYear || lesson.year || course?.courseYear || course?.year || '').trim();
    const m = raw.match(/\b(20[2-3]\d)\b/);
    if (m) return m[1];
    const fromTitle = `${course?.title || ''} ${lesson.title}`.match(/\b(20[2-3]\d)\b/);
    if (fromTitle) return fromTitle[1];
    const ts = lesson.createdAt || course?.createdAt || 0;
    if (ts > 1577836800000) {
      const y = new Date(ts).getFullYear();
      if (y >= 2020 && y <= 2035) return String(y);
    }
    return 'Khác';
  };

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => set.add(getLessonYear(l, courseMap.get(l.courseId))));
    return Array.from(set).sort((a, b) => (a === 'Khác' ? 1 : b === 'Khác' ? -1 : b.localeCompare(a)));
  }, [lessons, courseMap]);

  const filteredLessons = useMemo(() => {
    const base = lessons.filter((lesson) => {
      const course = courseMap.get(lesson.courseId);
      const cTitle = (course?.title || '').toLowerCase();
      const cCat = (course?.category || '').toLowerCase();
      const lTitle = lesson.title.toLowerCase();
      const lDesc = lesson.description.toLowerCase();
      const lCat = lesson.category.toLowerCase();

      let matchCat = true;
      if (selectedFilter.startsWith('COURSE_')) {
        matchCat = lesson.courseId === selectedFilter.replace('COURSE_', '');
      } else if (selectedFilter === 'CAT_GDCT') {
        matchCat =
          lCat.includes('gdct') ||
          lCat.includes('chinh_tri') ||
          cCat.includes('gdct') ||
          cTitle.includes('chính trị') ||
          lTitle.includes('chính trị') ||
          lTitle.includes('tư tưởng') ||
          lTitle.includes('nghị quyết');
      } else if (selectedFilter === 'CAT_GDPL') {
        matchCat =
          lCat.includes('gdpl') ||
          lCat.includes('phap_luat') ||
          cCat.includes('gdpl') ||
          cTitle.includes('pháp luật') ||
          lTitle.includes('pháp luật') ||
          lTitle.includes('kỷ luật') ||
          lTitle.includes('luật');
      } else if (selectedFilter === 'CAT_TUSACHPL') {
        matchCat =
          lCat.includes('tu_sach') ||
          cCat.includes('tu_sach') ||
          cTitle.includes('tủ sách') ||
          lTitle.includes('tủ sách') ||
          lTitle.includes('văn bản') ||
          lTitle.includes('bộ luật') ||
          lDesc.includes('tủ sách');
      } else if (selectedFilter === 'CAT_BIENDAO') {
        matchCat =
          lCat.includes('bien_dao') ||
          cCat.includes('bien_dao') ||
          cTitle.includes('biển đảo') ||
          lTitle.includes('biển đảo') ||
          lTitle.includes('trường sa') ||
          lTitle.includes('chủ quyền');
      } else if (selectedFilter === 'CAT_LICHSU') {
        matchCat =
          lCat.includes('lich_su') ||
          lCat.includes('truyen_thong') ||
          cCat.includes('lich_su') ||
          cTitle.includes('lịch sử') ||
          cTitle.includes('truyền thống') ||
          lTitle.includes('lịch sử') ||
          lTitle.includes('truyền thống');
      }

      if (!matchCat) return false;
      if (selectedYear !== 'ALL' && getLessonYear(lesson, course) !== selectedYear) return false;
      return true;
    });

    if (!searchQuery.trim()) return base;
    return filterAndRank(base, searchQuery, (l) => {
      const c = courseMap.get(l.courseId);
      return [
        { text: l.title, weight: 5 },
        { text: c?.title, weight: 3 },
        { text: l.description, weight: 2 },
      ];
    });
  }, [lessons, courseMap, selectedFilter, selectedYear, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header & Search */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0F2C59]">Kho học tập & Chuyên đề số</h1>
            <p className="text-xs text-gray-500">
              Hiển thị {filteredLessons.length} / {lessons.length} bài học đồng bộ từ hệ thống Quản trị
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài học (có/không dấu)..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-9 py-2.5 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setSelectedFilter(cat.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                selectedFilter === cat.key
                  ? 'bg-[#B91C1C] text-white shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Course & Year Dropdowns */}
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-gray-100">
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <Filter className="w-3.5 h-3.5 text-[#0F2C59]" />
            <span className="font-semibold">Chuyên đề:</span>
            <select
              value={selectedFilter.startsWith('COURSE_') ? selectedFilter : ''}
              onChange={(e) => setSelectedFilter(e.target.value || 'ALL')}
              className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-[#B91C1C] max-w-[240px]"
            >
              <option value="">-- Tất cả chuyên đề --</option>
              {courses.map((c) => (
                <option key={c.id} value={`COURSE_${c.id}`}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-600">
            <span className="font-semibold">Năm:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-[#B91C1C]"
            >
              <option value="ALL">Tất cả năm</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Lessons Grid */}
      {filteredLessons.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-500">
          <BookOpen className="w-12 h-12 mx-auto text-gray-300 mb-3" />
          <p className="font-semibold text-gray-700">Không tìm thấy bài học phù hợp</p>
          <p className="text-xs mt-1">Thử thay đổi bộ lọc chuyên đề, năm hoặc từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLessons.map((lesson) => {
            const course = courseMap.get(lesson.courseId);
            const done = completedIds.has(lesson.id);
            return (
              <button
                key={lesson.id}
                onClick={() => onOpenLesson(lesson)}
                className="bg-white rounded-2xl border border-gray-100 shadow-xs hover:shadow-md hover:border-[#B91C1C]/30 transition overflow-hidden text-left flex flex-col cursor-pointer group"
              >
                <div className="h-32 bg-gradient-to-br from-[#0F2C59] to-[#B91C1C] relative overflow-hidden">
                  {lesson.thumbnail || course?.imageUrl ? (
                    <img
                      src={lesson.thumbnail || course?.imageUrl}
                      alt={lesson.title}
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <span
                    className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white flex items-center gap-1 ${
                      done ? 'bg-emerald-600' : 'bg-[#0F2C59]/90'
                    }`}
                  >
                    {done ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Đã hoàn thành
                      </>
                    ) : (
                      'Chưa học'
                    )}
                  </span>
                  <span className="absolute bottom-2.5 left-3 right-3 text-[11px] font-semibold text-[#FEF3C7] truncate">
                    {course?.title || 'Chuyên đề GDCT'}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-gray-900 line-clamp-2 group-hover:text-[#B91C1C] transition">
                      {lesson.title}
                    </h3>
                    {lesson.description && (
                      <p className="text-xs text-gray-500 line-clamp-2 mt-1.5">{lesson.description}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {lesson.durationMinutes || 45} phút
                    </span>
                    <span className="flex items-center gap-1 font-bold text-[#B91C1C]">
                      <PlayCircle className="w-4 h-4" /> Vào học
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
