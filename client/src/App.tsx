import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Users, Shield, Layers, CheckSquare, Compass,
  CalendarCheck, Trophy, BookOpen, Medal, MessageCircle,
  ClipboardList, UserCog, LogOut, Menu, X, Sparkles, Palette
} from 'lucide-react';
import { api, clearToken, getToken, setToken } from './api';
import { User } from './types';
import { LoginPage } from './components/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { ParticipantsPage } from './pages/ParticipantsPage';
import { SupervisorsPage } from './pages/SupervisorsPage';
import { GroupsPage } from './pages/GroupsPage';
import { LeaguePage, CulturalPage, LeaderboardPage } from './pages/LeagueAndCulturalPage';
import { TasksPage } from './pages/TasksPage';
import { AttendancePage } from './pages/AttendancePage';
import { TripsPage } from './pages/TripsPage';
import { ChatPage } from './pages/ChatPage';
import { AnnouncementsPage, AuditLogsPage, ProfilePage } from './pages/AdminExtrasPage';
import { SocialPage } from './pages/SocialPage';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadMe = async () => {
    const params = new URLSearchParams(window.location.search);
    const qrUser = params.get('qr');
    if (qrUser) {
      try {
        const res = await api<{ token: string; user: User }>('/auth/qr-login', {
          method: 'POST',
          body: JSON.stringify({ username: qrUser })
        });
        setToken(res.token);
        setUser(res.user);
        window.history.replaceState({}, '', window.location.pathname);
        setLoading(false);
        return;
      } catch { /* fall through */ }
    }
    if (!getToken()) {
      setLoading(false);
      return;
    }
    try {
      const res = await api<{ user: User }>('/auth/me');
      setUser(res.user);
    } catch {
      clearToken();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadMe(); }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7faf8] text-[#0f766e] font-bold">
        جاري تحميل منصة نماء القيم...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={(u) => { setUser(u); setActiveTab('overview'); }} />;
  }

  const navItems = [
    { id: 'overview', label: 'لوحة التحكم', icon: LayoutDashboard, show: true },
    { id: 'participants', label: 'المشاركون', icon: Users, show: user.role !== 'participant' },
    { id: 'supervisors', label: 'المشرفون', icon: Shield, show: user.role === 'super_admin' },
    { id: 'groups', label: 'المجموعات', icon: Layers, show: true },
    { id: 'tasks', label: 'المهام والتحديات', icon: CheckSquare, show: true },
    { id: 'attendance', label: 'الحضور والغياب', icon: CalendarCheck, show: true },
    { id: 'trips', label: 'الرحلات والفعاليات', icon: Compass, show: true },
    { id: 'league', label: 'الدوري', icon: Trophy, show: true },
    { id: 'cultural', label: 'المنافسات الثقافية', icon: BookOpen, show: true },
    { id: 'social', label: 'القيمي', icon: Sparkles, show: true },
    { id: 'chat', label: 'المحادثات', icon: MessageCircle, show: true },
    { id: 'audit', label: 'سجل العمليات', icon: ClipboardList, show: user.role === 'super_admin' },
    { id: 'leaderboard', label: 'ترتيب المشاركين', icon: Medal, show: true },
    { id: 'profile', label: 'حسابي', icon: UserCog, show: true },
  ].filter(i => i.show);

  const handleLogout = () => {
    clearToken();
    setUser(null);
  };

  const roleLabel = user.role === 'super_admin' ? 'المدير العام' : user.role === 'supervisor' ? 'مشرف' : user.group_role === 'leader' ? 'قائد مجموعة' : user.group_role === 'deputy' ? 'نائب قائد' : 'مشارك';

  return (
    <div className="min-h-screen flex bg-[#f7faf8]">
      {/* Mobile overlay */}
      {sidebarOpen && <div className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 right-0 z-40 w-68 bg-white border-l border-emerald-100 flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}>
        <div className="p-4 border-b border-emerald-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/assets/namaa-logo.jpg" alt="نماء القيم" className="h-10 w-auto object-contain" />
            <div>
              <h1 className="font-bold text-base text-[#0f5132]">نماء القيم</h1>
              <p className="text-[11px] text-slate-400">جمعية التنمية الأهلية</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  active ? 'bg-[#0f766e] text-white shadow-sm' : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900'
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-emerald-100">
          <div className="p-3 rounded-xl bg-emerald-50/70 mb-2">
            <p className="font-bold text-sm text-slate-800 truncate">{user.full_name}</p>
            <p className="text-xs text-emerald-700 font-medium">{roleLabel}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-red-600 hover:bg-red-50 text-sm font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/80 backdrop-blur border-b border-emerald-100 px-4 lg:px-8 py-3 flex items-center justify-between sticky top-0 z-20">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl bg-emerald-50 text-emerald-800 cursor-pointer">
            <Menu className="w-5 h-5" />
          </button>
          <div className="hidden lg:block text-sm text-slate-500">
            برنامج نماء القيم — <span className="text-[#0f766e] font-bold">اصنع نفسك وكن من النخبة</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-xl">
              <Palette className="w-3.5 h-3.5 text-slate-500" />
              {['#0f766e', '#1d4ed8', '#b45309', '#7e22ce', '#be123c'].map(c => (
                <button
                  key={c}
                  onClick={() => {
                    document.documentElement.style.setProperty('--namaa-green', c);
                    localStorage.setItem('namaa_theme_color', c);
                  }}
                  className="w-4 h-4 rounded-full border border-white shadow-sm cursor-pointer"
                  style={{ backgroundColor: c }}
                  title="تغيير لون المنصة"
                />
              ))}
            </div>
            <img src="/assets/tanmiya-logo.jpg" alt="جمعية التنمية الأهلية" className="h-9 w-auto object-contain" />
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 lg:p-8 lg:pb-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && <OverviewPage user={user} />}
          {activeTab === 'participants' && <ParticipantsPage user={user} />}
          {activeTab === 'supervisors' && <SupervisorsPage />}
          {activeTab === 'groups' && <GroupsPage user={user} />}
          {activeTab === 'tasks' && <TasksPage user={user} />}
          {activeTab === 'attendance' && <AttendancePage user={user} />}
          {activeTab === 'trips' && <TripsPage user={user} />}
          {activeTab === 'league' && <LeaguePage user={user} />}
          {activeTab === 'cultural' && <CulturalPage user={user} />}
          {activeTab === 'leaderboard' && <LeaderboardPage />}
          {activeTab === 'social' && <SocialPage user={user} />}
          {activeTab === 'chat' && <ChatPage user={user} />}
          {activeTab === 'audit' && <AuditLogsPage />}
          {activeTab === 'profile' && <ProfilePage user={user} onRefresh={loadMe} />}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-emerald-100 flex justify-around py-2 px-1 lg:hidden z-30 shadow-lg">
          {[
            { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
            { id: 'groups', label: 'المجموعات', icon: Layers },
            { id: 'tasks', label: 'المهام', icon: CheckSquare },
            { id: 'league', label: 'الدوري', icon: Trophy },
            { id: 'chat', label: 'المحادثات', icon: MessageCircle },
          ].map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                  active ? 'text-[#0f766e]' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default App;

