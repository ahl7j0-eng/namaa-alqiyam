import React, { useEffect, useState } from 'react';
import { Sparkles, Search, CheckCircle, Crown } from 'lucide-react';
import { api } from '../api';
import { Group, User } from '../types';

export const SocialPage: React.FC<{ user: User }> = ({ user }) => {
  const [participants, setParticipants] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');

  const canAward = user.role === 'super_admin' || user.role === 'supervisor';

  const load = () => {
    api<Group[]>('/groups').then(g => setGroups([...g].sort((a, b) => b.group_points - a.group_points)));
    if (canAward) {
      api<User[]>(`/participants${search ? `?search=${encodeURIComponent(search)}` : ''}`).then(setParticipants);
    }
  };
  useEffect(() => { load(); }, [search]);

  const handleAward = async (p: User) => {
    const res = await api<{ message: string }>(`/social-award/${p.id}`, { method: 'POST' });
    setToast(res.message);
    setTimeout(() => setToast(''), 3000);
    load();
  };

  const first = groups[0];
  const second = groups[1];
  const third = groups[2];

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">القيمي — ميدان القيم</h2>
        <p className="text-sm text-slate-500">
          {canAward ? 'اضغط على اسم أي مشارك لمنحه فوراً +10 نقاط فردية و +5 نقاط لمجموعته في القيمي' : 'ترتيب المجموعات في مسار القيمي'}
        </p>
      </div>

      {/* Podium */}
      {groups.length > 0 && (
        <div className="grid grid-cols-3 gap-3 items-end max-w-2xl mx-auto pt-4 pb-2">
          <div className="flex flex-col items-center">
            {second && (
              <div className="w-full bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-center">
                <span className="inline-block w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-bold text-xs leading-7 mb-1">2</span>
                <p className="font-bold text-sm text-slate-800 truncate">{second.name}</p>
                <p className="font-bold text-emerald-700 text-sm mt-1">{second.group_points} نقطة</p>
              </div>
            )}
          </div>
          <div className="flex flex-col items-center -mt-4">
            <Crown className="w-8 h-8 text-amber-500 mb-1" />
            <div className="w-full bg-gradient-to-b from-amber-50 to-white rounded-2xl p-5 border-2 border-amber-300 shadow-md text-center">
              <span className="inline-block w-8 h-8 rounded-full bg-amber-400 text-white font-bold text-sm leading-8 mb-1">1</span>
              <p className="font-bold text-base text-slate-900 truncate">{first.name}</p>
              <p className="font-bold text-amber-700 text-base mt-1">{first.group_points} نقطة</p>
            </div>
          </div>
          <div className="flex flex-col items-center">
            {third && (
              <div className="w-full bg-white rounded-2xl p-4 border border-amber-200/70 shadow-sm text-center">
                <span className="inline-block w-7 h-7 rounded-full bg-amber-700/20 text-amber-800 font-bold text-xs leading-7 mb-1">3</span>
                <p className="font-bold text-sm text-slate-800 truncate">{third.name}</p>
                <p className="font-bold text-emerald-700 text-sm mt-1">{third.group_points} نقطة</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Group Rankings List (same as League & Cultural) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {groups.length === 0 ? (
          <p className="p-8 text-center text-slate-400 text-sm">لا توجد مجموعات مسجلة بعد</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {groups.map((g, i) => (
              <div key={g.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${i === 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                    {i + 1}
                  </div>
                  <span className="font-bold text-sm text-slate-800">{g.name}</span>
                </div>
                <span className="font-bold text-emerald-700 text-sm">{g.group_points} نقطة</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle className="w-4 h-4" />
          {toast}
        </div>
      )}

      {canAward && (
        <>
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="بحث باسم المشارك..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0f766e]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {participants.map(p => (
              <button
                key={p.id}
                onClick={() => handleAward(p)}
                className="bg-white hover:bg-emerald-50 border border-slate-100 hover:border-[#0f766e] rounded-2xl p-4 text-right transition-all shadow-sm hover:shadow-md cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold text-sm text-slate-800 group-hover:text-[#0f766e]">{p.full_name}</span>
                  <Sparkles className="w-4 h-4 text-amber-500" />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{p.group_name || 'بدون مجموعة'}</span>
                  <span className="font-bold text-emerald-700">{p.individual_points ?? 0} نقطة</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
