import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Film,
  Headphones,
  HelpCircle,
  Maximize2,
  Minimize2,
  Presentation,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Lesson } from '../types';
import { parseVideoUrl } from '../utils/videoHelper';

interface LessonPlayerViewProps {
  lesson: Lesson;
  onBack: () => void;
  onRequestLogin: () => void;
}

export const LessonPlayerView: React.FC<LessonPlayerViewProps> = ({ lesson, onBack, onRequestLogin }) => {
  const { contents, slides, videos, audios, storageFiles, questions, progressList, isAuthenticated, updateLessonProgress } =
    useApp();

  const [activeTab, setActiveTab] = useState<'slides' | 'content' | 'video' | 'audio'>('slides');
  const [slideIdx, setSlideIdx] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);
  const [isFullscreenSlide, setIsFullscreenSlide] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);
  const [selectedAudioIdx, setSelectedAudioIdx] = useState(0);

  // Quiz state
  const [quizOpen, setQuizOpen] = useState(false);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizMessage, setQuizMessage] = useState<string | null>(null);
  const [seed, setSeed] = useState(() => Date.now());

  // Progress tracking
  const [viewedSlideIndices, setViewedSlideIndices] = useState<Set<number>>(new Set([0]));
  const [maxScrollRatio, setMaxScrollRatio] = useState(0);
  const contentContainerRef = useRef<HTMLDivElement>(null);

  const lessonSlides = useMemo(
    () => slides.filter((s) => s.lessonId === lesson.id).sort((a, b) => a.order - b.order),
    [slides, lesson.id]
  );
  const lessonContents = useMemo(
    () => contents.filter((c) => c.lessonId === lesson.id).sort((a, b) => a.order - b.order),
    [contents, lesson.id]
  );
  const lessonVideos = useMemo(
    () => videos.filter((v) => v.lessonId === lesson.id).sort((a, b) => a.order - b.order),
    [videos, lesson.id]
  );
  const lessonAudios = useMemo(
    () => audios.filter((a) => a.lessonId === lesson.id).sort((a, b) => a.order - b.order),
    [audios, lesson.id]
  );
  const lessonFiles = useMemo(
    () =>
      storageFiles.filter(
        (f) => f.lessonId === lesson.id || f.entityId === lesson.id
      ),
    [storageFiles, lesson.id]
  );

  const lessonQuestions = useMemo(() => {
    const fromLesson = lesson.questions || [];
    const fromAll = questions.filter(
      (q) =>
        q.lessonId &&
        (q.lessonId.toLowerCase() === lesson.id.toLowerCase() ||
          (lesson.title && q.lessonId.toLowerCase() === lesson.title.toLowerCase()))
    );
    const map = new Map<string, (typeof fromLesson)[0]>();
    [...fromLesson, ...fromAll].forEach((q) => {
      if (q.cleanQuestion && q.options.length >= 2) {
        map.set(q.id || q.cleanQuestion.toLowerCase(), q);
      }
    });
    return Array.from(map.values());
  }, [lesson, questions]);

  const existingProgress = useMemo(
    () =>
      progressList.find(
        (p) =>
          p.lessonId.toLowerCase() === lesson.id.toLowerCase() ||
          (lesson.title && p.lessonId.toLowerCase() === lesson.title.toLowerCase())
      ),
    [progressList, lesson.id, lesson.title]
  );

  const isCompleted = Boolean(
    existingProgress?.completed ||
      existingProgress?.passedQuiz ||
      (existingProgress?.scorePercentage ?? 0) >= 50 ||
      (existingProgress?.score ?? 0) > 0
  );

  // Auto-select first non-empty tab if slides are empty
  useEffect(() => {
    if (lessonSlides.length === 0) {
      if (lessonContents.length > 0 || lessonFiles.length > 0) setActiveTab('content');
      else if (lessonVideos.length > 0) setActiveTab('video');
      else if (lessonAudios.length > 0) setActiveTab('audio');
    }
  }, [lesson.id, lessonSlides.length, lessonContents.length, lessonFiles.length, lessonVideos.length, lessonAudios.length]);

  // Dwell timer for slides (mark viewed after 3s)
  useEffect(() => {
    if (activeTab !== 'slides' || lessonSlides.length === 0) return;
    const t = setTimeout(() => {
      setViewedSlideIndices((prev) => new Set(prev).add(slideIdx));
    }, 3000);
    return () => clearTimeout(t);
  }, [activeTab, slideIdx, lessonSlides.length]);

  const activeQuestion = useMemo(() => {
    if (lessonQuestions.length === 0) return null;
    return lessonQuestions[Math.abs(seed) % lessonQuestions.length];
  }, [lessonQuestions, seed]);

  const handleSubmitQuiz = async () => {
    if (!activeQuestion || selectedOpt === null) return;
    if (!isAuthenticated) {
      onRequestLogin();
      return;
    }
    const isCorrect = selectedOpt === activeQuestion.correctIndex;
    setQuizSubmitted(true);
    const hasSlides = lessonSlides.length === 0 || viewedSlideIndices.size >= lessonSlides.length;
    const hasContent = lessonContents.length === 0 || maxScrollRatio >= 0.7;

    if (isCorrect) {
      const res = await updateLessonProgress({
        lessonId: lesson.id,
        completed: true,
        score: 1,
        totalQuestions: 1,
        viewedSlides: hasSlides,
        readContent: hasContent,
        passedQuiz: true,
      });
      setQuizMessage(
        res.ok
          ? 'Chính xác! Đã ghi nhận hoàn thành 100% bài học lên hệ thống.'
          : res.error || 'Chính xác! Tiến độ đã lưu.'
      );
    } else {
      setQuizMessage('Chưa chính xác! Đồng chí hãy xem lại nội dung bài giảng và thử câu hỏi khác.');
    }
  };

  const handleMarkCompletedWithoutQuiz = async () => {
    if (!isAuthenticated) {
      onRequestLogin();
      return;
    }
    const res = await updateLessonProgress({
      lessonId: lesson.id,
      completed: true,
      viewedSlides: true,
      readContent: true,
      passedQuiz: true,
    });
    if (res.ok) {
      setQuizMessage('Đã ghi nhận hoàn thành bài học lên hệ thống Quản trị!');
    }
  };

  const currentVideo = lessonVideos[selectedVideoIdx];
  const parsedVideo = useMemo(() => parseVideoUrl(currentVideo?.videoUrl || ''), [currentVideo?.videoUrl]);
  const currentAudio = lessonAudios[selectedAudioIdx];

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#B91C1C] text-white shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition shrink-0 cursor-pointer"
              title="Quay lại"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold truncate">{lesson.title || 'Bài giảng chính trị'}</h1>
              <div className="flex items-center gap-2 text-[11px] text-white/80">
                {isCompleted ? (
                  <span className="inline-flex items-center gap-1 text-emerald-200 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Đã hoàn thành (100%)
                  </span>
                ) : (
                  <span>Chưa hoàn thành</span>
                )}
                {lesson.durationMinutes ? <span>• {lesson.durationMinutes} phút</span> : null}
              </div>
            </div>
          </div>

          {lessonQuestions.length > 0 ? (
            <button
              onClick={() => {
                setSelectedOpt(null);
                setQuizSubmitted(false);
                setQuizMessage(null);
                setQuizOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#c5a02c] text-[#0F2C59] font-bold text-xs sm:text-sm px-3.5 py-2 shadow-sm transition shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Kiểm tra bài học</span>
              <span className="sm:hidden">Trắc nghiệm</span>
            </button>
          ) : !isCompleted ? (
            <button
              onClick={handleMarkCompletedWithoutQuiz}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3 py-2 shadow-sm transition shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Hoàn thành bài</span>
            </button>
          ) : null}
        </div>

        {/* Tab Bar */}
        <div className="bg-[#991B1B]/90 border-t border-white/10">
          <div className="max-w-6xl mx-auto px-2 sm:px-4 flex overflow-x-auto no-scrollbar">
            {[
              { id: 'slides', label: `Slide (${lessonSlides.length})`, icon: Presentation },
              { id: 'content', label: `Nội dung & Tài liệu (${lessonContents.length + lessonFiles.length})`, icon: BookOpen },
              { id: 'video', label: `Video (${lessonVideos.length})`, icon: Film },
              { id: 'audio', label: `Audio (${lessonAudios.length})`, icon: Headphones },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition cursor-pointer ${
                    active
                      ? 'border-[#D4AF37] text-[#FEF3C7] bg-white/10'
                      : 'border-transparent text-white/75 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6">
        {/* SLIDES TAB */}
        {activeTab === 'slides' && (
          <div className="space-y-4">
            {lessonSlides.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-500">
                <Presentation className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                <p className="font-semibold text-gray-700">Bài học này chưa có slide trình chiếu</p>
                <p className="text-xs mt-1">Đồng chí vui lòng chuyển sang tab Nội dung & Tài liệu, Video hoặc Audio.</p>
              </div>
            ) : (
              <>
                <div
                  className={`bg-gray-900 rounded-2xl overflow-hidden shadow-lg border border-gray-800 relative ${
                    isFullscreenSlide ? 'fixed inset-0 z-50 rounded-none flex flex-col' : ''
                  }`}
                >
                  <div className="flex items-center justify-between px-4 py-2.5 bg-black/50 text-white text-xs">
                    <span className="font-semibold">
                      Slide {slideIdx + 1} / {lessonSlides.length}
                      {lessonSlides[slideIdx]?.title ? ` — ${lessonSlides[slideIdx].title}` : ''}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setZoomScale((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
                        className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                        title="Thu nhỏ"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <span className="w-11 text-center font-mono">{Math.round(zoomScale * 100)}%</span>
                      <button
                        onClick={() => setZoomScale((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
                        className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                        title="Phóng to"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setIsFullscreenSlide((f) => !f);
                          setZoomScale(1);
                        }}
                        className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                        title="Toàn màn hình"
                      >
                        {isFullscreenSlide ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div
                    className={`relative overflow-auto flex items-center justify-center bg-black ${
                      isFullscreenSlide ? 'flex-1' : 'aspect-video max-h-[68vh]'
                    }`}
                  >
                    <img
                      src={lessonSlides[slideIdx]?.imageUrl}
                      alt={`Slide ${slideIdx + 1}`}
                      style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center center' }}
                      className="max-h-full max-w-full object-contain transition-transform duration-150 select-none"
                    />

                    {slideIdx > 0 && (
                      <button
                        onClick={() => {
                          setSlideIdx((i) => Math.max(0, i - 1));
                          setZoomScale(1);
                        }}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                    )}
                    {slideIdx < lessonSlides.length - 1 && (
                      <button
                        onClick={() => {
                          setSlideIdx((i) => Math.min(lessonSlides.length - 1, i + 1));
                          setZoomScale(1);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    )}
                  </div>

                  {lessonSlides[slideIdx]?.notes && (
                    <div className="bg-[#0F2C59] text-white/90 px-4 py-2.5 text-xs border-t border-white/10">
                      <strong className="text-[#D4AF37]">Ghi chú giảng dạy: </strong>
                      {lessonSlides[slideIdx].notes}
                    </div>
                  )}
                </div>

                {/* Slide thumbnails */}
                <div className="flex gap-2.5 overflow-x-auto pb-2">
                  {lessonSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSlideIdx(idx);
                        setZoomScale(1);
                      }}
                      className={`relative shrink-0 w-28 aspect-video rounded-lg overflow-hidden border-2 transition cursor-pointer ${
                        idx === slideIdx ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/30' : 'border-gray-200 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={s.imageUrl} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-bold text-white">
                        {idx + 1}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* CONTENT & DOCUMENTS TAB */}
        {activeTab === 'content' && (
          <div className="space-y-6">
            {lessonContents.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-[#0F2C59]">Nội dung bài giảng chi tiết</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setFontScale((f) => Math.max(0.85, +(f - 0.1).toFixed(2)))}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-xs font-bold hover:bg-gray-100 cursor-pointer"
                    >
                      A-
                    </button>
                    <span className="text-xs text-gray-500 w-10 text-center">{Math.round(fontScale * 100)}%</span>
                    <button
                      onClick={() => setFontScale((f) => Math.min(1.5, +(f + 0.1).toFixed(2)))}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-xs font-bold hover:bg-gray-100 cursor-pointer"
                    >
                      A+
                    </button>
                  </div>
                </div>

                <div
                  ref={contentContainerRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const ratio = el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 1;
                    setMaxScrollRatio((prev) => Math.max(prev, ratio));
                  }}
                  style={{ fontSize: `${fontScale}rem` }}
                  className="p-5 sm:p-7 space-y-6 max-h-[70vh] overflow-y-auto"
                >
                  {lessonContents.map((sec, idx) => (
                    <article key={sec.id} className="pb-6 border-b border-gray-100 last:border-none last:pb-0">
                      {sec.title && (
                        <h3 className="text-base sm:text-lg font-bold text-[#B91C1C] mb-3">
                          {idx + 1}. {sec.title}
                        </h3>
                      )}
                      {sec.quote && (
                        <blockquote className="mb-3 border-l-4 border-[#D4AF37] bg-amber-50/70 px-4 py-2.5 rounded-r-xl text-sm italic text-amber-950">
                          "{sec.quote}"
                        </blockquote>
                      )}
                      <div
                        className="lesson-html-body text-gray-800"
                        dangerouslySetInnerHTML={{ __html: sec.bodyHtml }}
                      />
                    </article>
                  ))}
                </div>
              </div>
            )}

            {(lessonFiles.length > 0 || lesson.rawPptUrl) && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="text-sm font-bold text-[#0F2C59] mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#B91C1C]" />
                  Tài liệu đính kèm bài giảng
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {lesson.rawPptUrl && (
                    <a
                      href={lesson.rawPptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-gray-200 hover:border-[#B91C1C] hover:bg-red-50/40 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                          <Presentation className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">Tệp bài giảng gốc (PPT/PPTX)</p>
                          <p className="text-xs text-gray-500">Nhấn để tải về hoặc xem</p>
                        </div>
                      </div>
                      <Download className="w-4 h-4 text-gray-400 shrink-0" />
                    </a>
                  )}
                  {lessonFiles.map((file) => (
                    <a
                      key={file.id}
                      href={file.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-gray-200 hover:border-[#0F2C59] hover:bg-blue-50/40 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#0F2C59] flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{file.title || file.fileName}</p>
                          <p className="text-xs text-gray-500 truncate">{file.fileName || 'Tài liệu tham khảo'}</p>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-400 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {lessonContents.length === 0 && lessonFiles.length === 0 && !lesson.rawPptUrl && (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-500">
                <BookOpen className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                <p className="font-semibold text-gray-700">Chưa có văn bản nội dung cho bài học này</p>
              </div>
            )}
          </div>
        )}

        {/* VIDEO TAB */}
        {activeTab === 'video' && (
          <div className="space-y-4">
            {lessonVideos.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-500">
                <Film className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                <p className="font-semibold text-gray-700">Bài học này chưa có video tư liệu</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 bg-black rounded-2xl overflow-hidden shadow-lg">
                  <div className="aspect-video w-full">
                    {parsedVideo.type === 'direct' ? (
                      <video
                        key={parsedVideo.cleanUrl}
                        src={parsedVideo.cleanUrl}
                        controls
                        className="w-full h-full"
                        poster={currentVideo?.thumbnail}
                      />
                    ) : (
                      <iframe
                        key={parsedVideo.embedUrl}
                        src={parsedVideo.embedUrl}
                        title={currentVideo?.title || 'Video bài giảng'}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                      />
                    )}
                  </div>
                  <div className="bg-gray-900 text-white p-4">
                    <h3 className="font-bold text-sm sm:text-base">{currentVideo?.title}</h3>
                    {currentVideo?.description && (
                      <p className="text-xs text-gray-300 mt-1">{currentVideo.description}</p>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-2.5 h-fit">
                  <h4 className="text-sm font-bold text-[#0F2C59]">Danh sách Video ({lessonVideos.length})</h4>
                  {lessonVideos.map((v, idx) => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVideoIdx(idx)}
                      className={`w-full text-left p-3 rounded-xl border transition flex items-center gap-3 cursor-pointer ${
                        idx === selectedVideoIdx
                          ? 'border-[#B91C1C] bg-red-50/70 text-[#B91C1C]'
                          : 'border-gray-100 hover:bg-gray-50'
                      }`}
                    >
                      <Film className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-semibold line-clamp-2">{v.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* AUDIO TAB */}
        {activeTab === 'audio' && (
          <div className="space-y-4">
            {lessonAudios.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-500">
                <Headphones className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                <p className="font-semibold text-gray-700">Bài học này chưa có tệp âm thanh</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
                {currentAudio && (
                  <div className="rounded-2xl bg-gradient-to-r from-[#0F2C59] to-[#1E3A8A] p-5 text-white space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                        <Headphones className="w-6 h-6 text-[#D4AF37]" />
                      </div>
                      <div>
                        <p className="text-xs text-white/75 uppercase tracking-wider font-semibold">Đang phát Audio</p>
                        <h3 className="font-bold text-base">{currentAudio.title}</h3>
                      </div>
                    </div>
                    <audio key={currentAudio.audioUrl} src={currentAudio.audioUrl} controls className="w-full" />
                  </div>
                )}

                <div className="space-y-2">
                  {lessonAudios.map((a, idx) => (
                    <button
                      key={a.id}
                      onClick={() => setSelectedAudioIdx(idx)}
                      className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                        idx === selectedAudioIdx ? 'border-[#B91C1C] bg-red-50/70' : 'border-gray-100 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Headphones className="w-4 h-4 text-[#B91C1C] shrink-0" />
                        <span className="text-sm font-semibold truncate">{a.title}</span>
                      </div>
                      <span className="text-xs text-gray-500">Bài {idx + 1}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Quiz Modal */}
      {quizOpen && activeQuestion && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-[#0F2C59] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Câu hỏi đánh giá nhận thức</h3>
                <p className="text-xs text-white/75">Trả lời đúng để ghi nhận hoàn thành bài học</p>
              </div>
              <button
                onClick={() => setQuizOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-sm sm:text-base font-bold text-gray-900 leading-relaxed">{activeQuestion.cleanQuestion}</p>

              <div className="space-y-2.5">
                {activeQuestion.options.map((opt, idx) => {
                  const isSel = selectedOpt === idx;
                  const isCorrect = idx === activeQuestion.correctIndex;
                  let cls = 'border-gray-200 bg-white hover:bg-gray-50';
                  if (quizSubmitted) {
                    if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                    else if (isSel) cls = 'border-red-500 bg-red-50 text-red-900';
                  } else if (isSel) {
                    cls = 'border-[#B91C1C] bg-red-50/70 text-[#B91C1C]';
                  }

                  return (
                    <button
                      key={idx}
                      disabled={quizSubmitted}
                      onClick={() => setSelectedOpt(idx)}
                      className={`w-full text-left p-3.5 rounded-xl border-2 text-sm font-medium transition flex items-start gap-3 cursor-pointer ${cls}`}
                    >
                      <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-bold shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {quizMessage && (
                <div
                  className={`p-3.5 rounded-xl text-xs font-semibold ${
                    selectedOpt === activeQuestion.correctIndex
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}
                >
                  {quizMessage}
                  {activeQuestion.explanation && (
                    <p className="mt-1 font-normal text-gray-700">Giải thích: {activeQuestion.explanation}</p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                {quizSubmitted && selectedOpt !== activeQuestion.correctIndex && (
                  <button
                    onClick={() => {
                      setSeed(Date.now());
                      setSelectedOpt(null);
                      setQuizSubmitted(false);
                      setQuizMessage(null);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold hover:bg-gray-50 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" /> Thử câu khác
                  </button>
                )}
                {!quizSubmitted ? (
                  <button
                    disabled={selectedOpt === null}
                    onClick={handleSubmitQuiz}
                    className="px-5 py-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Nộp bài
                  </button>
                ) : (
                  <button
                    onClick={() => setQuizOpen(false)}
                    className="px-5 py-2.5 rounded-xl bg-[#0F2C59] text-white text-sm font-bold cursor-pointer"
                  >
                    Đóng
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
