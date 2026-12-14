import React, { useEffect, useState } from 'react';
import { Heart, MessageSquare, Image as ImageIcon, Hash, Send, Trash2 } from 'lucide-react';
import { api, uploadFile } from '../api';
import { User } from '../types';

export const MediaPage: React.FC<{ user: User }> = ({ user }) => {
  const [posts, setPosts] = useState<any[]>([]);
  const [content, setContent] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [commentText, setCommentText] = useState<Record<number, string>>({});

  const load = () => api<any[]>('/media').then(setPosts).catch(console.error);
  useEffect(() => { load(); }, []);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    await api('/media', {
      method: 'POST',
      body: JSON.stringify({ content, hashtags, image_url: imageUrl || null })
    });
    setContent('');
    setHashtags('');
    setImageUrl('');
    load();
  };

  const handleLike = async (id: number) => {
    await api(`/media/${id}/like`, { method: 'POST' });
    load();
  };

  const handleComment = async (postId: number) => {
    const txt = commentText[postId];
    if (!txt?.trim()) return;
    await api(`/media/${postId}/comment`, { method: 'POST', body: JSON.stringify({ content: txt }) });
    setCommentText({ ...commentText, [postId]: '' });
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('حذف المنشور؟')) return;
    await api(`/media/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">ميديا نماء القيم</h2>
        <p className="text-sm text-slate-500">شارك إنجازاتك وصورك وتفاعلك مع الجميع</p>
      </div>

      {/* Composer */}
      <form onSubmit={handlePost} className="bg-white rounded-2xl p-5 border border-emerald-100 shadow-sm space-y-3">
        <textarea
          required
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder="ماذا يدور في ذهنك؟ شاركنا..."
          rows={3}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0f766e]"
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Hash className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              value={hashtags}
              onChange={e => setHashtags(e.target.value)}
              placeholder="وسوم (مثال: #الصدق #رحلة)"
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-xs outline-none"
            />
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
            <ImageIcon className="w-4 h-4" />
            {imageUrl ? 'تم إرفاق الصورة' : 'صورة'}
            <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) { const r = await uploadFile(e.target.files[0]); setImageUrl(r.url); } }} className="hidden" />
          </label>
          <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0f766e] text-white text-xs font-bold cursor-pointer">
            <Send className="w-3.5 h-3.5" />
            نشر
          </button>
        </div>
      </form>

      {/* Feed */}
      <div className="space-y-4">
        {posts.map(p => (
          <div key={p.id} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-sm text-slate-800">{p.author_name}</p>
                <p className="text-[11px] text-slate-400">{new Date(p.created_at).toLocaleString('ar-SA')}</p>
              </div>
              {(p.author_id === user.id || user.role === 'super_admin') && (
                <button onClick={() => handleDelete(p.id)} className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-line">{p.content}</p>
            {p.hashtags && <p className="text-xs font-bold text-[#0f766e]">{p.hashtags}</p>}
            {p.image_url && <img src={p.image_url} alt="" className="rounded-xl max-h-80 w-full object-cover border border-slate-100" />}

            <div className="flex items-center gap-4 pt-2 border-t border-slate-100 text-xs text-slate-500">
              <button onClick={() => handleLike(p.id)} className="inline-flex items-center gap-1 hover:text-red-600 font-bold cursor-pointer">
                <Heart className="w-4 h-4" /> {p.likes_count}
              </button>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="w-4 h-4" /> {p.comments?.length || 0}
              </span>
            </div>

            {/* Comments */}
            <div className="space-y-2 pt-2">
              {p.comments?.map((c: any) => (
                <div key={c.id} className="bg-slate-50 p-2.5 rounded-xl text-xs">
                  <span className="font-bold text-slate-800">{c.author_name}: </span>
                  <span className="text-slate-600">{c.content}</span>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  value={commentText[p.id] || ''}
                  onChange={e => setCommentText({ ...commentText, [p.id]: e.target.value })}
                  placeholder="أضف تعليقاً..."
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none"
                />
                <button onClick={() => handleComment(p.id)} className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer">تعليق</button>
              </div>
            </div>
          </div>
        ))}
        {posts.length === 0 && <p className="text-center text-slate-400 text-sm py-10">لا توجد منشورات في الميديا بعد</p>}
      </div>
    </div>
  );
};

