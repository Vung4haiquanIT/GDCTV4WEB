import React, { useEffect, useState } from 'react';
import { Bell, BookOpen, ClipboardCheck, Download, Home, Radio, User } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AppRoute, Lesson } from './types';
import { Vung4LogoBadge } from './components/Vung4LogoBadge';
import { LoginModal } from './components/LoginModal';
import { LessonPlayerView } from './components/LessonPlayerView';
import { RadioBroadcastModal } from './components/RadioBroadcastModal';
import { SavedDocumentsModal } from './components/SavedDocumentsModal';
import { TrangChuView } from './views/TrangChuView';
import { HocTapView } from './views/HocTapView';
import { KiemTraView } from './views/KiemTraView';
import { ThongBaoView } from './views/ThongBaoView';
import { CaNhanView } from './views/CaNhanView';

function MainShell() {
  const { unreadCount, accountLockedMessage, clearAccountLockedMessage, recordLessonViewed } = useApp();
  const [route, setRoute] = useState<AppRoute>('trang_chu');
  const [hocTapCategory, setHocTapCategory] = useState<string | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [savedDocsOpen, setSavedDocsOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    if (accountLockedMessage) {
      setActiveLesson(null);
      setRoute('ca_nhan');
      setLoginOpen(true);
    }
  }, [accountLockedMessage]);

  const handleNavigate = (target: AppRoute, category?: string) => {
    if (target === 'hoc_tap') {
      setHocTapCategory(category ?? null);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLesson = (lesson: Lesson) => {
    recordLessonViewed(lesson.id);
    setActiveLesson(lesson);
  };

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  if (activeLesson) {
    return (
      <>
        <LessonPlayerView
          lesson={activeLesson}
          onBack={() => setActiveLesson(null)}
          onRequestLogin={() => setLoginOpen(true)}
        />
        <LoginModal
          isOpen={loginOpen}
          onClose={() => {
            setLoginOpen(false);
            clearAccountLockedMessage();
          }}
          warningBanner={accountLockedMessage}
        />
      </>
    );
  }

  const navItems: { id: AppRoute; label: string; icon: React.ComponentType<any>; badge?: number }[] = [
    { id: 'trang_chu', label: 'Trang chủ', icon: Home },
    { id: 'hoc_tap', label: 'Học tập', icon: BookOpen },
    { id: 'kiem_tra', label: 'Kiểm tra', icon: ClipboardCheck },
    { id: 'thong_bao', label: 'Thông báo', icon: Bell, badge: unreadCount },
    { id: 'ca_nhan', label: 'Cá nhân', icon: User },
  ];

  return (
    <div className="min-h-screen trong-dong-bg flex flex-col pb-20 md:pb-6">
      {/* Desktop & Mobile Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#B91C1C] text-white shadow-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => handleNavigate('trang_chu')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <Vung4LogoBadge size={40} className="border-2 border-[#D4AF37]" />
            <div>
              <p className="font-extrabold text-sm sm:text-base tracking-wide leading-tight">GDCT V4</p>
              <p className="text-[11px] text-[#FEF3C7]/90 leading-tight">Giáo dục Chính trị Vùng 4 Hải Quân</p>
            </div>
          </button>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#D4AF37] text-[#0F2C59] text-[10px] font-extrabold">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
            <button
              onClick={() => setRadioOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#FEF3C7] hover:bg-white/15 transition cursor-pointer"
            >
              <Radio className="w-4 h-4" /> Truyền thanh
            </button>
          </nav>

          {deferredPrompt && (
            <button
              onClick={handleInstallPwa}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0F2C59] text-xs font-bold shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Cài ứng dụng
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5">
        {route === 'trang_chu' && (
          <TrangChuView
            onNavigate={handleNavigate}
            onOpenLesson={handleOpenLesson}
            onOpenSavedDocs={() => setSavedDocsOpen(true)}
            onOpenRadio={() => setRadioOpen(true)}
            onRequestLogin={() => setLoginOpen(true)}
          />
        )}
        {route === 'hoc_tap' && <HocTapView initialCategory={hocTapCategory} onOpenLesson={handleOpenLesson} />}
        {route === 'kiem_tra' && <KiemTraView onRequestLogin={() => setLoginOpen(true)} />}
        {route === 'thong_bao' && <ThongBaoView onOpenLesson={handleOpenLesson} />}
        {route === 'ca_nhan' && <CaNhanView onRequestLogin={() => setLoginOpen(true)} />}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-gray-200 flex items-center justify-around px-1 py-1.5 shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center py-1 px-2 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                active ? 'text-[#B91C1C]' : 'text-gray-500'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{item.label}</span>
              {item.badge ? (
                <span className="absolute top-0 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#B91C1C] text-white text-[9px] flex items-center justify-center">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <LoginModal
        isOpen={loginOpen}
        onClose={() => {
          setLoginOpen(false);
          clearAccountLockedMessage();
        }}
        warningBanner={accountLockedMessage}
      />
      <RadioBroadcastModal isOpen={radioOpen} onClose={() => setRadioOpen(false)} />
      <SavedDocumentsModal isOpen={savedDocsOpen} onClose={() => setSavedDocsOpen(false)} />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

export default App;
