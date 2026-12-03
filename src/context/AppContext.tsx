import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, updatePassword } from 'firebase/auth';
import { auth, db, FIREBASE_PROJECT_ID } from '../services/firebase';
import {
  AudioItem,
  BannerItem,
  ContentItem,
  Course,
  ExamResultDoc,
  ExamSessionDoc,
  InternalBroadcastItem,
  Lesson,
  NotificationItem,
  ProgressDoc,
  QuestionItem,
  SlideItem,
  StorageFileItem,
  UserDoc,
  VideoItem,
} from '../types';
import {
  DEFAULT_MILITARY_BANNERS,
  extractQuestionsFromBankDoc,
  isNotificationForCurrentUser,
  isUserDocLocked,
  parseAudioDoc,
  parseBannerDoc,
  parseContentDoc,
  parseCourseDoc,
  parseExamResultDoc,
  parseExamSessionDoc,
  parseInternalBroadcastDoc,
  parseLessonDoc,
  parseNotificationDoc,
  parseProgressDoc,
  parseQuestionDoc,
  parseSlideDoc,
  parseStorageFileDoc,
  parseUserDoc,
  parseVideoDoc,
} from '../utils/parsers';

const SESSION_STORAGE_KEY = 'gdctv4_web_session';
const RECENT_LESSONS_KEY = 'gdctv4_recent_lessons';
const GUEST_PROGRESS_KEY = 'gdctv4_guest_progress';
const READ_NOTIFS_PREFIX = 'gdctv4_read_notifs_';

interface AppContextValue {
  firebaseStatus: string;
  isLoading: boolean;
  userDoc: UserDoc | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  accountLockedMessage: string | null;
  clearAccountLockedMessage: () => void;

  courses: Course[];
  lessons: Lesson[];
  contents: ContentItem[];
  slides: SlideItem[];
  videos: VideoItem[];
  audios: AudioItem[];
  storageFiles: StorageFileItem[];
  banners: BannerItem[];
  questions: QuestionItem[];
  examSessions: ExamSessionDoc[];
  examBanks: Record<string, QuestionItem[]>;
  broadcasts: InternalBroadcastItem[];
  progressList: ProgressDoc[];
  userExamResults: ExamResultDoc[];
  notifications: NotificationItem[];
  unreadCount: number;
  recentLessonIds: string[];

  login: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateAvatar: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
  resetAvatar: () => Promise<void>;
  changePassword: (oldPass: string, newPass: string) => Promise<{ ok: boolean; error?: string }>;
  recordLessonViewed: (lessonId: string) => void;
  updateLessonProgress: (params: {
    lessonId: string;
    completed: boolean;
    score?: number | null;
    totalQuestions?: number | null;
    viewedSlides?: boolean;
    readContent?: boolean;
    passedQuiz?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  getQuestionsForBank: (bankId: string) => Promise<QuestionItem[]>;
  submitExamResult: (params: {
    score: number;
    totalQuestions: number;
    timeSpentSeconds: number;
    examId?: string;
    examName?: string;
    isOfficial?: boolean;
  }) => Promise<void>;
  sendFeedback: (params: {
    title: string;
    content: string;
    type: string;
    images?: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseStatus, setFirebaseStatus] = useState<string>('INITIALIZING');
  const [isLoading, setIsLoading] = useState(true);
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [accountLockedMessage, setAccountLockedMessage] = useState<string | null>(null);
  const localSessionIdRef = useRef<string>('');

  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [slides, setSlides] = useState<SlideItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [storageFiles, setStorageFiles] = useState<StorageFileItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>(DEFAULT_MILITARY_BANNERS);
  const [rawQuestions, setRawQuestions] = useState<QuestionItem[]>([]);
  const [examSessions, setExamSessions] = useState<ExamSessionDoc[]>([]);
  const [examBanks, setExamBanks] = useState<Record<string, QuestionItem[]>>({});
  const [broadcasts, setBroadcasts] = useState<InternalBroadcastItem[]>([]);
  const [firestoreNotifs, setFirestoreNotifs] = useState<NotificationItem[]>([]);
  const [progressList, setProgressList] = useState<ProgressDoc[]>([]);
  const [userExamResults, setUserExamResults] = useState<ExamResultDoc[]>([]);
  const [recentLessonIds, setRecentLessonIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_LESSONS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [readVersion, setReadVersion] = useState(0);

  const isAuthenticated = Boolean(userDoc && userDoc.id && userDoc.id !== 'guest');

  // Restore saved session on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.user?.id) {
          localSessionIdRef.current = parsed.sessionId || '';
          setUserDoc(parsed.user);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Load guest progress if not signed in
  const getGuestProgress = useCallback((): ProgressDoc[] => {
    try {
      const raw = localStorage.getItem(GUEST_PROGRESS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }, []);

  const mergeQuestionsList = useCallback((incoming: QuestionItem[]) => {
    const valid = incoming.filter((q) => q.cleanQuestion && q.options.length >= 2);
    if (valid.length === 0) return;
    setRawQuestions((prev) => {
      const map = new Map<string, QuestionItem>();
      prev.forEach((q) => map.set(q.id || q.cleanQuestion.toLowerCase(), q));
      valid.forEach((q) => map.set(q.id || q.cleanQuestion.toLowerCase(), q));
      return Array.from(map.values());
    });
  }, []);

  // Main Firestore realtime listeners (shared with Android app)
  useEffect(() => {
    const unsubs: (() => void)[] = [];
    setFirebaseStatus(`CONNECTED (${FIREBASE_PROJECT_ID})`);

    // 1. courses
    unsubs.push(
      onSnapshot(
        collection(db, 'courses'),
        (snap) => {
          const list = snap.docs.map(parseCourseDoc).filter((x): x is Course => Boolean(x));
          setCourses((prev) => {
            const map = new Map<string, Course>();
            prev.forEach((c) => map.set(c.id, c));
            list.forEach((c) => map.set(c.id, c));
            return Array.from(map.values()).sort((a, b) => a.order - b.order);
          });
          setIsLoading(false);
        },
        () => setIsLoading(false)
      )
    );

    // 2. lessons + collectionGroup fallback
    const handleLessons = (items: Lesson[]) => {
      if (items.length === 0) return;
      setLessons((prev) => {
        const map = new Map<string, Lesson>();
        prev.forEach((l) => map.set(l.id, l));
        items.forEach((l) => map.set(l.id, l));
        return Array.from(map.values()).sort((a, b) => a.order - b.order);
      });
      const embedded = items.flatMap((l) => l.questions);
      if (embedded.length > 0) mergeQuestionsList(embedded);
    };

    unsubs.push(
      onSnapshot(collection(db, 'lessons'), (snap) => {
        handleLessons(snap.docs.map(parseLessonDoc).filter((x): x is Lesson => Boolean(x)));
      })
    );
    unsubs.push(
      onSnapshot(
        collectionGroup(db, 'lessons'),
        (snap) => {
          handleLessons(snap.docs.map(parseLessonDoc).filter((x): x is Lesson => Boolean(x)));
        },
        () => {}
      )
    );

    // 3. contents, slides, videos, audios, documents
    unsubs.push(
      onSnapshot(collection(db, 'contents'), (snap) => {
        setContents(snap.docs.map(parseContentDoc).filter((x): x is ContentItem => Boolean(x)));
      })
    );
    unsubs.push(
      onSnapshot(collection(db, 'slides'), (snap) => {
        setSlides(snap.docs.map(parseSlideDoc).filter((x): x is SlideItem => Boolean(x)));
      })
    );
    unsubs.push(
      onSnapshot(collection(db, 'videos'), (snap) => {
        setVideos(snap.docs.map(parseVideoDoc).filter((x): x is VideoItem => Boolean(x)));
      })
    );
    unsubs.push(
      onSnapshot(collection(db, 'audios'), (snap) => {
        setAudios(snap.docs.map(parseAudioDoc).filter((x): x is AudioItem => Boolean(x)));
      })
    );
    unsubs.push(
      onSnapshot(collection(db, 'documents'), (snap) => {
        setStorageFiles(snap.docs.map(parseStorageFileDoc).filter((x): x is StorageFileItem => Boolean(x)));
      })
    );

    // 4. banners
    unsubs.push(
      onSnapshot(collection(db, 'banners'), (snap) => {
        const list = snap.docs
          .map(parseBannerDoc)
          .filter((x): x is BannerItem => Boolean(x && x.active))
          .sort((a, b) => a.order - b.order)
          .slice(0, 5);
        setBanners(list.length > 0 ? list : DEFAULT_MILITARY_BANNERS);
      })
    );

    // 5. notifications
    unsubs.push(
      onSnapshot(collection(db, 'notifications'), (snap) => {
        setFirestoreNotifs(snap.docs.map(parseNotificationDoc));
      })
    );

    // 6. questions
    ['questions', 'exam_questions', 'cauHoi'].forEach((collName) => {
      unsubs.push(
        onSnapshot(
          collection(db, collName),
          (snap) => {
            const list = snap.docs.map(parseQuestionDoc).filter((x): x is QuestionItem => Boolean(x));
            mergeQuestionsList(list);
          },
          () => {}
        )
      );
    });

    // 7. exam_sessions
    unsubs.push(
      onSnapshot(collection(db, 'exam_sessions'), (snap) => {
        const list = snap.docs.map(parseExamSessionDoc).sort((a, b) => b.createdAt - a.createdAt);
        setExamSessions(list);
      })
    );

    // 8. exam_banks
    unsubs.push(
      onSnapshot(collection(db, 'exam_banks'), (snap) => {
        const nextMap: Record<string, QuestionItem[]> = {};
        snap.docs.forEach((d) => {
          const qs = extractQuestionsFromBankDoc(d);
          const bId = String(d.data()?.bankId || d.data()?.bank_id || d.id).trim();
          if (qs.length > 0 && bId) {
            nextMap[bId] = qs;
          }
        });
        setExamBanks((prev) => ({ ...prev, ...nextMap }));
      })
    );

    // 9. radio_broadcasts
    unsubs.push(
      onSnapshot(collection(db, 'radio_broadcasts'), (snap) => {
        const list = snap.docs
          .map(parseInternalBroadcastDoc)
          .filter((b) => b.status.toUpperCase() !== 'ARCHIVED' && b.status.toUpperCase() !== 'DRAFT')
          .sort((a, b) => b.createdAt - a.createdAt);
        if (list.length > 0) {
          setBroadcasts(list);
        } else {
          // Fallback to 'broadcasts' if radio_broadcasts is empty
          getDocs(collection(db, 'broadcasts'))
            .then((bSnap) => {
              const bList = bSnap.docs.map(parseInternalBroadcastDoc).sort((a, b) => b.createdAt - a.createdAt);
              if (bList.length > 0) setBroadcasts(bList);
            })
            .catch(() => {});
        }
      })
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [mergeQuestionsList]);

  // User-specific realtime monitoring: lock status, single-device session, progress, exam results
  useEffect(() => {
    if (!userDoc || !userDoc.id || userDoc.id === 'guest') {
      setProgressList(getGuestProgress());
      setUserExamResults([]);
      return;
    }

    const uid = userDoc.id;
    const email = userDoc.email || '';
    const name = userDoc.name || '';

    const kickOut = (reason: string) => {
      localSessionIdRef.current = '';
      localStorage.removeItem(SESSION_STORAGE_KEY);
      setUserDoc(null);
      setProgressList([]);
      setUserExamResults([]);
      signOut(auth).catch(() => {});
      setAccountLockedMessage(reason);
    };

    const unsubUser = onSnapshot(doc(db, 'users', uid), (snap) => {
      if (!snap.exists()) {
        if (!snap.metadata.fromCache) {
          kickOut('Tài khoản của đồng chí đã bị xóa khỏi hệ thống bởi Quản trị viên.');
        }
        return;
      }
      if (isUserDocLocked(snap)) {
        kickOut('Tài khoản của đồng chí đã bị Quản trị viên trên Web khóa.');
        return;
      }
      const data = snap.data() || {};
      const remoteSession = data.currentSessionId || data.sessionId || data.activeSessionId;
      if (remoteSession && localSessionIdRef.current && remoteSession !== localSessionIdRef.current) {
        const otherDevice = data.lastDeviceId || 'thiết bị khác';
        kickOut(`Tài khoản vừa đăng nhập trên ${otherDevice}. Phiên trên thiết bị này đã tự động kết thúc.`);
        return;
      }
      const parsed = parseUserDoc(snap);
      setUserDoc(parsed);
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ user: parsed, sessionId: localSessionIdRef.current })
      );
    });

    const unsubProgress = onSnapshot(collection(db, 'progress'), (snap) => {
      const list = snap.docs
        .filter((d) => {
          const data = d.data();
          const dUid = data.userId || data.user_id || data.nguoiDungId || '';
          const dEmail = data.userEmail || '';
          return dUid === uid || (email && dEmail.toLowerCase() === email.toLowerCase()) || d.id.startsWith(`${uid}_`);
        })
        .map(parseProgressDoc);
      setProgressList(list);
    });

    const unsubResults = onSnapshot(collection(db, 'ket_qua_thi'), (snap) => {
      const list = snap.docs
        .filter((d) => {
          const data = d.data();
          const dUid = data.userId || data.user_id || data.nguoiDungId || '';
          const dEmail = data.userEmail || data.email || '';
          const dName = data.userName || data.hoTen || '';
          return (
            dUid === uid ||
            (email && dEmail.toLowerCase() === email.toLowerCase()) ||
            (name && dName.toLowerCase() === name.toLowerCase())
          );
        })
        .map(parseExamResultDoc)
        .sort((a, b) => b.timestamp - a.timestamp);
      setUserExamResults(list);
    });

    return () => {
      unsubUser();
      unsubProgress();
      unsubResults();
    };
  }, [userDoc?.id, getGuestProgress]);

  // Combined notifications (admin + study reminders)
  const { notifications, unreadCount } = useMemo(() => {
    const uid = userDoc?.id || '';
    const email = userDoc?.email || '';
    const name = userDoc?.name || '';
    const grp = userDoc?.targetGroup || userDoc?.targetAudience || '';

    const adminNotifs = firestoreNotifs.filter((n) =>
      isNotificationForCurrentUser(n, uid, email, name, grp, isAuthenticated)
    );

    const completedIds = new Set(progressList.filter((p) => p.completed).map((p) => p.lessonId));
    const incomplete = lessons.filter((l) => !completedIds.has(l.id));

    const reminders: NotificationItem[] = incomplete.map((l) => ({
      id: `reminder_${l.id}`,
      title: `Thiếu tiến độ: ${l.title}`,
      message: 'Đồng chí chưa hoàn thành bài học này. Nhấn để tiếp tục học và ghi nhận kết quả.',
      type: 'reminder',
      targetUserIds: [],
      targetLessonId: l.id,
      targetCourseId: l.courseId,
      images: [],
      timestamp: Date.now() - 3600000 * 4,
      isRead: false,
      priority: 'high',
    }));

    const readKey = `${READ_NOTIFS_PREFIX}${uid || 'guest'}`;
    let readSet = new Set<string>();
    try {
      const raw = localStorage.getItem(readKey);
      if (raw) readSet = new Set(JSON.parse(raw));
    } catch {
      // ignore
    }

    const combined = [...reminders, ...adminNotifs]
      .map((n) => ({ ...n, isRead: readSet.has(n.id) }))
      .sort((a, b) => {
        const pRank = (p: string) => (p.toLowerCase() === 'urgent' ? 2 : p.toLowerCase() === 'high' ? 1 : 0);
        return pRank(b.priority) - pRank(a.priority) || Number(a.isRead) - Number(b.isRead) || b.timestamp - a.timestamp;
      });

    return {
      notifications: combined,
      unreadCount: combined.filter((n) => !n.isRead).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firestoreNotifs, lessons, progressList, userDoc, isAuthenticated, readVersion]);

  const login = async (identifier: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    const trimmed = identifier.trim();
    const pass = password.trim();
    if (!trimmed || !pass) return { ok: false, error: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu!' };

    setAuthLoading(true);
    try {
      const snap = await getDocs(collection(db, 'users'));
      let matchedDoc = snap.docs.find((d) => {
        const data = d.data();
        const email = String(data.email || '');
        const username = String(data.username || data.account || data.taiKhoan || '');
        const phone = String(data.phone || data.soDienThoai || '');
        const code = String(data.code || data.maHocVien || '');
        return (
          email.toLowerCase() === trimmed.toLowerCase() ||
          username.toLowerCase() === trimmed.toLowerCase() ||
          phone === trimmed ||
          code.toLowerCase() === trimmed.toLowerCase() ||
          d.id.toLowerCase() === trimmed.toLowerCase() ||
          (!trimmed.includes('@') && email.toLowerCase().startsWith(`${trimmed.toLowerCase()}@`))
        );
      });

      if (!matchedDoc) {
        const accSnap = await getDocs(collection(db, 'accounts')).catch(() => null);
        if (accSnap) {
          matchedDoc = accSnap.docs.find((d) => {
            const data = d.data();
            const email = String(data.email || '');
            const username = String(data.username || data.account || '');
            return (
              email.toLowerCase() === trimmed.toLowerCase() ||
              username.toLowerCase() === trimmed.toLowerCase() ||
              d.id.toLowerCase() === trimmed.toLowerCase()
            );
          });
        }
      }

      if (!matchedDoc) {
        return {
          ok: false,
          error: 'Tài khoản chưa được đăng ký bởi hệ thống Web Quản trị. Vui lòng liên hệ cán bộ quản trị!',
        };
      }

      const freshSnap = await getDoc(matchedDoc.ref).catch(() => matchedDoc!);
      if (isUserDocLocked(freshSnap)) {
        return {
          ok: false,
          error: 'Tài khoản của đồng chí đang bị khóa trên hệ thống Web. Vui lòng liên hệ cán bộ quản trị!',
        };
      }

      const data = freshSnap.data() || {};
      const savedPass = data.password || data.matKhau || data.pass || data.mat_khau;
      if (savedPass && String(savedPass) !== pass) {
        return { ok: false, error: 'Mật khẩu không chính xác. Vui lòng kiểm tra lại!' };
      }

      // Optional Firebase Auth background sign-in
      const emailToTry = data.email || (!trimmed.includes('@') ? `${trimmed.toLowerCase()}@gdctvung4.vn` : trimmed);
      signInWithEmailAndPassword(auth, emailToTry, pass).catch(() => {});

      const newSessionId = crypto.randomUUID ? crypto.randomUUID() : `web_${Date.now()}_${Math.random()}`;
      localSessionIdRef.current = newSessionId;
      const deviceInfo = `Web (${navigator.platform || 'Browser'})`;

      await setDoc(
        doc(db, 'users', freshSnap.id),
        {
          currentSessionId: newSessionId,
          lastLoginAt: Date.now(),
          lastDeviceId: deviceInfo,
        },
        { merge: true }
      ).catch(() => {});

      const parsedUser = parseUserDoc(freshSnap);
      setAccountLockedMessage(null);
      setUserDoc(parsedUser);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ user: parsedUser, sessionId: newSessionId }));

      // Sync any pending guest progress
      const guestItems = getGuestProgress();
      if (guestItems.length > 0) {
        for (const item of guestItems) {
          const docKey = `${parsedUser.id}_${item.lessonId}`;
          await setDoc(
            doc(db, 'progress', docKey),
            {
              userId: parsedUser.id,
              userName: parsedUser.name,
              userEmail: parsedUser.email,
              unit: parsedUser.unit,
              lessonId: item.lessonId,
              completed: item.completed,
              score: item.score ?? null,
              totalQuestions: item.totalQuestions ?? null,
              scorePercentage: item.scorePercentage ?? null,
              viewedSlides: item.viewedSlides,
              readContent: item.readContent,
              passedQuiz: item.passedQuiz,
              updatedAt: Date.now(),
              source: 'web_app',
            },
            { merge: true }
          ).catch(() => {});
        }
        localStorage.removeItem(GUEST_PROGRESS_KEY);
      }

      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Không thể kết nối máy chủ quản trị.' };
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    const uid = userDoc?.id;
    if (uid && uid !== 'guest') {
      await updateDoc(doc(db, 'users', uid), { currentSessionId: '' }).catch(() => {});
    }
    await signOut(auth).catch(() => {});
    localSessionIdRef.current = '';
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setUserDoc(null);
    setProgressList(getGuestProgress());
    setUserExamResults([]);
  };

  const updateAvatar = async (dataUrl: string): Promise<{ ok: boolean; error?: string }> => {
    if (!userDoc?.id) return { ok: false, error: 'Chưa đăng nhập' };
    try {
      const updates = {
        avatarUrl: dataUrl,
        avatar: dataUrl,
        avatarBase64: dataUrl,
        updatedAt: Date.now(),
      };
      await setDoc(doc(db, 'users', userDoc.id), updates, { merge: true });
      const next = { ...userDoc, avatarUrl: dataUrl };
      setUserDoc(next);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ user: next, sessionId: localSessionIdRef.current }));
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Lỗi cập nhật ảnh đại diện' };
    }
  };

  const resetAvatar = async () => {
    if (!userDoc?.id) return;
    await setDoc(doc(db, 'users', userDoc.id), { avatarUrl: '', avatar: '', avatarBase64: '' }, { merge: true }).catch(() => {});
    const next = { ...userDoc, avatarUrl: '' };
    setUserDoc(next);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ user: next, sessionId: localSessionIdRef.current }));
  };

  const changePassword = async (oldPass: string, newPass: string): Promise<{ ok: boolean; error?: string }> => {
    if (!userDoc?.id) return { ok: false, error: 'Vui lòng đăng nhập để đổi mật khẩu' };
    if (!oldPass.trim() || !newPass.trim()) return { ok: false, error: 'Mật khẩu không được để trống' };
    if (newPass.trim().length < 4) return { ok: false, error: 'Mật khẩu mới phải có ít nhất 4 ký tự' };
    try {
      const snap = await getDoc(doc(db, 'users', userDoc.id));
      if (!snap.exists()) return { ok: false, error: 'Không tìm thấy tài khoản' };
      const data = snap.data() || {};
      const savedPass = data.password || data.matKhau || data.pass || data.mat_khau;
      if (savedPass && String(savedPass) !== oldPass.trim()) {
        return { ok: false, error: 'Mật khẩu cũ không chính xác' };
      }
      if (auth.currentUser) {
        await updatePassword(auth.currentUser, newPass.trim()).catch(() => {});
      }
      await setDoc(
        doc(db, 'users', userDoc.id),
        {
          password: newPass.trim(),
          matKhau: newPass.trim(),
          passwordChangedAt: new Date().toISOString(),
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Lỗi đổi mật khẩu' };
    }
  };

  const recordLessonViewed = useCallback((lessonId: string) => {
    if (!lessonId) return;
    setRecentLessonIds((prev) => {
      const next = [lessonId, ...prev.filter((id) => id !== lessonId)].slice(0, 20);
      localStorage.setItem(RECENT_LESSONS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const updateLessonProgress = async (params: {
    lessonId: string;
    completed: boolean;
    score?: number | null;
    totalQuestions?: number | null;
    viewedSlides?: boolean;
    readContent?: boolean;
    passedQuiz?: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    const { lessonId, completed, score = null, totalQuestions = null, viewedSlides = true, readContent = true, passedQuiz = true } = params;
    const percent = score !== null && totalQuestions && totalQuestions > 0 ? Math.round((score * 100) / totalQuestions) : null;

    if (!userDoc?.id || userDoc.id === 'guest') {
      const current = getGuestProgress().filter((p) => p.lessonId !== lessonId);
      const item: ProgressDoc = {
        id: `guest_${lessonId}`,
        userId: 'guest',
        lessonId,
        completed,
        score,
        totalQuestions,
        scorePercentage: percent,
        viewedSlides,
        readContent,
        passedQuiz,
        updatedAt: Date.now(),
      };
      const updated = [item, ...current];
      localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(updated));
      setProgressList(updated);
      return { ok: false, error: 'Đã lưu tạm cục bộ. Đăng nhập tài khoản để đồng bộ lên hệ thống Quản trị!' };
    }

    try {
      const lessonObj = lessons.find((l) => l.id === lessonId);
      const lessonTitle = lessonObj?.title || 'Bài học chính trị';
      const now = Date.now();
      const docKey = `${userDoc.id}_${lessonId}`;
      const payload: Record<string, any> = {
        userId: userDoc.id,
        user_id: userDoc.id,
        userName: userDoc.name || 'Đồng chí Vùng 4',
        userEmail: userDoc.email || '',
        unit: userDoc.unit || 'Vùng 4 Hải Quân',
        donVi: userDoc.unit || 'Vùng 4 Hải Quân',
        rank: userDoc.rank || '',
        role: userDoc.role || 'Đồng chí',
        lessonId,
        lesson_id: lessonId,
        baiHocId: lessonId,
        lessonTitle,
        tenBaiHoc: lessonTitle,
        completed,
        hoanThanh: completed,
        isCompleted: completed,
        viewedSlides,
        daXemSlide: viewedSlides,
        readContent,
        daDocNoiDung: readContent,
        passedQuiz,
        daDat: passedQuiz,
        status: completed ? 'completed' : 'in_progress',
        trangThai: completed ? 'Đã hoàn thành' : 'Đang học',
        updatedAt: now,
        device: 'Web App GDCT V4',
        source: 'web_app',
      };
      if (completed) {
        payload.completedAt = now;
        payload.thoiGianHoanThanh = now;
      }
      if (score !== null) {
        payload.score = score;
        payload.diem = score;
        payload.correctAnswers = score;
        payload.totalQuestions = totalQuestions ?? 0;
        payload.tongSoCau = totalQuestions ?? 0;
        payload.scorePercentage = percent ?? 100;
        payload.phanTramDiem = percent ?? 100;
        payload.passed = score / Math.max(totalQuestions ?? 1, 1) >= 0.5;
      }

      await setDoc(doc(db, 'progress', docKey), payload, { merge: true });
      await setDoc(doc(db, 'tienDoHocTap', docKey), payload, { merge: true }).catch(() => {});
      await setDoc(
        doc(db, 'users', userDoc.id),
        {
          lastLessonId: lessonId,
          lastLessonTitle: lessonTitle,
          lastStudiedAt: now,
          updatedAt: now,
          ...(score !== null ? { lastScore: score, lastScorePercentage: percent ?? 100 } : {}),
        },
        { merge: true }
      ).catch(() => {});
      await addDoc(collection(db, 'study_logs'), {
        userId: userDoc.id,
        userName: userDoc.name || 'Đồng chí Vùng 4',
        userEmail: userDoc.email || '',
        unit: userDoc.unit || 'Vùng 4 Hải Quân',
        lessonId,
        lessonTitle,
        action: completed ? 'COMPLETED_LESSON' : 'STUDYING',
        score: score ?? 0,
        totalQuestions: totalQuestions ?? 0,
        scorePercentage: percent ?? 0,
        viewedSlides,
        readContent,
        passedQuiz,
        timestamp: now,
        createdAt: now,
      }).catch(() => {});

      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Lỗi lưu tiến độ' };
    }
  };

  const getQuestionsForBank = async (bankId: string): Promise<QuestionItem[]> => {
    const bId = bankId.trim();
    if (!bId) return [];
    if (examBanks[bId]?.length) return examBanks[bId];

    const found: QuestionItem[] = [];
    const seen = new Set<string>();
    const addUnique = (items: QuestionItem[]) => {
      items.forEach((q) => {
        const key = q.id || q.cleanQuestion.toLowerCase();
        if (!seen.has(key) && q.cleanQuestion && q.options.length >= 2) {
          seen.add(key);
          found.push(q);
        }
      });
    };

    try {
      const bankSnap = await getDoc(doc(db, 'exam_banks', bId));
      if (bankSnap.exists()) addUnique(extractQuestionsFromBankDoc(bankSnap));

      if (found.length === 0) {
        for (const sub of ['questions', 'cauHoi', 'exam_questions']) {
          const subSnap = await getDocs(collection(db, 'exam_banks', bId, sub)).catch(() => null);
          if (subSnap && !subSnap.empty) {
            addUnique(
              subSnap.docs.map(parseQuestionDoc).filter((x): x is QuestionItem => Boolean(x)).map((q) => ({ ...q, bankId: bId }))
            );
          }
        }
      }
      if (found.length === 0) {
        const qSnap = await getDocs(query(collection(db, 'exam_questions'), where('bankId', '==', bId))).catch(() => null);
        if (qSnap && !qSnap.empty) {
          addUnique(qSnap.docs.map(parseQuestionDoc).filter((x): x is QuestionItem => Boolean(x)));
        }
      }
      if (found.length === 0) {
        addUnique(rawQuestions.filter((q) => q.bankId === bId || q.examSessionId === bId));
      }
    } catch {
      // ignore
    }

    if (found.length > 0) {
      setExamBanks((prev) => ({ ...prev, [bId]: found }));
    }
    return found;
  };

  const submitExamResult = async (params: {
    score: number;
    totalQuestions: number;
    timeSpentSeconds: number;
    examId?: string;
    examName?: string;
    isOfficial?: boolean;
  }) => {
    const { score, totalQuestions, timeSpentSeconds, examId = '', examName = 'Luyện tập ngẫu nhiên', isOfficial = false } = params;
    const percent = totalQuestions > 0 ? Math.round((score * 100) / totalQuestions) : 0;
    const passed = percent >= 50;
    const now = Date.now();
    const uid = userDoc?.id || 'guest';

    const logData = {
      userId: uid,
      userName: userDoc?.name || 'Chiến sĩ Vùng 4',
      userEmail: userDoc?.email || '',
      userUnit: userDoc?.unit || 'Vùng 4 Hải Quân',
      userRank: userDoc?.rank || '',
      targetGroup: userDoc?.targetAudience || '',
      examId,
      examName,
      score,
      totalQuestions,
      scorePercentage: percent,
      passed,
      timeSpentSeconds,
      timestamp: now,
      isOfficial,
      examType: isOfficial ? 'official' : 'practice',
      loaiBaiThi: isOfficial ? 'chinh_thuc' : 'luyen_tap',
      source: 'web_app',
    };

    try {
      await addDoc(collection(db, 'ket_qua_thi'), logData);
      if (uid && uid !== 'guest') {
        const userRef = doc(db, 'users', uid);
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(userRef);
          if (snap.exists()) {
            const d = snap.data() || {};
            tx.update(userRef, {
              lastExamScore: score,
              lastExamTotal: totalQuestions,
              lastExamPercent: percent,
              lastExamPassed: passed,
              lastExamTime: now,
              totalExamsCount: Number(d.totalExamsCount || 0) + 1,
              passedExamsCount: Number(d.passedExamsCount || 0) + (passed ? 1 : 0),
            });
          }
        }).catch(() => {});
      }
    } catch {
      // ignore
    }
  };

  const sendFeedback = async (params: {
    title: string;
    content: string;
    type: string;
    images?: string[];
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!userDoc?.id) return { ok: false, error: 'Bạn cần đăng nhập để gửi phản hồi và góp ý.' };
    const imgs = params.images || [];
    try {
      await addDoc(collection(db, 'feedbacks'), {
        userId: userDoc.id,
        userName: userDoc.name || 'Đồng chí Vùng 4',
        userEmail: userDoc.email || '',
        unit: userDoc.unit || 'Vùng 4 Hải Quân',
        rank: userDoc.rank || '',
        title: params.title.trim() || 'Ý kiến đóng góp từ đồng chí',
        feedback: params.content.trim(),
        content: params.content.trim(),
        type: params.type,
        timestamp: Date.now(),
        createdAt: Date.now(),
        status: 'pending',
        images: imgs,
        imageUrls: imgs,
        imageUrl: imgs[0] || '',
        hasAttachment: imgs.length > 0,
        attachmentCount: imgs.length,
        source: 'web_app',
      });
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Lỗi kết nối máy chủ' };
    }
  };

  const markNotificationAsRead = (id: string) => {
    const key = `${READ_NOTIFS_PREFIX}${userDoc?.id || 'guest'}`;
    try {
      const existing: string[] = JSON.parse(localStorage.getItem(key) || '[]');
      if (!existing.includes(id)) {
        localStorage.setItem(key, JSON.stringify([...existing, id]));
        setReadVersion((v) => v + 1);
      }
    } catch {
      // ignore
    }
  };

  const markAllNotificationsAsRead = () => {
    const key = `${READ_NOTIFS_PREFIX}${userDoc?.id || 'guest'}`;
    try {
      const allIds = notifications.map((n) => n.id);
      localStorage.setItem(key, JSON.stringify(allIds));
      setReadVersion((v) => v + 1);
    } catch {
      // ignore
    }
  };

  return (
    <AppContext.Provider
      value={{
        firebaseStatus,
        isLoading,
        userDoc,
        isAuthenticated,
        authLoading,
        accountLockedMessage,
        clearAccountLockedMessage: () => setAccountLockedMessage(null),
        courses,
        lessons,
        contents,
        slides,
        videos,
        audios,
        storageFiles,
        banners,
        questions: rawQuestions,
        examSessions,
        examBanks,
        broadcasts,
        progressList,
        userExamResults,
        notifications,
        unreadCount,
        recentLessonIds,
        login,
        logout,
        updateAvatar,
        resetAvatar,
        changePassword,
        recordLessonViewed,
        updateLessonProgress,
        getQuestionsForBank,
        submitExamResult,
        sendFeedback,
        markNotificationAsRead,
        markAllNotificationsAsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
