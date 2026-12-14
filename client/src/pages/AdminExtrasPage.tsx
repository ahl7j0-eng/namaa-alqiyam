import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X, Upload } from 'lucide-react';
import { api, uploadFile } from '../api';
import { User } from '../types';

export const AnnouncementsPage: React.FC<{ user: User }> = ({ user }) => {
  const [items, setItems] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', category: 'أخبار', image_url: '' });

  const load = () => api<any[]>('/announcements').then(setItems);
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/announcements', { method: 'POST', body: JSON.stringify(form) });
      setShowModal(false);
      setForm({ title: '', content: '', category: 'أخبار', image_url: '' });
      load();
    } catch (err: any) {
      alert(err.message || 'حدث خطأ');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api(`/announcements/${id}`, { method: 'DELETE' });
      load();
    } catch (err: any) {
      alert(err.message || 'حدث خطأ');
    }
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">الإعلانات والتنبيهات</h2>
          <p className="text-sm text-slate-500">أخبار البرنامج ومواعيد اللقاءات والتنبيهات</p>
        </div>
        {(user.role === 'super_admin' || user.role === 'supervisor') && (
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] text-white text-sm font-bold cursor-pointer">
            <Plus className="w-4 h-4" />
            نشر إعلان
          </button>
        )}
      </div>

      <div className="space-y-3">
        {items.map(a => (
          <div key={a.id} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800">{a.category}</span>
                <span className="text-xs text-slate-400">{new Date(a.created_at).toLocaleDateString('ar-SA')}</span>
              </div>
              <h3 className="font-bold text-lg text-slate-800">{a.title}</h3>
              <p className="text-sm text-slate-600 mt-1">{a.content}</p>
              {a.image_url && (
                <img src={a.image_url} alt={a.title} className="mt-3 rounded-xl max-h-56 object-cover border border-slate-100" />
              )}
            </div>
            {(user.role === 'super_admin' || user.role === 'supervisor') && (
              <button onClick={() => handleDelete(a.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"><Trash2 className="w-4 h-4" /></button>
            )}
          </div>
        ))}
        {items.length === 0 && <div className="text-center py-12 text-slate-400 bg-white rounded-2xl border border-slate-100">لا توجد إعلانات</div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">نشر إعلان جديد</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input required placeholder="عنوان الإعلان" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                <option value="أخبار">أخبار البرنامج</option>
                <option value="رحلة">إعلان رحلة</option>
                <option value="مهمة">مهمة جديدة</option>
                <option value="موعد">موعد لقاء</option>
                <option value="تنبيه">تنبيه</option>
                <option value="تحدي">تحدي</option>
              </select>
              <textarea required placeholder="نص الإعلان" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" rows={4} />
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 text-xs text-slate-600 cursor-pointer">
                <Upload className="w-4 h-4" />
                {form.image_url ? 'تم إرفاق الصورة بنجاح' : 'إرفاق صورة للإعلان (اختياري)'}
                <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) { const r = await uploadFile(e.target.files[0]); setForm({ ...form, image_url: r.url }); } }} className="hidden" />
              </label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">نشر</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  useEffect(() => { api<any[]>('/audit-logs').then(setLogs); }, []);

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">سجل العمليات</h2>
        <p className="text-sm text-slate-500">توثيق جميع العمليات الإدارية والمالية داخل المنصة</p>
      </div>
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
            <tr>
              <th className="py-3 px-4 font-bold">المستخدم</th>
              <th className="py-3 px-4 font-bold">نوع العملية</th>
              <th className="py-3 px-4 font-bold">التفاصيل</th>
              <th className="py-3 px-4 font-bold">التاريخ والوقت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map(l => (
              <tr key={l.id}>
                <td className="py-3 px-4 font-bold">{l.actor_name}</td>
                <td className="py-3 px-4"><span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-xs font-bold">{l.action_type}</span></td>
                <td className="py-3 px-4 text-slate-600">{l.details} {l.previous_value !== null && `(${l.previous_value} ← ${l.new_value})`}</td>
                <td className="py-3 px-4 text-xs text-slate-400">{new Date(l.created_at).toLocaleString('ar-SA')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ProfilePage: React.FC<{ user: User; onRefresh: () => void }> = ({ user, onRefresh }) => {
  const [username, setUsername] = useState(user.username || '');
  const [email, setEmail] = useState(user.email || '');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api('/auth/profile', { method: 'PUT', body: JSON.stringify({ username, email, password: password || undefined }) });
    setMsg('تم حفظ التغييرات بنجاح');
    setPassword('');
    onRefresh();
  };

  return (
    <div className="max-w-lg space-y-6 fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">حسابي</h2>
        <p className="text-sm text-slate-500">تحديث بيانات الحساب وكلمة المرور</p>
      </div>
      <form onSubmit={handleSave} className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
        {msg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-sm font-bold">{msg}</div>}
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">الاسم الكامل</label>
          <input disabled value={user.full_name} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </div>
        {user.role === 'participant' && (
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">اسم المستخدم</label>
            <input value={username} onChange={e => setUsername(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
        )}
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">البريد الإلكتروني (اختياري)</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
        <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ التغييرات</button>
      </form>
    </div>
  );
};

