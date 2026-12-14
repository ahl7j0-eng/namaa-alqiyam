import React, { useEffect, useState } from 'react';
import { Plus, MapPin, Calendar, Users, X, Upload, Trash2 } from 'lucide-react';
import { api, uploadFile } from '../api';
import { User } from '../types';

export const TripsPage: React.FC<{ user: User }> = ({ user }) => {
  const [trips, setTrips] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '', description: '', trip_date: '', departure_time: '', return_time: '',
    location: '', map_url: '', fees: 0, seats_total: 30, status: 'التسجيل مفتوح', publish_at: ''
  });

  const [regModal, setRegModal] = useState<any>(null);
  const [regForm, setRegForm] = useState({ contact_phone: '', guardian_name: '', guardian_phone: '', guardian_choice: '' });

  const [regsModal, setRegsModal] = useState<{ trip: any; list: any[] } | null>(null);

  const load = () => api<any[]>('/trips').then(setTrips);
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api('/trips', { method: 'POST', body: JSON.stringify(form) });
    setShowCreate(false);
    load();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const saudiPhoneRegex = /^05\d{8}$/;
    if (!saudiPhoneRegex.test(regForm.guardian_phone)) {
      alert('يجب أن يكون رقم جوال ولي الأمر مكوناً من 10 أرقام ويبدأ بـ 05');
      return;
    }
    if (regForm.contact_phone && !saudiPhoneRegex.test(regForm.contact_phone)) {
      alert('يجب أن يكون رقم التواصل مكوناً من 10 أرقام ويبدأ بـ 05');
      return;
    }
    const res = await api<{ message: string }>(`/trips/${regModal.id}/register`, { method: 'POST', body: JSON.stringify(regForm) });
    alert(res.message || 'شكراً على تسجيلك');
    setRegModal(null);
    load();
  };

  const openRegs = async (trip: any) => {
    const list = await api<any[]>(`/trips/${trip.id}/registrations`);
    setRegsModal({ trip, list });
  };

  const updateApproval = async (regId: number, guardian_approval: string) => {
    await api(`/trip-registrations/${regId}/approval`, { method: 'PUT', body: JSON.stringify({ guardian_approval }) });
    if (regsModal) openRegs(regsModal.trip);
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">الرحلات والفعاليات</h2>
          <p className="text-sm text-slate-500">استعراض الرحلات والتسجيل ومتابعة موافقات أولياء الأمور</p>
        </div>
        {(user.role === 'super_admin' || user.role === 'supervisor') && (
          <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] text-white text-sm font-bold cursor-pointer">
            <Plus className="w-4 h-4" />
            إنشاء رحلة
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {trips.map(t => (
          <div key={t.id} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-3">
            <div className="flex justify-between items-start">
              <h3 className="font-bold text-lg text-slate-800">{t.title}</h3>
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800">{t.status}</span>
            </div>
            <p className="text-sm text-slate-600">{t.description}</p>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 bg-slate-50 p-3 rounded-xl">
              <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {t.trip_date || 'يحدد لاحقاً'}</span>
              <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {t.location || 'غير محدد'}</span>
              <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> المسجلون: {t.registered_count} / {t.seats_total}</span>
              <span>الرسوم: {t.fees > 0 ? `${t.fees} ريال` : 'مجانية'}</span>
            </div>
            <div className="pt-2 flex justify-between items-center">
              {user.role === 'participant' ? (
                t.my_registration ? (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg">
                    أنت مسجل في هذه الرحلة ({t.my_registration.guardian_approval})
                  </span>
                ) : t.status === 'التسجيل مغلق' ? (
                  <span className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-lg">التسجيل مغلق</span>
                ) : (
                  <button onClick={() => setRegModal(t)} className="px-4 py-2 rounded-xl bg-[#0f766e] text-white text-xs font-bold cursor-pointer">التسجيل في الرحلة</button>
                )
              ) : (
                <div className="flex items-center gap-2 w-full justify-between flex-wrap">
                  <div className="flex items-center gap-2">
                    <button onClick={() => openRegs(t)} className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer">
                      المسجلون ({t.registered_count})
                    </button>
                    <button
                      onClick={async () => {
                        await api(`/trips/${t.id}/toggle-status`, { method: 'PUT' });
                        load();
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${t.status === 'التسجيل مغلق' ? 'bg-emerald-600 text-white' : 'bg-amber-50 text-amber-800'}`}
                    >
                      {t.status === 'التسجيل مغلق' ? 'إعادة فتح التسجيل' : 'إغلاق التسجيل'}
                    </button>
                  </div>
                  <button
                    onClick={async () => {
                      if (!confirm(`هل أنت متأكد من حذف رحلة "${t.title}"؟`)) return;
                      await api(`/trips/${t.id}`, { method: 'DELETE' });
                      load();
                    }}
                    className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                    title="حذف الرحلة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        {trips.length === 0 && (
          <div className="col-span-full text-center py-12 text-slate-400 bg-white rounded-2xl border border-slate-100">لا توجد رحلات حالياً</div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">إنشاء رحلة جديدة</h3>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input required placeholder="اسم الرحلة" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <textarea placeholder="وصف الرحلة" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" rows={2} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">التاريخ</label>
                  <input type="date" required value={form.trip_date} onChange={e => setForm({ ...form, trip_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">الموقع</label>
                  <input required placeholder="الموقع" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">عدد المقاعد</label>
                  <input type="number" placeholder="عدد المقاعد" value={form.seats_total} onChange={e => setForm({ ...form, seats_total: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">الرسوم (ريال)</label>
                  <input type="number" required placeholder="الرسوم" value={form.fees} onChange={e => setForm({ ...form, fees: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                </div>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">نشر الرحلة فوراً</button>
            </form>
          </div>
        </div>
      )}

      {regModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">التسجيل في: {regModal.title}</h3>
              <button onClick={() => setRegModal(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleRegister} className="space-y-3">
              <input required placeholder="اسم ولي الأمر" value={regForm.guardian_name} onChange={e => setRegForm({ ...regForm, guardian_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <input
                required
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="رقم جوال ولي الأمر (05XXXXXXXX)"
                value={regForm.guardian_phone}
                onChange={e => setRegForm({ ...regForm, guardian_phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm dir-ltr text-right"
              />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="رقم التواصل الاختياري (05XXXXXXXX)"
                value={regForm.contact_phone}
                onChange={e => setRegForm({ ...regForm, contact_phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm dir-ltr text-right"
              />
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed space-y-2.5">
                <p>
                  أنا ولي الأمر <strong>{regForm.guardian_name || '............'}</strong>، أقر بموافقتي أو عدم موافقتي على حضور الطالب <strong>{user.full_name}</strong> في هذه الرحلة:
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRegForm({ ...regForm, guardian_choice: 'موافق' })}
                    className={`flex-1 py-2 rounded-lg font-bold cursor-pointer border ${regForm.guardian_choice === 'موافق' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-200'}`}
                  >
                    موافق
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegForm({ ...regForm, guardian_choice: 'غير موافق' })}
                    className={`flex-1 py-2 rounded-lg font-bold cursor-pointer border ${regForm.guardian_choice === 'غير موافق' ? 'bg-red-600 text-white border-red-600' : 'bg-white text-slate-700 border-slate-200'}`}
                  >
                    غير موافق
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={!regForm.guardian_name || !regForm.guardian_phone || !regForm.guardian_choice}
                className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                تأكيد الموافقة والتسجيل
              </button>
            </form>
          </div>
        </div>
      )}

      {regsModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl p-6 shadow-xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">المسجلون في: {regsModal.trip.title}</h3>
              <button onClick={() => setRegsModal(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              {[...regsModal.list]
                .sort((a, b) => (a.guardian_approval === 'موافق' ? -1 : 1) - (b.guardian_approval === 'موافق' ? -1 : 1))
                .map(r => (
                <div key={r.id} className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-bold text-slate-800">{r.participant_name} <span className="text-xs font-normal text-slate-400">({r.group_name || 'بدون مجموعة'})</span></p>
                    <p className="text-xs text-slate-500">ولي الأمر: {r.guardian_name} ({r.guardian_phone})</p>
                    {r.contact_phone && <p className="text-xs text-slate-400">رقم التواصل: {r.contact_phone}</p>}
                  </div>
                  <span className={`px-3 py-1 rounded-lg text-xs font-bold ${r.guardian_approval === 'موافق' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                    {r.guardian_approval}
                  </span>
                </div>
              ))}
              {regsModal.list.length === 0 && <p className="text-center text-slate-400 text-sm py-6">لا يوجد مسجلون</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

