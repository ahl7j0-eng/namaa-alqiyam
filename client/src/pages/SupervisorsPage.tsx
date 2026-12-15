import React, { useEffect, useState } from 'react';
import { Plus, KeyRound, Power, Shield, Copy, Check, X, Trash2 } from 'lucide-react';
import { api } from '../api';

export const SupervisorsPage: React.FC = () => {
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = () => api<any[]>('/supervisors').then(setSupervisors).catch(console.error);
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api<{ username: string; password: string }>('/supervisors', {
        method: 'POST',
        body: JSON.stringify({ full_name: fullName, username, password, permissions: { tasks: true, trips: true, attendance: true, points: true } })
      });
      setGeneratedCode(`اسم المستخدم: ${res.username} | كلمة المرور: ${res.password}`);
      setFullName('');
      setUsername('');
      setPassword('');
      setShowModal(false);
      load();
    } catch (err: any) {
      alert(err.message || 'حدث خطأ أثناء إنشاء المشرف');
    }
  };

  const handleRegenerate = async (id: number) => {
    try {
      const res = await api<{ accessCode: string }>(`/supervisors/${id}/regenerate-code`, { method: 'POST' });
      setGeneratedCode(res.accessCode);
      load();
    } catch (err: any) {
      alert(err.message || 'حدث خطأ');
    }
  };

  const toggleActive = async (sup: any) => {
    await api(`/supervisors/${sup.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_active: !sup.is_active })
    });
    load();
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">المشرفون</h2>
          <p className="text-sm text-slate-500">إدارة حسابات المشرفين ورموز الدخول الفريدة وصلاحياتهم</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          إضافة مشرف
        </button>
      </div>

      {generatedCode && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-amber-900">تم إنشاء رمز الدخول بنجاح (يرجى حفظه ومشاركته مع المشرف):</p>
            <p className="text-2xl font-bold tracking-widest text-amber-700 mt-1 dir-ltr inline-block">{generatedCode}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { navigator.clipboard.writeText(generatedCode); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'تم النسخ' : 'نسخ الرمز'}
            </button>
            <button onClick={() => setGeneratedCode(null)} className="p-2 text-amber-700 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {supervisors.map((s) => (
          <div key={s.id} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">{s.full_name}</h3>
                  {(s.username || s.access_code_plain) && (
                    <div className="space-y-1.5 mt-2">
                      <div className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700 flex items-center justify-between gap-2">
                        <span className="text-slate-500">اسم المستخدم:</span>
                        <span className="font-mono font-bold dir-ltr">{s.username}</span>
                      </div>
                      <div className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700 flex items-center justify-between gap-2">
                        <span className="text-slate-500">كلمة المرور:</span>
                        <span className="font-mono font-bold dir-ltr">{s.access_code_plain}</span>
                      </div>
                      <button
                        onClick={() => navigator.clipboard.writeText(`اسم المستخدم: ${s.username}\nكلمة المرور: ${s.access_code_plain}`)}
                        className="w-full py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> نسخ اسم المستخدم وكلمة المرور
                      </button>
                    </div>
                  )}
                  <span className={`inline-block text-xs px-2 py-0.5 rounded-md mt-1 ${s.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                    {s.is_active ? 'نشط' : 'معطل'}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => handleRegenerate(s.id)}
                className="flex-1 py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                إعادة إصدار الرمز
              </button>
              <button
                onClick={() => toggleActive(s)}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${s.is_active ? 'bg-red-50 text-red-700 hover:bg-red-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
              >
                <Power className="w-3.5 h-3.5" />
                {s.is_active ? 'إيقاف' : 'تفعيل'}
              </button>
              <button
                onClick={async () => {
                  if (!confirm(`هل أنت متأكد من حذف المشرف "${s.full_name}"؟`)) return;
                  await api(`/supervisors/${s.id}`, { method: 'DELETE' });
                  load();
                }}
                className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                title="حذف المشرف"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
        {supervisors.length === 0 && (
          <div className="col-span-full text-center py-12 text-slate-400 bg-white rounded-2xl border border-slate-100">
            لا يوجد مشرفون مضافون حالياً
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">إضافة مشرف جديد</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">الاسم الكامل للمشرف</label>
                <input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="مثال: الأستاذ عبدالله" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">اسم المستخدم</label>
                <input required value={username} onChange={e => setUsername(e.target.value)} placeholder="مثال: abdullah" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">كلمة المرور</label>
                <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">إنشاء الحساب</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

