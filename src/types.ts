export interface Course {
  id: string;
  title: string;
  description: string;
  status: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  imageUrl: string;
  category: string;
  year: string;
  courseYear: string;
  order: number;
  isDeleted?: boolean;
}

export interface Lesson {
  id: string;
  courseId: string;
  title: string;
  description: string;
  status: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  thumbnail: string;
  rawPptUrl?: string;
  category: string;
  year: string;
  courseYear: string;
  order: number;
  durationMinutes?: number;
  isDeleted?: boolean;
  questions: QuestionItem[];
}

export interface ContentItem {
  id: string;
  lessonId: string;
  order: number;
  title: string;
  bodyHtml: string;
  quote?: string;
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface SlideItem {
  id: string;
  lessonId: string;
  order: number;
  title?: string;
  imageUrl: string;
  notes?: string;
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface VideoItem {
  id: string;
  lessonId: string;
  title: string;
  description?: string;
  thumbnail?: string;
  videoUrl: string;
  order: number;
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface AudioItem {
  id: string;
  lessonId: string;
  title: string;
  description?: string;
  audioUrl: string;
  order: number;
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface StorageFileItem {
  id: string;
  category: string;
  entityId: string;
  lessonId: string;
  title: string;
  fileName: string;
  storagePath: string;
  downloadUrl: string;
  version: number;
  createdAt: number;
}

export interface UserDoc {
  id: string;
  name: string;
  email: string;
  username?: string;
  role: string;
  unit: string;
  rank: string;
  position?: string;
  phone: string;
  avatarUrl: string;
  targetGroup: string;
  targetAudience: string;
  permissions: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ProgressDoc {
  id: string;
  userId: string;
  lessonId: string;
  completed: boolean;
  score?: number | null;
  totalQuestions?: number | null;
  scorePercentage?: number | null;
  viewedSlides: boolean;
  readContent: boolean;
  passedQuiz: boolean;
  updatedAt: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  targetUserId?: string;
  targetUserIds: string[];
  targetEmail?: string;
  targetUserName?: string;
  targetGroup?: string;
  targetLessonId?: string;
  targetCourseId?: string;
  imageUrl?: string;
  images: string[];
  timestamp: number;
  isRead: boolean;
  priority: string;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  targetLessonId?: string;
  order: number;
  active: boolean;
  createdAt: number;
}

export interface QuestionItem {
  id: string;
  lessonId: string;
  courseId: string;
  examSessionId: string;
  bankId: string;
  category: string;
  categoryName: string;
  question: string;
  cleanQuestion: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  stt: number;
}

export interface ExamSessionDoc {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  durationMinutes: number;
  totalQuestions: number;
  questionIds: string[];
  questionsList: QuestionItem[];
  startTime: number;
  endTime: number;
  createdAt: number;
  maxAttempts: number;
  targetGroup: string[];
  targetGroupText: string;
  targetAudience: string[];
  targetAudienceText: string;
  targetUnits: string[];
  bankId: string;
}

export interface ExamResultDoc {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userUnit: string;
  userRank: string;
  examId: string;
  examName: string;
  score: number;
  totalQuestions: number;
  scorePercentage: number;
  passed: boolean;
  timeSpentSeconds: number;
  timestamp: number;
  isOfficial: boolean;
  examType: string;
}

export interface InternalBroadcastItem {
  id: string;
  title: string;
  description: string;
  audioUrl: string;
  category: string;
  durationText: string;
  dateText: string;
  broadcaster: string;
  status: string;
  createdAt: number;
}

export type AppRoute = 'trang_chu' | 'hoc_tap' | 'kiem_tra' | 'ca_nhan' | 'thong_bao' | 'thanh_tich';
