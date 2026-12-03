import { DocumentSnapshot } from 'firebase/firestore';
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
import { removeAccents } from './searchUtils';

function safeString(data: Record<string, any>, ...keys: string[]): string {
  for (const k of keys) {
    const v = data[k];
    if (v === undefined || v === null) continue;
    const s = String(v).trim();
    if (s && s !== 'null' && s !== 'undefined') return s;
  }
  return '';
}

function firstNonBlankString(map: Record<string, any>, ...keys: string[]): string {
  for (const k of keys) {
    const v = map[k];
    if (v === undefined || v === null || typeof v === 'object') continue;
    const s = String(v).trim();
    if (s && s.toLowerCase() !== 'null' && s.toLowerCase() !== 'undefined') return s;
  }
  return '';
}

export function parseTime(value: any): number {
  if (!value) return Date.now();
  if (typeof value === 'number') {
    return value < 1e11 ? value * 1000 : value;
  }
  if (typeof value === 'object' && typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    return value.seconds * 1000;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') {
    const num = Number(value.trim());
    if (!Number.isNaN(num) && num > 0) {
      return num < 1e11 ? num * 1000 : num;
    }
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
    // dd/MM/yyyy fallback
    const dmy = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmy) {
      return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
    }
  }
  return Date.now();
}

export function parseTimeOrZero(value: any): number {
  if (!value) return 0;
  if (typeof value === 'number') return value < 1e11 ? value * 1000 : value;
  if (typeof value === 'object' && typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value === 'object' && typeof value.seconds === 'number') return value.seconds * 1000;
  if (typeof value === 'string') {
    const num = Number(value.trim());
    if (!Number.isNaN(num) && num > 0) return num < 1e11 ? num * 1000 : num;
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
    const dmy = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmy) {
      return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
    }
  }
  return 0;
}

export function cleanHtml(html: string): string {
  if (!html || !html.trim()) return '';
  let cleaned = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li>/gi, '• ')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<div[^>]*>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ndash;/g, '-')
    .replace(/&mdash;/g, '-');
  cleaned = cleaned.replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, '');
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  return cleaned.trim();
}

export function cleanBodyHtml(html: string): string {
  if (!html || !html.trim()) return '';
  return html
    .replace(/```[a-zA-Z]*\n?/g, '')
    .replace(/```/g, '')
    .trim();
}

function parseBool(v: any): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    return s === 'true' || s === '1' || s === 'yes';
  }
  return false;
}

export function cleanOptionText(opt: string): string {
  const trimmed = opt.trim();
  if (trimmed.length <= 1) return trimmed;
  let res = trimmed.replace(/^(?:[[(]?[A-Da-d1-4][\])]?[.:-\s/]+)\s*/, '').trim();
  res = res
    .replace(/\s*\((?:đúng|dung|đáp án đúng|dap an dung|chính xác)\)\s*$/i, '')
    .replace(/^\*\s*/, '')
    .replace(/\s*\*\s*$/, '')
    .trim();
  return res || trimmed;
}

function resolveCorrectIndex(rawCorrect: any, options: string[], detectedIndex: number | null = null): number {
  if (detectedIndex !== null && detectedIndex >= 0 && detectedIndex < options.length) {
    return detectedIndex;
  }
  if (rawCorrect === null || rawCorrect === undefined || options.length === 0) return 0;

  if (typeof rawCorrect === 'number') {
    const num = Math.trunc(rawCorrect);
    if (num === 0) return 0;
    if (num === options.length) return options.length - 1;
    const exactNumMatch = options.findIndex((o) => cleanOptionText(cleanHtml(o)).trim() === String(num));
    if (exactNumMatch >= 0) return exactNumMatch;
    if (num >= 0 && num < options.length) return num;
    if (num > 0 && num - 1 < options.length) return num - 1;
    return 0;
  }

  const rawStr = cleanHtml(String(rawCorrect)).trim();
  if (!rawStr) return 0;

  const letterMatch = rawStr.match(
    /(?:^|đáp\s*án\s*đúng\s*là|đáp\s*án\s*đúng|đáp\s*án|phương\s*án|câu\s*hỏi|câu|chọn|option|answer|key)\s*[:-]?\s*[[(]?([A-Da-d])[\]).:-\s]?/i
  );
  if (letterMatch && letterMatch[1]) {
    const idx = { A: 0, B: 1, C: 2, D: 3 }[letterMatch[1].toUpperCase()] ?? -1;
    if (idx >= 0 && idx < options.length) return idx;
  }

  const numMatch = rawStr.match(
    /(?:^|đáp\s*án\s*đúng\s*là|đáp\s*án\s*đúng|đáp\s*án|phương\s*án|câu|chọn|option|answer)\s*[:-]?\s*[[(]?([0-9]+)[\]).:-\s]?/i
  );
  if (numMatch && numMatch[1]) {
    const intVal = Number(numMatch[1]);
    if (!Number.isNaN(intVal)) {
      const exactNumIdx = options.findIndex((o) => cleanOptionText(cleanHtml(o)).trim() === String(intVal));
      if (exactNumIdx >= 0) return exactNumIdx;
      if (intVal === 0) return 0;
      if (intVal === options.length) return options.length - 1;
      if (intVal >= 0 && intVal < options.length) return intVal;
      if (intVal > 0 && intVal - 1 < options.length) return intVal - 1;
    }
  }

  const cleanRaw = cleanOptionText(rawStr);
  let foundIdx = options.findIndex((opt) => {
    const c = cleanOptionText(cleanHtml(opt));
    return c.toLowerCase() === cleanRaw.toLowerCase() || opt.trim().toLowerCase() === rawStr.toLowerCase();
  });
  if (foundIdx >= 0) return foundIdx;

  if (cleanRaw.length >= 3) {
    foundIdx = options.findIndex((opt) => {
      const c = cleanOptionText(cleanHtml(opt)).toLowerCase();
      return c.includes(cleanRaw.toLowerCase()) || cleanRaw.toLowerCase().includes(c);
    });
    if (foundIdx >= 0) return foundIdx;
  }

  const markedIdx = options.findIndex((opt) => {
    const lower = opt.toLowerCase().trim();
    return (
      lower.endsWith('(đúng)') ||
      lower.endsWith('(dung)') ||
      lower.endsWith('(đáp án đúng)') ||
      lower.endsWith('(dap an dung)') ||
      lower.endsWith('(chính xác)') ||
      lower.endsWith('*') ||
      lower.startsWith('*')
    );
  });
  if (markedIdx >= 0) return markedIdx;

  return 0;
}

function extractOptionFromAny(item: any): { text: string; isCorrect: boolean } {
  if (item && typeof item === 'object' && !Array.isArray(item)) {
    const txt = firstNonBlankString(
      item,
      'text',
      'content',
      'label',
      'option',
      'optionText',
      'option_text',
      'answer',
      'answerText',
      'answer_text',
      'cauTraLoi',
      'cau_tra_loi',
      'dapAn',
      'dap_an',
      'phuongAn',
      'phuong_an',
      'title',
      'value',
      'noiDung',
      'noi_dung',
      'name'
    );
    const isCorrRaw =
      item.isCorrect ??
      item.correct ??
      item.dapAnDung ??
      item.dap_an_dung ??
      item.is_correct ??
      item.dung ??
      item.isTrue;
    const isCorrect =
      isCorrRaw === true || String(isCorrRaw).toLowerCase() === 'true' || isCorrRaw === 1 || String(isCorrRaw) === '1';
    return { text: cleanOptionText(cleanHtml(txt)), isCorrect };
  }
  if (item === null || item === undefined) return { text: '', isCorrect: false };
  const raw = String(item).trim();
  if (raw.toLowerCase() === 'null') return { text: '', isCorrect: false };
  return { text: cleanOptionText(cleanHtml(raw)), isCorrect: false };
}

export function parseQuestionFromMap(
  map: Record<string, any>,
  docId = '',
  defaultCategory = 'GDCT',
  defaultBankId = '',
  defaultExamSessionId = ''
): QuestionItem | null {
  const rawQ = firstNonBlankString(
    map,
    'question',
    'cauHoi',
    'cau_hoi',
    'questionText',
    'question_text',
    'noiDungCauHoi',
    'noi_dung_cau_hoi',
    'tenCauHoi',
    'ten_cau_hoi',
    'deBai',
    'de_bai',
    'content',
    'noiDung',
    'noi_dung',
    'text',
    'prompt',
    'title'
  );
  const cleanedQ = cleanHtml(rawQ);
  if (!cleanedQ) return null;

  const optionKeys = [
    'options',
    'dapAn',
    'dap_an',
    'choices',
    'answers',
    'phuongAn',
    'phuong_an',
    'dsDapAn',
    'ds_dap_an',
    'listDapAn',
    'list_dap_an',
    'cacDapAn',
    'cac_dap_an',
    'cauTraLoi',
    'cau_tra_loi',
    'dsPhuongAn',
    'ds_phuong_an',
    'optionsList',
    'options_list',
    'answerOptions',
    'answer_options',
  ];

  let rawOpts: any = null;
  for (const k of optionKeys) {
    const v = map[k];
    if (Array.isArray(v) && v.length > 0) {
      rawOpts = v;
      break;
    }
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0) {
      rawOpts = v;
      break;
    }
    if (typeof v === 'string' && v.trim().startsWith('[') && v.trim().endsWith(']')) {
      try {
        const parsedArr = JSON.parse(v.trim());
        if (Array.isArray(parsedArr) && parsedArr.length > 0) {
          rawOpts = parsedArr;
          break;
        }
      } catch {
        // ignore
      }
    }
  }

  const rawOptList: string[] = [];
  let detectedCorrectIdx: number | null = null;

  if (Array.isArray(rawOpts)) {
    rawOpts.forEach((item, idx) => {
      const { text, isCorrect } = extractOptionFromAny(item);
      if (isCorrect) detectedCorrectIdx = idx;
      rawOptList.push(text);
    });
  } else if (rawOpts && typeof rawOpts === 'object') {
    const letterGroups = [
      ['A', 'a', 'optionA', 'option_a', 'dapAnA', 'dap_an_a', 'answerA', 'phuongAnA'],
      ['B', 'b', 'optionB', 'option_b', 'dapAnB', 'dap_an_b', 'answerB', 'phuongAnB'],
      ['C', 'c', 'optionC', 'option_c', 'dapAnC', 'dap_an_c', 'answerC', 'phuongAnC'],
      ['D', 'd', 'optionD', 'option_d', 'dapAnD', 'dap_an_d', 'answerD', 'phuongAnD'],
    ];
    const letterItems = letterGroups.map((g) => g.map((k) => rawOpts[k]).find((x) => x !== undefined));
    if (letterItems.some((x) => x !== undefined)) {
      letterItems.forEach((item, idx) => {
        const { text, isCorrect } = extractOptionFromAny(item);
        if (isCorrect) detectedCorrectIdx = idx;
        rawOptList.push(text);
      });
    } else {
      const sorted = Object.entries(rawOpts).sort(([k1], [k2]) => {
        const n1 = Number(k1);
        const n2 = Number(k2);
        if (!Number.isNaN(n1) && !Number.isNaN(n2)) return n1 - n2;
        return k1.localeCompare(k2);
      });
      sorted.forEach(([, val], idx) => {
        const { text, isCorrect } = extractOptionFromAny(val);
        if (isCorrect) detectedCorrectIdx = idx;
        rawOptList.push(text);
      });
    }
  }

  if (rawOptList.every((o) => !o)) {
    rawOptList.length = 0;
    const flatGroups = [
      ['optionA', 'option_a', 'dapAnA', 'dap_an_a', 'cauA', 'cau_a', 'phuongAnA', 'answerA', 'option1', 'dapAn1', 'A', 'a'],
      ['optionB', 'option_b', 'dapAnB', 'dap_an_b', 'cauB', 'cau_b', 'phuongAnB', 'answerB', 'option2', 'dapAn2', 'B', 'b'],
      ['optionC', 'option_c', 'dapAnC', 'dap_an_c', 'cauC', 'cau_c', 'phuongAnC', 'answerC', 'option3', 'dapAn3', 'C', 'c'],
      ['optionD', 'option_d', 'dapAnD', 'dap_an_d', 'cauD', 'cau_d', 'phuongAnD', 'answerD', 'option4', 'dapAn4', 'D', 'd'],
    ];
    flatGroups.forEach((keys) => {
      const raw = firstNonBlankString(map, ...keys);
      rawOptList.push(raw ? cleanOptionText(cleanHtml(raw)) : '');
    });
  }

  while (rawOptList.length > 0 && !rawOptList[rawOptList.length - 1]) {
    rawOptList.pop();
  }
  if (rawOptList.filter(Boolean).length < 2) return null;

  const rawCorrect =
    map.correctOptionIndex ??
    map.correct_option_index ??
    map.correctAnswerText ??
    map.correct_answer_text ??
    map.correctIndex ??
    map.correct_index ??
    map.correctAnswer ??
    map.correct_answer ??
    map.dapAnDung ??
    map.dap_an_dung ??
    map.dapAnChinhXac ??
    map.dap_an_chinh_xac ??
    map.cauDung ??
    map.cau_dung ??
    map.cauTraLoiDung ??
    map.cau_tra_loi_dung ??
    map.correctOption ??
    map.correct_option ??
    map.rightAnswer ??
    map.right_answer ??
    map.answerKey ??
    map.answer_key ??
    map.key_answer ??
    map.keyAnswer ??
    map.key ??
    map.ketQua ??
    map.ket_qua ??
    map.result ??
    (typeof map.correct !== 'boolean' ? map.correct : undefined) ??
    (!Array.isArray(map.dapAn) && typeof map.dapAn !== 'object' ? map.dapAn : undefined) ??
    (!Array.isArray(map.dap_an) && typeof map.dap_an !== 'object' ? map.dap_an : undefined) ??
    (!Array.isArray(map.answer) && typeof map.answer !== 'object' ? map.answer : undefined);

  const resolvedOrigIdx = resolveCorrectIndex(rawCorrect, rawOptList, detectedCorrectIdx);
  const indexed = rawOptList.map((text, idx) => ({ idx, text })).filter((x) => Boolean(x.text));
  if (indexed.length < 2) return null;

  const options = indexed.map((x) => x.text);
  const foundC = indexed.findIndex((x) => x.idx === resolvedOrigIdx);
  const correctIndex = foundC >= 0 ? foundC : 0;

  const id = firstNonBlankString(map, 'id', '_id', 'questionId') || docId || `${defaultBankId}_${cleanedQ.slice(0, 24)}`;
  const cleanQuestion = cleanedQ.replace(/^câu\s*\d+[.:-]\s*/i, '').trim() || cleanedQ;

  return {
    id,
    lessonId: firstNonBlankString(map, 'lessonId', 'baiHocId', 'lesson_id'),
    courseId: firstNonBlankString(map, 'courseId', 'chuyenDeId', 'course_id'),
    examSessionId: firstNonBlankString(map, 'examSessionId', 'examId', 'dotThiId') || defaultExamSessionId,
    bankId: firstNonBlankString(map, 'bankId', 'bank_id', 'examBankId') || defaultBankId,
    category: firstNonBlankString(map, 'category', 'chuyenDe', 'loai') || defaultCategory,
    categoryName: firstNonBlankString(map, 'categoryName', 'tenChuyenDe'),
    question: cleanedQ,
    cleanQuestion,
    options,
    correctIndex,
    explanation: cleanHtml(firstNonBlankString(map, 'explanation', 'giaiThich', 'huongDanGiai')),
    stt: Number(map.stt ?? map.order ?? map.index ?? 0) || 0,
  };
}

export function parseQuestionDoc(doc: DocumentSnapshot): QuestionItem | null {
  const data = doc.data();
  if (!data) return null;
  const parentColl = doc.ref.parent.id;
  const parentId = doc.ref.parent.parent?.id || '';

  const bId =
    safeString(data, 'bankId', 'bank_id', 'examBankId') ||
    (['exam_banks', 'examBanks', 'ngan_hang_cau_hoi', 'banks'].includes(parentColl) ? parentId : '');
  const lId =
    safeString(data, 'lessonId', 'baiHocId', 'lesson_id') ||
    (['questions', 'quiz', 'cauHoi', 'cau_hoi'].includes(parentColl) ? parentId : '');
  const eId =
    safeString(data, 'examId', 'examSessionId', 'dotThiId', 'dot_thi_id') ||
    (['exam_questions', 'cauHoiKiemTra', 'exam_sessions'].includes(parentColl) ? parentId : '');

  const parsed = parseQuestionFromMap(data, doc.id, safeString(data, 'category', 'chuyenDe') || 'GDCT', bId, eId);
  if (!parsed) return null;
  return {
    ...parsed,
    id: doc.id,
    lessonId: lId || parsed.lessonId,
    courseId: safeString(data, 'courseId', 'chuyenDeId') || parsed.courseId,
    examSessionId: eId || parsed.examSessionId,
    bankId: bId || parsed.bankId,
  };
}

export function extractQuestionsFromBankDoc(doc: DocumentSnapshot): QuestionItem[] {
  const bankId = doc.id;
  const data = doc.data() || {};
  const list: QuestionItem[] = [];
  const seen = new Set<string>();

  const addIfValid = (q: QuestionItem | null) => {
    if (!q || !q.cleanQuestion || q.options.length < 2) return;
    const key = q.id || q.cleanQuestion.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push(q);
    }
  };

  // 1. Top-level map fields "0", "1", "2"...
  const sortedTop = Object.entries(data).sort(([a], [b]) => {
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a.localeCompare(b);
  });
  for (const [key, val] of sortedTop) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const qId = String((val as any).id || (val as any)._id || (val as any).questionId || `${bankId}_${key}`);
      addIfValid(parseQuestionFromMap(val, qId, 'GDCT', bankId));
    }
  }

  // 2. Nested container keys
  const containerKeys = [
    'questions',
    'dsCauHoi',
    'cauHoiList',
    'questionsList',
    'cau_hoi_list',
    'danhSachCauHoi',
    'danh_sach_cau_hoi',
    'bankQuestions',
    'bank_questions',
    'quiz',
    'items',
    'listCauHoi',
    'cauHoi',
    'cau_hoi',
  ];
  for (const k of containerKeys) {
    const v = data[k];
    if (Array.isArray(v) && v.length > 0) {
      v.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          addIfValid(parseQuestionFromMap(item, `${bankId}_${idx}`, 'GDCT', bankId));
        }
      });
      break;
    } else if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0) {
      Object.entries(v)
        .sort(([a], [b]) => (Number(a) || 9999) - (Number(b) || 9999))
        .forEach(([key, item]) => {
          if (item && typeof item === 'object') {
            addIfValid(parseQuestionFromMap(item as any, `${bankId}_${key}`, 'GDCT', bankId));
          }
        });
      break;
    }
  }

  // 3. Standalone question doc
  if (list.length === 0) {
    const single = parseQuestionDoc(doc);
    if (single) addIfValid({ ...single, bankId: single.bankId || bankId });
  }

  return list.sort((a, b) => (a.stt || 9999) - (b.stt || 9999) || a.id.localeCompare(b.id));
}

export function parseCourseDoc(doc: DocumentSnapshot): Course | null {
  const data = doc.data();
  if (!data || data.isDeleted === true) return null;
  const yr = safeString(data, 'courseYear', 'course_year', 'year', 'nam', 'namHoc', 'schoolYear');
  return {
    id: doc.id,
    title: cleanHtml(safeString(data, 'title', 'name', 'ten', 'tenChuyenDe', 'courseTitle')),
    description: cleanHtml(safeString(data, 'description', 'desc', 'moTa', 'summary', 'noiDung')),
    status: safeString(data, 'status', 'trangThai') || 'active',
    version: Number(data.version || 1),
    createdAt: parseTime(data.createdAt),
    updatedAt: parseTime(data.updatedAt),
    imageUrl: safeString(data, 'imageUrl', 'image', 'thumbnail', 'photoUrl', 'hinhAnh', 'banner'),
    category: safeString(data, 'category', 'categoryKey', 'chuyenDe', 'type', 'loai'),
    year: yr,
    courseYear: yr,
    order: Number(data.order || 0),
    isDeleted: Boolean(data.isDeleted),
  };
}

export function parseLessonDoc(doc: DocumentSnapshot): Lesson | null {
  const data = doc.data();
  if (!data || data.isDeleted === true) return null;
  const yr = safeString(data, 'courseYear', 'course_year', 'year', 'nam', 'namHoc', 'schoolYear');
  const parentCourseId = doc.ref.parent.parent?.id || '';
  const cId = safeString(data, 'courseId', 'course_id', 'chuyenDeId', 'chuyen_de_id', 'course', 'chuyenDe') || parentCourseId;
  const title = cleanHtml(safeString(data, 'title', 'name', 'ten', 'tenBaiHoc', 'lessonTitle'));
  const cat = safeString(data, 'category', 'chuyenDe', 'type', 'loai');

  const rawQs = data.questions ?? data.quiz ?? data.cauHoi ?? data.dsCauHoi ?? data.quizQuestions;
  const embeddedQs: QuestionItem[] = [];
  if (Array.isArray(rawQs)) {
    rawQs.forEach((item, idx) => {
      if (item && typeof item === 'object') {
        const qId = String(item.id || item._id || item.questionId || `${doc.id}_q_${idx}`);
        const parsed = parseQuestionFromMap(item, qId, cat || 'GDCT', '', '');
        if (parsed) {
          embeddedQs.push({
            ...parsed,
            lessonId: doc.id,
            courseId: cId,
            categoryName: title || 'Bài học',
          });
        }
      }
    });
  }

  return {
    id: doc.id,
    courseId: cId,
    title,
    description: cleanHtml(safeString(data, 'description', 'desc', 'moTa', 'summary', 'noiDung')),
    status: safeString(data, 'status', 'trangThai') || 'active',
    version: Number(data.version || 1),
    createdAt: parseTime(data.createdAt),
    updatedAt: parseTime(data.updatedAt),
    thumbnail: safeString(data, 'thumbnail', 'imageUrl', 'image', 'hinhAnh'),
    rawPptUrl: safeString(data, 'rawPptUrl', 'pptUrl', 'fileUrl'),
    category: cat,
    year: yr,
    courseYear: yr,
    order: Number(data.order || 0),
    durationMinutes: Number(data.durationMinutes || 0) || undefined,
    isDeleted: Boolean(data.isDeleted),
    questions: embeddedQs,
  };
}

export function parseContentDoc(doc: DocumentSnapshot): ContentItem | null {
  const data = doc.data();
  if (!data || data.isDeleted === true) return null;
  const parentLessonId = doc.ref.parent.parent?.id || '';
  return {
    id: doc.id,
    lessonId: safeString(data, 'lessonId', 'baiHocId', 'lesson_id') || parentLessonId,
    order: Number(data.order || 1),
    title: cleanHtml(safeString(data, 'title', 'name', 'ten')),
    bodyHtml: cleanBodyHtml(safeString(data, 'bodyHtml', 'content', 'body', 'noiDung')),
    quote: cleanHtml(safeString(data, 'quote', 'trichDan')),
    version: Number(data.version || 1),
    createdAt: parseTime(data.createdAt),
    updatedAt: parseTime(data.updatedAt),
  };
}

export function parseSlideDoc(doc: DocumentSnapshot): SlideItem | null {
  const data = doc.data();
  if (!data || data.isDeleted === true) return null;
  const parentLessonId = doc.ref.parent.parent?.id || '';
  return {
    id: doc.id,
    lessonId: safeString(data, 'lessonId', 'baiHocId', 'lesson_id') || parentLessonId,
    order: Number(data.order || 1),
    title: cleanHtml(safeString(data, 'title', 'name')),
    imageUrl: safeString(data, 'imageUrl', 'url', 'image', 'hinhAnh'),
    notes: cleanHtml(safeString(data, 'notes', 'ghiChu')),
    version: Number(data.version || 1),
    createdAt: parseTime(data.createdAt),
    updatedAt: parseTime(data.updatedAt),
  };
}

export function parseVideoDoc(doc: DocumentSnapshot): VideoItem | null {
  const data = doc.data();
  if (!data || data.isDeleted === true) return null;
  const parentLessonId = doc.ref.parent.parent?.id || '';
  return {
    id: doc.id,
    lessonId: safeString(data, 'lessonId', 'baiHocId', 'lesson_id') || parentLessonId,
    title: safeString(data, 'title', 'name', 'ten') || 'Video bài giảng',
    description: cleanHtml(safeString(data, 'description', 'moTa')),
    thumbnail: safeString(data, 'thumbnail', 'imageUrl'),
    videoUrl: safeString(data, 'videoUrl', 'url', 'video'),
    order: Number(data.order || 1),
    version: Number(data.version || 1),
    createdAt: parseTime(data.createdAt),
    updatedAt: parseTime(data.updatedAt),
  };
}

export function parseAudioDoc(doc: DocumentSnapshot): AudioItem | null {
  const data = doc.data();
  if (!data || data.isDeleted === true) return null;
  const parentLessonId = doc.ref.parent.parent?.id || '';
  return {
    id: doc.id,
    lessonId: safeString(data, 'lessonId', 'baiHocId', 'lesson_id') || parentLessonId,
    title: safeString(data, 'title', 'name', 'ten') || 'Audio bài giảng',
    description: cleanHtml(safeString(data, 'description', 'moTa')),
    audioUrl: safeString(data, 'audioUrl', 'url', 'audio'),
    order: Number(data.order || 1),
    version: Number(data.version || 1),
    createdAt: parseTime(data.createdAt),
    updatedAt: parseTime(data.updatedAt),
  };
}

export function parseStorageFileDoc(doc: DocumentSnapshot): StorageFileItem | null {
  const data = doc.data();
  if (!data || data.isDeleted === true) return null;
  const entityId = safeString(data, 'entityId', 'lessonId', 'baiHocId');
  const lessonId = safeString(data, 'lessonId', 'entityId', 'baiHocId');
  const downloadUrl = safeString(data, 'downloadUrl', 'cloudinaryUrl', 'url', 'fileUrl');
  const title = safeString(data, 'title', 'fileName', 'originalName', 'name') || 'Tài liệu đính kèm';
  const fileName = safeString(data, 'fileName', 'originalName', 'title', 'name');
  return {
    id: doc.id,
    category: safeString(data, 'category'),
    entityId,
    lessonId,
    title,
    fileName,
    storagePath: safeString(data, 'storagePath'),
    downloadUrl,
    version: Number(data.version || 1),
    createdAt: parseTime(data.createdAt),
  };
}

export function parseBannerDoc(doc: DocumentSnapshot): BannerItem | null {
  const data = doc.data();
  if (!data) return null;
  const imgUrl = safeString(data, 'imageUrl', 'image', 'hinhAnh', 'url', 'posterUrl', 'bannerUrl', 'photoUrl', 'fileUrl', 'src');
  return {
    id: doc.id,
    title: cleanHtml(safeString(data, 'title', 'tieuDe', 'name')),
    subtitle: cleanHtml(safeString(data, 'subtitle', 'subTitle', 'moTa', 'content')),
    imageUrl: imgUrl,
    linkUrl: safeString(data, 'linkUrl', 'link'),
    targetLessonId: safeString(data, 'targetLessonId', 'lessonId', 'baiHocId') || undefined,
    order: Number(data.order ?? data.thuTu ?? data.viTri ?? 0),
    active: data.active ?? data.isActive ?? data.hienThi ?? true,
    createdAt: parseTime(data.createdAt ?? data.timestamp ?? data.thoiGianTao),
  };
}

export const DEFAULT_MILITARY_BANNERS: BannerItem[] = [
  {
    id: 'default_banner_1',
    title: 'HỌC TẬP, RÈN LUYỆN\nVÌ LÝ TƯỞNG CỘNG SẢN',
    subtitle: 'Kiên định mục tiêu độc lập dân tộc và chủ nghĩa xã hội',
    imageUrl: '',
    linkUrl: '',
    order: 1,
    active: true,
    createdAt: 0,
  },
  {
    id: 'default_banner_2',
    title: 'PHÁT HUY TRUYỀN THỐNG\nĐOÀN KẾT, KỶ CƯƠNG',
    subtitle: 'Chiến sĩ Hải quân Vùng 4 tinh nhuệ, chính quy, hiện đại, sẵn sàng chiến đấu',
    imageUrl: '',
    linkUrl: '',
    order: 2,
    active: true,
    createdAt: 0,
  },
  {
    id: 'default_banner_3',
    title: 'QUYẾT TÂM BẢO VỆ\nVỮNG CHẮC BIỂN ĐẢO',
    subtitle: 'Mỗi con tàu, hòn đảo là một cột mốc chủ quyền thiêng liêng của Tổ quốc',
    imageUrl: '',
    linkUrl: '',
    order: 3,
    active: true,
    createdAt: 0,
  },
];

export function parseUserDoc(doc: DocumentSnapshot): UserDoc {
  const data = doc.data() || {};
  const rawTargetObj =
    data.targetGroup ??
    data.target_group ??
    data.targetGroups ??
    data.doiTuong ??
    data.loaiDoiTuong ??
    data.targetAudience ??
    data.audience;

  let rawTarget = '';
  if (Array.isArray(rawTargetObj)) {
    rawTarget = rawTargetObj
      .map((item) => (typeof item === 'object' && item ? item.name || item.value || item.code || item.label || '' : String(item || '')))
      .filter(Boolean)
      .join(', ');
  } else if (rawTargetObj && typeof rawTargetObj === 'object') {
    rawTarget = String(rawTargetObj.name || rawTargetObj.value || rawTargetObj.code || '');
  } else if (rawTargetObj) {
    rawTarget = String(rawTargetObj).trim();
  }

  const effectiveTarget = rawTarget || safeString(data, 'role', 'userType', 'vaiTro') || 'Đồng chí';

  return {
    id: doc.id,
    name: safeString(data, 'name', 'displayName', 'fullName', 'hoTen'),
    email: safeString(data, 'email', 'username'),
    username: safeString(data, 'username', 'account', 'taiKhoan'),
    role: safeString(data, 'role', 'userType') || 'Đồng chí',
    unit: safeString(data, 'unit', 'unitName', 'donVi') || 'Vùng 4 Hải Quân',
    rank: safeString(data, 'rank', 'capBac', 'rankAndPosition'),
    position: safeString(data, 'position', 'chucVu'),
    phone: safeString(data, 'phone', 'soDienThoai'),
    avatarUrl: safeString(
      data,
      'avatarUrl',
      'avatar',
      'avatarBase64',
      'photoUrl',
      'photoURL',
      'avatar_url',
      'imageUrl',
      'image',
      'anhDaiDien',
      'hinhDaiDien',
      'picture'
    ),
    targetGroup: effectiveTarget,
    targetAudience: effectiveTarget,
    permissions: Array.isArray(data.permissions) ? data.permissions.map(String) : [],
    createdAt: parseTime(data.createdAt),
    updatedAt: parseTime(data.updatedAt),
  };
}

export function isUserDocLocked(doc: DocumentSnapshot): boolean {
  if (!doc.exists()) return false;
  const data = doc.data() || {};
  const lockBool =
    data.isLocked ?? data.locked ?? data.isBlocked ?? data.blocked ?? data.isDisabled ?? data.disabled ?? data.khoa ?? data.biKhoa;
  if (lockBool === false) return false;
  if (lockBool === true) return true;

  const activeBool = data.active ?? data.isActive ?? data.enabled ?? data.hoatDong;
  if (activeBool === true) return false;
  if (activeBool === false) return true;

  const rawStatus = String(data.status ?? data.trangThai ?? data.state ?? '').trim().toLowerCase();
  if (rawStatus) {
    const unlocked = ['unlocked', 'unlock', 'mo_khoa', 'mở khóa', 'active', 'hoat_dong', 'hoạt động', 'enabled', 'ok'];
    if (unlocked.some((k) => rawStatus === k || rawStatus.includes(k))) return false;
    const locked = ['locked', 'lock', 'khoa', 'khóa', 'bi_khoa', 'bị khóa', 'disabled', 'blocked', 'banned', 'inactive'];
    if (locked.some((k) => rawStatus === k)) return true;
  }
  return false;
}

export function parseProgressDoc(doc: DocumentSnapshot): ProgressDoc {
  const data = doc.data() || {};
  const rawScore = data.score ?? data.diem ?? data.correctAnswers;
  const score = rawScore !== undefined && rawScore !== null && !Number.isNaN(Number(rawScore)) ? Number(rawScore) : null;
  const rawTotal = data.totalQuestions ?? data.tongSoCau;
  const totalQuestions = rawTotal !== undefined && rawTotal !== null && !Number.isNaN(Number(rawTotal)) ? Number(rawTotal) : null;
  const rawPercent = data.scorePercentage ?? data.phanTramDiem;
  const scorePercentage =
    rawPercent !== undefined && rawPercent !== null && !Number.isNaN(Number(rawPercent))
      ? Number(rawPercent)
      : score !== null && totalQuestions && totalQuestions > 0
      ? Math.round((score * 100) / totalQuestions)
      : null;

  return {
    id: doc.id,
    userId: safeString(data, 'userId', 'user_id', 'nguoiDungId'),
    lessonId: safeString(data, 'lessonId', 'baiHocId', 'lesson_id'),
    completed: parseBool(data.completed ?? data.hoanThanh ?? data.isCompleted),
    score,
    totalQuestions,
    scorePercentage,
    viewedSlides: parseBool(data.viewedSlides ?? data.daXemSlide),
    readContent: parseBool(data.readContent ?? data.daDocNoiDung),
    passedQuiz: parseBool(data.passedQuiz ?? data.passed ?? data.daDat),
    updatedAt: parseTime(data.updatedAt ?? data.thoiGianHoanThanh),
  };
}

export function parseNotificationDoc(doc: DocumentSnapshot): NotificationItem {
  const data = doc.data() || {};
  const rawTargetIds: string[] = [];
  const singleTargetUserId = safeString(
    data,
    'targetUserId',
    'userId',
    'receiverId',
    'recipientId',
    'toUserId',
    'target_user_id',
    'user_id',
    'nguoiNhanId'
  );
  if (singleTargetUserId) {
    singleTargetUserId
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => rawTargetIds.push(s));
  }
  for (const field of ['targetUserIds', 'targetUsers', 'userIds', 'recipients', 'danhSachNguoiNhan']) {
    if (Array.isArray(data[field])) {
      data[field].forEach((x: any) => {
        if (x) rawTargetIds.push(String(x).trim());
      });
    }
  }

  const targetEmail = safeString(data, 'targetEmail', 'userEmail', 'email', 'emailNguoiNhan') || undefined;
  const targetUserName = safeString(data, 'targetUserName', 'userName', 'nguoiNhan', 'hoTen') || undefined;
  const targetGroup = safeString(data, 'targetGroup', 'target_group', 'doiTuong', 'targetAudience') || undefined;

  const images: string[] = [];
  const singleImg = safeString(data, 'imageUrl', 'image', 'hinhAnh', 'photoUrl');
  if (singleImg) images.push(singleImg);
  for (const f of ['images', 'imageUrls', 'attachedImages', 'danhSachHinhAnh']) {
    if (Array.isArray(data[f])) {
      data[f].forEach((x: any) => {
        if (x && String(x).trim()) images.push(String(x).trim());
      });
    }
  }

  return {
    id: doc.id,
    title:
      cleanHtml(safeString(data, 'title', 'tieuDe', 'subject')) ||
      (singleTargetUserId || targetUserName ? 'Phản hồi từ Web Quản trị' : 'Thông báo từ Web Quản trị'),
    message: cleanHtml(safeString(data, 'message', 'content', 'noiDung', 'phanHoi', 'reply', 'feedbackReply', 'adminReply')),
    type: safeString(data, 'type', 'loai', 'loaiThongBao') || (singleTargetUserId || targetUserName ? 'feedback' : 'admin'),
    targetUserId: singleTargetUserId || undefined,
    targetUserIds: Array.from(new Set(rawTargetIds)),
    targetEmail,
    targetUserName,
    targetGroup,
    targetLessonId: safeString(data, 'targetLessonId', 'lessonId') || undefined,
    targetCourseId: safeString(data, 'targetCourseId', 'courseId') || undefined,
    imageUrl: singleImg || images[0],
    images: Array.from(new Set(images)),
    timestamp: parseTime(data.timestamp ?? data.createdAt ?? data.date ?? data.thoiGian),
    isRead: Boolean(data.isRead),
    priority: safeString(data, 'priority', 'mucDo') || 'normal',
  };
}

export function isNotificationForCurrentUser(
  notif: NotificationItem,
  userId: string,
  userEmail: string,
  userName: string,
  userTargetGroup: string,
  isLoggedIn: boolean
): boolean {
  const notifTargetId = notif.targetUserId?.trim() || '';
  const notifTargetIds = notif.targetUserIds.map((s) => s.trim()).filter(Boolean);
  const notifTargetEmail = notif.targetEmail?.trim() || '';
  const notifTargetName = notif.targetUserName?.trim() || '';
  const hasTargetUser = Boolean(notifTargetId || notifTargetIds.length > 0 || notifTargetEmail || notifTargetName);

  if (hasTargetUser) {
    const publicTokens = ['all', 'all_users', 'tat_ca', 'tất cả', '*', 'public'];
    const isBroadcast =
      publicTokens.includes(notifTargetId.toLowerCase()) ||
      notifTargetIds.some((id) => publicTokens.includes(id.toLowerCase()));
    if (isBroadcast) return true;
    if (!isLoggedIn) return false;

    const matchId =
      Boolean(userId) &&
      (notifTargetId.toLowerCase() === userId.toLowerCase() || notifTargetIds.some((x) => x.toLowerCase() === userId.toLowerCase()));
    const matchEmail =
      Boolean(userEmail) &&
      (notifTargetEmail.toLowerCase() === userEmail.toLowerCase() ||
        notifTargetId.toLowerCase() === userEmail.toLowerCase() ||
        notifTargetIds.some((x) => x.toLowerCase() === userEmail.toLowerCase()));
    const matchName =
      Boolean(userName) &&
      ((notifTargetName &&
        (notifTargetName.toLowerCase() === userName.toLowerCase() ||
          notifTargetName.toLowerCase().includes(userName.toLowerCase()) ||
          userName.toLowerCase().includes(notifTargetName.toLowerCase()))) ||
        (notifTargetId && notifTargetId.toLowerCase() === userName.toLowerCase()));

    if (!matchId && !matchEmail && !matchName) return false;
  }

  const grp = notif.targetGroup?.trim() || '';
  if (grp && !['all', 'tat_ca', 'tất cả', '*', 'chung'].includes(grp.toLowerCase())) {
    if (isLoggedIn && userTargetGroup) {
      const gLower = grp.toLowerCase();
      const uLower = userTargetGroup.toLowerCase();
      if (!gLower.includes(uLower) && !uLower.includes(gLower)) return false;
    }
  }
  return true;
}

export function parseExamSessionDoc(doc: DocumentSnapshot): ExamSessionDoc {
  const data = doc.data() || {};
  const rawStatus = safeString(data, 'status', 'trangThai') || 'open';
  const isOpenBool = data.isOpen ?? data.dangMo ?? true;
  const effectiveStatus = isOpenBool === false ? 'closed' : rawStatus.toLowerCase();
  const rawBankId = safeString(
    data,
    'bankId',
    'bank_id',
    'examBankId',
    'exam_bank_id',
    'nganHangId',
    'nganHangDeId',
    'nganHangCauHoiId',
    'questionBankId',
    'boDeId'
  );

  const rawQIds = data.questionIds ?? data.dsCauHoiId ?? data.listQuestionIds;
  const qIdList: string[] = Array.isArray(rawQIds) ? rawQIds.map(String) : [];
  const embeddedQs: QuestionItem[] = [];

  for (const k of ['questions', 'dsCauHoi', 'cauHoiList', 'questionsList', 'danhSachCauHoi', 'listCauHoi']) {
    const v = data[k];
    if (Array.isArray(v) && v.length > 0) {
      v.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          const parsed = parseQuestionFromMap(item, `${doc.id}_${idx}`, data.category || 'GDCT', rawBankId, doc.id);
          if (parsed) embeddedQs.push(parsed);
        } else if (typeof item === 'string' && item.trim()) {
          qIdList.push(item.trim());
        }
      });
      break;
    }
  }

  const title = cleanHtml(safeString(data, 'title', 'tenDotThi', 'tieuDe')) || 'Đợt kiểm tra trực tuyến';
  const description = cleanHtml(safeString(data, 'description', 'moTa', 'noiDung'));

  const rawAudience = data.targetGroup ?? data.targetGroups ?? data.doiTuong ?? data.doiTuongThi ?? data.targetAudience ?? data.audiences;
  let audienceList: string[] = [];
  if (Array.isArray(rawAudience)) {
    audienceList = rawAudience.map((x) => (typeof x === 'object' && x ? x.name || x.value || x.code || '' : String(x || ''))).filter(Boolean);
  } else if (typeof rawAudience === 'string' && rawAudience.trim()) {
    audienceList = rawAudience
      .split(/[,;/]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const combinedText = removeAccents(`${title} ${description}`.toLowerCase());
  if (audienceList.length === 0) {
    if ((combinedText.includes('si quan') || combinedText.includes('cho sq')) && !combinedText.includes('qncn')) {
      audienceList = ['SQ'];
    } else if ((combinedText.includes('qncn') || combinedText.includes('quan nhan chuyen nghiep')) && !combinedText.includes('si quan')) {
      audienceList = ['QNCN'];
    }
  }

  const rawUnits = data.targetUnits ?? data.allowedUnits ?? data.units ?? data.donVi ?? data.donViThi;
  const targetUnits: string[] = Array.isArray(rawUnits)
    ? rawUnits.map(String).filter(Boolean)
    : typeof rawUnits === 'string'
    ? rawUnits.split(/[,;]/).map((s) => s.trim()).filter(Boolean)
    : [];

  const isAll =
    audienceList.length === 0 ||
    audienceList.some((a) => ['all', 'tat ca', 'toan quan', 'toan don vi', 'moi doi tuong', '*'].includes(removeAccents(a.toLowerCase())));

  const rawStart = data.startTime ?? data.start_time ?? data.thoiGianBatDau ?? data.batDau ?? data.ngayBatDau;
  const rawEnd = data.endTime ?? data.end_time ?? data.thoiGianKetThuc ?? data.ketThuc ?? data.hanChot ?? data.deadline ?? data.ngayKetThuc;
  let parsedEnd = parseTimeOrZero(rawEnd);
  if (parsedEnd > 0 && typeof rawEnd === 'string' && !rawEnd.includes(':') && !rawEnd.includes('T')) {
    parsedEnd += 24 * 3600 * 1000 - 1000;
  }

  return {
    id: doc.id,
    title,
    description,
    category: safeString(data, 'category', 'chuyenDe'),
    status: effectiveStatus,
    durationMinutes: Number(data.durationMinutes ?? data.thoiGianLamBai ?? data.thoiGian ?? 20) || 20,
    totalQuestions: Number(data.totalQuestions ?? data.soCauHoi ?? data.tongSoCau ?? embeddedQs.length) || 20,
    questionIds: Array.from(new Set(qIdList)),
    questionsList: embeddedQs,
    startTime: parseTimeOrZero(rawStart),
    endTime: parsedEnd,
    createdAt: parseTime(data.createdAt ?? data.thoiGianTao ?? data.timestamp ?? rawStart),
    maxAttempts: Number(data.maxAttempts ?? data.soLuotThi ?? data.soLanThi ?? 1) || 1,
    targetGroup: isAll ? ['ALL', 'SQ', 'QNCN', 'HSQ-BS', 'Tất cả'] : audienceList,
    targetGroupText: isAll ? 'Tất cả' : audienceList.join(', '),
    targetAudience: isAll ? ['ALL', 'SQ', 'QNCN', 'HSQ-BS', 'Tất cả'] : audienceList,
    targetAudienceText: isAll ? 'Tất cả' : audienceList.join(', '),
    targetUnits,
    bankId: rawBankId,
  };
}

export function getUserAudienceCategory(user: UserDoc): string {
  const targetNorm = removeAccents((user.targetGroup || user.targetAudience || '').toLowerCase()).replace(/[_-]/g, ' ');
  const roleNorm = removeAccents((user.role || '').toLowerCase()).replace(/[_-]/g, ' ');
  const rankNorm = removeAccents((user.rank || '').toLowerCase()).replace(/[_-]/g, ' ');

  if (targetNorm === 'all' || targetNorm === 'tat ca' || (targetNorm.includes('sq') && targetNorm.includes('qncn'))) return 'ALL';
  if (targetNorm.includes('qncn') || targetNorm.includes('quan nhan chuyen nghiep') || rankNorm.includes('qncn')) return 'QNCN';
  const sqRanks = ['thieu uy', 'trung uy', 'thuong uy', 'dai uy', 'thieu ta', 'trung ta', 'thuong ta', 'dai ta', 'do doc', 'tuong'];
  if ((targetNorm.includes('si quan') || targetNorm === 'sq' || sqRanks.some((r) => rankNorm.includes(r))) && !targetNorm.includes('qncn')) {
    return 'SQ';
  }
  if (
    targetNorm.includes('ha si quan') ||
    targetNorm.includes('binh si') ||
    targetNorm.includes('chien si') ||
    targetNorm.includes('hsq') ||
    roleNorm.includes('chien si')
  ) {
    return 'HSQ_CS';
  }
  return targetNorm ? targetNorm.toUpperCase() : 'OTHER';
}

export function isExamApplicableForUser(session: ExamSessionDoc, user: UserDoc | null): boolean {
  if (!user) return true;
  if (user.role.toLowerCase().includes('admin') || user.role.toLowerCase().includes('quản trị')) return true;

  if (session.targetUnits.length > 0 && user.unit) {
    const uUnit = user.unit.toLowerCase();
    const matchUnit = session.targetUnits.some((u) => {
      const n = u.toLowerCase();
      return ['tất cả', 'toàn đơn vị', 'toàn quân', 'all'].includes(n) || uUnit.includes(n) || n.includes(uUnit);
    });
    if (!matchUnit) return false;
  }

  const userCat = getUserAudienceCategory(user);
  if (userCat === 'ALL') return true;
  if (session.targetAudience.length === 0) return true;

  const isAll = session.targetAudience.some((a) => {
    const n = removeAccents(a.toLowerCase());
    return ['tat ca', 'toan quan', 'toan don vi', 'moi doi tuong', 'all', 'chung', '*'].includes(n) || (n.includes('sq') && n.includes('qncn'));
  });
  if (isAll) return true;

  return session.targetAudience.some((target) => {
    const tNorm = removeAccents(target.toLowerCase()).replace(/[_-]/g, ' ');
    if (tNorm === 'sq' || tNorm.includes('si quan')) return userCat === 'SQ';
    if (tNorm === 'qncn' || tNorm.includes('quan nhan chuyen nghiep')) return userCat === 'QNCN';
    if (tNorm.includes('hsq') || tNorm.includes('binh si') || tNorm.includes('chien si')) return userCat === 'HSQ_CS';
    return tNorm.includes(userCat.toLowerCase());
  });
}

export function parseExamResultDoc(doc: DocumentSnapshot): ExamResultDoc {
  const data = doc.data() || {};
  const score = Number(data.score ?? data.diem ?? data.soCauDung ?? 0);
  const totalQuestions = Number(data.totalQuestions ?? data.tongSoCau ?? data.soCauHoi ?? 20) || 20;
  const scorePercentage = Number(data.scorePercentage ?? data.phanTramDiem ?? Math.round((score * 100) / totalQuestions));
  const exType = safeString(data, 'examType', 'loaiBaiThi', 'type');
  const isOfficial =
    data.isOfficial ?? data.chinhThuc ?? (exType.toLowerCase() === 'official' || exType.toLowerCase() === 'chinh_thuc');

  return {
    id: doc.id,
    userId: safeString(data, 'userId', 'user_id', 'nguoiDungId'),
    userName: safeString(data, 'userName', 'hoTen', 'tenHocVien') || 'Đồng chí',
    userEmail: safeString(data, 'userEmail', 'email'),
    userUnit: safeString(data, 'userUnit', 'unit', 'donVi') || 'Vùng 4 Hải Quân',
    userRank: safeString(data, 'userRank', 'rank', 'capBac'),
    examId: safeString(data, 'examId', 'dotThiId', 'examSessionId'),
    examName: safeString(data, 'examName', 'tenDotThi', 'tenBaiThi') || 'Bài kiểm tra trắc nghiệm',
    score,
    totalQuestions,
    scorePercentage,
    passed: data.passed ?? data.dat ?? scorePercentage >= 50,
    timeSpentSeconds: Number(data.timeSpentSeconds ?? data.thoiGianLamBai ?? 0),
    timestamp: parseTime(data.timestamp ?? data.thoiGianNop ?? data.createdAt),
    isOfficial: Boolean(isOfficial),
    examType: exType,
  };
}

export function parseInternalBroadcastDoc(doc: DocumentSnapshot): InternalBroadcastItem {
  const data = doc.data() || {};
  const title = safeString(data, 'title', 'tieuDe', 'name', 'tenBanTin') || 'Bản tin truyền thanh nội bộ';
  const broadcaster = safeString(data, 'broadcaster', 'coQuanPhat', 'nguoiDang', 'createdBy');
  const description = safeString(data, 'description', 'moTa', 'noiDung', 'content') || broadcaster;
  const audioUrl = safeString(data, 'audioUrl', 'url', 'link', 'fileUrl', 'downloadUrl', 'audio');
  const catLabel = safeString(data, 'categoryLabel');
  const catRaw = safeString(data, 'category', 'chuyenMuc', 'theLoai');
  const catMap: Record<string, string> = {
    BAN_TIN_THOI_SU: 'Bản tin Thời sự Vùng',
    CHUYEN_MUC: 'Chuyên mục phát thanh',
    LOI_BAC_DAY: 'Lời Bác dạy ngày này năm xưa',
    PHAP_LUAT_KY_LUAT: 'Pháp luật & Kỷ luật',
    TIENG_NOI_CHIEN_SI: 'Tiếng nói Chiến sĩ',
    VAN_HOA_VAN_NGHE: 'Văn hóa Văn nghệ',
  };
  const category = catLabel || catMap[catRaw.toUpperCase()] || catRaw || 'Bản tin phát thanh';

  let durationText = safeString(data, 'durationFormatted', 'durationText', 'thoiLuong', 'duration');
  if (!durationText && typeof data.durationSeconds === 'number' && data.durationSeconds > 0) {
    const m = Math.floor(data.durationSeconds / 60);
    const s = Math.floor(data.durationSeconds % 60);
    durationText = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  let dateText = safeString(data, 'dateText', 'ngayPhat', 'date') || 'Chính thức';
  if (data.broadcastDate && typeof data.broadcastDate === 'string') {
    const parts = data.broadcastDate.split('-');
    dateText = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : data.broadcastDate;
  }

  return {
    id: doc.id,
    title,
    description,
    audioUrl,
    category,
    durationText: durationText || 'Audio',
    dateText,
    broadcaster,
    status: safeString(data, 'status') || 'PUBLISHED',
    createdAt: parseTime(data.createdAt ?? data.updatedAt ?? data.date ?? data.timestamp),
  };
}
