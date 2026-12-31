import React, { useState, useEffect } from 'react';
import { MessageSquare, CheckCircle2, XCircle, Globe, Calendar, Clock, Send, Image as ImageIcon, RefreshCw, Users, Shield, Award, Lock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useDatabase } from '@/context/DatabaseContext';
import { MentorChatSession, StaffMember } from '@/types';
import { getFirebaseIdToken } from '@/lib/firebase';

export default function TeamMentorChatManager() {
  const { currentUser, staff, setStaff } = useDatabase();
  const [sessions, setSessions] = useState<MentorChatSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'sessions' | 'mentors'>('sessions');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  // Response state for claim (hour -> 15m slot), decline & discard modals
  const [declineAltTime, setDeclineAltTime] = useState('Tomorrow Evening');
  const [decliningSessionId, setDecliningSessionId] = useState<string | null>(null);
  const [claimingSessionId, setClaimingSessionId] = useState<string | null>(null);
  const [selectedClaimHour, setSelectedClaimHour] = useState<string | null>(null);
  const [selectedClaimSlot, setSelectedClaimSlot] = useState<string | null>(null);
  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const getHoursForTimeSlot = (slot: string): { label: string; startHour24: number }[] => {
    if ((slot || '').toLowerCase().includes('evening')) {
      return [
        { label: '5 PM – 6 PM', startHour24: 17 },
        { label: '6 PM – 7 PM', startHour24: 18 },
        { label: '7 PM – 8 PM', startHour24: 19 },
      ];
    }
    return [
      { label: '9 AM – 10 AM', startHour24: 9 },
      { label: '10 AM – 11 AM', startHour24: 10 },
      { label: '11 AM – 12 PM', startHour24: 11 },
    ];
  };

  const getQuarterSlotsForHour = (startHour24: number): string[] => {
    const fmt = (h24: number, min: number) => {
      const suffix = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${h12}:${String(min).padStart(2, '0')} ${suffix}`;
    };
    return [
      `${fmt(startHour24, 0)} - ${fmt(startHour24, 15)}`,
      `${fmt(startHour24, 15)} - ${fmt(startHour24, 30)}`,
      `${fmt(startHour24, 30)} - ${fmt(startHour24, 45)}`,
      `${fmt(startHour24, 45)} - ${fmt(startHour24 + 1, 0)}`,
    ];
  };

  // Chat message state
  const [messageText, setMessageText] = useState('');
  const [imageAttachment, setImageAttachment] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const fetchSessions = async () => {
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/mentor-chat/sessions', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.ok) {
        setSessions(data.sessions || []);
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

  const handleCliqAction = async (
    sessionId: string,
    action: 'confirm' | 'decline',
    alternativeTime?: string,
    scheduledHour?: string,
    scheduledSlot?: string
  ) => {
    try {
      const mentorName = currentUser?.name || 'Assigned Mentor';
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/mentor-chat/cliq-callback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          sessionId,
          action,
          mentorName,
          alternativeTime: alternativeTime || declineAltTime,
          scheduledHour,
          scheduledSlot,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        fetchSessions();
        setDecliningSessionId(null);
        setClaimingSessionId(null);
        setSelectedClaimHour(null);
        setSelectedClaimSlot(null);
      }
    } catch (err) {
      console.error('Failed to process action', err);
    }
  };

  const handleToggleMentorRole = (staffId: string, currentRole: string) => {
    const newRole = currentRole.toLowerCase().includes('mentor') ? 'Counselor & Mentor' : 'Mentor / Country Advisor';
    const updated = staff.map(st => st.id === staffId ? { ...st, role: newRole } : st);
    setStaff(updated);
  };

  const handleDiscardSession = async (sessionId: string) => {
    setConfirmDiscardId(sessionId);
  };

  const confirmDiscardSession = async () => {
    if (!confirmDiscardId) return;
    const sessionId = confirmDiscardId;
    setConfirmDiscardId(null);
    setActionError(null);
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
        setActionError(data.error || 'Failed to discard session.');
      }
    } catch (err: any) {
      setActionError(err?.message || 'Network error discarding session.');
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
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageAttachment(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 to-indigo-950 p-6 rounded-2xl text-white shadow-xl">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Mentor Chat</h1>
          <p className="text-slate-300 text-xs mt-1">
            Manage mentor designations, student chat requests, confirm sessions, or decline with alternative times (Rapido-style silent re-routing).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => setActiveTab('sessions')}
            variant={activeTab === 'sessions' ? 'default' : 'outline'}
            className={`text-xs font-bold ${activeTab === 'sessions' ? 'bg-indigo-600 text-white' : 'bg-white/10 text-white border-white/20'}`}
          >
            Chat Sessions ({sessions.length})
          </Button>
          <Button
            onClick={() => setActiveTab('mentors')}
            variant={activeTab === 'mentors' ? 'default' : 'outline'}
            className={`text-xs font-bold ${activeTab === 'mentors' ? 'bg-indigo-600 text-white' : 'bg-white/10 text-white border-white/20'}`}
          >
            Mentor Roster ({staff.filter(st => (st.role || '').toLowerCase().includes('mentor')).length})
          </Button>
        </div>
      </div>

      {activeTab === 'mentors' ? (
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" /> Staff & Mentor Designation Roster
              </h2>
              <p className="text-xs text-slate-500">Designate team members as Mentors to receive incoming dispatch chats and Zoho Cliq notifications.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {staff.map((st) => {
              const isMentor = (st.role || '').toLowerCase().includes('mentor');
              return (
                <div key={st.id} className={`p-4 rounded-xl border flex flex-col justify-between ${isMentor ? 'bg-indigo-50/50 border-indigo-200' : 'bg-white border-slate-200'}`}>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-slate-900">{st.name}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isMentor ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-600'}`}>
                        {st.role || 'Staff'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-3">{st.email}</p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">{isMentor ? '🟢 Active Mentor' : 'Standard Staff'}</span>
                    <Button
                      size="sm"
                      onClick={() => handleToggleMentorRole(st.id, st.role || '')}
                      className={`text-xs h-7 font-bold ${isMentor ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                    >
                      {isMentor ? 'Remove Mentor' : 'Assign Mentor Role'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sessions List */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" /> Incoming & Active Requests ({sessions.length})
            </h2>
            {sessions.length === 0 ? (
              <Card className="p-8 text-center text-slate-400">
                <p className="text-xs">No mentor chat requests found.</p>
              </Card>
            ) : (
              sessions.map((s) => {
                const isSelected = s.id === activeSessionId;
                return (
                  <div
                    key={s.id}
                    onClick={() => setActiveSessionId(s.id)}
                    className={`p-4 rounded-xl border transition cursor-pointer ${
                      isSelected ? 'bg-indigo-50 border-indigo-300 shadow-sm' : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-900">{s.studentName}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          s.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : s.status === 'declined'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.status === 'pending_dispatch' ? 'Pending Claim' : s.status}
                      </span>
                    </div>
                    <p className="text-xs text-indigo-600 font-semibold mb-1 flex items-center gap-1">
                      <Globe className="w-3 h-3" /> University Region: {s.targetCountry}
                    </p>
                    <p className="text-[11px] text-slate-600 mb-2">
                      {s.preferredDate} • {s.scheduledSlot ? `${s.scheduledSlot} (Confirmed)` : s.timeSlot} • {s.durationMinutes}m
                    </p>

                    {s.status === 'pending_dispatch' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          onClick={() => {
                            setClaimingSessionId(s.id);
                            setDecliningSessionId(null);
                            setSelectedClaimHour(null);
                            setSelectedClaimSlot(null);
                          }}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] h-7 px-3 font-bold"
                        >
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Claim & Schedule
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDecliningSessionId(s.id);
                            setClaimingSessionId(null);
                          }}
                          className="border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] h-7 px-3 font-bold"
                        >
                          <XCircle className="w-3 h-3 mr-1" /> Decline / Re-route
                        </Button>
                      </div>
                    )}

                    {claimingSessionId === s.id && (() => {
                      const hourOptions = getHoursForTimeSlot(s.timeSlot);
                      const chosenHourObj = hourOptions.find((h) => h.label === selectedClaimHour) || null;
                      const quarterSlots = chosenHourObj ? getQuarterSlotsForHour(chosenHourObj.startHour24) : [];
                      return (
                        <div className="mt-3 p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-2.5" onClick={(e) => e.stopPropagation()}>
                          <p className="text-[11px] font-bold text-emerald-950">
                            1. Select Hour from {s.timeSlot}:
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {hourOptions.map((hr) => (
                              <button
                                key={hr.label}
                                type="button"
                                onClick={() => {
                                  setSelectedClaimHour(hr.label);
                                  setSelectedClaimSlot(null);
                                }}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                                  selectedClaimHour === hr.label
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-slate-700 border-emerald-200 hover:bg-emerald-100/50'
                                }`}
                              >
                                {hr.label}
                              </button>
                            ))}
                          </div>

                          {chosenHourObj && (
                            <div className="space-y-1.5 pt-1 border-t border-emerald-200/70">
                              <p className="text-[11px] font-bold text-emerald-950">
                                2. Select 15-Minute Slot ({chosenHourObj.label}):
                              </p>
                              <div className="grid grid-cols-2 gap-1.5">
                                {quarterSlots.map((qs) => (
                                  <button
                                    key={qs}
                                    type="button"
                                    onClick={() => setSelectedClaimSlot(qs)}
                                    className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                                      selectedClaimSlot === qs
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50'
                                    }`}
                                  >
                                    {qs}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="flex justify-end gap-2 pt-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setClaimingSessionId(null);
                                setSelectedClaimHour(null);
                                setSelectedClaimSlot(null);
                              }}
                              className="text-[10px] h-7"
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              disabled={!selectedClaimHour || !selectedClaimSlot}
                              onClick={() =>
                                handleCliqAction(s.id, 'confirm', undefined, selectedClaimHour || undefined, selectedClaimSlot || undefined)
                              }
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] h-7 font-bold"
                            >
                              Confirm & Unlock Chat
                            </Button>
                          </div>
                        </div>
                      );
                    })()}

                    {decliningSessionId === s.id && (
                      <div className="mt-3 p-3 bg-rose-50 rounded-lg border border-rose-200 space-y-2" onClick={(e) => e.stopPropagation()}>
                        <p className="text-[11px] font-bold text-rose-900">Decline & Propose Alt Time (Rapido Re-route):</p>
                        <input
                          type="text"
                          value={declineAltTime}
                          onChange={(e) => setDeclineAltTime(e.target.value)}
                          placeholder="e.g. Tomorrow Evening"
                          className="w-full px-2 py-1 bg-white border border-rose-300 rounded text-xs"
                        />
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setDecliningSessionId(null)} className="text-[10px] h-6">Cancel</Button>
                          <Button
                            size="sm"
                            onClick={() => handleCliqAction(s.id, 'decline', declineAltTime)}
                            className="bg-rose-600 hover:bg-rose-700 text-white text-[10px] h-6 font-bold"
                          >
                            Submit Decline & Re-route
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between mt-3" onClick={(e) => e.stopPropagation()}>
                      <span className="text-[10px] text-slate-400">Status: {s.status}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDiscardSession(s.id);
                        }}
                        className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer"
                      >
                        Discard Request
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Chat Room */}
          <div className="lg:col-span-7">
            {activeSession ? (
              <Card className="h-[600px] flex flex-col border border-slate-200 shadow-md">
                <CardHeader className="border-b bg-slate-50/50 py-3 px-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm font-bold text-slate-900">
                        Chat with {activeSession.studentName} ({activeSession.targetCountry})
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500">
                        Assigned Mentor: {activeSession.assignedMentorName || currentUser?.name || 'Mentor'}
                        {activeSession.scheduledSlot ? ` • Slot: ${activeSession.preferredDate} (${activeSession.scheduledSlot})` : ''}
                      </CardDescription>
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${activeSession.status === 'confirmed' ? 'text-emerald-700 bg-emerald-50' : 'text-amber-700 bg-amber-50'}`}>
                      {activeSession.status === 'confirmed' ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                  {activeSession.messages.length === 0 ? (
                    <div className="text-center py-16 text-slate-400 text-xs">No messages yet.</div>
                  ) : (
                    activeSession.messages.map((m) => {
                      const isMentor = m.senderRole === 'mentor';
                      return (
                        <div key={m.id} className={`flex flex-col ${isMentor ? 'items-end' : 'items-start'}`}>
                          <span className="text-[10px] text-slate-400 mb-1 px-1">
                            {m.senderName} • {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <div
                            className={`p-3 rounded-2xl max-w-[80%] text-xs shadow-sm ${
                              m.senderRole === 'system'
                                ? 'bg-amber-50 text-amber-900 border border-amber-200 w-full text-center font-medium'
                                : isMentor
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
                <div className="p-3 border-t bg-white">
                  {activeSession.status !== 'confirmed' ? (
                    <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>Chat is locked. Click &quot;Claim &amp; Schedule&quot; on the left to pick a 15-minute slot and unlock messaging.</span>
                    </div>
                  ) : (
                    <>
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
                          placeholder="Type a message as mentor..."
                          className="flex-1 px-3 py-2 bg-slate-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <Button type="submit" disabled={isSending || (!messageText.trim() && !imageAttachment)} size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white h-9 px-4">
                          <Send className="w-3.5 h-3.5" />
                        </Button>
                      </form>
                    </>
                  )}
                </div>
              </Card>
            ) : (
              <Card className="h-[600px] flex items-center justify-center p-8 text-center text-slate-400 bg-slate-50 border border-dashed border-slate-300">
                <div>
                  <MessageSquare className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                  <p className="text-sm font-medium text-slate-600">Select a session on the left to manage and chat.</p>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {actionError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium px-4 py-3 rounded-xl flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} className="text-rose-500 hover:text-rose-700 font-bold ml-4">Dismiss</button>
        </div>
      )}

      {confirmDiscardId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Discard Chat Session?</h3>
            <p className="text-xs text-slate-600">
              This will permanently remove the selected mentor chat session. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmDiscardId(null)}>
                Cancel
              </Button>
              <Button size="sm" className="bg-rose-600 hover:bg-rose-700 text-white" onClick={confirmDiscardSession}>
                Discard Session
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
