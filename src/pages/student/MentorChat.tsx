import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Clock,
  Send,
  Image as ImageIcon,
  Globe,
  AlertCircle,
  Sparkles,
  Plus,
  Calendar,
  CheckCircle2,
  Trash2,
  Lock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useDatabase, isBetaTester } from '@/context/DatabaseContext';
import { MentorChatSession, MentorTokenBalance } from '@/types';
import { getFirebaseIdToken } from '@/lib/firebase';
import { GlobalMentorMap, COUNTRY_HUBS } from '@/components/mentor-chat/GlobalMentorMap';
import { cn } from '@/lib/utils';

export function StudentMentorChat() {
  const { currentUser, students, platformConfig } = useDatabase();
  const isBetaUnlimited =
    isBetaTester(currentUser, platformConfig) &&
    platformConfig?.beta?.unlimitedMentorChat !== false;
  const [sessions, setSessions] = useState<MentorChatSession[]>([]);
  const [tokenBalance, setTokenBalance] = useState<MentorTokenBalance | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);

  // Request form state
  const [targetCountry, setTargetCountry] = useState('United States (US)');
  const [preferredDate, setPreferredDate] = useState<'Today' | 'Tomorrow'>('Today');
  const [timeSlot, setTimeSlot] = useState<'Morning (9 AM - 12 PM)' | 'Evening (5 PM - 8 PM)'>(
    'Morning (9 AM - 12 PM)'
  );
  const [extendMonthly, setExtendMonthly] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Chat room state
  const [messageText, setMessageText] = useState('');
  const [imageAttachment, setImageAttachment] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const studentRecord =
    students.find((s) => s.email?.toLowerCase() === currentUser?.email?.toLowerCase()) || students[0];

  const fetchSessions = async () => {
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/mentor-chat/sessions', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.ok) {
        const nextSessions: MentorChatSession[] = data.sessions || [];
        setSessions(nextSessions);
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
      setRequestError('Image size must be under 4MB.');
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

  const confirmDiscardSession = async () => {
    if (!confirmDiscardId) return;
    const sessionId = confirmDiscardId;
    setConfirmDiscardId(null);
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch(`/api/mentor-chat/session/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (activeSessionId === sessionId) setActiveSessionId(null);
        await fetchSessions();
      } else {
        setRequestError(data.error || 'Failed to discard session.');
      }
    } catch (err: any) {
      setRequestError(err?.message || 'Network error discarding session.');
    }
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId) || null;
  const usedMins = tokenBalance?.usedMinutes || 0;
  const allocatedMins = tokenBalance?.allocatedMinutes || 15;
  const isBorrowed = Boolean(tokenBalance?.borrowedNextMonthMinutes);

  const mapConnectionState: 'idle' | 'connecting' | 'connected' = activeSession
    ? activeSession.status === 'confirmed'
      ? 'connected'
      : activeSession.status === 'pending_dispatch'
      ? 'connecting'
      : 'idle'
    : isSubmitting
    ? 'connecting'
    : 'idle';

  const mapCountry = activeSession ? activeSession.targetCountry : targetCountry;
  const chatStartedAt =
    activeSession?.status === 'confirmed'
      ? activeSession.updatedAt || activeSession.createdAt
      : undefined;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-4 sm:p-7 rounded-2xl text-white shadow-xl border border-slate-800">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold mb-1.5">
            <Sparkles className="w-3 h-3" />
            <span className="sm:hidden">First 15m Free</span>
            <span className="hidden sm:inline">First 15 Minutes Free • Direct International Mentor</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight">Global Mentor Connect</h1>
          <p className="hidden sm:block text-slate-300 text-sm mt-1 max-w-2xl">
            Pick your destination country on the live world map, choose a time slot, and connect directly with an international mentor.
          </p>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="bg-white/10 backdrop-blur-md px-4 py-2 sm:px-5 sm:py-3 rounded-xl border border-white/15 text-left sm:text-right">
            <p className="text-[10px] uppercase font-bold tracking-wider text-indigo-200">
              <span className="sm:hidden">{isBetaUnlimited ? 'Beta Access' : 'Free Allowance'}</span>
              <span className="hidden sm:inline">{isBetaUnlimited ? 'Beta Testing Allowance' : 'Monthly Allowance'}</span>
            </p>
            <div className="flex items-baseline gap-1.5 sm:justify-end mt-0.5">
              {isBetaUnlimited ? (
                <span className="text-lg sm:text-xl font-extrabold text-emerald-300">Unlimited</span>
              ) : (
                <>
                  <span className="text-xl sm:text-2xl font-extrabold">{Math.max(0, allocatedMins - usedMins)}</span>
                  <span className="text-xs text-indigo-200">/ {allocatedMins}m</span>
                </>
              )}
            </div>
            {!isBetaUnlimited && isBorrowed && (
              <p className="text-[10px] text-amber-300 mt-0.5 font-medium">Borrowed 15m</p>
            )}
          </div>
          {activeSession && (
            <Button
              onClick={() => setActiveSessionId(null)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold h-10 px-3 sm:px-4 shadow-lg"
            >
              <Plus className="w-4 h-4 mr-1" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Connection</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Split-Panel: World Map (Left) + Booking / Live Chat (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7">
          <GlobalMentorMap
            selectedCountry={mapCountry}
            onSelectCountry={!activeSession ? setTargetCountry : undefined}
            connectionState={mapConnectionState}
            mentorName={activeSession?.assignedMentorName}
            chatStartedAt={chatStartedAt}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col">
          {activeSession ? (
            <Card className="flex-1 min-h-[430px] lg:h-[540px] flex flex-col border border-slate-200 shadow-lg overflow-hidden">
              <CardHeader className="border-b bg-slate-50/80 py-3.5 px-4 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2 truncate">
                      <span>{activeSession.assignedMentorName || 'Matching Mentor...'}</span>
                      <span className="text-xs font-normal text-slate-500 truncate">
                        ({activeSession.targetCountry})
                      </span>
                    </CardTitle>
                    <CardDescription className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 flex-wrap">
                      <span>
                        {activeSession.preferredDate} • {activeSession.scheduledSlot ? `${activeSession.scheduledSlot} (Confirmed)` : activeSession.timeSlot}
                      </span>
                      {chatStartedAt && (
                        <span>
                          • Started{' '}
                          {new Date(chatStartedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </CardDescription>
                  </div>
                  <span
                    className={cn(
                      'text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0',
                      activeSession.status === 'confirmed'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-sky-50 text-sky-700 border border-sky-200'
                    )}
                  >
                    {activeSession.status === 'confirmed' ? 'Connected' : 'Routing...'}
                  </span>
                </div>
              </CardHeader>

              <CardContent className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                {activeSession.messages.length === 0 ? (
                  <div className="text-center py-12 px-4 space-y-2">
                    <div className="w-10 h-10 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center mx-auto animate-pulse">
                      <Globe className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-slate-700">
                      Connecting you with a verified mentor in {activeSession.targetCountry}...
                    </p>
                    <p className="text-[11px] text-slate-400">
                      You can leave an introductory message below while the mentor joins.
                    </p>
                  </div>
                ) : (
                  activeSession.messages.map((m) => {
                    const isMe = m.senderRole === 'student';
                    const isSystem = m.senderRole === 'system';
                    if (isSystem) {
                      return (
                        <div key={m.id} className="text-center my-2">
                          <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">
                            {m.message}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <span className="text-[10px] text-slate-400 mb-1 px-1">
                          {m.senderName} •{' '}
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <div
                          className={cn(
                            'p-3 rounded-2xl max-w-[85%] text-xs shadow-xs',
                            isMe
                              ? 'bg-indigo-600 text-white rounded-br-none'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'
                          )}
                        >
                          {m.imageUrl && (
                            <img
                              src={m.imageUrl}
                              alt="Attachment"
                              className="max-w-full rounded-lg mb-2 max-h-48 object-cover"
                            />
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed">{m.message}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>

              <div className="p-3 border-t bg-white shrink-0">
                {activeSession.status !== 'confirmed' ? (
                  <div className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 text-center">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Chat is locked until a mentor claims your request and confirms your 15-minute slot.</span>
                  </div>
                ) : (
                  <>
                    {imageAttachment && (
                      <div className="mb-2 flex items-center gap-2 bg-slate-100 p-2 rounded-xl">
                        <img src={imageAttachment} alt="Preview" className="w-10 h-10 object-cover rounded-lg" />
                        <span className="text-xs text-slate-700 truncate flex-1">Image attached</span>
                        <button
                          onClick={() => setImageAttachment(null)}
                          className="text-xs text-rose-600 font-bold px-2"
                        >
                          Remove
                        </button>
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
                        placeholder="Type your message to the mentor..."
                        className="flex-1 px-3 py-2 bg-slate-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <Button
                        type="submit"
                        disabled={isSending || (!messageText.trim() && !imageAttachment)}
                        size="sm"
                        className="bg-indigo-600 hover:bg-indigo-700 text-white h-9 px-4"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </Button>
                    </form>
                  </>
                )}
              </div>
            </Card>
          ) : (
            <Card className="flex-1 min-h-[360px] lg:h-[540px] flex flex-col justify-between border border-slate-200 shadow-lg overflow-hidden">
              <CardHeader className="bg-slate-50 border-b border-slate-200 py-3.5 px-4 sm:py-4 sm:px-5">
                <CardTitle className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="sm:hidden">University Region Mentor</span>
                  <span className="hidden sm:inline">Help Needed for a University Region</span>
                </CardTitle>
                <CardDescription className="hidden sm:block text-xs text-slate-500">
                  Select the country/area of your target university &amp; preferred slot. Mentors with admits or experience in that region can respond.
                </CardDescription>
              </CardHeader>

              <form onSubmit={handleRequestChat} className="flex-1 flex flex-col justify-between p-4 sm:p-5 space-y-3.5 sm:space-y-4 overflow-y-auto">
                <div className="space-y-3.5 sm:space-y-4">
                  {requestError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{requestError}</span>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-2">
                      <span className="sm:hidden">University Region</span>
                      <span className="hidden sm:inline">1. Help needed for the university of</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {COUNTRY_HUBS.map((hub) => {
                        const active = targetCountry === hub.name;
                        return (
                          <button
                            key={hub.shortCode}
                            type="button"
                            onClick={() => setTargetCountry(hub.name)}
                            className={cn(
                              'flex items-center gap-2 p-2 sm:p-2.5 rounded-xl border text-left transition-all',
                              active
                                ? 'bg-indigo-50 border-indigo-500 text-indigo-900 shadow-xs ring-1 ring-indigo-500/30'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            )}
                          >
                            <span className="text-base shrink-0">{hub.flag}</span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{hub.name.split(' (')[0]}</div>
                              <div className="hidden sm:block text-[10px] text-slate-500 truncate">{hub.city}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1.5">
                        <span className="sm:hidden">Day</span>
                        <span className="hidden sm:inline">2. Preferred Day</span>
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['Today', 'Tomorrow'] as const).map((day) => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => setPreferredDate(day)}
                            className={cn(
                              'py-2 rounded-lg text-xs font-semibold border transition',
                              preferredDate === day
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            )}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1.5">
                        <span className="sm:hidden">Slot</span>
                        <span className="hidden sm:inline">3. Time Slot</span>
                      </label>
                      <select
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value as any)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Morning (9 AM - 12 PM)">Morning (9 AM - 12 PM)</option>
                        <option value="Evening (5 PM - 8 PM)">Evening (5 PM - 8 PM)</option>
                      </select>
                    </div>
                  </div>

                  {!isBetaUnlimited && usedMins >= allocatedMins && !isBorrowed && (
                    <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer text-xs text-amber-900">
                      <input
                        type="checkbox"
                        checked={extendMonthly}
                        onChange={(e) => setExtendMonthly(e.target.checked)}
                        className="mt-0.5 rounded border-amber-300 text-amber-600"
                      />
                      <span>
                        <strong>Monthly 15m used.</strong> Borrow 15 minutes from next month&apos;s free allowance to connect now.
                      </span>
                    </label>
                  )}
                </div>

                <div className="pt-2 space-y-2">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 text-white font-bold py-2.5 shadow-md"
                  >
                    {isSubmitting ? (
                      'Routing...'
                    ) : (
                      <>
                        <span className="sm:hidden">Connect (15m Free)</span>
                        <span className="hidden sm:inline">Connect with Country Mentor (First 15m Free)</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      </div>

      {/* Session History Strip */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="bg-slate-50 border-b border-slate-200 py-3 px-5 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            <CardTitle className="text-sm font-bold text-slate-900">
              Your Mentor Sessions ({sessions.length})
            </CardTitle>
          </div>
          {!isLoading && activeSession && (
            <button
              type="button"
              onClick={() => setActiveSessionId(null)}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              + Start Another Request
            </button>
          )}
        </CardHeader>
        <CardContent className="p-4">
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              No mentor sessions yet. Pick a country above to start your first free 15-minute session.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {sessions.map((s) => {
                const isSelected = s.id === activeSessionId;
                return (
                  <div
                    key={s.id}
                    onClick={() => setActiveSessionId(s.id)}
                    className={cn(
                      'p-3.5 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2',
                      isSelected
                        ? 'bg-indigo-50 border-indigo-300 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-700 flex items-center gap-1 truncate">
                        <Globe className="w-3.5 h-3.5 shrink-0" /> {s.targetCountry}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0',
                          s.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : s.status === 'declined'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        {s.status === 'pending_dispatch' ? 'Routing' : s.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-2">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      <span>{s.preferredDate} • {s.scheduledSlot || s.timeSlot}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                      <span className="truncate font-medium">
                        {s.status === 'confirmed' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" /> {s.assignedMentorName || 'Mentor'}
                          </span>
                        ) : (
                          s.assignedMentorName || 'Matching Mentor...'
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDiscardId(s.id);
                        }}
                        className="text-rose-600 hover:text-rose-700 p-1"
                        title="Discard session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {confirmDiscardId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Discard Chat Request?</h3>
            <p className="text-xs text-slate-600">
              This will cancel and remove the selected mentor chat session.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmDiscardId(null)}>
                Keep Session
              </Button>
              <Button size="sm" className="bg-rose-600 hover:bg-rose-700 text-white" onClick={confirmDiscardSession}>
                Discard
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
