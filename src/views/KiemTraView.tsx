import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ExamSessionDoc, QuestionItem } from '../types';
import { isExamApplicableForUser } from '../utils/parsers';
import { filterAndRank } from '../utils/searchUtils';

interface KiemTraViewProps {
  onRequestLogin: () => void;
}

type ExamMode = 'overview' | 'taking' | 'result' | 'bank';

export const KiemTraView: React.FC<KiemTraViewProps> = ({ onRequestLogin }) => {
  const {
    examSessions,
    examBanks,
    questions: allQuestions,
    lessons,
    userDoc,
    isAuthenticated,
    userExamResults,
    getQuestionsForBank,
    submitExamResult,
  } = useApp();

  const [mode, setMode] = useState<ExamMode>('overview');
  const [loadingBank, setLoadingBank] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Active exam state
  const [activeExamId, setActiveExamId] = useState('');
  const [activeExamName, setActiveExamName] = useState('');
  const [isOfficial, setIsOfficial] = useState(false);
  const [examQuestions, setExamQuestions] = useState<QuestionItem[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [qIdx, setQIdx] = useState(0);
  const [remainingSecs, setRemainingSecs] = useState(1200);
  const [spentSecs, setSpentSecs] = useState(0);
  const [bankSearch, setBankSearch] = useState('');
  const [showAnswersInBank, setShowAnswersInBank] = useState(false);

  const visibleSessions = useMemo(
    () => examSessions.filter((s) => isExamApplicableForUser(s, userDoc)),
    [examSessions, userDoc]
  );

  // Pool for random practice (from examBanks + examSessions)
  const practicePool = useMemo(() => {
    const pool: QuestionItem[] = [];
    const seen = new Set<string>();
    const add = (q: QuestionItem) => {
      if (!q.cleanQuestion || q.options.length < 2) return;
      const key = q.id || q.cleanQuestion.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        pool.push(q);
      }
    };
    Object.values(examBanks).forEach((list) => list.forEach(add));
    visibleSessions.forEach((s) => {
      s.questionsList.forEach(add);
      if (s.questionIds.length > 0) {
        const set = new Set(s.questionIds);
        allQuestions.filter((q) => set.has(q.id)).forEach(add);
      }
    });
    allQuestions.filter((q) => q.examSessionId || q.bankId).forEach(add);
    return pool;
  }, [examBanks, visibleSessions, allQuestions]);

  // Pool for lesson review (only lesson questions)
  const reviewPool = useMemo(() => {
    const pool: QuestionItem[] = [];
    const seen = new Set<string>();
    const lessonMap = new Map(lessons.map((l) => [l.id, l]));
    const add = (q: QuestionItem) => {
      if (!q.cleanQuestion || q.options.length < 2 || q.bankId || q.examSessionId) return;
      const key = q.id || q.cleanQuestion.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        pool.push(q);
      }
    };
    lessons.forEach((l) => l.questions.forEach((q) => add({ ...q, categoryName: q.categoryName || l.title })));
    allQuestions.forEach((q) => {
      if (q.lessonId && lessonMap.has(q.lessonId)) {
        add({ ...q, categoryName: q.categoryName || lessonMap.get(q.lessonId)?.title || 'Bài học' });
      }
    });
    return pool;
  }, [lessons, allQuestions]);

  // Countdown timer
  useEffect(() => {
    if (mode !== 'taking') return;
    const t = setInterval(() => {
      setRemainingSecs((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          finishExam(true);
          return 0;
        }
        return prev - 1;
      });
      setSpentSecs((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, examQuestions]);

  const finishExam = (auto = false) => {
    const score = examQuestions.reduce((acc, q, idx) => (userAnswers[idx] === q.correctIndex ? acc + 1 : acc), 0);
    setMode('result');
    submitExamResult({
      score,
      totalQuestions: examQuestions.length,
      timeSpentSeconds: spentSecs,
      examId: activeExamId,
      examName: auto ? `${activeExamName} (Tự động nộp khi hết giờ)` : activeExamName,
      isOfficial,
    });
  };

  const startSessionExam = async (session: ExamSessionDoc) => {
    setNotice(null);
    if (!isAuthenticated) {
      onRequestLogin();
      return;
    }
    const now = Date.now();
    const sLower = session.status.toLowerCase();
    const isClosed = ['closed', 'ended', 'finished', 'dong', 'khoa', 'da_ket_thuc', 'hethan'].includes(sLower) || (session.endTime > 0 && now > session.endTime);
    if (isClosed) {
      setNotice(`Đợt kiểm tra "${session.title}" đã kết thúc hoặc đã đóng.`);
      return;
    }
    if (session.startTime > 0 && now < session.startTime) {
      setNotice(`Đợt kiểm tra "${session.title}" chưa tới thời gian mở (${new Date(session.startTime).toLocaleString('vi-VN')}).`);
      return;
    }
    const attempts = userExamResults.filter((r) => r.examId === session.id || r.examName.toLowerCase() === session.title.toLowerCase());
    if (session.maxAttempts > 0 && attempts.length >= session.maxAttempts) {
      setNotice(`Đồng chí đã sử dụng hết ${session.maxAttempts} lượt thi cho đợt kiểm tra này.`);
      return;
    }

    let pool: QuestionItem[] = [...session.questionsList];
    if (pool.length === 0 && session.bankId) {
      setLoadingBank(true);
      pool = await getQuestionsForBank(session.bankId);
      setLoadingBank(false);
    }
    if (pool.length === 0 && session.questionIds.length > 0) {
      const idSet = new Set(session.questionIds);
      pool = allQuestions.filter((q) => idSet.has(q.id));
    }
    if (pool.length === 0) {
      setNotice('Đợt kiểm tra chưa có câu hỏi nào trên hệ thống.');
      return;
    }

    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(session.totalQuestions || 20, pool.length));
    setActiveExamId(session.id);
    setActiveExamName(session.title);
    setIsOfficial(true);
    setExamQuestions(shuffled);
    setUserAnswers({});
    setQIdx(0);
    setRemainingSecs((session.durationMinutes || 20) * 60);
    setSpentSecs(0);
    setMode('taking');
  };

  const startRandomPractice = () => {
    setNotice(null);
    if (!isAuthenticated) {
      onRequestLogin();
      return;
    }
    const source = practicePool.length > 0 ? practicePool : reviewPool;
    if (source.length === 0) {
      setNotice('Chưa có câu hỏi trắc nghiệm nào được đồng bộ từ Web Quản trị.');
      return;
    }
    const picked = [...source].sort(() => Math.random() - 0.5).slice(0, Math.min(20, source.length));
    setActiveExamId(`random_practice_${Date.now()}`);
    setActiveExamName(`Đề thi ${picked.length} câu ngẫu nhiên`);
    setIsOfficial(false);
    setExamQuestions(picked);
    setUserAnswers({});
    setQIdx(0);
    setRemainingSecs(20 * 60);
    setSpentSecs(0);
    setMode('taking');
  };

  const filteredBank = useMemo(() => {
    if (!bankSearch.trim()) return reviewPool;
    return filterAndRank(reviewPool, bankSearch, (q) => [
      { text: q.cleanQuestion, weight: 5 },
      { text: q.categoryName, weight: 2 },
    ]);
  }, [reviewPool, bankSearch]);

  if (mode === 'taking' && examQuestions.length > 0) {
    const q = examQuestions[qIdx];
    const mins = Math.floor(remainingSecs / 60);
    const secs = remainingSecs % 60;
    const answeredCount = Object.keys(userAnswers).length;

    return (
      <div className="space-y-4">
        <div className="bg-[#B91C1C] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div>
            <p className="text-xs text-white/80">{isOfficial ? 'Đợt kiểm tra chính thức' : 'Luyện tập tự do'}</p>
            <h2 className="font-bold text-sm sm:text-base">{activeExamName}</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl font-mono text-sm font-bold">
              <Clock className="w-4 h-4 text-[#D4AF37]" />
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
            <button
              onClick={() => {
                if (window.confirm(`Đồng chí đã trả lời ${answeredCount}/${examQuestions.length} câu. Xác nhận nộp bài?`)) {
                  finishExam(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#c5a02c] text-[#0F2C59] text-xs sm:text-sm font-bold cursor-pointer"
            >
              Nộp bài
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-3 bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span className="font-bold text-[#0F2C59]">
                Câu hỏi {qIdx + 1} / {examQuestions.length}
              </span>
              <span>Đã chọn: {answeredCount}/{examQuestions.length}</span>
            </div>

            <p className="text-base sm:text-lg font-bold text-gray-900 leading-relaxed">{q.cleanQuestion}</p>

            <div className="space-y-2.5">
              {q.options.map((opt, idx) => {
                const selected = userAnswers[qIdx] === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => setUserAnswers((prev) => ({ ...prev, [qIdx]: idx }))}
                    className={`w-full text-left p-4 rounded-xl border-2 text-sm font-medium transition flex items-start gap-3 cursor-pointer ${
                      selected
                        ? 'border-[#B91C1C] bg-red-50/70 text-[#B91C1C]'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        selected ? 'bg-[#B91C1C] text-white' : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <button
                disabled={qIdx === 0}
                onClick={() => setQIdx((i) => Math.max(0, i - 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold disabled:opacity-40 hover:bg-gray-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Câu trước
              </button>
              <button
                disabled={qIdx >= examQuestions.length - 1}
                onClick={() => setQIdx((i) => Math.min(examQuestions.length - 1, i + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-[#0F2C59] text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Câu tiếp <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs h-fit">
            <h3 className="text-xs font-bold text-[#0F2C59] uppercase mb-3">Danh sách câu hỏi</h3>
            <div className="grid grid-cols-5 gap-2">
              {examQuestions.map((_, i) => {
                const answered = userAnswers[i] !== undefined;
                const active = i === qIdx;
                return (
                  <button
                    key={i}
                    onClick={() => setQIdx(i)}
                    className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-[#B91C1C] text-white ring-2 ring-[#B91C1C]/30'
                        : answered
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'result') {
    const score = examQuestions.reduce((acc, q, idx) => (userAnswers[idx] === q.correctIndex ? acc + 1 : acc), 0);
    const percent = examQuestions.length > 0 ? Math.round((score * 100) / examQuestions.length) : 0;
    const passed = percent >= 50;

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center shadow-xs space-y-4">
          <div
            className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center ${
              passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-[#B91C1C]'
            }`}
          >
            {passed ? <Award className="w-9 h-9" /> : <XCircle className="w-9 h-9" />}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-gray-900">{passed ? 'CHÚC MỪNG ĐỒNG CHÍ ĐẠT YÊU CẦU!' : 'CHƯA ĐẠT YÊU CẦU'}</h2>
            <p className="text-sm text-gray-500 mt-1">{activeExamName}</p>
          </div>
          <div className="flex items-center justify-center gap-6 py-2">
            <div>
              <p className="text-xs text-gray-500">Số câu đúng</p>
              <p className="text-2xl font-extrabold text-[#0F2C59]">
                {score} / {examQuestions.length}
              </p>
            </div>
            <div className="h-10 w-px bg-gray-200" />
            <div>
              <p className="text-xs text-gray-500">Tỷ lệ</p>
              <p className={`text-2xl font-extrabold ${passed ? 'text-emerald-700' : 'text-[#B91C1C]'}`}>{percent}%</p>
            </div>
          </div>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => setMode('overview')}
              className="px-5 py-2.5 rounded-xl bg-[#0F2C59] text-white text-sm font-bold cursor-pointer"
            >
              Về danh sách kiểm tra
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#0F2C59]">Chi tiết đáp án</h3>
          {examQuestions.map((q, idx) => {
            const chosen = userAnswers[idx];
            const ok = chosen === q.correctIndex;
            return (
              <div key={q.id + idx} className="bg-white rounded-2xl border border-gray-100 p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-gray-900">
                    Câu {idx + 1}: {q.cleanQuestion}
                  </p>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      ok ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {ok ? 'Đúng' : 'Sai'}
                  </span>
                </div>
                <p className="text-xs text-gray-600">
                  Đồng chí chọn: <strong>{chosen !== undefined ? q.options[chosen] : 'Chưa trả lời'}</strong>
                </p>
                <p className="text-xs text-emerald-700 font-semibold">Đáp án đúng: {q.options[q.correctIndex]}</p>
                {q.explanation && <p className="text-xs text-gray-500 italic">Giải thích: {q.explanation}</p>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (mode === 'bank') {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode('overview')}
              className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-bold text-base text-[#0F2C59]">Ôn tập câu hỏi bài học ({filteredBank.length})</h2>
              <p className="text-xs text-gray-500">Tổng hợp câu hỏi từ các chuyên đề bài học</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Tìm câu hỏi..."
                className="rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#B91C1C]"
              />
            </div>
            <button
              onClick={() => setShowAnswersInBank((v) => !v)}
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold hover:bg-gray-50 cursor-pointer"
            >
              {showAnswersInBank ? 'Ẩn đáp án đúng' : 'Hiện đáp án đúng'}
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {filteredBank.map((q, idx) => (
            <div key={q.id + idx} className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-gray-500">
                <span className="font-semibold text-[#B91C1C]">{q.categoryName || 'Bài học GDCT'}</span>
                <span>Câu #{idx + 1}</span>
              </div>
              <p className="text-sm font-bold text-gray-900">{q.cleanQuestion}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, oIdx) => {
                  const isRight = showAnswersInBank && oIdx === q.correctIndex;
                  return (
                    <div
                      key={oIdx}
                      className={`p-2.5 rounded-xl border text-xs ${
                        isRight ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900' : 'border-gray-100 bg-gray-50'
                      }`}
                    >
                      <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-center gap-2.5 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button onClick={() => setNotice(null)} className="text-xs font-bold underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Quick Practice & Review Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-[#B91C1C] to-[#7F1D1D] text-white rounded-2xl p-5 shadow-md flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">Tự luyện tập</span>
              <h2 className="text-lg font-bold mt-2">Đề thi 20 câu ngẫu nhiên</h2>
              <p className="text-xs text-white/80 mt-1">
                Rút ngẫu nhiên từ ngân hàng câu hỏi kiểm tra ({practicePool.length} câu sẵn có).
              </p>
            </div>
            <Shuffle className="w-8 h-8 text-[#D4AF37] shrink-0" />
          </div>
          <button
            onClick={startRandomPractice}
            className="w-full py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#c5a02c] text-[#0F2C59] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Play className="w-4 h-4" /> Bắt đầu luyện tập
          </button>
        </div>

        <div className="bg-gradient-to-br from-[#0F2C59] to-[#1E3A8A] text-white rounded-2xl p-5 shadow-md flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">Ngân hàng ôn tập</span>
              <h2 className="text-lg font-bold mt-2">Ôn tập câu hỏi bài học</h2>
              <p className="text-xs text-white/80 mt-1">
                Xem toàn bộ {reviewPool.length} câu hỏi trắc nghiệm gắn liền với các bài học chuyên đề.
              </p>
            </div>
            <BookOpen className="w-8 h-8 text-[#D4AF37] shrink-0" />
          </div>
          <button
            onClick={() => setMode('bank')}
            className="w-full py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Mở kho câu hỏi ôn tập
          </button>
        </div>
      </div>

      {/* Official Exam Sessions */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold text-[#0F2C59]">
          Đợt kiểm tra chính thức từ Web Quản trị ({visibleSessions.length})
        </h2>

        {visibleSessions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-gray-500 text-sm">
            Hiện chưa có đợt kiểm tra chính thức nào dành cho đối tượng của đồng chí.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleSessions.map((session) => {
              const now = Date.now();
              const sLow = session.status.toLowerCase();
              const ended =
                ['closed', 'ended', 'finished', 'dong', 'khoa', 'da_ket_thuc'].includes(sLow) ||
                (session.endTime > 0 && now > session.endTime);
              const notStarted = session.startTime > 0 && now < session.startTime;
              const attempts = userExamResults.filter(
                (r) => r.examId === session.id || r.examName.toLowerCase() === session.title.toLowerCase()
              ).length;

              return (
                <div key={session.id} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          ended
                            ? 'bg-gray-100 text-gray-600'
                            : notStarted
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {ended ? 'Đã kết thúc' : notStarted ? 'Sắp diễn ra' : 'Đang mở'}
                      </span>
                      <span className="text-[11px] font-semibold text-[#0F2C59]">
                        Đối tượng: {session.targetAudienceText}
                      </span>
                    </div>
                    <h3 className="font-bold text-base text-gray-900">{session.title}</h3>
                    {session.description && <p className="text-xs text-gray-500 line-clamp-2">{session.description}</p>}
                    <div className="flex flex-wrap gap-3 text-xs text-gray-600 pt-1">
                      <span>⏱ {session.durationMinutes} phút</span>
                      <span>📝 {session.totalQuestions} câu</span>
                      <span>
                        🔁 Đã thi: {attempts}/{session.maxAttempts}
                      </span>
                    </div>
                    {session.endTime > 0 && (
                      <p className="text-[11px] text-gray-500">
                        Hạn chót: {new Date(session.endTime).toLocaleString('vi-VN')}
                      </p>
                    )}
                  </div>

                  <button
                    disabled={loadingBank || ended}
                    onClick={() => startSessionExam(session)}
                    className={`w-full py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                      ended
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-[#B91C1C] hover:bg-[#991B1B] text-white shadow-sm'
                    }`}
                  >
                    {!isAuthenticated ? <Lock className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    {loadingBank ? 'Đang tải đề...' : ended ? 'Đợt thi đã đóng' : 'Tham gia kiểm tra'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
