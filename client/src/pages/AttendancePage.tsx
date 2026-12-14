import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle, X, Trash2 } from 'lucide-react';
import { api } from '../api';
import { User } from '../types';

export const AttendancePage: React.FC<{ user: User }> = ({ user }) => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', session_date: new Date().toISOString().slice(0, 10), points_value: 10 });

  const loadSessions = () => api<any[]>('/attendance/sessions').then(setSessions);
  useEffect(() => { loadSessions(); }, []);

  const openSession = async (s: any) => {
    setSelectedSession(s);
    const recs = await api<any[]>(`/attendance/sessions/${s.id}/records`);
    setRecords(recs);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api('/attendance/sessions', { method: 'POST', body: JSON.stringify(form) });
    setShowCreate(false);
    loadSessions();
  };

  const setPreStatus = async (sessionId: number, pre_status: string) => {
    await api(`/attendance/sessions/${sessionId}/pre-status`, { method: 'POST', body: JSON.stringify({ pre_status }) });
    if (selectedSession?.id === sessionId) openSession(selectedSession);
  };

  const recordActual = async (participant_id: number, actual_status: string) => {
    if (!selectedSession) return;
    await api(`/attendance/sessions/${selectedSession.id}/record`, {
      method: 'POST',
      body: JSON.stringify({ participant_id, actual_status })
    });
    openSession(selectedSession);
  };

  const approveSession = async () => {
    if (!selectedSession) return;
    await api(`/attendance/sessions/${selectedSession.id}/approve`, { method: 'POST' });
    loadSessions();
    openSession({ ...selectedSession, is_approved: 1 });
  };

  const canRecord = user.role === 'super_admin' || user.role === 'supervisor' || user.group_role === 'leader' || user.group_role === 'deputy';

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">الحضور والغياب</h2>
          <p className="text-sm text-slate-500">تسجيل الحضور المسبق والفعلي واعتماد النقاط</p>
        </div>
        {(user.role === 'super_admin' || user.role === 'supervisor') && (
          <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] text-white text-sm font-bold cursor-pointer">
            <Plus className="w-4 h-4" />
            إنشاء لقاء جديد
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm space-y-2">
          <h3 className="font-bold text-sm text-slate-700 mb-3">اللقاءات</h3>
          {sessions.map(s => (
            <div
              key={s.id}
              onClick={() => openSession(s)}
              className={`w-full text-right p-3.5 rounded-xl border transition-all cursor-pointer ${selectedSession?.id === s.id ? 'border-[#0f766e] bg-emerald-50/60' : 'border-slate-100 hover:bg-slate-50'}`}
            >
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm text-slate-800">{s.title}</span>
                <span className={`text-[11px] px-2 py-0.5 rounded ${s.is_approved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {s.is_approved ? 'مغلق ومعتمد' : 'قيد التسجيل'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{s.session_date} • {s.points_value} نقطة</p>
              {(user.role === 'super_admin' || user.role === 'supervisor') && (
                <div className="flex gap-2 mt-2.5 pt-2 border-t border-slate-100" onClick={e => e.stopPropagation()}>
                  {!s.is_approved && (
                    <button
                      onClick={async () => {
                        await api(`/attendance/sessions/${s.id}/approve`, { method: 'POST' });
                        loadSessions();
                        if (selectedSession?.id === s.id) openSession({ ...s, is_approved: 1 });
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-bold cursor-pointer"
                    >
                      إيقاف اللقاء
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      if (!confirm(`هل أنت متأكد من حذف لقاء "${s.title}"؟`)) return;
                      await api(`/attendance/sessions/${s.id}`, { method: 'DELETE' });
                      if (selectedSession?.id === s.id) setSelectedSession(null);
                      loadSessions();
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-[11px] font-bold cursor-pointer"
                  >
                    حذف اللقاء
                  </button>
                </div>
              )}
            </div>
          ))}
          {sessions.length === 0 && <p className="text-sm text-slate-400 text-center py-6">لا توجد لقاءات مسجلة</p>}
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
          {!selectedSession ? (
            <p className="text-center text-slate-400 py-16 text-sm">اختر لقاءً لعرض سجل الحضور</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-lg">{selectedSession.title}</h3>
                  <p className="text-xs text-slate-500">{selectedSession.session_date}</p>
                </div>
                {(user.role === 'super_admin' || user.role === 'supervisor') && (
                  <div className="flex items-center gap-2">
                    {!selectedSession.is_approved && (
                      <button onClick={approveSession} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">
                        <CheckCircle className="w-4 h-4" />
                        اعتماد الحضور وإضافة النقاط
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        if (!confirm(`هل أنت متأكد من حذف لقاء "${selectedSession.title}"؟`)) return;
                        await api(`/attendance/sessions/${selectedSession.id}`, { method: 'DELETE' });
                        setSelectedSession(null);
                        loadSessions();
                      }}
                      className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                      title="حذف اللقاء"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {user.role === 'participant' && (
                <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-emerald-900">تأكيد الحضور المسبق:</span>
                  <div className="flex gap-2">
                    <button onClick={() => setPreStatus(selectedSession.id, 'سأحضر')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">سأحضر</button>
                    <button onClick={() => setPreStatus(selectedSession.id, 'لن أحضر')} className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">لن أحضر</button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
                {records.map(r => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-bold text-slate-800">{r.participant_name}</p>
                      <p className="text-xs text-slate-400">المسبق: {r.pre_status} | الفعلي: {r.actual_status}</p>
                    </div>
                    {canRecord && !selectedSession.is_approved && (
                      <div className="flex gap-1.5">
                        <button onClick={() => recordActual(r.participant_id, 'حاضر')} className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${r.actual_status === 'حاضر' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}>حاضر</button>
                        <button onClick={() => recordActual(r.participant_id, 'غائب')} className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${r.actual_status === 'غائب' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-700'}`}>غائب</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">إنشاء لقاء حضور</h3>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input required placeholder="عنوان اللقاء" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <input type="date" required value={form.session_date} onChange={e => setForm({ ...form, session_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <select value={form.points_value} onChange={e => setForm({ ...form, points_value: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                <option value={5}>5 نقاط</option>
                <option value={10}>10 نقاط</option>
              </select>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

