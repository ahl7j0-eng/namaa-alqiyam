import React, { useEffect, useState } from 'react';
import { Search, Plus, Edit2, Trash2, Award, History, X, QrCode, Copy } from 'lucide-react';
import { api } from '../api';
import { Group, User } from '../types';

export const ParticipantsPage: React.FC<{ user: User }> = ({ user }) => {
  const [participants, setParticipants] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState({ full_name: '', username: '', password: '', email: '', group_id: '' });

  const [pointsModal, setPointsModal] = useState<User | null>(null);
  const [pointsForm, setPointsForm] = useState({ delta: 10, pointCategory: 'activity', reason: '' });

  const [historyModal, setHistoryModal] = useState<{ user: User; data: any } | null>(null);
  const [qrModal, setQrModal] = useState<User | null>(null);

  const load = async () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (groupFilter) params.set('groupId', groupFilter);
    const [p, g] = await Promise.all([
      api<User[]>(`/participants?${params.toString()}`),
      api<Group[]>('/groups')
    ]);
    setParticipants(p);
    setGroups(g);
  };

  useEffect(() => { load(); }, [search, groupFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await api(`/participants/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          full_name: form.full_name,
          username: form.username,
          password: form.password || undefined,
          email: form.email,
          group_id: form.group_id ? Number(form.group_id) : null
        })
      });
    } else {
      await api('/participants', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          group_id: form.group_id ? Number(form.group_id) : null
        })
      });
    }
    setShowModal(false);
    setEditing(null);
    setForm({ full_name: '', username: '', password: '', email: '', group_id: '' });
    load();
  };

  const handleDelete = async (p: User) => {
    if (!confirm(`هل أنت متأكد من حذف المشارك "${p.full_name}"؟`)) return;
    await api(`/participants/${p.id}`, { method: 'DELETE' });
    load();
  };

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pointsModal) return;
    await api('/points/adjust', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'participant',
        targetId: pointsModal.id,
        pointCategory: pointsForm.pointCategory,
        delta: Number(pointsForm.delta),
        reason: pointsForm.reason
      })
    });
    setPointsModal(null);
    setPointsForm({ delta: 10, pointCategory: 'activity', reason: '' });
    load();
  };

  const openHistory = async (p: User) => {
    const data = await api(`/participants/${p.id}/history`);
    setHistoryModal({ user: p, data });
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">المشاركون</h2>
          <p className="text-sm text-slate-500">إدارة حسابات المشاركين وتوزيعهم على المجموعات ومتابعة نقاطهم</p>
        </div>
        {(user.role === 'super_admin' || user.role === 'supervisor') && (
          <button
            onClick={() => {
              setEditing(null);
              setForm({ full_name: '', username: '', password: '', email: '', group_id: '' });
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة مشارك
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="البحث باسم المشارك..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-[#0f766e] outline-none"
          />
        </div>
        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:border-[#0f766e] outline-none"
        >
          <option value="">جميع المجموعات</option>
          <option value="none">بدون مجموعة</option>
          {groups.map(g => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
              <tr>
                <th className="py-3.5 px-4 font-bold">#</th>
                <th className="py-3.5 px-4 font-bold">الاسم الكامل</th>
                <th className="py-3.5 px-4 font-bold">اسم المستخدم</th>
                <th className="py-3.5 px-4 font-bold">المجموعة</th>
                <th className="py-3.5 px-4 font-bold">النقاط الفردية</th>
                <th className="py-3.5 px-4 font-bold">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {participants.map((p, idx) => (
                <tr key={p.id} className="hover:bg-emerald-50/30 transition-colors">
                  <td className="py-3 px-4 text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-4 font-bold text-slate-800">{p.full_name}</td>
                  <td className="py-3 px-4 text-slate-500">
                    <div>{p.username}</div>
                    {(p as any).access_code_plain && (
                      <div className="text-[11px] font-mono text-emerald-700">{(p as any).access_code_plain}</div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {p.group_name ? (
                      <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: p.group_color || '#0f766e' }}>
                        {p.group_name}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 bg-slate-100 px-2.5 py-1 rounded-lg">غير محدد</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-bold text-emerald-700">{p.individual_points ?? 0}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`اسم المستخدم: ${p.username}\nكلمة المرور: ${(p as any).access_code_plain || ''}`);
                          alert('تم نسخ بيانات الدخول!');
                        }}
                        title="نسخ اسم المستخدم وكلمة المرور"
                        className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button onClick={() => setQrModal(p)} title="باركود الدخول المباشر" className="p-1.5 rounded-lg text-[#0f766e] hover:bg-emerald-50 cursor-pointer">
                        <QrCode className="w-4 h-4" />
                      </button>
                      <button onClick={() => openHistory(p)} title="السجل" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer">
                        <History className="w-4 h-4" />
                      </button>
                      {(user.role === 'super_admin' || user.role === 'supervisor') && (
                        <>
                          <button onClick={() => setPointsModal(p)} title="تعديل النقاط" className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 cursor-pointer">
                            <Award className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setEditing(p);
                              setForm({ full_name: p.full_name, username: p.username || '', password: '', email: p.email || '', group_id: p.group_id ? String(p.group_id) : '' });
                              setShowModal(true);
                            }}
                            title="تعديل"
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {user.role === 'super_admin' && (
                        <button onClick={() => handleDelete(p)} title="حذف" className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{editing ? 'تعديل بيانات مشارك' : 'إضافة مشارك جديد'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">الاسم الكامل</label>
                <input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">اسم المستخدم</label>
                <input required value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">كلمة المرور {editing && '(اتركها فارغة لعدم التغيير)'}</label>
                <input type="password" required={!editing} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">المجموعة</label>
                <select value={form.group_id} onChange={e => setForm({ ...form, group_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  <option value="">بدون مجموعة</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ</button>
            </form>
          </div>
        </div>
      )}

      {/* Points Modal */}
      {pointsModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">تعديل نقاط: {pointsModal.full_name}</h3>
              <button onClick={() => setPointsModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAdjustPoints} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">الفئة</label>
                <select value={pointsForm.pointCategory} onChange={e => setPointsForm({ ...pointsForm, pointCategory: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  <option value="activity">نقاط الأنشطة</option>
                  <option value="task">نقاط المهام</option>
                  <option value="attendance">نقاط الحضور</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">القيمة (موجب للإضافة أو سالب للخصم)</label>
                <input type="number" required value={pointsForm.delta} onChange={e => setPointsForm({ ...pointsForm, delta: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">السبب (إلزامي للتوثيق)</label>
                <input required value={pointsForm.reason} onChange={e => setPointsForm({ ...pointsForm, reason: e.target.value })} placeholder="مثال: تميز في النشاط الأسبوعي" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">اعتماد التعديل</button>
            </form>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl text-center space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">باركود الدخول: {qrModal.full_name}</h3>
              <button onClick={() => setQrModal(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(`${window.location.origin}/?qr=${qrModal.username}`)}`}
              alt="QR Code"
              className="mx-auto rounded-xl border border-slate-200 p-2"
            />
            <p className="text-xs text-slate-500">امسح الباركود للدخول المباشر إلى حساب المشارك ({qrModal.username})</p>
            <button
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/?qr=${qrModal.username}`);
                alert('تم نسخ رابط الدخول المباشر!');
              }}
              className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer"
            >
              نسخ رابط الدخول المباشر
            </button>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">سجل المشارك: {historyModal.user.full_name}</h3>
              <button onClick={() => setHistoryModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4 text-sm">
              <div>
                <h4 className="font-bold text-emerald-800 mb-2">تسليمات المهام ({historyModal.data.submissions.length})</h4>
                {historyModal.data.submissions.map((s: any) => (
                  <div key={s.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 mb-2 flex justify-between">
                    <span>{s.task_title}</span>
                    <span className="font-bold text-emerald-700">{s.status} ({s.points_awarded} نقطة)</span>
                  </div>
                ))}
              </div>
              <div>
                <h4 className="font-bold text-emerald-800 mb-2">سجل الحضور ({historyModal.data.attendance.length})</h4>
                {historyModal.data.attendance.map((a: any) => (
                  <div key={a.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 mb-2 flex justify-between">
                    <span>{a.session_title} ({a.session_date})</span>
                    <span className="font-bold">{a.actual_status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

