import React, { useEffect, useState } from 'react';
import { Trophy, BookOpen, Medal, Plus, X, Crown } from 'lucide-react';
import { api } from '../api';
import { Group, User } from '../types';

const PodiumView: React.FC<{
  groups: Group[];
  pointKey: 'league_points' | 'cultural_points';
  canEdit: boolean;
  onSelectGroup: (g: Group) => void;
}> = ({ groups, pointKey, canEdit, onSelectGroup }) => {
  if (groups.length === 0) return null;
  const first = groups[0];
  const second = groups[1];
  const third = groups[2];

  return (
    <div className="grid grid-cols-3 gap-3 items-end max-w-2xl mx-auto pt-4 pb-2">
      {/* 2nd Place */}
      <div className="flex flex-col items-center">
        {second && (
          <button
            onClick={() => canEdit && onSelectGroup(second)}
            className={`w-full bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-center ${canEdit ? 'hover:border-[#0f766e] cursor-pointer' : ''}`}
          >
            <span className="inline-block w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-bold text-xs leading-7 mb-1">2</span>
            <p className="font-bold text-sm text-slate-800 truncate">{second.name}</p>
            <p className="font-bold text-emerald-700 text-sm mt-1">{second[pointKey]} نقطة</p>
          </button>
        )}
      </div>

      {/* 1st Place with Crown */}
      <div className="flex flex-col items-center -mt-4">
        <Crown className="w-8 h-8 text-amber-500 mb-1 animate-bounce" />
        <button
          onClick={() => canEdit && onSelectGroup(first)}
          className={`w-full bg-gradient-to-b from-amber-50 to-white rounded-2xl p-5 border-2 border-amber-300 shadow-md text-center ${canEdit ? 'hover:border-[#0f766e] cursor-pointer' : ''}`}
        >
          <span className="inline-block w-8 h-8 rounded-full bg-amber-400 text-white font-bold text-sm leading-8 mb-1">1</span>
          <p className="font-bold text-base text-slate-900 truncate">{first.name}</p>
          <p className="font-bold text-amber-700 text-base mt-1">{first[pointKey]} نقطة</p>
        </button>
      </div>

      {/* 3rd Place */}
      <div className="flex flex-col items-center">
        {third && (
          <button
            onClick={() => canEdit && onSelectGroup(third)}
            className={`w-full bg-white rounded-2xl p-4 border border-amber-200/70 shadow-sm text-center ${canEdit ? 'hover:border-[#0f766e] cursor-pointer' : ''}`}
          >
            <span className="inline-block w-7 h-7 rounded-full bg-amber-700/20 text-amber-800 font-bold text-xs leading-7 mb-1">3</span>
            <p className="font-bold text-sm text-slate-800 truncate">{third.name}</p>
            <p className="font-bold text-emerald-700 text-sm mt-1">{third[pointKey]} نقطة</p>
          </button>
        )}
      </div>
    </div>
  );
};

export const LeaguePage: React.FC<{ user: User }> = ({ user }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#0f766e');
  const [editGroup, setEditGroup] = useState<Group | null>(null);
  const [delta, setDelta] = useState(5);
  const [reason, setReason] = useState('');

  const canEdit = user.role === 'super_admin' || user.role === 'supervisor';
  const load = () => api<Group[]>('/groups').then(setGroups);
  useEffect(() => { load(); }, []);

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/groups', { method: 'POST', body: JSON.stringify({ name, color }) });
      setShowAdd(false);
      setName('');
      load();
    } catch (err: any) {
      alert(err.message || 'حدث خطأ');
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGroup) return;
    await api('/points/adjust', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'group',
        targetId: editGroup.id,
        pointCategory: 'league',
        delta: Number(delta),
        reason: reason || 'تعديل نقاط الدوري'
      })
    });
    setEditGroup(null);
    setReason('');
    load();
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">الدوري</h2>
          <p className="text-sm text-slate-500">ترتيب المجموعات في دوري برنامج نماء القيم {canEdit && '— اضغط على أي فريق لتعديل نقاطه'}</p>
        </div>
        {user.role === 'super_admin' && (
          <button onClick={() => setShowAdd(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] text-white text-sm font-bold cursor-pointer">
            <Plus className="w-4 h-4" />
            إضافة مجموعة
          </button>
        )}
      </div>

      <PodiumView groups={groups} pointKey="league_points" canEdit={canEdit} onSelectGroup={setEditGroup} />

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {groups.length === 0 ? (
          <p className="p-10 text-center text-slate-400 text-sm">لا توجد مجموعات مسجلة في الدوري بعد</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {groups.map((g, i) => (
              <div
                key={g.id}
                onClick={() => canEdit && setEditGroup(g)}
                className={`p-4 flex items-center justify-between hover:bg-emerald-50/30 ${canEdit ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${i === 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                    {i + 1}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: g.color }} />
                    <span className="font-bold text-slate-800">{g.name}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#c6923a]" />
                  <span className="font-bold text-emerald-700">{g.league_points} نقطة</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">إضافة مجموعة للدوري</h3>
              <button onClick={() => setShowAdd(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddGroup} className="space-y-3">
              <input required placeholder="اسم المجموعة" value={name} onChange={e => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <input type="color" value={color} onChange={e => setColor(e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ</button>
            </form>
          </div>
        </div>
      )}

      {editGroup && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">تعديل نقاط الدوري: {editGroup.name}</h3>
              <button onClick={() => setEditGroup(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAdjust} className="space-y-3">
              <input type="number" required value={delta} onChange={e => setDelta(Number(e.target.value))} placeholder="النقاط (موجب أو سالب)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <input required value={reason} onChange={e => setReason(e.target.value)} placeholder="السبب" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ النقاط</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const CulturalPage: React.FC<{ user: User }> = ({ user }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [competitions, setCompetitions] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', competition_date: '' });
  const [editGroup, setEditGroup] = useState<Group | null>(null);
  const [delta, setDelta] = useState(5);
  const [reason, setReason] = useState('');

  const canEdit = user.role === 'super_admin' || user.role === 'supervisor';

  const load = async () => {
    const [g, c] = await Promise.all([api<Group[]>('/groups'), api<any[]>('/cultural-competitions')]);
    setGroups([...g].sort((a, b) => b.cultural_points - a.cultural_points));
    setCompetitions(c);
  };
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api('/cultural-competitions', { method: 'POST', body: JSON.stringify(form) });
    setShowModal(false);
    setForm({ title: '', description: '', competition_date: '' });
    load();
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGroup) return;
    await api('/points/adjust', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'group',
        targetId: editGroup.id,
        pointCategory: 'cultural',
        delta: Number(delta),
        reason: reason || 'تعديل نقاط المنافسات الثقافية'
      })
    });
    setEditGroup(null);
    setReason('');
    load();
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">المنافسات الثقافية</h2>
          <p className="text-sm text-slate-500">ترتيب المجموعات وسجل المسابقات الثقافية</p>
        </div>
        {canEdit && (
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] text-white text-sm font-bold cursor-pointer">
            <Plus className="w-4 h-4" />
            إضافة منافسة
          </button>
        )}
      </div>

      <PodiumView groups={groups} pointKey="cultural_points" canEdit={canEdit} onSelectGroup={setEditGroup} />

      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-emerald-700" />
          ترتيب النقاط الثقافية
        </h3>
        {groups.length === 0 ? <p className="text-sm text-slate-400">لا توجد مجموعات</p> : (
          <div className="space-y-2.5">
            {groups.map((g, i) => (
              <div
                key={g.id}
                onClick={() => canEdit && setEditGroup(g)}
                className={`p-3 rounded-xl bg-slate-50 flex items-center justify-between ${canEdit ? 'cursor-pointer hover:bg-emerald-50' : ''}`}
              >
                <span className="font-bold text-sm">{i + 1}. {g.name}</span>
                <span className="font-bold text-amber-700 text-sm">{g.cultural_points} نقطة</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">إضافة منافسة ثقافية</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input required placeholder="عنوان المنافسة" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <textarea placeholder="الوصف" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" rows={3} />
              <input type="date" value={form.competition_date} onChange={e => setForm({ ...form, competition_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ</button>
            </form>
          </div>
        </div>
      )}

      {editGroup && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">تعديل النقاط الثقافية: {editGroup.name}</h3>
              <button onClick={() => setEditGroup(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAdjust} className="space-y-3">
              <input type="number" required value={delta} onChange={e => setDelta(Number(e.target.value))} placeholder="النقاط" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <input required value={reason} onChange={e => setReason(e.target.value)} placeholder="السبب" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">حفظ النقاط</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const LeaderboardPage: React.FC = () => {
  const [participants, setParticipants] = useState<User[]>([]);
  useEffect(() => { api<User[]>('/participants').then(setParticipants); }, []);

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">ترتيب المشاركين</h2>
        <p className="text-sm text-slate-500">لوحة المتصدرين للأفراد مرتبة تلقائياً من الأعلى إلى الأقل</p>
      </div>
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
            <tr>
              <th className="py-3.5 px-4 font-bold">المركز</th>
              <th className="py-3.5 px-4 font-bold">اسم المشارك</th>
              <th className="py-3.5 px-4 font-bold">المجموعة</th>
              <th className="py-3.5 px-4 font-bold">مجموع النقاط</th>
              <th className="py-3.5 px-4 font-bold">الحضور</th>
              <th className="py-3.5 px-4 font-bold">المهام</th>
              <th className="py-3.5 px-4 font-bold">الأنشطة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {participants.map((p, idx) => (
              <tr key={p.id} className="hover:bg-emerald-50/30">
                <td className="py-3 px-4 font-bold">
                  {idx < 3 ? <Medal className={`w-5 h-5 inline ${idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : 'text-amber-700'}`} /> : idx + 1}
                </td>
                <td className="py-3 px-4 font-bold text-slate-800">{p.full_name}</td>
                <td className="py-3 px-4 text-slate-500">{p.group_name || 'غير محدد'}</td>
                <td className="py-3 px-4 font-bold text-emerald-700">{p.individual_points ?? 0}</td>
                <td className="py-3 px-4">{p.attendance_points ?? 0}</td>
                <td className="py-3 px-4">{p.task_points ?? 0}</td>
                <td className="py-3 px-4">{p.activity_points ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
