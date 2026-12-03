import React, { useMemo, useRef, useState } from 'react';
import { Download, Headphones, Radio, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { filterAndRank } from '../utils/searchUtils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const RadioBroadcastModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { broadcasts } = useApp();
  const [selectedId, setSelectedId] = useState<string>('');
  const [category, setCategory] = useState<string>('Tất cả');
  const [search, setSearch] = useState('');
  const [speed, setSpeed] = useState(1);
  const audioRef = useRef<HTMLAudioElement>(null);

  const categories = useMemo(() => {
    const set = new Set(['Tất cả']);
    broadcasts.forEach((b) => b.category && set.add(b.category));
    return Array.from(set);
  }, [broadcasts]);

  const filtered = useMemo(() => {
    const byCat = category === 'Tất cả' ? broadcasts : broadcasts.filter((b) => b.category === category);
    if (!search.trim()) return byCat;
    return filterAndRank(byCat, search, (b) => [
      { text: b.title, weight: 5 },
      { text: b.category, weight: 2.5 },
      { text: b.description, weight: 2 },
    ]);
  }, [broadcasts, category, search]);

  const current = useMemo(
    () => broadcasts.find((b) => b.id === selectedId) || filtered[0] || broadcasts[0],
    [broadcasts, filtered, selectedId]
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#FDFBF7] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-[#00838F] to-[#0F2C59] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Radio className="w-6 h-6 text-[#D4AF37]" />
            <div>
              <h2 className="font-bold text-base">Truyền thanh nội bộ Vùng 4</h2>
              <p className="text-xs text-white/80">Đồng bộ trực tiếp từ hệ thống Quản trị</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {current ? (
            <div className="rounded-2xl bg-gradient-to-br from-[#0F2C59] to-[#1E3A8A] text-white p-4 sm:p-5 space-y-3 shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-[#FEF3C7]">
                    {current.category}
                  </span>
                  <h3 className="font-bold text-base mt-1.5">{current.title}</h3>
                  {current.description && <p className="text-xs text-white/80 mt-1">{current.description}</p>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {[1, 1.25, 1.5].map((sp) => (
                    <button
                      key={sp}
                      onClick={() => {
                        setSpeed(sp);
                        if (audioRef.current) audioRef.current.playbackRate = sp;
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        speed === sp ? 'bg-[#D4AF37] text-[#0F2C59]' : 'bg-white/15 text-white'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {current.audioUrl ? (
                <audio
                  ref={audioRef}
                  key={current.audioUrl}
                  src={current.audioUrl}
                  controls
                  autoPlay
                  onLoadedMetadata={() => {
                    if (audioRef.current) audioRef.current.playbackRate = speed;
                  }}
                  className="w-full"
                />
              ) : (
                <p className="text-xs text-amber-200">Bản tin này chưa có đường dẫn âm thanh.</p>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center text-gray-500 text-sm">
              Chưa có bản tin truyền thanh nào được đăng tải.
            </div>
          )}

          {/* Filter & Search */}
          <div className="flex flex-col sm:flex-row gap-2.5 justify-between">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                    category === cat ? 'bg-[#00838F] text-white' : 'bg-white border border-gray-200 text-gray-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative sm:w-60 shrink-0">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm bản tin..."
                className="w-full rounded-xl border border-gray-200 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#00838F]"
              />
            </div>
          </div>

          {/* Playlist */}
          <div className="space-y-2">
            {filtered.map((item) => {
              const active = current?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`p-3.5 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                    active ? 'border-[#00838F] bg-cyan-50/70' : 'border-gray-100 bg-white hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#00838F] text-white' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      <Headphones className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {item.category} • {item.dateText} • {item.durationText}
                      </p>
                    </div>
                  </div>
                  {item.audioUrl && (
                    <a
                      href={item.audioUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 rounded-lg hover:bg-gray-200/70 text-gray-500 shrink-0"
                      title="Tải về"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
