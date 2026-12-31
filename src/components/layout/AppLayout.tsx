import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  User, 
  Calendar,
  CalendarDays, 
  FolderLock, 
  PenTool, 
  CheckSquare,
  Users,
  Shield,
  Settings,
  LogOut,
  GraduationCap,
  Search,
  X,
  ChevronRight,
  Command,
  FileText,
  Menu,
  FileSpreadsheet,
  Target,
  Bell,
  CheckCheck,
  Clock,
  AlertCircle,
  Sparkles,
  BookOpen,
  KeyRound,
  ShieldAlert,
  Compass,
  Lock,
  SlidersHorizontal,
  BarChart3,
  MessageSquare
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getScopedStudentsForStaff, isUserAdmin, canStaffAccessReports, getStaffLaunchpadPermissions, canAccessTeamNavItem, canAccessStudentNavItem } from '@/lib/staffPermissions';
import { Role } from '@/types';
import { useDatabase, isBetaTester } from '@/context/DatabaseContext';
import { GoogleSheetsSyncModal } from '@/components/GoogleSheetsSyncModal';
import ChangeUserPasswordModal from '@/components/ChangeUserPasswordModal';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { auth, getFirebaseIdToken } from '@/lib/firebase';
import NotificationDetailsModal, { NotificationDetailData } from '@/components/NotificationDetailsModal';

interface SidebarItem {
  name: string;
  href: string;
  icon: React.ElementType;
  tabKey?: string;
  studentTabKey?: string;
  permissionKey?: string;
  categoryKey?: string;
  adminOnly?: boolean;
}

const studentNavigation: SidebarItem[] = [
  { name: 'Dashboard', href: '/student/dashboard', icon: LayoutDashboard, studentTabKey: 'tab_student_dashboard' },
  { name: 'Launchpad', href: '/student/launchpad', icon: Compass, studentTabKey: 'tab_student_launchpad' },
  { name: 'Mentor Chat', href: '/student/mentor-chat', icon: MessageSquare, studentTabKey: 'tab_student_mentor_chat' },
  { name: 'Profile', href: '/student/profile', icon: User, studentTabKey: 'tab_student_profile' },
  { name: 'Competency Radar', href: '/student/competency-radar', icon: Target, studentTabKey: 'tab_student_competency_radar' },
  { name: 'Universities', href: '/student/universities', icon: GraduationCap, studentTabKey: 'tab_student_universities' },
  { name: 'Schedules', href: '/student/schedules', icon: CalendarDays, studentTabKey: 'tab_student_schedules' },
  { name: 'Document Vault', href: '/student/vault', icon: FolderLock, studentTabKey: 'tab_student_vault' },
  { name: 'Essay Tool', href: '/student/essays', icon: PenTool, studentTabKey: 'tab_student_essays' },
  { name: 'Task Manager', href: '/student/tasks', icon: CheckSquare, studentTabKey: 'tab_student_tasks' },
  { name: 'Activity Log', href: '/student/activity-log', icon: Clock, studentTabKey: 'tab_student_activity_log' },
];

const teamNavigation: SidebarItem[] = [
  { name: 'Dashboard', href: '/team/dashboard', icon: LayoutDashboard, tabKey: 'tab_dashboard' },
  { name: 'Launchpad', href: '/team/launchpad', icon: Compass, tabKey: 'tab_launchpad' },
  { name: 'Mentor Chat Manager', href: '/team/mentor-chat', icon: MessageSquare, tabKey: 'tab_mentor_chat' },
  { name: 'Batches & Cohorts', href: '/team/batches', icon: BookOpen, tabKey: 'tab_batches', permissionKey: 'view_past', categoryKey: 'batch' },
  { name: 'Class Scheduler', href: '/team/scheduler', icon: CalendarDays, tabKey: 'tab_scheduler', permissionKey: 'create_class', categoryKey: 'schedule' },
  { name: 'Capacity Scheduler', href: '/team/capacity-scheduler', icon: SlidersHorizontal, tabKey: 'tab_capacity_scheduler' },
  { name: 'Document Center', href: '/team/vault', icon: FolderLock, tabKey: 'tab_vault', permissionKey: 'view_vault', categoryKey: 'vault' },
  { name: 'Assignment Evaluator', href: '/team/evaluator', icon: CheckSquare, tabKey: 'tab_evaluator', permissionKey: 'assign_tasks', categoryKey: 'tasks' },
  { name: 'Student Database', href: '/team/users', icon: Users, tabKey: 'tab_users', permissionKey: 'view_roster', categoryKey: 'profile' },
  { name: 'Reports', href: '/team/reports', icon: FileSpreadsheet, tabKey: 'tab_reports', permissionKey: 'view_meeting_reports', categoryKey: 'reports' },
  { name: 'Analytics & Reports', href: '/team/analytics', icon: BarChart3, tabKey: 'tab_analytics' },
  { name: 'Universities', href: '/team/universities', icon: GraduationCap, tabKey: 'tab_universities', permissionKey: 'add_uni', categoryKey: 'shortlist' },
  { name: 'Admin Settings', href: '/team/settings', icon: Shield, tabKey: 'tab_settings', permissionKey: 'staff_onboard', categoryKey: 'admin', adminOnly: true },
];

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [showAllStudentNotifs, setShowAllStudentNotifs] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [notifFilter, setNotifFilter] = useState<'ALL' | 'TASKS' | 'DEADLINES' | 'BATCHES' | 'ESSAYS' | 'DOCS'>('ALL');
  const [activeNotificationModal, setActiveNotificationModal] = useState<NotificationDetailData | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifDropdownRef = useRef<HTMLDivElement>(null);

  const {
    currentUser,
    permissionsMatrix,
    studentTabVisibility,
    launchpadPermissions,
    launchpadEnrollments,
    launchpadSubjectReleases,
    appNotifications,
    markAppNotificationRead,
    staff,
    students,
    batches,
    events,
    firestoreStatus,
    portalBranding,
    platformConfig,
    signOutAll,
  } = useDatabase();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Real-time Browser / PWA Notification Permission & Live Dispatch
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [notifPromptDismissed, setNotifPromptDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('uppseekers_notif_prompt_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const seenAppNotifIdsRef = useRef<Set<string> | null>(null);

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        const title = `${portalBranding.portalName || 'Always Look Up'} Alerts Enabled`;
        const body = 'You will now receive real-time notifications for tasks, sessions, and mentor messages.';
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready
            .then((reg) => reg.showNotification(title, { body, icon: '/favicon.svg', badge: '/favicon.svg', data: { url: location.pathname } }))
            .catch(() => {
              new Notification(title, { body, icon: '/favicon.svg' });
            });
        } else {
          new Notification(title, { body, icon: '/favicon.svg' });
        }
      }
    } catch {
      // Ignore permission request errors
    }
  };

  useEffect(() => {
    if (!appNotifications) return;
    if (seenAppNotifIdsRef.current === null) {
      seenAppNotifIdsRef.current = new Set(appNotifications.map((n) => n.id));
      return;
    }
    const newlyArrived = appNotifications.filter(
      (n) => !n.isRead && !seenAppNotifIdsRef.current!.has(n.id)
    );
    appNotifications.forEach((n) => seenAppNotifIdsRef.current!.add(n.id));

    if (newlyArrived.length > 0 && notifPermission === 'granted' && typeof window !== 'undefined' && 'Notification' in window) {
      newlyArrived.slice(0, 3).forEach((n) => {
        const title = n.title || 'New Portal Update';
        const body = n.message || 'Open the portal to view details.';
        const url = n.link || '/';
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready
            .then((reg) =>
              reg.showNotification(title, {
                body,
                icon: '/favicon.svg',
                badge: '/favicon.svg',
                tag: `notif-${n.id}`,
                data: { url },
              })
            )
            .catch(() => {
              new Notification(title, { body, icon: '/favicon.svg', tag: `notif-${n.id}` });
            });
        } else {
          new Notification(title, { body, icon: '/favicon.svg', tag: `notif-${n.id}` });
        }
      });
    }
  }, [appNotifications, notifPermission]);

  useEffect(() => {
    setLogoImgError(false);
  }, [portalBranding.logoUrl]);

  // Enforce configurable idle session timeout from Platform Config
  useEffect(() => {
    const timeoutMins = platformConfig?.system?.sessionTimeoutMinutes ?? 60;
    if (!timeoutMins || timeoutMins <= 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void signOutAll();
      }, timeoutMins * 60 * 1000);
    };
    const eventsList = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    eventsList.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      clearTimeout(timer);
      eventsList.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [platformConfig?.system?.sessionTimeoutMinutes, signOutAll]);

  const handleSaveCurrentUserPassword = async (
    _userId: string,
    _userType: 'student' | 'staff',
    newPassword: string,
    currentPasswordForReauth?: string
  ) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      return { ok: false, error: 'Your Firebase session has expired. Please sign in again.' };
    }
    try {
      const idToken = await getFirebaseIdToken();
      if (idToken) {
        const res = await fetch('/api/auth/self-change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            newPassword,
            currentPassword: currentPasswordForReauth || undefined,
          }),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.ok) {
          return { ok: true, mode: 'direct' as const };
        }
        if (json?.requiresRecentLogin) {
          return {
            ok: false,
            requiresRecentLogin: true,
            error: 'Please enter your current password to verify your identity.',
          };
        }
        if (res.status === 400 && json?.error) {
          return { ok: false, error: json.error };
        }
      }

      if (currentPasswordForReauth) {
        const cred = EmailAuthProvider.credential(fbUser.email, currentPasswordForReauth);
        await reauthenticateWithCredential(fbUser, cred);
      }
      await updatePassword(fbUser, newPassword);
      return { ok: true, mode: 'direct' as const };
    } catch (err: any) {
      if (err?.code === 'auth/requires-recent-login') {
        return {
          ok: false,
          requiresRecentLogin: true,
          error: 'Please enter your current password to verify your identity.',
        };
      }
      if (err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      return { ok: false, error: err?.message || 'Failed to update password.' };
    }
  };

  // Close mobile drawer, notifications, and user menu on navigation/click-outside
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsNotificationOpen(false);
    setIsUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node)) {
        setIsNotificationOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    if (isNotificationOpen || isUserMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isNotificationOpen, isUserMenuOpen]);

  const markAllAsRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadNotifIds(allIds);
    notifications.forEach(n => {
      if (n.id.startsWith('app-') && !n.isRead) {
        void markAppNotificationRead(n.id.slice(4));
      }
    });
  };

  const markOneAsRead = (id: string) => {
    if (!readNotifIds.includes(id)) {
      setReadNotifIds(prev => [...prev, id]);
    }
    if (id.startsWith('app-')) {
      void markAppNotificationRead(id.slice(4));
    }
  };

  // Basic mock auth detection based on URL
  const isTeam = location.pathname.startsWith('/team');
  const role = isTeam ? Role.TEACHER : Role.STUDENT;

  const accountName = isTeam 
    ? (currentUser?.name || 'Team Member') 
    : (currentUser?.name || students[0]?.name || 'Student');

  const getUserInitials = (name: string) => {
    if (!name) return 'ST';
    const cleanName = name.replace(/\([^)]*\)/g, '').trim();
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'ST';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const userInitials = getUserInitials(accountName);
  
  const userInBeta = isBetaTester(currentUser, platformConfig);
  const bypassModules = userInBeta && platformConfig?.beta?.bypassModuleLocks !== false;
  const bypassTabs = userInBeta && platformConfig?.beta?.bypassTabRestrictions !== false;

  const isModuleEnabledForHref = (href: string): boolean => {
    if (bypassModules) return true;
    const mods = platformConfig?.modules;
    if (!mods) return true;
    if (href === '/team/launchpad' || href === '/student/launchpad') return mods.launchpad !== false;
    if (href === '/team/mentor-chat' || href === '/student/mentor-chat') return mods.mentorChat !== false;
    if (href === '/team/universities' || href === '/student/universities') return mods.universities !== false;
    if (href === '/student/essays') return mods.essayTool !== false;
    if (href === '/student/competency-radar') return mods.competencyRadar !== false;
    if (href === '/team/batches') return mods.batches !== false;
    if (href === '/team/capacity-scheduler') return mods.capacityScheduler !== false;
    return true;
  };

  const applyCustomTabLabel = (item: SidebarItem): SidebarItem => {
    const customLabels = platformConfig?.terminology?.tabLabels || {};
    const key = item.tabKey || item.studentTabKey;
    if (key && customLabels[key]) {
      return { ...item, name: customLabels[key] };
    }
    return item;
  };

  const isAdmin = isUserAdmin(currentUser);
  const teamLaunchpadPerms = getStaffLaunchpadPermissions(currentUser, launchpadPermissions, permissionsMatrix);
  let navigation = isTeam ? teamNavigation : studentNavigation;

  if (isTeam && currentUser) {
    navigation = teamNavigation
      .filter((item) => isModuleEnabledForHref(item.href))
      .filter((item) => bypassTabs || canAccessTeamNavItem(item, currentUser, permissionsMatrix, launchpadPermissions))
      .map(applyCustomTabLabel);
  } else if (!isTeam) {
    navigation = studentNavigation
      .filter((item) => isModuleEnabledForHref(item.href))
      .filter((item) => bypassTabs || canAccessStudentNavItem(item, permissionsMatrix, studentTabVisibility, currentUser))
      .map(applyCustomTabLabel);
  }

  // Cmd+K / Ctrl+K shortcut to open Supersearch
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchModalOpen(true);
      }
      if (e.key === 'Escape') {
        setIsSearchModalOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const cleanCurrentUserEmail = (currentUser?.email || '').trim().toLowerCase();

  const currentStudent =
    students.find(
      s =>
        (currentUser?.id && s.id === currentUser.id) ||
        (cleanCurrentUserEmail && (s.email || '').trim().toLowerCase() === cleanCurrentUserEmail)
    ) ||
    ((currentUser?.role || '').toUpperCase() === 'STUDENT' ? (currentUser as any) : students[0]);

  const currentStudentEmailKey = (
    currentStudent?.email ||
    ((currentUser?.role || '').toUpperCase() === 'STUDENT' ? currentUser?.email : '') ||
    ''
  )
    .trim()
    .toLowerCase();

  const currentStudentCandidateIds = React.useMemo(() => {
    const ids = new Set<string>();
    if (currentStudent?.id) ids.add(currentStudent.id);
    if (currentUser?.id && (currentUser?.role || '').toUpperCase() === 'STUDENT') {
      ids.add(currentUser.id);
    }
    if (currentStudentEmailKey) {
      students.forEach(s => {
        if ((s.email || '').trim().toLowerCase() === currentStudentEmailKey && s.id) {
          ids.add(s.id);
        }
      });
    }
    return ids;
  }, [currentStudent?.id, currentStudentEmailKey, currentUser?.id, currentUser?.role, students]);

  const isStudentLaunchpadEnrolled = Boolean(
    currentStudent &&
      ((Array.isArray(launchpadEnrollments) &&
        launchpadEnrollments.some(
          e =>
            currentStudentCandidateIds.has(e.studentId) ||
            (currentStudentEmailKey &&
              (e.studentEmail || '').trim().toLowerCase() === currentStudentEmailKey)
        )) ||
        (Array.isArray(launchpadSubjectReleases) &&
          launchpadSubjectReleases.some(
            r =>
              r.isUnlocked &&
              (currentStudentCandidateIds.has(r.studentId) ||
                (currentStudentEmailKey &&
                  (r.studentEmail || '').trim().toLowerCase() === currentStudentEmailKey))
          )))
  );

  // Supersearch filtering across entity types
  const query = globalSearch.toLowerCase().trim();

  const matchingPages = query 
    ? navigation.filter((nav, idx, self) => 
        self.findIndex(n => n.href === nav.href) === idx &&
        (nav.name.toLowerCase().includes(query) || nav.href.toLowerCase().includes(query))
      )
    : [];

  const matchingStudents = (query && isTeam)
    ? getScopedStudentsForStaff(students, currentUser, permissionsMatrix, batches).filter(s => s.name?.toLowerCase().includes(query) || s.email?.toLowerCase().includes(query) || s.counselor?.toLowerCase().includes(query))
    : [];

  const matchingUniversities = query
    ? (currentStudent?.shortlist || []).filter((u: any) => u.name?.toLowerCase().includes(query) || u.major?.toLowerCase().includes(query) || u.category?.toLowerCase().includes(query))
    : [];

  const matchingDocuments = query
    ? (currentStudent?.documents || []).filter((d: any) => d.name?.toLowerCase().includes(query) || d.category?.toLowerCase().includes(query) || d.type?.toLowerCase().includes(query))
    : [];

  const matchingEssays = query
    ? (currentStudent?.essays || []).filter((e: any) => e.prompt?.toLowerCase().includes(query) || e.university?.toLowerCase().includes(query))
    : [];

  const matchingTasks = query
    ? (currentStudent?.tasks || []).filter((t: any) => t.name?.toLowerCase().includes(query) || t.category?.toLowerCase().includes(query) || t.description?.toLowerCase().includes(query))
    : [];

  const totalResults = matchingPages.length + matchingStudents.length + matchingUniversities.length + matchingDocuments.length + matchingEssays.length + matchingTasks.length;

  // Notifications aggregation
  const notifications = React.useMemo(() => {
    const list: {
      id: string;
      title: string;
      message: string;
      time: string;
      category: 'TASKS' | 'DEADLINES' | 'BATCHES' | 'ESSAYS' | 'DOCS';
      link: string;
      type: 'urgent' | 'info' | 'success' | 'warning';
      isRead: boolean;
      task?: any;
      university?: any;
      deadlineInfo?: any;
      batch?: any;
      meeting?: any;
      doc?: any;
      essay?: any;
      actionText?: string;
    }[] = [];

    if (!isTeam && currentStudent) {
      // 0. LATEST REAL-TIME APP NOTIFICATIONS (newest first)
      (appNotifications || [])
        .filter(n => n.recipientType === 'student' && currentStudentCandidateIds.has(n.recipientId))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .forEach((n) => {
          list.push({
            id: `app-${n.id}`,
            title: n.title,
            message: n.message,
            time: n.createdAt ? new Date(n.createdAt).toLocaleDateString() : 'Recent',
            category: 'TASKS',
            link: n.link || '/student/launchpad',
            type: 'info',
            isRead: n.isRead || readNotifIds.includes(`app-${n.id}`),
            actionText: 'Open in Launchpad'
          });
        });

      // 1. APPLICATION DEADLINES & LESS DAYS IN APPLICATION
      (currentStudent.shortlist || []).forEach((uni: any, idx: number) => {
        if (uni.deadline) {
          const d = new Date(uni.deadline);
          const diffDays = Math.ceil((d.getTime() - Date.now()) / (1000 * 3600 * 24));
          if (!isNaN(diffDays) && diffDays >= 0 && diffDays <= 45) {
            list.push({
              id: `deadline-${uni.id || idx}`,
              title: `Deadline Alert: ${uni.name} (${diffDays === 0 ? 'Today!' : `${diffDays}d left`})`,
              message: `Only ${diffDays} day(s) left until the ${uni.round || 'Application'} deadline for ${uni.name} on ${uni.deadline}. Ensure all essays, transcripts, and required documents are finalized!`,
              time: diffDays === 0 ? 'Due Today' : `${diffDays}d left`,
              category: 'DEADLINES',
              link: '/student/universities',
              type: diffDays <= 7 ? 'urgent' : 'warning',
              isRead: readNotifIds.includes(`deadline-${uni.id || idx}`),
              university: uni,
              deadlineInfo: {
                uni,
                daysLeft: diffDays,
                deadline: uni.deadline,
                round: uni.round
              },
              actionText: 'Review Application'
            });
          }
        }
      });

      // 2. BATCH ENROLLMENTS
      (batches || []).filter(b => b.students?.includes(currentStudent.id) || b.students?.includes(currentStudent.name)).forEach((b: any) => {
        list.push({
          id: `batch-${b.id}`,
          title: `Batch Enrolled: ${b.name}`,
          message: `Enrolled in cohort batch "${b.name}" (${b.subject || 'Cohort'}). Schedule: ${b.scheduleDayTime || 'Weekly live classes'}. Mentors: ${(b.mentors || []).join(', ') || 'Faculty'}`,
          time: 'Enrolled',
          category: 'BATCHES',
          link: '/student/schedules',
          type: 'info',
          isRead: readNotifIds.includes(`batch-${b.id}`),
          batch: b,
          actionText: 'View Batch Schedule'
        });
      });

      // 3. STUDENT TASKS (Excluding any profile modification notices)
      (currentStudent.tasks || []).forEach((t: any) => {
        const isCompleted = t.stage === 'COMPLETED' || t.status === 'Completed';
        const isNeedsRev = t.stage === 'NEEDS_REVISION' || t.status === 'Needs Revision';
        list.push({
          id: `task-${t.id}`,
          title: isNeedsRev ? `Task Revision: ${t.name}` : isCompleted ? `Task Approved: ${t.name}` : `Task Assigned: ${t.name}`,
          message: isNeedsRev 
            ? `Counselor feedback: ${t.feedback || 'Please update your deliverable and re-upload'}`
            : isCompleted 
            ? `Your task submission has been approved & marked complete.`
            : `Assigned: ${t.description || t.category || 'New task assigned'} (Due: ${t.dueDate || t.deadline || 'Upcoming'})`,
          time: t.dueDate || t.deadline ? `Due: ${t.dueDate || t.deadline}` : 'Active',
          category: 'TASKS',
          link: '/student/tasks',
          type: isNeedsRev ? 'urgent' : isCompleted ? 'success' : 'info',
          isRead: readNotifIds.includes(`task-${t.id}`),
          task: t,
          actionText: 'Open in Task Manager'
        });
      });

      // 4. ESSAYS
      (currentStudent.essays || []).forEach((e: any) => {
        if (e.feedback || e.status === 'Completed' || e.status === 'Needs Revision' || e.status === 'Approved') {
          list.push({
            id: `essay-${e.id}`,
            title: `Essay Evaluation: ${e.university || e.title || 'Essay Draft'}`,
            message: e.feedback ? `Mentor note: "${e.feedback}"` : `Status updated to ${e.status}`,
            time: 'Evaluated',
            category: 'ESSAYS',
            link: '/student/essays',
            type: e.status === 'Needs Revision' ? 'urgent' : 'success',
            isRead: readNotifIds.includes(`essay-${e.id}`),
            essay: e,
            actionText: 'Open Essay Vault'
          });
        }
      });

      // 5. DOCUMENTS
      (currentStudent.documents || []).forEach((d: any) => {
        if (d.status === 'rejected' || d.status === 'REJECTED') {
          list.push({
            id: `doc-${d.id}`,
            title: `Document Action Required: ${d.name}`,
            message: d.notes || d.feedback ? `Feedback: ${d.notes || d.feedback}` : 'Document was not approved. Please re-upload.',
            time: d.date || d.uploadedAt || 'Recent',
            category: 'DOCS',
            link: '/student/vault',
            type: 'urgent',
            isRead: readNotifIds.includes(`doc-${d.id}`),
            doc: d,
            actionText: 'Open Document Vault'
          });
        } else if (d.status === 'verified' || d.status === 'VERIFIED') {
          list.push({
            id: `doc-${d.id}`,
            title: `Document Verified: ${d.name}`,
            message: `Your document has been verified by the counselor.`,
            time: d.date || d.uploadedAt || 'Recent',
            category: 'DOCS',
            link: '/student/vault',
            type: 'success',
            isRead: readNotifIds.includes(`doc-${d.id}`),
            doc: d,
            actionText: 'Open Document Vault'
          });
        }
      });
    } else if (isTeam) {
      // Team / Counselor Notifications
      const scoped = getScopedStudentsForStaff(students, currentUser, permissionsMatrix, batches);
      scoped.forEach((s: any) => {
        (s.tasks || []).filter((t: any) => t.status === 'In Progress' || t.status === 'Needs Revision' || t.submissionText || t.submissionFileUrl).forEach((t: any) => {
          list.push({
            id: `team-task-${s.id}-${t.id}`,
            title: `${s.name}: ${t.name}`,
            message: `Task submission awaiting evaluation (${t.category} • ${t.priority || 'Medium'} Priority)`,
            time: t.deadline || 'Pending',
            category: 'TASKS',
            link: '/team/evaluator',
            type: 'info',
            isRead: readNotifIds.includes(`team-task-${s.id}-${t.id}`)
          });
        });

        (s.essays || []).forEach((e: any) => {
          if (e.status === 'Draft' || e.status === 'In Review' || e.draftText) {
            list.push({
              id: `team-essay-${s.id}-${e.id}`,
              title: `${s.name}: ${e.prompt || e.university || 'Essay Draft'}`,
              message: `Essay submission ready in Assignment Evaluator`,
              time: 'New Submission',
              category: 'ESSAYS',
              link: '/team/evaluator',
              type: 'info',
              isRead: readNotifIds.includes(`team-essay-${s.id}-${e.id}`)
            });
          }
        });

        (s.documents || []).filter((d: any) => d.status === 'pending' || d.status === 'Pending').forEach((d: any) => {
          list.push({
            id: `team-doc-${s.id}-${d.id}`,
            title: `${s.name}: ${d.name}`,
            message: `Document uploaded in ${d.category}. Needs counselor verification.`,
            time: d.date || 'Recent',
            category: 'DOCS',
            link: '/team/vault',
            type: 'warning',
            isRead: readNotifIds.includes(`team-doc-${s.id}-${d.id}`)
          });
        });
      });
    }

    return list;
  }, [isTeam, currentStudent, students, currentUser, readNotifIds, appNotifications]);

  const filteredNotifications = notifications.filter(n => {
    if (notifFilter === 'ALL') return true;
    return n.category === notifFilter;
  });

  const visibleNotifications = (!isTeam && !showAllStudentNotifs)
    ? filteredNotifications.slice(0, 5)
    : filteredNotifications;

  const hasMoreStudentNotifs = !isTeam && filteredNotifications.length > 5;

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleSelectResult = (path: string) => {
    setIsSearchModalOpen(false);
    setGlobalSearch('');
    navigate(path);
  };

  const handleLogout = async () => { 
    await signOutAll();
    navigate('/login');
  };

  return (
    <div className="flex h-[100dvh] bg-slate-50 text-slate-900 font-sans overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 hidden lg:flex flex-col transition-all duration-300 shrink-0">
        <div className="p-6 flex items-center gap-3">
          {portalBranding.logoUrl && !logoImgError ? (
            <img
              src={portalBranding.logoUrl}
              alt={portalBranding.portalName || 'Uppseekers'}
              onError={() => setLogoImgError(true)}
              className="h-9 max-w-[180px] object-contain"
            />
          ) : (
            <>
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm">
                <GraduationCap className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold text-xl tracking-tight text-slate-900 truncate">
                {portalBranding.portalName || 'Uppseekers'}
              </span>
            </>
          )}
        </div>
        
        <div className="flex-1 overflow-y-auto py-2">
          <div className="px-6 mb-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {role === Role.TEACHER ? 'Team Portal' : 'Student Portal'}
          </div>
          <nav className="space-y-1 px-4">
            {navigation.map((item) => {
              const isActive = location.pathname.includes(item.href);
              const isStudentLaunchpadLocked = !isTeam && item.href === '/student/launchpad' && !isStudentLaunchpadEnrolled;
              return (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={cn(
                    'group flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition-colors',
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 shadow-xs'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <item.icon className={cn("h-5 w-5 flex-shrink-0 transition-colors", isActive ? "text-indigo-600" : "text-slate-400 group-hover:text-slate-600")} aria-hidden="true" />
                    <span className="truncate">{item.name}</span>
                  </span>
                  {isStudentLaunchpadLocked && (
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-label="Locked" />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
        
        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 border border-slate-200/80 overflow-hidden min-w-0">
            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs shrink-0">
              {userInitials}
            </div>
            <div className="overflow-hidden min-w-0 flex-1">
              <p className="text-xs font-bold truncate text-slate-900">{accountName}</p>
              <p className="text-[10px] text-slate-400 truncate">{isTeam ? (currentUser?.role || 'Staff') : 'Student Portal'}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div 
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {portalBranding.logoUrl && !logoImgError ? (
                  <img
                    src={portalBranding.logoUrl}
                    alt={portalBranding.portalName || 'Uppseekers'}
                    onError={() => setLogoImgError(true)}
                    className="h-8 max-w-[160px] object-contain"
                  />
                ) : (
                  <>
                    <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0 shadow-sm">
                      <GraduationCap className="h-5 w-5 text-white" />
                    </div>
                    <span className="font-bold text-lg tracking-tight text-slate-900">
                      {portalBranding.portalName || 'Uppseekers'}
                    </span>
                  </>
                )}
              </div>
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 px-3">
              <div className="px-3 mb-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                {role === Role.TEACHER ? 'Team Portal' : 'Student Portal'}
              </div>
              <nav className="space-y-1">
                {navigation.map((item) => {
                  const isActive = location.pathname.includes(item.href);
                  const isStudentLaunchpadLocked = !isTeam && item.href === '/student/launchpad' && !isStudentLaunchpadEnrolled;
                  return (
                    <NavLink
                      key={item.name}
                      to={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        'group flex items-center justify-between gap-3 px-3.5 py-3 text-base font-semibold rounded-xl transition-colors',
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 shadow-xs'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      )}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <item.icon className={cn("h-5 w-5 flex-shrink-0 transition-colors", isActive ? "text-indigo-600" : "text-slate-400")} aria-hidden="true" />
                        <span className="truncate">{item.name}</span>
                      </span>
                      {isStudentLaunchpadLocked && (
                        <Lock className="w-4 h-4 text-slate-400 shrink-0" aria-label="Locked" />
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2.5 p-2.5 w-full bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden min-w-0">
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs shrink-0">
                  {userInitials}
                </div>
                <div className="overflow-hidden min-w-0 flex-1">
                  <p className="text-xs font-bold truncate text-slate-900">{accountName}</p>
                  <p className="text-[10px] text-slate-400 truncate">{isTeam ? (currentUser?.role || 'Staff') : 'Student Portal'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main content area */}
      <main className="flex-1 flex flex-col min-w-0 max-w-full overflow-hidden">
        {/* Top Navigation Bar */}
        <header className="min-h-16 safe-top bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Hamburger Toggle */}
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-6 h-6" />
            </button>

            <span className="text-slate-500 text-xs sm:text-sm font-medium truncate">
              <span className="hidden sm:inline italic text-slate-400">{role === Role.TEACHER ? 'Team Portal' : 'Student Portal'} / </span>
              <span className="text-slate-800 not-italic font-bold">{navigation.find(n => location.pathname.includes(n.href))?.name || 'Dashboard'}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {userInBeta && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-600 text-white shadow-xs">
                Beta Tester
              </span>
            )}
            {/* Google Sheets Sync Button (ADMIN ONLY) */}
            {isTeam && (currentUser?.role?.toUpperCase().includes('ADMIN') || currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN') && (
              <button
                onClick={() => setIsSheetsModalOpen(true)}
                title="Google Sheets Backup & Realtime Sync"
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 rounded-full py-1.5 px-3 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden md:inline">Sheets Sync</span>
              </button>
            )}

            {/* Supersearch Trigger Button */}
            <div 
              onClick={() => {
                setIsSearchModalOpen(true);
                setTimeout(() => searchInputRef.current?.focus(), 100);
              }}
              className="relative flex items-center cursor-pointer group"
            >
              <div className="bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-full py-1.5 px-3 sm:pl-9 sm:pr-10 text-xs text-slate-500 transition-all flex items-center justify-between shadow-2xs">
                <span className="sm:absolute sm:left-3 text-slate-400 group-hover:text-indigo-600 transition-colors">
                  <Search className="w-4 h-4" />
                </span>
                <span className="text-slate-600 font-medium hidden sm:inline text-xs">Supersearch...</span>
                <span className="hidden sm:flex absolute right-2 px-1.5 py-0.5 bg-white text-[10px] font-bold text-slate-400 rounded-md border border-slate-200 shadow-2xs items-center gap-0.5">
                  <Command className="w-2.5 h-2.5" /> K
                </span>
              </div>
            </div>

            {/* Notification Bell with Top Dropdown */}
            <div className="relative" ref={notifDropdownRef}>
              <button
                onClick={() => {
                  const next = !isNotificationOpen;
                  setIsNotificationOpen(next);
                  if (!next) setShowAllStudentNotifs(false);
                }}
                title="Notifications: Tasks, Updates & Reviews"
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-all relative border shadow-2xs",
                  isNotificationOpen 
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-sm" 
                    : "bg-slate-100 hover:bg-slate-200/80 text-slate-600 border-slate-200"
                )}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 border-2 border-white animate-pulse shadow-xs">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Panel */}
              {isNotificationOpen && (
                <div className="fixed inset-x-3 top-16 sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 sm:w-96 max-h-[75dvh] flex flex-col bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  {/* Header */}
                  <div className="p-3.5 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Notifications</h4>
                      {unreadCount > 0 && (
                        <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {unreadCount} New
                        </span>
                      )}
                    </div>
                    {notifPermission === 'default' && (
                      <button
                        type="button"
                        onClick={() => void handleEnableBrowserNotifications()}
                        className="text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-2.5 py-1 rounded-lg transition-colors"
                      >
                        Allow Live Alerts
                      </button>
                    )}
                    {unreadCount > 0 && (
                      <button 
                        onClick={markAllAsRead}
                        className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 transition-colors"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>

                  {/* Filter Pills */}
                  <div className="flex gap-1 p-2 bg-slate-50/50 border-b border-slate-100 text-[11px] overflow-x-auto scrollbar-none">
                    {[
                      { id: 'ALL', label: 'All' },
                      { id: 'TASKS', label: 'Tasks' },
                      { id: 'DEADLINES', label: 'Deadlines' },
                      { id: 'BATCHES', label: 'Batches' },
                      { id: 'ESSAYS', label: 'Essays' },
                      { id: 'DOCS', label: 'Docs' }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setNotifFilter(tab.id as any);
                          setShowAllStudentNotifs(false);
                        }}
                        className={cn(
                          "px-2.5 py-1 rounded-lg font-medium transition-colors shrink-0",
                          notifFilter === tab.id
                            ? "bg-white text-indigo-700 font-bold shadow-2xs border border-slate-200"
                            : "text-slate-500 hover:text-slate-800"
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Notification List */}
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {visibleNotifications.length === 0 ? (
                      <div className="p-8 text-center text-slate-400">
                        <Bell className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                        <p className="text-xs font-semibold">No notifications</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">Assigned tasks and updates will appear here.</p>
                      </div>
                    ) : (
                      visibleNotifications.map(n => (
                        <div
                          key={n.id}
                          onClick={() => {
                            markOneAsRead(n.id);
                            setIsNotificationOpen(false);
                            setActiveNotificationModal({
                              id: n.id,
                              title: n.title,
                              message: n.message,
                              time: n.time,
                              timestamp: n.time,
                              type: n.type,
                              category: n.category,
                              link: n.link,
                              read: true,
                              task: n.task,
                              university: n.university,
                              deadlineInfo: n.deadlineInfo,
                              batch: n.batch,
                              meeting: n.meeting,
                              doc: n.doc,
                              essay: n.essay,
                              actionText: n.actionText || (n.category === 'TASKS' ? 'Go to Tasks' : n.category === 'DEADLINES' ? 'Review Application' : n.category === 'BATCHES' ? 'View Batch' : n.category === 'ESSAYS' ? 'Go to Essays' : 'Go to Documents')
                            });
                          }}
                          className={cn(
                            "p-3.5 hover:bg-indigo-50/50 cursor-pointer transition-colors flex gap-3 text-left relative group",
                            !n.isRead ? "bg-indigo-50/20" : "bg-white opacity-80 hover:opacity-100"
                          )}
                        >
                          {!n.isRead && (
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 absolute left-2 top-4"></span>
                          )}
                          <div className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold",
                            n.type === 'urgent' ? "bg-rose-100 text-rose-600" :
                            n.type === 'success' ? "bg-emerald-100 text-emerald-600" :
                            n.type === 'warning' ? "bg-amber-100 text-amber-600" :
                            "bg-indigo-100 text-indigo-600"
                          )}>
                            {n.category === 'DEADLINES' ? <Calendar className="w-4 h-4" /> :
                             n.category === 'BATCHES' ? <BookOpen className="w-4 h-4" /> :
                             n.category === 'TASKS' ? <CheckSquare className="w-4 h-4" /> :
                             n.category === 'ESSAYS' ? <PenTool className="w-4 h-4" /> :
                             <FolderLock className="w-4 h-4" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <h5 className="text-xs font-bold text-slate-900 truncate">{n.title}</h5>
                              <span className="text-[10px] text-slate-400 font-medium shrink-0">{n.time}</span>
                            </div>
                            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{n.message}</p>
                          </div>
                        </div>
                      ))
                    )}
                    {hasMoreStudentNotifs && (
                      <div className="p-2.5 bg-slate-50/70 text-center">
                        <button
                          type="button"
                          onClick={() => setShowAllStudentNotifs(prev => !prev)}
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline transition-colors cursor-pointer"
                        >
                          {showAllStudentNotifs
                            ? 'Show latest 5'
                            : `See more (${filteredNotifications.length - 5} more)`}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
                    <button
                      onClick={() => {
                        setIsNotificationOpen(false);
                        navigate(isTeam ? '/team/evaluator' : '/student/tasks');
                      }}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors"
                    >
                      {isTeam ? 'Open Assignment Evaluator →' : 'View All Tasks & Assignments →'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Unified Top-Right Account Menu (Single Change Password + Sign Out entry point) */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                title={`${accountName} - Account Options`}
                className="w-8 h-8 rounded-full bg-indigo-100 hover:bg-indigo-200 transition-all flex items-center justify-center text-indigo-700 font-bold text-xs relative cursor-pointer shadow-2xs border border-indigo-200 shrink-0"
              >
                {userInitials}
                <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"></div>
              </button>

              {isUserMenuOpen && (
                <div className="fixed right-3 top-16 sm:absolute sm:right-0 sm:top-auto sm:mt-2 w-56 max-w-[calc(100vw-24px)] bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900 truncate">{accountName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{currentUser?.email || ''}</p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setIsChangePasswordOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-800 rounded-xl transition-colors text-left"
                    >
                      <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Change Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        void handleLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Supersearch Modal Palette */}
        {isSearchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-8 sm:pt-20 px-3 sm:px-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl sm:rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[85vh]">
              {/* Search Bar Input */}
              <div className="p-3.5 sm:p-4 border-b border-slate-200 flex items-center gap-2.5 bg-white sticky top-0 z-10">
                <Search className="w-5 h-5 text-indigo-600 shrink-0 ml-1" />
                <input 
                  ref={searchInputRef}
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Supersearch students, universities, documents, essays..."
                  className="w-full bg-transparent text-slate-900 text-sm sm:text-base placeholder-slate-400 focus:outline-none font-medium"
                  autoFocus
                />
                {globalSearch && (
                  <button onClick={() => setGlobalSearch('')} className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100">
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button 
                  onClick={() => setIsSearchModalOpen(false)}
                  className="px-2 py-1 text-xs font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors shrink-0"
                >
                  ESC
                </button>
              </div>

              {/* Search Results list */}
              <div className="p-3 sm:p-4 overflow-y-auto space-y-5 flex-1 text-sm">
                {!query && (
                  <div className="py-8 text-center text-slate-400 space-y-2">
                    <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mx-auto mb-2">
                      <Search className="w-5 h-5" />
                    </div>
                    <p className="font-bold text-slate-700 text-sm">Type to search anything in Uppseekers</p>
                    <p className="text-xs text-slate-400 max-w-xs sm:max-w-sm mx-auto">Instant search across shortlisted universities, uploaded documents, essays, assigned tasks, and navigation pages.</p>
                  </div>
                )}

                {query && totalResults === 0 && (
                  <div className="py-12 text-center text-slate-500 text-sm">
                    No results matching "<strong className="text-slate-800">{globalSearch}</strong>"
                  </div>
                )}

                {/* Pages */}
                {matchingPages.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-2">Navigation & Features</h4>
                    <div className="space-y-1">
                      {matchingPages.map(page => (
                        <div 
                          key={page.href}
                          onClick={() => handleSelectResult(page.href)}
                          className="flex items-center justify-between p-2.5 rounded-xl hover:bg-indigo-50/80 cursor-pointer text-slate-800 group transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-1.5 rounded-lg bg-slate-100 text-slate-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                              <page.icon className="w-4 h-4" />
                            </div>
                            <span className="font-semibold text-slate-900 group-hover:text-indigo-700">{page.name}</span>
                          </div>
                          <span className="text-xs font-mono text-slate-400 group-hover:text-indigo-600 flex items-center gap-1">
                            Go <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Students */}
                {matchingStudents.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-2">Students</h4>
                    <div className="space-y-1">
                      {matchingStudents.map(s => (
                        <div 
                          key={s.id}
                          onClick={() => handleSelectResult(`/team/users`)}
                          className="flex items-center justify-between p-2.5 rounded-xl hover:bg-indigo-50/80 cursor-pointer text-slate-800 group transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                              {s.name?.substring(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 group-hover:text-indigo-700 truncate">{s.name}</p>
                              <p className="text-xs text-slate-400 truncate">{s.email} • Counselor: {s.counselor || 'Unassigned'}</p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Universities */}
                {matchingUniversities.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-2">Shortlisted Universities</h4>
                    <div className="space-y-1">
                      {matchingUniversities.map((uni: any) => (
                        <div 
                          key={uni.id}
                          onClick={() => handleSelectResult(isTeam ? `/team/users` : `/student/universities`)}
                          className="flex items-center justify-between p-2.5 rounded-xl hover:bg-blue-50/80 cursor-pointer text-slate-800 group transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                              <GraduationCap className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 group-hover:text-blue-700 truncate">{uni.name}</p>
                              <p className="text-xs text-slate-400 truncate">{uni.major} • {uni.category}</p>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-md shrink-0 ml-2">Shortlist</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Vault Documents */}
                {matchingDocuments.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-2">Vault Documents</h4>
                    <div className="space-y-1">
                      {matchingDocuments.map((doc: any) => (
                        <div 
                          key={doc.id}
                          onClick={() => handleSelectResult(isTeam ? `/team/vault` : `/student/vault`)}
                          className="flex items-center justify-between p-2.5 rounded-xl hover:bg-amber-50/80 cursor-pointer text-slate-800 group transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600 shrink-0">
                              <FolderLock className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 group-hover:text-amber-800 truncate">{doc.name}</p>
                              <p className="text-xs text-slate-400 truncate">{doc.category} • Status: {doc.status}</p>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-md shrink-0 ml-2">Vault</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Essays */}
                {matchingEssays.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-2">Essays & Writings</h4>
                    <div className="space-y-1">
                      {matchingEssays.map((essay: any) => (
                        <div 
                          key={essay.id}
                          onClick={() => handleSelectResult(isTeam ? `/team/users` : `/student/essays`)}
                          className="flex items-center justify-between p-2.5 rounded-xl hover:bg-emerald-50/80 cursor-pointer text-slate-800 group transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 shrink-0">
                              <PenTool className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 group-hover:text-emerald-800 truncate">{essay.prompt}</p>
                              <p className="text-xs text-slate-400 truncate">{essay.university || 'General Essay'} • Status: {essay.status}</p>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md shrink-0 ml-2">Editor</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tasks */}
                {matchingTasks.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-2">Tasks & Action Items</h4>
                    <div className="space-y-1">
                      {matchingTasks.map((task: any) => (
                        <div 
                          key={task.id}
                          onClick={() => handleSelectResult(isTeam ? `/team/evaluator` : `/student/tasks`)}
                          className="flex items-center justify-between p-2.5 rounded-xl hover:bg-purple-50/80 cursor-pointer text-slate-800 group transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600 shrink-0">
                              <CheckSquare className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 group-hover:text-purple-800 truncate">{task.name}</p>
                              <p className="text-xs text-slate-400 truncate">{task.category} • Stage: {task.stage}</p>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-purple-700 bg-purple-50 px-2 py-1 rounded-md shrink-0 ml-2">Tasks</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Supersearch Footer */}
              <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <span>ESC to close</span>
                <span>{totalResults} result{totalResults !== 1 ? 's' : ''}</span>
              </div>
            </div>
          </div>
        )}

        {/* Content View Container */}
        <div className="flex-1 overflow-y-auto overflow-x-auto scroll-touch p-3 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-8 bg-slate-50 w-full min-w-0">
          {notifPermission === 'default' && !notifPromptDismissed && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900">
                    Get Real-Time App Notifications
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Allow alerts for mentor replies, scheduled sessions, and task updates.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNotifPromptDismissed(true);
                    try { window.localStorage.setItem('uppseekers_notif_prompt_dismissed', '1'); } catch {}
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-indigo-100/70 transition-colors"
                >
                  Not Now
                </button>
                <button
                  type="button"
                  onClick={() => void handleEnableBrowserNotifications()}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
                >
                  Allow Notifications
                </button>
              </div>
            </div>
          )}
          {firestoreStatus === 'permission-denied' && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-start gap-2.5 shadow-2xs shrink-0">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs sm:text-sm font-bold text-amber-950">
                  Access permissions are restricted for your current session
                </p>
                <p className="text-[11px] sm:text-xs text-amber-800">
                  Please sign out and sign back in with your verified account, or talk to your Admin to refresh your staff access permissions.
                </p>
              </div>
            </div>
          )}
          {isTeam &&
          currentUser &&
          teamNavigation.some(t => location.pathname === t.href || location.pathname.startsWith(`${t.href}/`)) &&
          !navigation.some(t => location.pathname === t.href || location.pathname.startsWith(`${t.href}/`)) ? (
            <div className="max-w-lg mx-auto my-auto bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">Tab Hidden for Your Role</h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Visibility for this tab is currently turned off for <span className="font-semibold text-slate-700">{(currentUser.role || '').replace(/_/g, ' ')}</span> in Access & Permissions.
                </p>
              </div>
              {navigation[0] && (
                <button
                  type="button"
                  onClick={() => navigate(navigation[0].href)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Go to {navigation[0].name}
                </button>
              )}
            </div>
          ) : (
            <Outlet />
          )}
        </div>
        
        {/* Desktop Bottom Status Bar */}
        <footer className="hidden lg:flex h-9 bg-white border-t border-slate-200 px-4 sm:px-8 items-center justify-between text-[10px] uppercase tracking-widest font-bold text-slate-400 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-2xs"></span> System operational</span>
            <span className="hidden sm:inline">Server: production-v1</span>
          </div>
          <div>{portalBranding.portalName || 'Always Look Up'}</div>
        </footer>

        {/* Mobile Native-App Bottom Tab Bar */}
        <nav className="lg:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 pt-1.5 pb-1.5 safe-bottom flex items-center justify-around shrink-0 z-30">
          {navigation.slice(0, 4).map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl min-w-[60px] transition-colors',
                  isActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-900'
                )
              }
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold truncate max-w-[64px]">{item.name}</span>
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl min-w-[60px] text-slate-500 hover:text-slate-900 transition-colors"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-semibold">More</span>
          </button>
        </nav>

        {/* Google Sheets Sync & Backup Modal */}
        <GoogleSheetsSyncModal 
          isOpen={isSheetsModalOpen} 
          onClose={() => setIsSheetsModalOpen(false)} 
        />

        {/* Direct Password Change Modal for Current User */}
        {isChangePasswordOpen && currentUser && (
          <ChangeUserPasswordModal
            isOpen={isChangePasswordOpen}
            onClose={() => setIsChangePasswordOpen(false)}
            isSelf={true}
            targetUser={{
              id: currentUser.id,
              name: currentUser.name,
              email: currentUser.email,
              role: currentUser.role,
              type: (currentUser.role === 'STUDENT' || !isTeam) ? 'student' : 'staff',
            }}
            onSavePassword={handleSaveCurrentUserPassword}
          />
        )}

        {/* Global Notification Details Modal */}
        <NotificationDetailsModal
          isOpen={!!activeNotificationModal}
          notification={activeNotificationModal}
          onClose={() => setActiveNotificationModal(null)}
          onToggleRead={(id) => {
            if (readNotifIds.includes(id)) {
              setReadNotifIds(prev => prev.filter(i => i !== id));
            } else {
              setReadNotifIds(prev => [...prev, id]);
              if (id.startsWith('app-')) {
                void markAppNotificationRead(id.slice(4));
              }
            }
          }}
          onNavigate={(link) => {
            navigate(link);
            setActiveNotificationModal(null);
          }}
        />
      </main>
    </div>
  );
}

