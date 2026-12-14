import React, { useState } from 'react';
import { ShieldCheck, UserCheck, ArrowRight, Lock, User as UserIcon, KeyRound, Eye, EyeOff } from 'lucide-react';
import { api, setToken } from '../api';
import { User } from '../types';

interface LoginPageProps {
  onLogin: (user: User) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<'select' | 'supervisor' | 'participant'>('select');
  const [accessCode, setAccessCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSupervisorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api<{ token: string; user: User }>('/auth/supervisor-login', {
        method: 'POST',
        body: JSON.stringify({ accessCode }),
      });
      setToken(res.token);
      onLogin(res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleParticipantLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api<{ token: string; user: User }>('/auth/participant-login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setToken(res.token);
      onLogin(res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center p-4 overflow-hidden bg-gradient-to-br from-[#f0fdf4] via-[#ffffff] to-[#fefce8]">
      {/* Decorative background pattern */}
      <img
        src="/assets/pattern-waves.png"
        alt=""
        className="pointer-events-none select-none fixed -bottom-16 -left-16 w-80 opacity-15"
      />
      <img
        src="/assets/pattern-waves.png"
        alt=""
        className="pointer-events-none select-none fixed -top-16 -right-16 w-80 opacity-10 rotate-180"
      />

      <div className="w-full max-w-xl z-10 fade-in">
        {/* Logos Header */}
        <div className="flex items-center justify-center gap-6 mb-6">
          <div className="bg-white p-3 rounded-2xl shadow-sm border border-emerald-100">
            <img
              src="/assets/namaa-logo.jpg"
              alt="شعار نماء القيم"
              className="h-20 w-auto object-contain"
            />
          </div>
          <div className="h-14 w-px bg-emerald-200/70" />
          <div className="bg-white p-3 rounded-2xl shadow-sm border border-emerald-100">
            <img
              src="/assets/tanmiya-logo.jpg"
              alt="شعار جمعية التنمية الأهلية"
              className="h-20 w-auto object-contain"
            />
          </div>
        </div>

        {/* Main Card */}
        <div className="glass-card rounded-3xl shadow-xl shadow-emerald-900/5 p-8 border border-emerald-100">
          <div className="text-center mb-8">
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200 mb-3">
              جمعية التنمية الأهلية بعوالي المدينة المنورة
            </span>
            <h1 className="text-3xl font-bold text-[#0f5132] mb-2">منصة نماء القيم</h1>
            <p className="text-slate-600 text-sm">
              نظام الإدارة والتفاعل والإنجاز — اصنع نفسك وكن من النخبة
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm text-center">
              {error}
            </div>
          )}

          {mode === 'select' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() => { setMode('supervisor'); setError(''); }}
                className="group flex flex-col items-center justify-center p-7 rounded-2xl border-2 border-emerald-100 bg-white hover:border-[#0f766e] hover:bg-emerald-50/40 transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer"
              >
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-[#0f766e] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <span className="text-lg font-bold text-slate-800 mb-1">أنا مشرف</span>
                <span className="text-xs text-slate-500">الدخول برمز المشرف أو المدير العام</span>
              </button>

              <button
                onClick={() => { setMode('participant'); setError(''); }}
                className="group flex flex-col items-center justify-center p-7 rounded-2xl border-2 border-amber-100 bg-white hover:border-[#c6923a] hover:bg-amber-50/40 transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer"
              >
                <div className="w-14 h-14 rounded-2xl bg-amber-100 text-[#b47b1e] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                  <UserCheck className="w-7 h-7" />
                </div>
                <span className="text-lg font-bold text-slate-800 mb-1">أنا مشارك</span>
                <span className="text-xs text-slate-500">الدخول باسم المستخدم وكلمة المرور</span>
              </button>
            </div>
          )}

          {mode === 'supervisor' && (
            <form onSubmit={handleSupervisorLogin} className="space-y-5 fade-in">
              <button
                type="button"
                onClick={() => { setMode('select'); setError(''); }}
                className="inline-flex items-center gap-1.5 text-sm text-emerald-700 hover:text-emerald-900 font-medium cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                العودة لاختيار نوع الحساب
              </button>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  رمز الدخول الخاص بالمشرف
                </label>
                <div className="relative">
                  <KeyRound className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value)}
                    placeholder="أدخل رمز الدخول..."
                    required
                    className="w-full pr-11 pl-4 py-3 rounded-xl border border-slate-200 focus:border-[#0f766e] focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all text-left dir-ltr"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-bold shadow-md shadow-emerald-900/10 transition-all disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'جاري التحقق...' : 'دخول المشرف'}
              </button>
            </form>
          )}

          {mode === 'participant' && (
            <form onSubmit={handleParticipantLogin} className="space-y-4 fade-in">
              <button
                type="button"
                onClick={() => { setMode('select'); setError(''); }}
                className="inline-flex items-center gap-1.5 text-sm text-emerald-700 hover:text-emerald-900 font-medium cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                العودة لاختيار نوع الحساب
              </button>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  اسم المستخدم
                </label>
                <div className="relative">
                  <UserIcon className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="مثال: p1"
                    required
                    className="w-full pr-11 pl-4 py-3 rounded-xl border border-slate-200 focus:border-[#0f766e] focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full pr-11 pl-11 py-3 rounded-xl border border-slate-200 focus:border-[#0f766e] focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-bold shadow-md shadow-emerald-900/10 transition-all disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'جاري تسجيل الدخول...' : 'دخول المشارك'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          © {new Date().getFullYear()} برنامج نماء القيم — جمعية التنمية الأهلية بعوالي المدينة المنورة
        </p>
      </div>
    </div>
  );
};

