import React, { useState, useEffect } from 'react';
import { MessageSquare, Clock, ShieldAlert, Send, Image as ImageIcon, CheckCircle2, Calendar, Globe, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useDatabase } from '@/context/DatabaseContext';
import { MentorChatSession, MentorTokenBalance } from '@/types';
import { getFirebaseIdToken } from '@/lib/firebase';

export function StudentMentorChat() {
  const { currentUser, students } = useDatabase();
  const [sessions, setSessions] = useState<MentorChatSession[]>([]);
  const [tokenBalance, setTokenBalance] = useState<MentorTokenBalance | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  // Request form state
  const [targetCountry, setTargetCountry] = useState('United States (US)');
  const [preferredDate, setPreferredDate] = useState<'Today' | 'Tomorrow'>('Today');
  const [timeSlot, setTimeSlot] = useState<'Morning (9 AM - 12 PM)' | 'Evening (5 PM - 8 PM)'>('Morning (9 AM - 12 PM)');
  const [extendMonthly, setExtendMonthly] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Chat room state
  const [messageText, setMessageText] = useState('');
  const [imageAttachment, setImageAttachment] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const studentRecord = students.find((s) => s.email?.toLowerCase() === currentUser?.email?.toLowerCase()) || students[0];

  const fetchSessions = async () => {
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/mentor-chat/sessions', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.ok) {
        setSessions(data.sessions || []);
        setTokenBalance(data.tokenBalance || null);
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
    const interval = setInterval(fetchSessions, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleRequestChat = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError('');
    setIsSubmitting(true);
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/mentor-chat/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          studentId: studentRecord?.id || currentUser?.id,
          studentName: studentRecord?.name || currentUser?.name || 'Student',
          studentEmail: currentUser?.email,
          targetCountry,
          preferredDate,
          timeSlot,
          extendMonthly,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setSessions([data.session, ...sessions]);
        setTokenBalance(data.tokenBalance);
        setIsRequestModalOpen(false);
        setActiveSessionId(data.session.id);
        setExtendMonthly(false);
      } else {
        setRequestError(data.error || 'Failed to dispatch chat request.');
      }
    } catch (err: any) {
      setRequestError(err?.message || 'Network error requesting chat.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!messageText.trim() && !imageAttachment) || !activeSessionId || isSending) return;
    setIsSending(true);
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/mentor-chat/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: messageText.trim(),
          imageUrl: imageAttachment,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setMessageText('');
        setImageAttachment(null);
        fetchSessions();
      }
    } catch {
      // ignore
    } finally {
      setIsSending(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      alert('Image size must be under 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageAttachment(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDiscardSession = async (sessionId: string) => {
    if (!window.confirm('Are you sure you want to discard/cancel this chat request?')) return;
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch(`/api/mentor-chat/session/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        if (activeSessionId === sessionId) setActiveSessionId(null);
        await fetchSessions();
      } else {
        alert(data.error || 'Failed to discard session.');
      }
    } catch (err: any) {
      alert(err?.message || 'Network error discarding session.');
    }
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const usedMins = tokenBalance?.usedMinutes || 0;
  const allocatedMins = tokenBalance?.allocatedMinutes || 15;
  const isBorrowed = Boolean(tokenBalance?.borrowedNextMonthMinutes);

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Header & Token Balance */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-600 to-blue-700 p-8 rounded-2xl text-white shadow-xl">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight mb-2">Mentor Chat Hub</h1>
          <p className="text-indigo-100 text-sm max-w-xl">
            Connect instantly with country mentors. Strict non-rolling monthly 15-minute token limit. Extend by 15 mins by borrowing next month's allowance if needed.
          </p>
        </div>
        <div className="bg-white/10 backdrop-blur-md px-6 py-4 rounded-xl border border-white/20 text-right">
          <p className="text-xs uppercase font-bold tracking-wider text-indigo-200">Monthly Token Allowance</p>
          <div className="flex items-baseline gap-2 justify-end mt-1">
            <span className="text-3xl font-extrabold">{allocatedMins - usedMins}</span>
            <span className="text-sm text-indigo-200">mins remaining of {allocatedMins}m</span>
          </div>
          {isBorrowed && (
            <p className="text-[11px] text-amber-300 mt-1 font-medium">⚠️ Extended: Borrowed 15 mins from next month</p>
          )}
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-indigo-600" />
          <h2 className="font-bold text-slate-900 text-base">Your Chat Sessions</h2>
        </div>
        <Button
          onClick={() => setIsRequestModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md text-xs font-bold"
        >
          + Request Mentor Chat
        </Button>
      </div>

      {/* Sessions Grid / Chat Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sessions Sidebar */}
        <div className="lg:col-span-5 space-y-3">
          {sessions.length === 0 ? (
            <Card className="p-8 text-center text-slate-500">
              <p className="text-sm">No mentor chat sessions yet.</p>
              <Button onClick={() => setIsRequestModalOpen(true)} variant="outline" size="sm" className="mt-4 text-xs">
                Request First Chat
              </Button>
            </Card>
          ) : (
            sessions.map((s) => {
              const isSelected = s.id === activeSessionId;
              return (
                <div
                  key={s.id}
                  onClick={() => setActiveSessionId(s.id)}
                  className={`p-4 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-300 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-indigo-700 flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5" /> {s.targetCountry}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        s.status === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.status === 'declined'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {s.status === 'pending_dispatch' ? 'Dispatched' : s.status}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-800 mb-2">
                    {s.preferredDate} • {s.timeSlot}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100 mt-2">
                    <span>Mentor: {s.assignedMentorName || 'Finding Mentor...'}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDiscardSession(s.id);
                      }}
                      className="text-rose-600 font-bold hover:underline"
                    >
                      Discard / Cancel
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Active Chat Room */}
        <div className="lg:col-span-7">
          {activeSession ? (
            <Card className="h-[600px] flex flex-col border border-slate-200 shadow-md">
              <CardHeader className="border-b bg-slate-50/50 py-3 px-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <span>Chat with {activeSession.assignedMentorName || 'Available Mentor'}</span>
                      <span className="text-xs font-normal text-slate-500">({activeSession.targetCountry})</span>
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      Slot: {activeSession.preferredDate} • {activeSession.timeSlot}
                    </CardDescription>
                  </div>
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                    {activeSession.status === 'confirmed' ? '🟢 Active' : '⏳ Waiting for Confirmation'}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                {activeSession.messages.length === 0 ? (
                  <div className="text-center py-16 text-slate-400 text-xs">
                    No messages yet. Session requested and dispatched to Zoho Cliq.
                  </div>
                ) : (
                  activeSession.messages.map((m) => {
                    const isMe = m.senderRole === 'student';
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <span className="text-[10px] text-slate-400 mb-1 px-1">
                          {m.senderName} • {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <div
                          className={`p-3 rounded-2xl max-w-[80%] text-xs shadow-sm ${
                            m.senderRole === 'system'
                              ? 'bg-amber-50 text-amber-900 border border-amber-200 w-full text-center font-medium'
                              : isMe
                              ? 'bg-indigo-600 text-white rounded-br-none'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'
                          }`}
                        >
                          {m.message && <p className="whitespace-pre-wrap">{m.message}</p>}
                          {m.imageUrl && (
                            <img src={m.imageUrl} alt="Attachment" className="mt-2 rounded-xl max-h-48 object-cover border border-white/20" />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
              {/* Chat Input */}
              <div className="p-3 border-t bg-white">
                {imageAttachment && (
                  <div className="mb-2 flex items-center gap-2 bg-slate-100 p-2 rounded-xl">
                    <img src={imageAttachment} alt="Preview" className="w-10 h-10 object-cover rounded-lg" />
                    <span className="text-xs text-slate-700 truncate flex-1">Image attached</span>
                    <button onClick={() => setImageAttachment(null)} className="text-xs text-rose-600 font-bold px-2">Remove</button>
                  </div>
                )}
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <label className="p-2 text-slate-500 hover:text-indigo-600 cursor-pointer rounded-xl hover:bg-slate-100 transition">
                    <ImageIcon className="w-5 h-5" />
                    <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                  </label>
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Type a message to your mentor..."
                    className="flex-1 px-3 py-2 bg-slate-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <Button type="submit" disabled={isSending || (!messageText.trim() && !imageAttachment)} size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white h-9 px-4">
                    <Send className="w-3.5 h-3.5" />
                  </Button>
                </form>
              </div>
            </Card>
          ) : (
            <Card className="h-[600px] flex items-center justify-center p-8 text-center text-slate-400 bg-slate-50 border border-dashed border-slate-300">
              <div>
                <MessageSquare className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                <p className="text-sm font-medium text-slate-600">Select a chat session on the left to open the conversation room.</p>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Request Modal */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-lg bg-white shadow-2xl rounded-2xl border-none">
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-lg font-bold text-slate-900">Request Mentor Chat (Rapido Dispatch)</CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Select your target country and slot. Dispatched instantly to Zoho Cliq.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleRequestChat} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Country</label>
                <select
                  value={targetCountry}
                  onChange={(e) => setTargetCountry(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
                >
                  <option value="United States (US)">United States (US)</option>
                  <option value="United Kingdom (UK)">United Kingdom (UK)</option>
                  <option value="Canada">Canada</option>
                  <option value="Europe / Germany">Europe / Germany</option>
                  <option value="Australia / Singapore">Australia / Singapore</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Preferred Date</label>
                  <select
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
                  >
                    <option value="Today">Today</option>
                    <option value="Tomorrow">Tomorrow</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Time Slot (Mentor Timezone)</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
                  >
                    <option value="Morning (9 AM - 12 PM)">Morning (9 AM - 12 PM)</option>
                    <option value="Evening (5 PM - 8 PM)">Evening (5 PM - 8 PM)</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-200 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={extendMonthly}
                    onChange={(e) => setExtendMonthly(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  <span className="text-xs font-bold text-indigo-900">Extend to 30 Minutes (+15 mins)</span>
                </label>
                <p className="text-[11px] text-indigo-700">
                  Note: Standard monthly limit is 15 minutes. Extending to 30 mins will borrow 15 minutes against next month's allowance.
                </p>
              </div>

              {requestError && <p className="text-xs text-rose-600 font-medium">{requestError}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsRequestModalOpen(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                >
                  {isSubmitting ? 'Dispatching...' : 'Dispatch Request to Zoho Cliq'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
