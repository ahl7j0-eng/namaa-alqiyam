import React, { useEffect, useState } from 'react';
import { Plus, Layers, Award, Trash2, Edit2, X, Users, Send, Check } from 'lucide-react';
import { api } from '../api';
import { Group, User } from '../types';

const EMOJIS = ['👍', '❤️', '🔥', '👏', '😊'];

export const GroupsPage: React.FC<{ user: User }> = ({ user }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [participants, setParticipants] = useState<User[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Group | null>(null);
  const [form, setForm] = useState({ name: '', color: '#0f766e', leader_id: '', deputy_id: '' });

  const [pointsModal, setPointsModal] = useState<Group | null>(null);
  const [pointsForm, setPointsForm] = useState({ pointCategory: 'league', delta: 10, reason: '' });

  const load = async () => {
    const [g, p] = await Promise.all([api<Group[]>('/groups'), api<User[]>('/participants')]);
    setGroups(g);
    setParticipants(p);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(`/groups/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: form.name,
            color: form.color,
            leader_id: form.leader_id ? Number(form.leader_id) : null,
            deputy_id: form.deputy_id ? Number(form.deputy_id) : null
          })
        });
      } else {
        await api('/groups', { method: 'POST', body: JSON.stringify({ name: form.name, color: form.color }) });
      }
      setShowModal(false);
      setEditing(null);
      load();
    } catch (err: any) {
      alert(err.message || 'حدث خطأ أثناء الحفظ');
    }
  };

  const handleDelete = async (g: Group) => {
    if (!confirm(`هل أنت متأكد من حذف مجموعة "${g.name}"؟`)) return;
    await api(`/groups/${g.id}`, { method: 'DELETE' });
    load();
  };

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pointsModal) return;
    await api('/points/adjust', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'group',
        targetId: pointsModal.id,
        pointCategory: pointsForm.pointCategory,
        delta: Number(pointsForm.delta),
        reason: pointsForm.reason
      })
    });
    setPointsModal(null);
    setPointsForm({ pointCategory: 'league', delta: 10, reason: '' });
    load();
  };

  const [groupMsgs, setGroupMsgs] = useState<any[]>([]);
  const [groupChatText, setGroupChatText] = useState('');
  const [showMembers, setShowMembers] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editMsgText, setEditMsgText] = useState('');

  useEffect(() => {
    if (user.role === 'participant' && user.group_id) {
      api<any[]>(`/group-chat/${user.group_id}`).then(setGroupMsgs).catch(() => {});
      const t = setInterval(() => {
        api<any[]>(`/group-chat/${user.group_id}`).then(setGroupMsgs).catch(() => {});
      }, 4000);
      return () => clearInterval(t);
    }
  }, [user]);

  const sendGroupMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupChatText.trim() || !user.group_id) return;
    await api(`/group-chat/${user.group_id}`, { method: 'POST', body: JSON.stringify({ content: groupChatText }) });
    setGroupChatText('');
    const msgs = await api<any[]>(`/group-chat/${user.group_id}`);
    setGroupMsgs(msgs);
  };

  return (
    <div className="space-y-6 fade-in">
      {user.role === 'participant' && !user.group_id && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
          <p className="font-bold text-amber-900 text-lg">أنت لست في مجموعة حالياً</p>
          <p className="text-sm text-amber-700 mt-1">سيتم تعيينك في إحدى المجموعات من قبل المدير العام قريباً.</p>
        </div>
      )}

      {user.role === 'participant' && user.group_id && (
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
          {/* Circular Group Header - Click to toggle members */}
          <button
            onClick={() => setShowMembers(!showMembers)}
            className="w-full p-4 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between cursor-pointer hover:bg-emerald-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-full text-white flex items-center justify-center font-bold text-lg shadow-sm"
                style={{ backgroundColor: user.group_color || '#0f766e' }}
              >
                <Users className="w-6 h-6" />
              </div>
              <div className="text-right">
                <h3 className="font-bold text-base text-slate-800">{user.group_name}</h3>
                <p className="text-xs text-emerald-700 font-medium">
                  اضغط لعرض أعضاء المجموعة ({participants.filter(p => p.group_id === user.group_id).length})
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-800 bg-white px-3 py-1 rounded-full border border-emerald-200">
              {showMembers ? 'إخفاء الأعضاء' : 'عرض الأعضاء'}
            </span>
          </button>

          {showMembers && (
            <div className="p-4 bg-slate-50 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
              {participants.filter(p => p.group_id === user.group_id).map(p => (
                <div key={p.id} className="p-2.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">{p.full_name}</span>
                  <span className="text-emerald-700 font-bold">
                    {p.group_role === 'leader' ? 'قائد' : p.group_role === 'deputy' ? 'نائب' : 'عضو'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Realistic Group Chat */}
          <div className="flex flex-col h-[420px]">
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
              {groupMsgs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-12">لا توجد رسائل في دردشة المجموعة بعد</p>
              ) : groupMsgs.map(m => {
                const isMe = m.sender_id === user.id;
                return (
                  <div key={m.id} className={`flex ${isMe ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm shadow-xs ${isMe ? 'bg-[#0f766e] text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'}`}>
                      {!isMe && <p className="text-[11px] font-bold text-emerald-700 mb-0.5">{m.sender_name}</p>}
                      {editingMsgId === m.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            value={editMsgText}
                            onChange={e => setEditMsgText(e.target.value)}
                            className="px-2 py-1 rounded text-slate-800 text-xs bg-white outline-none"
                          />
                          <button
                            onClick={async () => {
                              await api(`/group-chat/msg/${m.id}`, { method: 'PUT', body: JSON.stringify({ content: editMsgText }) });
                              setEditingMsgId(null);
                              api<any[]>(`/group-chat/${user.group_id}`).then(setGroupMsgs);
                            }}
                            className="p-1 bg-emerald-800 rounded cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setEditingMsgId(null)} className="p-1 bg-red-600 rounded cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <p>{m.content}</p>
                      )}
                      <div className="flex items-center justify-between gap-3 mt-1">
                        <span className={`text-[10px] ${isMe ? 'text-emerald-100' : 'text-slate-400'}`}>
                          {new Date(m.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {isMe && editingMsgId !== m.id && (
                          <div className="flex items-center gap-1.5 opacity-80">
                            <button onClick={() => { setEditingMsgId(m.id); setEditMsgText(m.content); }} className="hover:opacity-100 cursor-pointer">
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={async () => {
                                await api(`/group-chat/msg/${m.id}`, { method: 'DELETE' });
                                api<any[]>(`/group-chat/${user.group_id}`).then(setGroupMsgs);
                              }}
                              className="hover:opacity-100 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-2.5 border-t border-slate-100 bg-white space-y-2">
              <div className="flex gap-2 px-1">
                {EMOJIS.map(em => (
                  <button key={em} type="button" onClick={() => setGroupChatText(t => t + em)} className="text-base hover:scale-125 transition-transform cursor-pointer">
                    {em}
                  </button>
                ))}
              </div>
              <form onSubmit={sendGroupMsg} className="flex gap-2">
                <input
                  value={groupChatText}
                  onChange={e => setGroupChatText(e.target.value)}
                  placeholder="اكتب رسالة لأعضاء مجموعتك..."
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0f766e]"
                />
                <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#0f766e] text-white font-bold cursor-pointer">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">المجموعات</h2>
          <p className="text-sm text-slate-500">إدارة المجموعات وتعيين القادة والنواب والنقاط الجماعية</p>
        </div>
        {user.role === 'super_admin' && (
          <button
            onClick={() => {
              setEditing(null);
              setForm({ name: '', color: '#0f766e', leader_id: '', deputy_id: '' });
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إنشاء مجموعة
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {groups.map((g) => (
          <div key={g.id} className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl text-white flex items-center justify-center" style={{ backgroundColor: g.color }}>
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-800">{g.name}</h3>
                  <p className="text-xs text-slate-500">{g.member_count} مشارك</p>
                </div>
              </div>
              {user.role === 'super_admin' && (
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditing(g);
                      setForm({ name: g.name, color: g.color, leader_id: g.leader_id ? String(g.leader_id) : '', deputy_id: g.deputy_id ? String(g.deputy_id) : '' });
                      setShowModal(true);
                    }}
                    className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(g)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-3 rounded-xl">
              <div>
                <p className="text-[11px] text-slate-500">الدوري</p>
                <p className="font-bold text-emerald-700">{g.league_points}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">الثقافية</p>
                <p className="font-bold text-amber-700">{g.cultural_points}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">القيمي</p>
                <p className="font-bold text-slate-800">{g.group_points}</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-1">
              <p><span className="font-bold">القائد:</span> {g.leader_name || 'غير معين'}</p>
              <p><span className="font-bold">النائب:</span> {g.deputy_name || 'غير معين'}</p>
            </div>

            {(user.role === 'super_admin' || user.role === 'supervisor') && (
              <button
                onClick={() => setPointsModal(g)}
                className="w-full py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                تعديل نقاط المجموعة
              </button>
            )}
          </div>
        ))}
        {groups.length === 0 && (
          <div className="col-span-full text-center py-12 text-slate-400 bg-white rounded-2xl border border-slate-100">
            لا توجد مجموعات حالياً. يمكن للمدير العام إنشاء المجموعات من هنا.
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{editing ? 'تعديل المجموعة' : 'إنشاء مجموعة جديدة'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">اسم المجموعة</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="مثال: مجموعة الصدق" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">اللون المميز</label>
                <input type="color" value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer" />
              </div>
              {editing && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">قائد المجموعة</label>
                    <select value={form.leader_id} onChange={e => setForm({ ...form, leader_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                      <option value="">غير معين</option>
                      {participants.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">نائب القائد</label>
                    <select value={form.deputy_id} onChange={e => setForm({ ...form, deputy_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                      <option value="">غير معين</option>
                      {participants.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                    </select>
                  </div>
                </>
              )}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ</button>
            </form>
          </div>
        </div>
      )}

      {pointsModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">تعديل نقاط: {pointsModal.name}</h3>
              <button onClick={() => setPointsModal(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAdjustPoints} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">نوع النقاط</label>
                <select value={pointsForm.pointCategory} onChange={e => setPointsForm({ ...pointsForm, pointCategory: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  <option value="league">نقاط الدوري</option>
                  <option value="cultural">نقاط المنافسات الثقافية</option>
                  <option value="group">النقاط الجماعية</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">القيمة</label>
                <input type="number" required value={pointsForm.delta} onChange={e => setPointsForm({ ...pointsForm, delta: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">السبب</label>
                <input required value={pointsForm.reason} onChange={e => setPointsForm({ ...pointsForm, reason: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

