import React, { useEffect, useState } from 'react';
import { Plus, Upload, Eye, X, Trash2 } from 'lucide-react';
import { api, uploadFile } from '../api';
import { Group, User } from '../types';

const TASK_TYPES = [
  'مهام فردية لجميع المشاركين',
  'مهام جماعية للمجموعات',
  'مهام ثقافية',
  'مهام بحثية',
  'مهام تطوعية',
  'مهام إبداعية',
  'تحديات أسبوعية',
  'مهام خاصة بمشارك محدد'
];

export const TasksPage: React.FC<{ user: User }> = ({ user }) => {
  const [tasks, setTasks] = useState<any[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', task_type: TASK_TYPES[0], points: 10, due_at: '', target_audience: 'all', target_group_id: '' });
  const [questions, setQuestions] = useState<{ q: string; opts: [string, string, string]; correct: number }[]>([]);

  const addQuestion = () => setQuestions([...questions, { q: '', opts: ['', '', ''], correct: 0 }]);

  const [submitModal, setSubmitModal] = useState<any>(null);
  const [answerText, setAnswerText] = useState('');
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<{ score: number; total: number } | null>(null);
  const [fileUrl, setFileUrl] = useState('');

  const parseQuestions = (desc: string): { cleanDesc: string; questions: { q: string; opts: [string, string, string]; correct: number }[] } => {
    const marker = '<!--MCQ:';
    const idx = desc?.indexOf(marker) ?? -1;
    if (idx === -1) return { cleanDesc: desc || '', questions: [] };
    try {
      const jsonStr = desc.slice(idx + marker.length, desc.lastIndexOf('-->'));
      return { cleanDesc: desc.slice(0, idx).trim(), questions: JSON.parse(jsonStr) };
    } catch {
      return { cleanDesc: desc || '', questions: [] };
    }
  };

  const [reviewModal, setReviewModal] = useState<{ task: any; subs: any[] } | null>(null);

  const load = async () => {
    const [t, g] = await Promise.all([api<any[]>('/tasks'), api<Group[]>('/groups')]);
    setTasks(t);
    setGroups(g);
  };
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const qMarker = questions.length > 0 ? `\n<!--MCQ:${JSON.stringify(questions)}-->` : '';
    await api('/tasks', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        description: (form.description || '') + qMarker,
        target_group_id: form.target_group_id ? Number(form.target_group_id) : null
      })
    });
    setShowCreate(false);
    setQuestions([]);
    setForm({ title: '', description: '', task_type: TASK_TYPES[0], points: 10, due_at: '', target_audience: 'all', target_group_id: '' });
    load();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const res = await uploadFile(e.target.files[0]);
      setFileUrl(res.url);
    }
  };

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const { questions: qs } = parseQuestions(submitModal.description);
    let finalAnswer = answerText;
    if (qs.length > 0) {
      let correctCount = 0;
      const summary = qs.map((item, i) => {
        const chosen = mcqAnswers[i];
        if (chosen === item.correct) correctCount++;
        return `${i + 1}. ${item.q} ← ${item.opts[chosen] || 'لم يُجب'}`;
      }).join('\n');
      finalAnswer = `النتيجة: ${correctCount} من ${qs.length}\n${summary}`;
      setQuizResult({ score: correctCount, total: qs.length });
    }
    await api(`/tasks/${submitModal.id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answer_text: finalAnswer, attachment_url: fileUrl || null })
    });
    if (qs.length === 0) {
      setSubmitModal(null);
      setAnswerText('');
      setFileUrl('');
    }
    load();
  };

  const openReview = async (task: any) => {
    const subs = await api<any[]>(`/tasks/${task.id}/submissions`);
    setReviewModal({ task, subs });
  };

  const handleReviewSub = async (subId: number, status: string, points: number, notes: string) => {
    await api(`/submissions/${subId}/review`, {
      method: 'PUT',
      body: JSON.stringify({ status, points_awarded: points, reviewer_notes: notes })
    });
    if (reviewModal) openReview(reviewModal.task);
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">المهام والتحديات</h2>
          <p className="text-sm text-slate-500">متابعة المهام الفردية والجماعية وتسليم الإجابات وتقييمها</p>
        </div>
        {(user.role === 'super_admin' || user.role === 'supervisor') && (
          <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] text-white text-sm font-bold cursor-pointer">
            <Plus className="w-4 h-4" />
            إنشاء مهمة
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tasks.map(t => (
          <div key={t.id} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800">{t.task_type}</span>
                <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg">{t.points} نقطة</span>
              </div>
              <h3 className="font-bold text-lg text-slate-800">{t.title}</h3>
              <p className="text-sm text-slate-600 mt-1">{parseQuestions(t.description).cleanDesc}</p>
              {parseQuestions(t.description).questions.length > 0 && (
                <p className="text-xs font-bold text-emerald-700 mt-1">تحتوي على {parseQuestions(t.description).questions.length} أسئلة اختيار من متعدد</p>
              )}
              <p className="text-xs text-slate-400 mt-2">بواسطة: {t.creator_name}</p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              {user.role === 'participant' ? (
                <>
                  <span className="text-xs font-bold text-slate-600">
                    الحالة: {t.my_submission ? `${t.my_submission.status} (${t.my_submission.points_awarded} نقطة)` : 'جديدة'}
                  </span>
                  <button
                    onClick={() => {
                      setSubmitModal(t);
                      setAnswerText(t.my_submission?.answer_text || '');
                      setMcqAnswers({});
                      setQuizResult(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0f766e] text-white text-xs font-bold cursor-pointer"
                  >
                    {t.my_submission ? 'تعديل التسليم' : 'تسليم المهمة'}
                  </button>
                </>
              ) : (
                <>
                  <span className="text-xs text-slate-500">التسليمات: {t.submissions_count}</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => openReview(t)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer">
                      <Eye className="w-4 h-4" />
                      مراجعة التسليمات
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm(`هل أنت متأكد من حذف مهمة "${t.title}"؟`)) return;
                        await api(`/tasks/${t.id}`, { method: 'DELETE' });
                        load();
                      }}
                      className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                      title="حذف المهمة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
        {tasks.length === 0 && (
          <div className="col-span-full text-center py-12 text-slate-400 bg-white rounded-2xl border border-slate-100">
            لا توجد مهام حالياً
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">إنشاء مهمة جديدة</h3>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input required placeholder="عنوان المهمة (مثال: اذكر ثلاث فوائد من قيمة الأسبوع)" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <textarea placeholder="تفاصيل المهمة" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" rows={3} />
              <div className="grid grid-cols-2 gap-3">
                <select value={form.task_type} onChange={e => setForm({ ...form, task_type: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  {TASK_TYPES.map(tt => <option key={tt} value={tt}>{tt}</option>)}
                </select>
                <input type="number" required placeholder="النقاط" value={form.points} onChange={e => setForm({ ...form, points: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={form.target_audience} onChange={e => setForm({ ...form, target_audience: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  <option value="all">جميع المشاركين</option>
                  <option value="group">مجموعة محددة</option>
                </select>
                {form.target_audience === 'group' && (
                  <select value={form.target_group_id} onChange={e => setForm({ ...form, target_group_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                    <option value="">اختر المجموعة</option>
                    {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                )}
              </div>
              {/* MCQ Questions Builder */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">أسئلة الاختيار من متعدد (3 خيارات)</span>
                  <button type="button" onClick={addQuestion} className="text-xs font-bold text-[#0f766e] hover:underline cursor-pointer">
                    + إضافة سؤال
                  </button>
                </div>
                {questions.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <input
                      required
                      placeholder={`السؤال ${idx + 1}`}
                      value={item.q}
                      onChange={e => {
                        const copy = [...questions];
                        copy[idx].q = e.target.value;
                        setQuestions(copy);
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 1, 2].map(optIdx => (
                        <input
                          key={optIdx}
                          required
                          placeholder={`خيار ${optIdx + 1}`}
                          value={item.opts[optIdx]}
                          onChange={e => {
                            const copy = [...questions];
                            copy[idx].opts[optIdx] = e.target.value;
                            setQuestions(copy);
                          }}
                          className={`px-2 py-1.5 rounded-lg border text-xs bg-white ${item.correct === optIdx ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-slate-200'}`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-600">
                      <span>الإجابة الصحيحة:</span>
                      {[0, 1, 2].map(optIdx => (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => {
                            const copy = [...questions];
                            copy[idx].correct = optIdx;
                            setQuestions(copy);
                          }}
                          className={`px-2 py-0.5 rounded cursor-pointer font-bold ${item.correct === optIdx ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200'}`}
                        >
                          خيار {optIdx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">نشر المهمة</button>
            </form>
          </div>
        </div>
      )}

      {/* Submit Task Modal */}
      {submitModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">تسليم: {submitModal.title}</h3>
              <button onClick={() => setSubmitModal(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {quizResult ? (
              <div className="text-center space-y-4 py-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <p className="text-sm text-emerald-800 font-bold mb-1">تم تسليم إجاباتك بنجاح!</p>
                  <p className="text-2xl font-bold text-[#0f766e]">النتيجة: {quizResult.score} من {quizResult.total}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const shareText = `حصلت على ${quizResult.score} من ${quizResult.total} في مهمة "${submitModal.title}" على منصة نماء القيم!`;
                      if (navigator.share) {
                        navigator.share({ text: shareText }).catch(() => {});
                      } else {
                        navigator.clipboard.writeText(shareText);
                        alert('تم نسخ النتيجة للمشاركة!');
                      }
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm cursor-pointer"
                  >
                    مشاركة النتيجة
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmitModal(null)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitTask} className="space-y-3">
                {parseQuestions(submitModal.description).questions.length > 0 ? (
                  <div className="space-y-3">
                    {parseQuestions(submitModal.description).questions.map((item, qIdx) => (
                      <div key={qIdx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <p className="font-bold text-sm text-slate-800">{qIdx + 1}. {item.q}</p>
                        <div className="space-y-1.5">
                          {item.opts.map((opt, oIdx) => (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => setMcqAnswers({ ...mcqAnswers, [qIdx]: oIdx })}
                              className={`w-full text-right px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                                mcqAnswers[qIdx] === oIdx ? 'bg-[#0f766e] text-white border-[#0f766e]' : 'bg-white text-slate-700 border-slate-200'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <textarea required placeholder="اكتب إجابتك هنا..." value={answerText} onChange={e => setAnswerText(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" rows={4} />
                    <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 text-xs text-slate-600 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {fileUrl ? 'تم إرفاق الملف بنجاح' : 'إرفاق صورة أو ملف (اختياري)'}
                      <input type="file" onChange={handleFile} className="hidden" />
                    </label>
                  </>
                )}
                <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0f766e] text-white font-bold text-sm cursor-pointer">إرسال التسليم</button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Review Submissions Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl p-6 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">تسليمات: {reviewModal.task.title}</h3>
              <button onClick={() => setReviewModal(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              {reviewModal.subs.length === 0 ? <p className="text-sm text-slate-400 text-center py-6">لا توجد تسليمات بعد</p> : reviewModal.subs.map(s => (
                <div key={s.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-sm">{s.participant_name} ({s.group_name || 'بدون مجموعة'})</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800">{s.status}</span>
                  </div>
                  <p className="text-sm text-slate-700 bg-slate-50 p-2.5 rounded-lg">{s.answer_text}</p>
                  {s.attachment_url && (
                    <a href={s.attachment_url} target="_blank" rel="noreferrer" className="text-xs text-emerald-700 underline inline-block">عرض المرفق</a>
                  )}
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => handleReviewSub(s.id, 'مقبولة', reviewModal.task.points, 'أحسنت')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">قبول ({reviewModal.task.points} نقطة)</button>
                    <button onClick={() => handleReviewSub(s.id, 'تحتاج إلى تعديل', 0, 'يرجى المراجعة')} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold cursor-pointer">يحتاج تعديل</button>
                    <button onClick={() => handleReviewSub(s.id, 'مرفوضة', 0, '')} className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer">رفض</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

