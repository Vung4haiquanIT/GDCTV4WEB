import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, FileText, FolderOpen, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { filterAndRank } from '../utils/searchUtils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const SavedDocumentsModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { storageFiles, lessons } = useApp();
  const [search, setSearch] = useState('');

  const allDocs = useMemo(() => {
    const lessonMap = new Map(lessons.map((l) => [l.id, l.title]));
    const items: { id: string; title: string; subtitle: string; url: string }[] = [];

    storageFiles.forEach((f) => {
      if (f.downloadUrl) {
        items.push({
          id: f.id,
          title: f.title || f.fileName || 'Tài liệu đính kèm',
          subtitle: lessonMap.get(f.lessonId) || f.fileName || 'Tài liệu học tập',
          url: f.downloadUrl,
        });
      }
    });

    lessons.forEach((l) => {
      if (l.rawPptUrl) {
        items.push({
          id: `ppt_${l.id}`,
          title: `Slide gốc: ${l.title}`,
          subtitle: 'Tệp PowerPoint bài giảng',
          url: l.rawPptUrl,
        });
      }
    });

    return items;
  }, [storageFiles, lessons]);

  const filtered = useMemo(() => {
    if (!search.trim()) return allDocs;
    return filterAndRank(allDocs, search, (d) => [
      { text: d.title, weight: 5 },
      { text: d.subtitle, weight: 2 },
    ]);
  }, [allDocs, search]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#FDFBF7] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="bg-emerald-800 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FolderOpen className="w-6 h-6 text-[#D4AF37]" />
            <div>
              <h2 className="font-bold text-base">Kho Tài liệu bài giảng ({allDocs.length})</h2>
              <p className="text-xs text-white/80">Đồng bộ trực tiếp từ hệ thống Quản trị</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tài liệu theo tên hoặc bài học..."
              className="w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-emerald-700"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-gray-500 text-sm">
              Không tìm thấy tài liệu nào.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white rounded-xl border border-gray-100 p-3.5 flex items-center justify-between gap-3 hover:border-emerald-300 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">{doc.title}</p>
                      <p className="text-xs text-gray-500 truncate">{doc.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                      title="Mở tài liệu"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <a
                      href={doc.url}
                      download
                      className="p-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition"
                      title="Tải xuống"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
