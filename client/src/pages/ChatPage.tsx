import React, { useEffect, useState } from 'react';
import { Send, MessageCircle, Edit2, Trash2, Check, X, Maximize2, Minimize2 } from 'lucide-react';
import { api } from '../api';
import { User } from '../types';

const EMOJIS = ['👍', '❤️', '🔥', '👏', '😊'];

export const ChatPage: React.FC<{ user: User }> = ({ user }) => {
  const [contacts, setContacts] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [fullScreen, setFullScreen] = useState(false);
  const [adminView, setAdminView] = useState(false);
  const [allPrivate, setAllPrivate] = useState<any[]>([]);
  const [allGroup, setAllGroup] = useState<any[]>([]);

  const loadAdminMonitor = async () => {
    const [p, g] = await Promise.all([
      api<any[]>('/messages/admin/all'),
      api<any[]>('/group-chat/admin/all')
    ]);
    setAllPrivate(p);
    setAllGroup(g);
    setAdminView(true);
  };

  const loadContacts = () => api<any[]>('/messages/contacts').then(setContacts);
  useEffect(() => { loadContacts(); }, []);

  const loadMessages = async (peer: any) => {
    setSelected(peer);
    const msgs = await api<any[]>(`/messages/${peer.id}`);
    setMessages(msgs);
    loadContacts();
  };

  useEffect(() => {
    if (!selected) return;
    const timer = setInterval(() => {
      api<any[]>(`/messages/${selected.id}`).then(setMessages).catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [selected]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !selected) return;
    await api('/messages', { method: 'POST', body: JSON.stringify({ receiver_id: selected.id, content: text }) });
    setText('');
    loadMessages(selected);
  };

  const handleSaveEdit = async (id: number) => {
    if (!editText.trim()) return;
    await api(`/messages/msg/${id}`, { method: 'PUT', body: JSON.stringify({ content: editText }) });
    setEditingId(null);
    if (selected) loadMessages(selected);
  };

  const handleDelete = async (id: number) => {
    await api(`/messages/msg/${id}`, { method: 'DELETE' });
    if (selected) loadMessages(selected);
  };

  return (
    <div className="space-y-4 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">المحادثات</h2>
          <p className="text-sm text-slate-500">التواصل المباشر والخاص</p>
        </div>
        {user.role === 'super_admin' && (
          <button
            onClick={() => (adminView ? setAdminView(false) : loadAdminMonitor())}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${adminView ? 'bg-slate-200 text-slate-800' : 'bg-[#0f766e] text-white'}`}
          >
            {adminView ? 'العودة للمحادثات' : 'الاطلاع الإداري على جميع الرسائل'}
          </button>
        )}
      </div>

      {adminView && user.role === 'super_admin' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3">جميع الرسائل الخاصة ({allPrivate.length})</h3>
            <div className="space-y-2 max-h-[450px] overflow-y-auto">
              {allPrivate.map(m => (
                <div key={m.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm">
                  <div className="flex justify-between text-xs text-emerald-800 font-bold mb-1">
                    <span>{m.sender_name} ← {m.receiver_name}</span>
                    <span className="text-slate-400 font-normal">{new Date(m.created_at).toLocaleString('ar-SA')}</span>
                  </div>
                  <p className="text-slate-700">{m.content}</p>
                </div>
              ))}
              {allPrivate.length === 0 && <p className="text-sm text-slate-400 text-center py-6">لا توجد رسائل خاصة</p>}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3">رسائل المجموعات ({allGroup.length})</h3>
            <div className="space-y-2 max-h-[450px] overflow-y-auto">
              {allGroup.map(m => (
                <div key={m.id} className="p-3 rounded-xl bg-amber-50/50 border border-amber-100 text-sm">
                  <div className="flex justify-between text-xs text-amber-900 font-bold mb-1">
                    <span>{m.sender_name} ({m.group_name})</span>
                    <span className="text-slate-400 font-normal">{new Date(m.created_at).toLocaleString('ar-SA')}</span>
                  </div>
                  <p className="text-slate-700">{m.content}</p>
                </div>
              ))}
              {allGroup.length === 0 && <p className="text-sm text-slate-400 text-center py-6">لا توجد رسائل مجموعات</p>}
            </div>
          </div>
        </div>
      ) : (
        <div className={`bg-white border border-slate-100 shadow-sm grid grid-cols-12 overflow-hidden ${fullScreen ? 'fixed inset-0 z-50 rounded-none h-screen' : 'rounded-2xl h-[72vh] min-h-[480px]'}`}>
          {/* Contacts List (Right) */}
          <div className="col-span-4 sm:col-span-4 border-l border-slate-100 overflow-y-auto p-2 sm:p-3 space-y-1.5 bg-slate-50/40">
            {contacts.map(c => (
              <button
                key={c.id}
                onClick={() => loadMessages(c)}
                className={`w-full text-right p-3 rounded-xl flex items-center justify-between transition-colors cursor-pointer ${selected?.id === c.id ? 'bg-emerald-50 text-emerald-900' : 'hover:bg-slate-50'}`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                    {c.full_name.slice(0, 2)}
                  </div>
                  <div>
                    <p className="font-bold text-sm">{c.full_name}</p>
                    <p className="text-[11px] text-slate-400">{c.role === 'super_admin' ? 'المدير العام' : c.role === 'supervisor' ? 'مشرف' : 'مشارك'}</p>
                  </div>
                </div>
                {c.unread_count > 0 && (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] flex items-center justify-center font-bold">{c.unread_count}</span>
                )}
              </button>
            ))}
          </div>

          {/* Chat Area (Left) */}
          <div className="col-span-8 sm:col-span-8 flex flex-col h-full">
            {!selected ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2">
                <MessageCircle className="w-10 h-10 opacity-40" />
                <p className="text-sm">اختر محادثة للبدء</p>
              </div>
            ) : (
              <>
                <div className="p-3.5 border-b border-slate-100 flex items-center justify-between bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                      {selected.full_name.slice(0, 2)}
                    </div>
                    <span className="font-bold text-slate-800 text-sm">{selected.full_name}</span>
                  </div>
                  <button
                    onClick={() => setFullScreen(!fullScreen)}
                    className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                    title={fullScreen ? 'تصغير' : 'ملء الشاشة'}
                  >
                    {fullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50">
                  {messages.map(m => {
                    const isMe = m.sender_id === user.id;
                    return (
                      <div key={m.id} className={`flex ${isMe ? 'justify-start' : 'justify-end'}`}>
                        <div className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm shadow-xs ${isMe ? 'bg-[#0f766e] text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'}`}>
                          {editingId === m.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                value={editText}
                                onChange={e => setEditText(e.target.value)}
                                className="px-2 py-1 rounded text-slate-800 text-xs bg-white outline-none"
                              />
                              <button onClick={() => handleSaveEdit(m.id)} className="p-1 bg-emerald-800 rounded cursor-pointer"><Check className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setEditingId(null)} className="p-1 bg-red-600 rounded cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                            </div>
                          ) : (
                            <p>{m.content}</p>
                          )}
                          <div className="flex items-center justify-between gap-3 mt-1">
                            <span className={`text-[10px] ${isMe ? 'text-emerald-100' : 'text-slate-400'}`}>
                              {new Date(m.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {isMe && editingId !== m.id && (
                              <div className="flex items-center gap-1.5 opacity-80">
                                <button onClick={() => { setEditingId(m.id); setEditText(m.content); }} className="hover:opacity-100 cursor-pointer"><Edit2 className="w-3 h-3" /></button>
                                <button onClick={() => handleDelete(m.id)} className="hover:opacity-100 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Emoji Bar + Input */}
                <div className="p-2.5 border-t border-slate-100 bg-white space-y-2">
                  <div className="flex gap-2 px-1">
                    {EMOJIS.map(em => (
                      <button key={em} type="button" onClick={() => setText(t => t + em)} className="text-base hover:scale-125 transition-transform cursor-pointer">
                        {em}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleSend} className="flex gap-2">
                    <input
                      value={text}
                      onChange={e => setText(e.target.value)}
                      placeholder="اكتب رسالتك هنا..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0f766e]"
                    />
                    <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#0f766e] text-white font-bold cursor-pointer">
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
