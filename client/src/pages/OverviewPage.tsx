import React, { useEffect, useState } from 'react';
import { Users, Shield, Layers, CheckSquare, Compass, CalendarCheck, Award, Crown } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from '../api';
import { User } from '../types';

export const OverviewPage: React.FC<{ user: User }> = ({ user }) => {
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    api('/stats').then(setStats).catch(console.error);
  }, []);

  if (!stats) {
    return <div className="p-8 text-center text-slate-500">جاري تحميل لوحة التحكم...</div>;
  }

  const statCards = [
    { label: 'إجمالي المشاركين', value: stats.totalParticipants, icon: Users, color: 'bg-emerald-50 text-emerald-700' },
    { label: 'المجموعات', value: stats.totalGroups, icon: Layers, color: 'bg-teal-50 text-teal-700' },
    { label: 'المهام المنشورة', value: stats.totalTasks, icon: CheckSquare, color: 'bg-amber-50 text-amber-700' },
    { label: 'نسبة الحضور', value: `${stats.attendanceRate}%`, icon: CalendarCheck, color: 'bg-emerald-50 text-emerald-800' },
    ...(user.role === 'super_admin' ? [
      { label: 'المشرفون النشطون', value: stats.totalSupervisors, icon: Shield, color: 'bg-slate-100 text-slate-700' },
      { label: 'الرحلات والفعاليات', value: stats.totalTrips, icon: Compass, color: 'bg-amber-50 text-amber-800' },
      { label: 'النقاط الفردية', value: stats.totalIndividualPoints, icon: Award, color: 'bg-emerald-50 text-emerald-700' },
      { label: 'النقاط الجماعية', value: stats.totalGroupPoints, icon: Award, color: 'bg-teal-50 text-teal-800' },
    ] : user.role === 'supervisor' ? [
      { label: 'الرحلات والفعاليات', value: stats.totalTrips, icon: Compass, color: 'bg-amber-50 text-amber-800' },
    ] : [
      { label: 'نقاطي الفردية', value: user.individual_points ?? 0, icon: Award, color: 'bg-emerald-50 text-emerald-700' },
      { label: 'نقاط المهام', value: user.task_points ?? 0, icon: CheckSquare, color: 'bg-amber-50 text-amber-700' },
      { label: 'نقاط الحضور', value: user.attendance_points ?? 0, icon: CalendarCheck, color: 'bg-teal-50 text-teal-700' },
      { label: 'مجموعتي', value: user.group_name || 'غير محددة', icon: Layers, color: 'bg-slate-100 text-slate-700' },
    ])
  ];

  const combinedGroups = [...stats.topGroups]
    .map((g: any) => ({ ...g, total_all: (g.league_points || 0) + (g.group_points || 0) + (g.cultural_points || 0) }))
    .sort((a: any, b: any) => b.total_all - a.total_all);

  const first = combinedGroups[0];
  const second = combinedGroups[1];
  const third = combinedGroups[2];

  return (
    <div className="space-y-6 fade-in">
      {/* Hero Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#0f766e] to-[#115e59] text-white p-6 sm:p-8 shadow-md shadow-emerald-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-emerald-50 text-xs font-bold mb-2">
            برنامج نماء القيم
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold">مرحباً، {user.full_name}</h2>
          <p className="text-sm text-emerald-100 mt-1">
            نظرة شاملة ومباشرة على مؤشرات الأداء والترتيب العام
          </p>
        </div>
        {user.role === 'participant' && (
          <div className="bg-white/15 backdrop-blur rounded-2xl px-5 py-3 text-center self-start sm:self-auto">
            <p className="text-xs text-emerald-100">مجموع نقاطك</p>
            <p className="text-2xl font-bold">{user.individual_points ?? 0}</p>
          </div>
        )}
      </div>

      {/* Stat Cards: 2 cols on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((c, idx) => {
          const Icon = c.icon;
          return (
            <div key={idx} className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-xs hover:shadow-md transition-shadow flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate mb-1">{c.label}</p>
                <p className="text-lg sm:text-2xl font-bold text-slate-800 truncate">{c.value}</p>
              </div>
              <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${c.color}`}>
                <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Combined Group Standings Podium */}
      {combinedGroups.length > 0 && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-emerald-100 shadow-xs space-y-6">
          <div className="flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-500" />
            <h3 className="text-lg font-bold text-slate-800">الترتيب العام للمجموعات (القيمي + الثقافي + الدوري)</h3>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end max-w-2xl mx-auto pt-4">
            {/* 2nd */}
            <div className="flex flex-col items-center">
              {second && (
                <div className="w-full bg-slate-50 rounded-2xl p-3 sm:p-4 border border-slate-200 text-center">
                  <span className="inline-block w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-200 text-slate-700 font-bold text-xs leading-6 sm:leading-7 mb-1">2</span>
                  <p className="font-bold text-xs sm:text-sm text-slate-800 truncate">{second.name}</p>
                  <p className="font-bold text-emerald-700 text-xs sm:text-sm mt-1">{second.total_all} نقطة</p>
                </div>
              )}
            </div>
            {/* 1st */}
            <div className="flex flex-col items-center -mt-4">
              <Crown className="w-7 h-7 sm:w-8 sm:h-8 text-amber-500 mb-1" />
              <div className="w-full bg-gradient-to-b from-amber-50 to-white rounded-2xl p-4 sm:p-5 border-2 border-amber-300 shadow-sm text-center">
                <span className="inline-block w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-400 text-white font-bold text-xs sm:text-sm leading-7 sm:leading-8 mb-1">1</span>
                <p className="font-bold text-sm sm:text-base text-slate-900 truncate">{first.name}</p>
                <p className="font-bold text-amber-700 text-sm sm:text-base mt-1">{first.total_all} نقطة</p>
              </div>
            </div>
            {/* 3rd */}
            <div className="flex flex-col items-center">
              {third && (
                <div className="w-full bg-slate-50 rounded-2xl p-3 sm:p-4 border border-amber-200/70 text-center">
                  <span className="inline-block w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-700/20 text-amber-800 font-bold text-xs leading-6 sm:leading-7 mb-1">3</span>
                  <p className="font-bold text-xs sm:text-sm text-slate-800 truncate">{third.name}</p>
                  <p className="font-bold text-emerald-700 text-xs sm:text-sm mt-1">{third.total_all} نقطة</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chart */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-xs">
        <h3 className="text-lg font-bold text-slate-800 mb-4">مقارنة نقاط المجموعات</h3>
        {stats.topGroups.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-slate-400 text-sm">
            لم يتم إنشاء مجموعات بعد
          </div>
        ) : (
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.topGroups}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="league_points" name="الدوري" fill="#0f766e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="group_points" name="القيمي" fill="#c6923a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="cultural_points" name="الثقافي" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
