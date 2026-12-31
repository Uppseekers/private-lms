import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Users,
  Shield,
  Code,
  Activity,
  Plus,
  Search,
  Lock,
  Unlock,
  Edit,
  Trash2,
  RefreshCw,
  Power,
  Save,
  CheckCircle2,
  FolderTree,
  Bell,
  CalendarDays,
  CreditCard,
  Download,
  KeyRound,
  LayoutDashboard,
  Compass,
  BookOpen,
  FolderLock,
  CheckSquare,
  FileSpreadsheet,
  GraduationCap,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Palette,
  BarChart3
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useDatabase,
  PermissionCategory,
  STUDENT_PORTAL_TABS,
  StudentTabVisibilityConfig,
  StudentTabVisibilityMode,
  PlatformConfig,
} from '@/context/DatabaseContext';
import { auth, getFirebaseIdToken } from '@/lib/firebase';
import { StaffMember } from '@/types';
import {
  isUserAdmin,
  canStaffAccessAllStudents,
  isStudentDirectlyAssignedToStaff,
  getDirectAssignedStudentsForStaff,
  doesValueMatchStaffMember,
} from '@/lib/staffPermissions';
import ChangeUserPasswordModal, { TargetUserForPassword } from '@/components/ChangeUserPasswordModal';
import ZohoSetupDiagnosticsPanel from '@/components/ZohoSetupDiagnosticsPanel';
import SuggestedSchedulerRulesCard from '@/components/SuggestedSchedulerRulesCard';
import PortalBrandingSettingsCard from '@/components/PortalBrandingSettingsCard';

type TabType = 'branding' | 'staff' | 'permissions' | 'student_visibility' | 'counselling_rules' | 'taxonomies' | 'modules_terms' | 'communications' | 'calendar' | 'billing' | 'developer' | 'audit';
type Scope = 'Global Scope' | 'Assigned Scope' | 'Read-Only Scope' | 'Enabled' | 'None' | null;

export default function TeamSettings() {
  const navigate = useNavigate();
  const {
    staff,
    setStaff,
    currentUser,
    setCurrentUser,
    students,
    setStudents,
    batches,
    permissionsMatrix,
    setPermissionsMatrix,
    studentTabVisibility,
    setStudentTabVisibility,
    platformConfig,
    savePlatformConfig,
    auditLogs,
    appendAuditLog,
    roles,
    createCustomRole,
    renameCustomRole,
    deleteCustomRole,
    provisionPortalUser,
    resetPortalUserPassword,
    resyncPortalAccess,
    restoreLegacySqlToFirestore,
  } = useDatabase();
  const firebaseAuthEmail = (auth.currentUser?.email || '').trim().toLowerCase();
  const isAdmin = isUserAdmin(currentUser) || firebaseAuthEmail === 'uppseekers@gmail.com';
  const [activeTab, setActiveTab] = useState<TabType>('permissions');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [userForPasswordChange, setUserForPasswordChange] = useState<TargetUserForPassword | null>(null);

  // Student Tab Visibility local draft + picker modal state
  const [draftStudentVisibility, setDraftStudentVisibility] = useState<StudentTabVisibilityConfig>(studentTabVisibility);
  const [studentVisPickerTabId, setStudentVisPickerTabId] = useState<string | null>(null);
  const [studentVisSearch, setStudentVisSearch] = useState('');
  const [studentVisSaved, setStudentVisSaved] = useState(false);
  const [studentVisSaving, setStudentVisSaving] = useState(false);
  const [hasUnsavedPerms, setHasUnsavedPerms] = useState(false);

  // Persistent Platform Config draft + quick-add inputs
  const [draftConfig, setDraftConfig] = useState<PlatformConfig>(platformConfig);
  const [configSaving, setConfigSaving] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState('');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newHolidayStart, setNewHolidayStart] = useState('');
  const [newHolidayEnd, setNewHolidayEnd] = useState('');
  const [newIntakeInput, setNewIntakeInput] = useState('');
  const [newDocCatInput, setNewDocCatInput] = useState('');
  const [newTaskCatInput, setNewTaskCatInput] = useState('');
  const [newRoundInput, setNewRoundInput] = useState('');
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgSessions, setNewPkgSessions] = useState('12 Sessions');
  const [newPkgEssays, setNewPkgEssays] = useState('Unlimited');
  const [newBetaEmailInput, setNewBetaEmailInput] = useState('');

  // Dynamic Role Manager Modal State
  const [isNewRoleModalOpen, setIsNewRoleModalOpen] = useState(false);
  const [newRoleNameInput, setNewRoleNameInput] = useState('');
  const [newRoleCloneFrom, setNewRoleCloneFrom] = useState('COUNSELOR');
  const [newRoleDefaultScope, setNewRoleDefaultScope] = useState<'Global Scope' | 'Assigned Scope'>('Assigned Scope');
  const [isRenameRoleOpen, setIsRenameRoleOpen] = useState(false);
  const [renameRoleInput, setRenameRoleInput] = useState('');
  const [roleActionError, setRoleActionError] = useState('');

  React.useEffect(() => {
    setDraftStudentVisibility(studentTabVisibility);
  }, [studentTabVisibility]);

  React.useEffect(() => {
    setDraftConfig(platformConfig);
  }, [platformConfig]);

  const persistPlatformConfig = async (next: PlatformConfig, auditAction: string) => {
    setDraftConfig(next);
    setConfigSaving(true);
    try {
      await savePlatformConfig(next);
      await appendAuditLog(auditAction);
      setConfigSavedMsg('Saved to Firestore');
      setTimeout(() => setConfigSavedMsg(''), 2500);
    } finally {
      setConfigSaving(false);
    }
  };

  const handleExportAuditCsv = () => {
    const header = ['Timestamp', 'User', 'Role', 'Action'];
    const rows = auditLogs.map((l) => [l.date, l.user, l.role, l.action]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uppseekers-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasUnsavedStudentVis = JSON.stringify(draftStudentVisibility) !== JSON.stringify(studentTabVisibility);

  const handleSetStudentTabMode = (tabId: string, mode: StudentTabVisibilityMode) => {
    setDraftStudentVisibility((prev) => {
      const existing = prev[tabId] || { mode: 'general', studentIds: [] };
      return {
        ...prev,
        [tabId]: { ...existing, mode },
      };
    });
    if (mode === 'specific') {
      setStudentVisPickerTabId(tabId);
      setStudentVisSearch('');
    }
  };

  const handleToggleStudentForTab = (tabId: string, studentId: string) => {
    setDraftStudentVisibility((prev) => {
      const existing = prev[tabId] || { mode: 'specific', studentIds: [] };
      const exists = existing.studentIds.includes(studentId);
      const nextIds = exists
        ? existing.studentIds.filter((id) => id !== studentId)
        : [...existing.studentIds, studentId];
      return {
        ...prev,
        [tabId]: { ...existing, mode: 'specific', studentIds: nextIds },
      };
    });
  };

  const handleSaveStudentVisibility = async () => {
    setStudentVisSaving(true);
    try {
      await setStudentTabVisibility(draftStudentVisibility);
      await appendAuditLog('Updated Student Portal Tab Visibility controls');
      setStudentVisSaved(true);
      setTimeout(() => setStudentVisSaved(false), 3000);
    } finally {
      setStudentVisSaving(false);
    }
  };

  const handleSaveUserPassword = async (userId: string, userType: 'student' | 'staff', newPassword: string) => {
    void userType;
    const cleanPwd = newPassword.trim();
    const targetMember = staff.find(s => s.id === userId);
    const targetEmail = targetMember?.email || userForPasswordChange?.email || '';
    const targetName = targetMember?.name || userForPasswordChange?.name || '';
    const res = await resetPortalUserPassword({
      email: targetEmail,
      name: targetName,
      newPassword: cleanPwd,
      userType: 'staff',
    });
    if (res.ok) {
      addAuditLog(`Updated Firebase Auth password / sent reset for ${targetName || targetEmail}`);
    }
    return res;
  };
  
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formScope, setFormScope] = useState<'Global Scope' | 'Assigned Scope'>('Assigned Scope');
  
  // Assignment state
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignTargetId, setAssignTargetId] = useState<string | null>(null);
  const [assignedStudentIds, setAssignedStudentIds] = useState<string[]>([]);
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [assignFilterMode, setAssignFilterMode] = useState<'all' | 'assigned' | 'unassigned' | 'activity'>('all');

  // Recovery & Access Sync state
  const [isSyncingAccess, setIsSyncingAccess] = useState(false);
  const [isRestoringLegacy, setIsRestoringLegacy] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Permissions State
  const [selectedRoleForPerms, setSelectedRoleForPerms] = useState('COUNSELOR');

  // Zoho Cliq Webhook URL & Region state
  const [zohoCliqWebhookUrl, setZohoCliqWebhookUrl] = useState('');
  const [zohoRegion, setZohoRegion] = useState('com');
  const [isSavingWebhook, setIsSavingWebhook] = useState(false);
  const [webhookSaveMsg, setWebhookSaveMsg] = useState('');

  React.useEffect(() => {
    async function loadWebhookAndRegion() {
      try {
        const idToken = await getFirebaseIdToken();
        const [resWebhook, resRegion] = await Promise.all([
          fetch('/api/settings/zoho-cliq-webhook', { headers: { Authorization: `Bearer ${idToken}` } }),
          fetch('/api/settings/zoho-region', { headers: { Authorization: `Bearer ${idToken}` } })
        ]);
        const dataWebhook = await resWebhook.json();
        const dataRegion = await resRegion.json();
        if (dataWebhook.ok && dataWebhook.url) setZohoCliqWebhookUrl(dataWebhook.url);
        if (dataRegion.ok && dataRegion.region) setZohoRegion(dataRegion.region);
      } catch {}
    }
    loadWebhookAndRegion();
  }, []);

  const handleSaveRegion = async (newRegion: string) => {
    setZohoRegion(newRegion);
    try {
      const idToken = await getFirebaseIdToken();
      await fetch('/api/settings/zoho-region', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ region: newRegion }),
      });
    } catch {}
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingWebhook(true);
    setWebhookSaveMsg('');
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/settings/zoho-cliq-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ url: zohoCliqWebhookUrl.trim() }),
      });
      const data = await res.json();
      if (data.ok) {
        setWebhookSaveMsg('Zoho Cliq Webhook URL saved successfully!');
        addAuditLog('Updated Zoho Cliq Webhook URL');
      } else {
        setWebhookSaveMsg('Failed to save webhook URL.');
      }
    } catch {
      setWebhookSaveMsg('Network error saving webhook URL.');
    } finally {
      setIsSavingWebhook(false);
    }
  };

  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const handleTestWebhook = async () => {
    setIsTestingWebhook(true);
    setWebhookSaveMsg('');
    try {
      const idToken = await getFirebaseIdToken();
      const res = await fetch('/api/settings/test-zoho-cliq', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.ok) {
        setWebhookSaveMsg('Test message sent successfully to Zoho Cliq!');
      } else {
        setWebhookSaveMsg(`Test failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      setWebhookSaveMsg(`Test error: ${err?.message || 'Network error'}`);
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const addAuditLog = (action: string) => {
    void appendAuditLog(action);
  };

  const handleDownloadFavicon = (size: number, format: 'png' | 'svg') => {
    try {
      if (format === 'svg') {
        const a = document.createElement('a');
        a.href = '/favicon.svg';
        a.download = 'uppseekers-favicon.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = '/favicon.svg';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, size, size);
            const dataUrl = canvas.toDataURL('image/png');
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = `uppseekers-favicon-${size}x${size}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
        } catch (err) {
          console.error('Error generating favicon raster preview:', err);
        }
      };
      img.onerror = () => {
        const a = document.createElement('a');
        a.href = '/favicon.svg';
        a.download = 'uppseekers-favicon.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      };
    } catch (e) {
      console.error('Download error:', e);
    }
  };

  const openAddModal = () => {
    setIsEditMode(false);
    setEditingId(null);
    setFormName('');
    setFormEmail('');
    setFormRole('COUNSELOR');
    setFormPassword('');
    setFormScope('Assigned Scope');
    setIsModalOpen(true);
  };

  const openEditModal = (member: StaffMember) => {
    setIsEditMode(true);
    setEditingId(member.id);
    setFormName(member.name);
    setFormEmail(member.email);
    setFormRole(member.role);
    setFormPassword('');
    const isGlobal = (member.students || '').toLowerCase().includes('all') || 
                     (member.students || '').toLowerCase().includes('global') ||
                     member.role === 'CATEGORY_MANAGER' || 
                     member.role === 'SYSTEM_ADMIN';
    setFormScope(isGlobal ? 'Global Scope' : 'Assigned Scope');
    setIsModalOpen(true);
  };

  const saveStaff = () => {
    if (!formName || !formEmail || !formRole) return;
    
    const assignedScopeStr = formScope === 'Global Scope' || formRole === 'CATEGORY_MANAGER' || formRole === 'SYSTEM_ADMIN'
      ? 'All'
      : '0 Students';

    if (isEditMode && editingId) {
      const updatedStaff = staff.map(s => 
        s.id === editingId 
          ? { 
              ...s, 
              name: formName, 
              email: formEmail, 
              role: formRole, 
              students: formScope === 'Global Scope' || formRole === 'CATEGORY_MANAGER' || formRole === 'SYSTEM_ADMIN' ? 'All' : (s.students === 'All' ? '0 Students' : s.students)
            } 
          : s
      );
      setStaff(updatedStaff);
      addAuditLog(`Updated user ${formName} (Role: ${formRole}, Scope: ${formScope})`);
    } else {
      const initialPassword = (formPassword || '').trim() || (Math.random().toString(36).slice(-8) + 'A1!');
      const newMember: StaffMember = {
        id: `STAFF-${Math.floor(Math.random() * 10000)}`,
        name: formName,
        email: formEmail,
        role: formRole,
        students: assignedScopeStr,
        status: 'Active',
      };
      setStaff([...staff, newMember]);
      void provisionPortalUser({
        name: formName,
        email: formEmail,
        password: initialPassword,
        role: formRole,
        userType: 'staff',
      });
      addAuditLog(`Added new user ${formName} (Role: ${formRole}, Scope: ${formScope})`);
    }
    
    setIsModalOpen(false);
  };

  const handleSyncPortalAccess = async () => {
    setIsSyncingAccess(true);
    setRecoveryFeedback(null);
    try {
      const result = await resyncPortalAccess({ forceStaffDir: true });
      addAuditLog(
        `Synced staff directory (${result.staffSynced}) and student access (${result.studentsUpdated} students, ${result.batchesUpdated} batches, ${result.eventsUpdated} events)`
      );
      setRecoveryFeedback({
        type: 'success',
        text: `Access synced: ${result.staffSynced} staff directory entries verified, ${result.studentsUpdated} student records updated, ${result.batchesUpdated} batches and ${result.eventsUpdated} sessions refreshed.`,
      });
    } catch (err: any) {
      setRecoveryFeedback({
        type: 'error',
        text: err?.message || 'Failed to sync staff and student access.',
      });
    } finally {
      setIsSyncingAccess(false);
    }
  };

  const handleRestoreLegacyPasswordsAndData = async () => {
    setIsRestoringLegacy(true);
    setRecoveryFeedback(null);
    try {
      const result = await restoreLegacySqlToFirestore({ includeDemo: false, importRecords: true });
      if (!result.ok) {
        setRecoveryFeedback({
          type: 'error',
          text: result.error || 'Legacy restoration failed.',
        });
        return;
      }
      addAuditLog(
        `Legacy restore: ${result.provisioned} Auth accounts created with original passwords, ${result.alreadyExisted} already existed, ${result.staffMerged} staff & ${result.studentsMerged} students merged`
      );
      const summaryParts = [
        `${result.provisioned} account(s) restored with original passwords`,
        `${result.alreadyExisted} already existed in Firebase Auth`,
      ];
      if (result.staffMerged > 0 || result.studentsMerged > 0 || result.batchesMerged > 0 || result.eventsMerged > 0) {
        summaryParts.push(
          `merged ${result.staffMerged} staff, ${result.studentsMerged} students, ${result.batchesMerged} batches, ${result.eventsMerged} sessions`
        );
      }
      setRecoveryFeedback({
        type: 'success',
        text: `Legacy restore complete: ${summaryParts.join(' • ')}.`,
      });
    } catch (err: any) {
      setRecoveryFeedback({
        type: 'error',
        text: err?.message || 'Legacy restoration failed.',
      });
    } finally {
      setIsRestoringLegacy(false);
    }
  };

  const studentHasHistoricalStaffActivity = (s: any, member: StaffMember): boolean => {
    if (!s || !member) return false;
    const acts = Array.isArray(s.activities) ? s.activities : [];
    const logs = Array.isArray(s.operationalLogs) ? s.operationalLogs : [];
    const tasks = Array.isArray(s.tasks) ? s.tasks : [];
    const essays = Array.isArray(s.essays) ? s.essays : [];

    return (
      acts.some(
        (a: any) =>
          doesValueMatchStaffMember(a?.user, member) ||
          doesValueMatchStaffMember(a?.author, member)
      ) ||
      logs.some((l: any) => doesValueMatchStaffMember(l?.performedBy, member)) ||
      tasks.some((t: any) => doesValueMatchStaffMember(t?.assignedBy, member)) ||
      essays.some(
        (es: any) =>
          doesValueMatchStaffMember(es?.counselor, member) ||
          (Array.isArray(es?.versions) && es.versions.some((v: any) => doesValueMatchStaffMember(v?.author, member)))
      )
    );
  };

  const openAssignModal = (member: StaffMember) => {
    setAssignTargetId(member.id);
    const assigned = students
      .filter((s) => isStudentDirectlyAssignedToStaff(s, member, batches))
      .map((s) => s.id);
    setAssignedStudentIds(assigned);
    setAssignSearchQuery('');
    setAssignFilterMode('all');
    setIsAssignModalOpen(true);
  };

  const toggleStudentAssignment = (studentId: string) => {
    if (assignedStudentIds.includes(studentId)) {
      setAssignedStudentIds(prev => prev.filter(id => id !== studentId));
    } else {
      setAssignedStudentIds(prev => [...prev, studentId]);
    }
  };

  const saveAssignments = () => {
    if (!assignTargetId) return;
    const member = staff.find(s => s.id === assignTargetId);
    if (!member) return;

    const roleUpper = (member.role || '').toUpperCase().replace(/[\s-]+/g, '_');
    const cleanMemberName = (member.name || '').trim();
    const cleanMemberEmail = (member.email || '').trim().toLowerCase();

    const updatedStudents = students.map(s => {
      if (assignedStudentIds.includes(s.id)) {
        if (roleUpper === 'RESEARCH_GUIDE' || roleUpper === 'RESEARCH_MENTOR' || roleUpper === 'RESEARCH_FACULTY') {
          return { ...s, researchMentor: cleanMemberName };
        } else if (roleUpper === 'SAT_MATH_FACULTY') {
          return { ...s, satMathMentor: cleanMemberName };
        } else if (roleUpper === 'SAT_VERBAL_FACULTY') {
          return { ...s, satVerbalMentor: cleanMemberName };
        } else {
          return {
            ...s,
            counselor: cleanMemberName,
            counselorId: member.id,
            counselorEmail: cleanMemberEmail,
            counsellor: cleanMemberName,
            mentor: cleanMemberName,
          };
        }
      } else {
        const updated = { ...s } as any;
        if (
          doesValueMatchStaffMember(updated.counselor, member) ||
          doesValueMatchStaffMember(updated.counselorId, member) ||
          doesValueMatchStaffMember(updated.counselorEmail, member) ||
          doesValueMatchStaffMember(updated.counsellor, member)
        ) {
          updated.counselor = '';
          delete updated.counselorId;
          delete updated.counselorEmail;
          delete updated.counsellor;
        }
        if (doesValueMatchStaffMember(updated.researchMentor, member)) updated.researchMentor = '';
        if (doesValueMatchStaffMember(updated.satMathMentor, member)) updated.satMathMentor = '';
        if (doesValueMatchStaffMember(updated.satVerbalMentor, member)) updated.satVerbalMentor = '';
        if (doesValueMatchStaffMember(updated.mentor, member)) updated.mentor = '';
        return updated;
      }
    });
    setStudents(updatedStudents);

    const updatedStaff = staff.map(s =>
      s.id === assignTargetId
        ? {
            ...s,
            students: canStaffAccessAllStudents(s, permissionsMatrix)
              ? 'All'
              : `${assignedStudentIds.length} Student${assignedStudentIds.length !== 1 ? 's' : ''}`,
          }
        : s
    );
    setStaff(updatedStaff);

    void resyncPortalAccess({
      staffList: updatedStaff,
      studentsList: updatedStudents,
      forceStaffDir: false,
    });

    addAuditLog(`Updated student assignments for ${member.name} (${assignedStudentIds.length} assigned)`);
    setIsAssignModalOpen(false);
  };

  const toggleStaffStatus = (id: string) => {
    setStaff(staff.map(s => {
      if (s.id === id) {
        const newStatus = s.status === 'Active' ? 'Suspended' : 'Active';
        addAuditLog(`${newStatus === 'Suspended' ? 'Suspended' : 'Reactivated'} user ${s.name}`);
        return { ...s, status: newStatus };
      }
      return s;
    }));
  };

  const deleteStaff = (id: string) => {
    const member = staff.find(s => s.id === id);
    if (member && (member.email || '').trim().toLowerCase() !== 'uppseekers@gmail.com') {
      setStaff(staff.filter(s => s.id !== id));
      addAuditLog(`Deleted user ${member.name}`);
    }
  };

  const handleTogglePermission = (categoryId: string, itemId: string) => {
    // Strictly prevent enabling Admin Settings & System Controls for non-admin roles
    if (categoryId === 'admin' && selectedRoleForPerms !== 'SYSTEM_ADMIN') {
      return;
    }
    if (categoryId === 'tab_visibility' && itemId === 'tab_settings') {
      // Keep Admin Settings strictly tied to SYSTEM_ADMIN (always visible for SYSTEM_ADMIN, hidden for others)
      return;
    }
    const currentRolePerms = JSON.parse(JSON.stringify(permissionsMatrix[selectedRoleForPerms])) as PermissionCategory[];
    
    const category = currentRolePerms.find(c => c.id === categoryId);
    if (category) {
      const item = category.items.find(i => i.id === itemId);
      if (item) {
        item.enabled = !item.enabled;
        if (categoryId === 'launchpad') {
          if (!item.enabled) {
            item.scope = 'None';
          } else if (item.id === 'launchpad_edit_curriculum_access') {
            if (!item.scope || item.scope === 'None') item.scope = 'Enabled';
          } else if (!item.scope || item.scope === 'None') {
            item.scope = 'Assigned Scope';
          }
        }
        // When toggling a 1-to-1 tab visibility button ON, ensure the underlying entry permission is enabled so the tab works immediately
        if (categoryId === 'tab_visibility' && item.enabled) {
          const ensureItemEnabled = (targetCatId: string, targetItemId: string, defaultScope?: Scope) => {
            const targetCat = currentRolePerms.find(c => c.id === targetCatId);
            const targetItem = targetCat?.items.find(i => i.id === targetItemId);
            if (targetItem && !targetItem.enabled) {
              targetItem.enabled = true;
              if (defaultScope && (!targetItem.scope || targetItem.scope === 'None')) {
                targetItem.scope = defaultScope;
              }
            }
          };
          if (itemId === 'tab_batches') ensureItemEnabled('batch', 'view_past');
          if (itemId === 'tab_scheduler') ensureItemEnabled('schedule', 'create_class', 'Assigned Scope');
          if (itemId === 'tab_vault') ensureItemEnabled('vault', 'view_vault', 'Assigned Scope');
          if (itemId === 'tab_evaluator') ensureItemEnabled('tasks', 'assign_tasks', 'Assigned Scope');
          if (itemId === 'tab_users') ensureItemEnabled('profile', 'view_roster', 'Assigned Scope');
          if (itemId === 'tab_reports') ensureItemEnabled('reports', 'view_meeting_reports', 'Assigned Scope');
          if (itemId === 'tab_universities') ensureItemEnabled('shortlist', 'add_uni', 'Assigned Scope');
          if (itemId === 'tab_launchpad') {
            const lpCat = currentRolePerms.find(c => c.id === 'launchpad');
            const lpTab = lpCat?.items.find(i => i.id === 'launchpad_student_tab_access');
            const lpEdit = lpCat?.items.find(i => i.id === 'launchpad_edit_curriculum_access');
            if (lpTab && !lpTab.enabled && (!lpEdit || !lpEdit.enabled)) {
              lpTab.enabled = true;
              if (!lpTab.scope || lpTab.scope === 'None') lpTab.scope = 'Assigned Scope';
            }
          }
        }
      }
    }
    setPermissionsMatrix({ ...permissionsMatrix, [selectedRoleForPerms]: currentRolePerms });
    setHasUnsavedPerms(true);
  };

  const handleChangeScope = (categoryId: string, itemId: string, newScope: Scope) => {
    if (categoryId === 'admin' && selectedRoleForPerms !== 'SYSTEM_ADMIN') {
      return;
    }
    const currentRolePerms = JSON.parse(JSON.stringify(permissionsMatrix[selectedRoleForPerms])) as PermissionCategory[];
    
    const category = currentRolePerms.find(c => c.id === categoryId);
    if (category) {
      const item = category.items.find(i => i.id === itemId);
      if (item) {
        item.scope = newScope;
        if (categoryId === 'launchpad') {
          item.enabled = newScope !== 'None';
        }
      }
    }
    setPermissionsMatrix({ ...permissionsMatrix, [selectedRoleForPerms]: currentRolePerms });
    setHasUnsavedPerms(true);
  };

  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  const savePermissions = () => {
    // 1. Sanitize matrix: enforce that Admin Settings category remains strictly restricted to SYSTEM_ADMIN
    const sanitizedMatrix = { ...permissionsMatrix };
    for (const [roleName, catList] of Object.entries(sanitizedMatrix)) {
      if (roleName !== 'SYSTEM_ADMIN') {
        const adminCat = catList.find(c => c.id === 'admin');
        if (adminCat) {
          adminCat.items.forEach(item => {
            item.enabled = false;
            if (item.scope) item.scope = null;
          });
        }
        const tabVisCat = catList.find(c => c.id === 'tab_visibility');
        const settingsTab = tabVisCat?.items.find(i => i.id === 'tab_settings');
        if (settingsTab) settingsTab.enabled = false;
      } else {
        const tabVisCat = catList.find(c => c.id === 'tab_visibility');
        const settingsTab = tabVisCat?.items.find(i => i.id === 'tab_settings');
        if (settingsTab) settingsTab.enabled = true;
      }
    }

    setPermissionsMatrix(sanitizedMatrix);

    // 2. Check if selected role has global scope
    const roleCategories = sanitizedMatrix[selectedRoleForPerms] || [];
    const hasGlobalScope = roleCategories.some(cat => 
      cat.items.some(item => item.enabled && item.scope && item.scope.toLowerCase().includes('global'))
    );

    const isManagerRole = selectedRoleForPerms === 'CATEGORY_MANAGER' || 
                          selectedRoleForPerms.includes('CATEGORY') ||
                          selectedRoleForPerms === 'OPERATIONS_LEAD' ||
                          selectedRoleForPerms === 'SYSTEM_ADMIN';

    if (hasGlobalScope || isManagerRole) {
      // Sync all staff members of this role to have students: 'All'
      const updatedStaff = staff.map(s => {
        const sRole = (s.role || '').toUpperCase().replace(/[\s-]+/g, '_');
        const targetRole = selectedRoleForPerms.toUpperCase().replace(/[\s-]+/g, '_');
        if (sRole === targetRole) {
          return { ...s, students: 'All' };
        }
        return s;
      });
      setStaff(updatedStaff);

      const curRole = (currentUser?.role || '').toUpperCase().replace(/[\s-]+/g, '_');
      const targetRole = selectedRoleForPerms.toUpperCase().replace(/[\s-]+/g, '_');
      if (currentUser && curRole === targetRole) {
        setCurrentUser({ ...currentUser, students: 'All' });
      }
    }

    addAuditLog(`Updated & saved permissions for ${selectedRoleForPerms} role (Global Scope: ${hasGlobalScope || isManagerRole ? 'Active' : 'Custom'})`);
    setHasUnsavedPerms(false);
    setShowSaveSuccess(true);
    setTimeout(() => {
      setShowSaveSuccess(false);
    }, 3000);
  };

  const filteredStaff = staff.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.email.toLowerCase().includes(searchQuery.toLowerCase()) || s.role.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'All' || s.role === roleFilter;
    const matchesStatus = statusFilter === 'All' || s.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });
  
  const currentCategoryData = permissionsMatrix[selectedRoleForPerms] || [];

  if (!isAdmin) {
    return (
      <div className="max-w-5xl mx-auto my-8 space-y-6 animate-in fade-in duration-300">
        {currentUser && <ZohoSetupDiagnosticsPanel currentUser={currentUser} employeeOnlyMode />}

        <div className="p-8 bg-white border border-rose-200 rounded-2xl shadow-sm text-center">
          <div className="w-14 h-14 bg-rose-50 border border-rose-100 rounded-full flex items-center justify-center mx-auto mb-4 text-rose-600 shadow-inner">
            <Shield className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-2">System Configuration: Administrator Only</h2>
          <p className="text-sm text-slate-600 mb-4 leading-relaxed max-w-xl mx-auto">
            You can connect and test your personal Zoho Meeting account above. Global system configuration, staff onboarding, and permission matrices are restricted to System Administrators.
          </p>
          <div className="inline-block bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-xs text-slate-600 mb-6">
            Logged in as: <strong>{currentUser?.name || 'Staff Member'}</strong> • Role: <span className="font-semibold text-rose-600">{currentUser?.role}</span>
          </div>
          <div>
            <Button onClick={() => navigate('/team/scheduler')} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm font-semibold">
              Go to Class Scheduler
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-7xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
          <Shield className="w-8 h-8 text-indigo-600" />
          Admin Settings Control Center
        </h1>
        <p className="text-sm text-slate-500 mt-1 flex items-center gap-2">
          Access Level: {currentUser?.role || 'SYSTEM_ADMIN'}
          {currentUser && (
            <select value={currentUser.id} onChange={e => setCurrentUser(staff.find(s => s.id === e.target.value) || currentUser)} className="ml-4 text-xs border rounded p-1">
              {staff.map(s => <option key={s.id} value={s.id}>Test as: {s.name} ({s.role})</option>)}
            </select>
          )}
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-2xl p-3 space-y-4 lg:sticky lg:top-4 shadow-sm">
          {(
            [
              {
                group: 'People & Access',
                tabs: [
                  { id: 'staff' as const, label: 'Staff Onboarding', icon: Users },
                  { id: 'permissions' as const, label: 'Access & Permissions', icon: Shield, dirty: hasUnsavedPerms },
                  { id: 'student_visibility' as const, label: 'Student Tab Visibility', icon: Eye, dirty: hasUnsavedStudentVis },
                ],
              },
              {
                group: 'Organization & Calendar',
                tabs: [
                  { id: 'branding' as const, label: 'Branding (Logo & Favicon)', icon: Palette },
                  { id: 'calendar' as const, label: 'Intakes & Holidays', icon: CalendarDays },
                  { id: 'counselling_rules' as const, label: 'Counselling Rules', icon: SlidersHorizontal },
                ],
              },
              {
                group: 'LMS & Operations',
                tabs: [
                  { id: 'modules_terms' as const, label: 'Terminology & Modules', icon: SlidersHorizontal },
                  { id: 'taxonomies' as const, label: 'Master Taxonomies', icon: FolderTree },
                  { id: 'communications' as const, label: 'Communication & Alerts', icon: Bell },
                  { id: 'billing' as const, label: 'Packages & Quotas', icon: CreditCard },
                ],
              },
              {
                group: 'System & Security',
                tabs: [
                  { id: 'developer' as const, label: 'System & API Controls', icon: Code },
                  { id: 'audit' as const, label: 'Security Audit Logs', icon: Activity },
                ],
              },
            ]
          ).map((section) => (
            <div key={section.group} className="space-y-1">
              <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {section.group}
              </p>
              {section.tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "w-full px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between gap-2 text-left",
                    activeTab === tab.id
                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-xs"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent"
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0 truncate">
                    <tab.icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {tab.dirty && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" title="Unsaved changes" />
                  )}
                </button>
              ))}
            </div>
          ))}
        </aside>

        <div className="flex-1 min-w-0 w-full space-y-6">
          {(hasUnsavedPerms || hasUnsavedStudentVis || configSavedMsg || configSaving) && (
            <div className="px-4 py-2.5 rounded-xl border bg-white border-slate-200 flex items-center justify-between gap-3 text-xs shadow-xs">
              <span className="font-medium text-slate-600">
                {configSaving
                  ? 'Saving platform configuration to Firestore...'
                  : configSavedMsg
                  ? 'All platform configuration changes saved to Firestore.'
                  : hasUnsavedPerms || hasUnsavedStudentVis
                  ? 'You have unsaved changes in Access & Permissions or Student Tab Visibility.'
                  : ''}
              </span>
              {configSavedMsg && (
                <span className="text-emerald-600 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {configSavedMsg}
                </span>
              )}
            </div>
          )}

      {activeTab === 'branding' && (
        <PortalBrandingSettingsCard onSaved={(msg) => addAuditLog(msg)} />
      )}

      {activeTab === 'staff' && (
        <Card className="border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 bg-white border-b border-slate-100 flex flex-col gap-4">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div className="flex-1 w-full flex flex-wrap items-center gap-3">
                <div className="relative max-w-sm w-full">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search Name, Email, or Role..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow"
                  />
                </div>
                <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="All">Role: All Roles</option>
                  {roles.filter(r => r !== 'STUDENT_ACCESS').map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="All">Status: All</option>
                  <option value="Active">Status: Active</option>
                  <option value="Suspended">Status: Suspended</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSyncPortalAccess}
                  disabled={isSyncingAccess}
                  className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className={cn("w-4 h-4 mr-2", isSyncingAccess && "animate-spin")} />
                  {isSyncingAccess ? 'Syncing Access...' : 'Sync Staff & Student Access'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRestoreLegacyPasswordsAndData}
                  disabled={isRestoringLegacy}
                  className="bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100"
                >
                  <KeyRound className="w-4 h-4 mr-2" />
                  {isRestoringLegacy ? 'Restoring Legacy Accounts...' : 'Restore Old Passwords & Records'}
                </Button>
                <Button onClick={openAddModal} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm">
                  <Plus className="w-4 h-4 mr-2" /> Add Team Member
                </Button>
              </div>
            </div>
            {recoveryFeedback && (
              <div
                className={cn(
                  "rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 border",
                  recoveryFeedback.type === 'success'
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-900"
                )}
              >
                <span>{recoveryFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setRecoveryFeedback(null)}
                  className="text-current opacity-70 hover:opacity-100 font-bold"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-4">Name & Email</th>
                  <th className="px-6 py-4">Role</th>
                  {isAdmin && <th className="px-6 py-4">Auth</th>}
                  <th className="px-6 py-4">Assigned Students</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredStaff.map(member => (
                  <tr key={member.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{member.name}</div>
                      <div className="text-xs text-slate-500">{member.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-semibold border border-indigo-100">
                        {member.role.replace(/_/g, ' ')}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="px-6 py-4 text-xs text-slate-500">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                          Firebase Auth
                        </span>
                      </td>
                    )}
                    <td className="px-6 py-4 text-slate-600 font-medium">
                      {(() => {
                        const directCount = getDirectAssignedStudentsForStaff(students, member, batches).length;
                        const isGlobalMember = canStaffAccessAllStudents(member, permissionsMatrix);
                        if (isGlobalMember) {
                          return (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-md text-xs font-bold border border-emerald-200">
                                <Shield className="w-3 h-3 text-emerald-600" /> Global Scope ({students.length} Students)
                              </span>
                              {directCount > 0 && (
                                <span className="text-[11px] text-slate-500 font-semibold">
                                  ({directCount} direct)
                                </span>
                              )}
                            </div>
                          );
                        }
                        return (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-700 font-semibold">
                              {directCount} Student{directCount !== 1 ? 's' : ''}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openAssignModal(member)}
                              className="text-xs text-indigo-600 hover:text-indigo-700 underline p-0 h-auto font-semibold"
                            >
                              Assign
                            </Button>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn("flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider", member.status === 'Active' ? 'text-emerald-600' : 'text-slate-400')}>
                        <span className={cn("w-2 h-2 rounded-full", member.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400')}></span> {member.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {isAdmin && (
                        <Button 
                          onClick={() => setUserForPasswordChange({
                            id: member.id,
                            name: member.name,
                            email: member.email,
                            role: member.role,
                            type: 'staff',
                          })} 
                          variant="ghost" 
                          size="sm" 
                          className="text-slate-500 hover:text-amber-600"
                          title="Change Password (Admin Only)"
                        >
                          <KeyRound className="w-4 h-4" />
                        </Button>
                      )}
                      <Button onClick={() => openEditModal(member)} variant="ghost" size="sm" className="text-slate-500 hover:text-indigo-600">
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button onClick={() => toggleStaffStatus(member.id)} variant="ghost" size="sm" className="text-slate-500 hover:text-amber-600" title={member.status === 'Active' ? 'Suspend' : 'Reactivate'}>
                        {member.status === 'Active' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </Button>
                      <Button onClick={() => deleteStaff(member.id)} variant="ghost" size="sm" className="text-slate-500 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {filteredStaff.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      No staff members found matching criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'permissions' && (
        <Card className="border-slate-200 shadow-sm overflow-hidden">
           <div className="p-6 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row justify-between md:items-center gap-4">
             <div>
               <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Shield className="w-4 h-4 text-indigo-600" />
                  Access & Permissions Settings
               </h3>
             </div>
             <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto flex-wrap justify-end">
               <div className="flex items-center gap-2 w-full sm:w-auto">
                 <span className="text-sm font-semibold text-slate-600 whitespace-nowrap">Role:</span>
                 <select 
                   value={selectedRoleForPerms}
                   onChange={e => { setSelectedRoleForPerms(e.target.value); setRoleActionError(''); }}
                   className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm w-full sm:w-auto text-slate-900"
                 >
                   {roles.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                 </select>
               </div>
               <div className="flex items-center gap-2">
                 <Button
                   type="button"
                   variant="outline"
                   size="sm"
                   onClick={() => {
                     setNewRoleNameInput('');
                     setNewRoleCloneFrom('COUNSELOR');
                     setRoleActionError('');
                     setIsNewRoleModalOpen(true);
                   }}
                   className="bg-white text-xs font-semibold border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                 >
                   <Plus className="w-3.5 h-3.5 mr-1" /> New Role
                 </Button>
                 {selectedRoleForPerms !== 'SYSTEM_ADMIN' && selectedRoleForPerms !== 'STUDENT_ACCESS' && (
                   <>
                     <Button
                       type="button"
                       variant="outline"
                       size="sm"
                       onClick={() => {
                         setRenameRoleInput(selectedRoleForPerms.replace(/_/g, ' '));
                         setRoleActionError('');
                         setIsRenameRoleOpen(true);
                       }}
                       className="bg-white text-xs font-semibold"
                       title="Rename Role"
                     >
                       <Edit className="w-3.5 h-3.5" />
                     </Button>
                     <Button
                       type="button"
                       variant="outline"
                       size="sm"
                       onClick={() => {
                         const assignedCount = staff.filter((s) => s.role === selectedRoleForPerms).length;
                         if (assignedCount > 0) {
                           setRoleActionError(`Cannot delete ${selectedRoleForPerms}: ${assignedCount} staff member(s) still have this role. Reassign them first.`);
                           return;
                         }
                         if (deleteCustomRole(selectedRoleForPerms)) {
                           setSelectedRoleForPerms('COUNSELOR');
                           setRoleActionError('');
                         }
                       }}
                       className="bg-white text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50"
                       title="Delete Role"
                     >
                       <Trash2 className="w-3.5 h-3.5" />
                     </Button>
                   </>
                 )}
               </div>
               <div className="flex items-center gap-3">
                 {showSaveSuccess && (
                   <span className="text-sm font-bold text-emerald-600 flex items-center animate-in fade-in zoom-in duration-300">
                     <CheckCircle2 className="w-4 h-4 mr-1" /> Settings Saved!
                   </span>
                 )}
                 <Button onClick={savePermissions} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm whitespace-nowrap w-full sm:w-auto">
                   <Save className="w-4 h-4 mr-2" /> Save & Apply Permissions
                 </Button>
               </div>
             </div>
           </div>
           {roleActionError && (
             <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center justify-between">
               <span>{roleActionError}</span>
               <button type="button" onClick={() => setRoleActionError('')} className="underline ml-4">Dismiss</button>
             </div>
           )}

           <div className="p-0 bg-white">
             {/* One-to-One Sidebar Tab Visibility Controls */}
             {(() => {
               const tabVisCategory = currentCategoryData.find(c => c.id === 'tab_visibility');
               const tabIconMap: Record<string, React.ElementType> = {
                 tab_dashboard: LayoutDashboard,
                 tab_launchpad: Compass,
                 tab_batches: BookOpen,
                 tab_scheduler: CalendarDays,
                 tab_capacity_scheduler: SlidersHorizontal,
                 tab_vault: FolderLock,
                 tab_evaluator: CheckSquare,
                 tab_users: Users,
                 tab_reports: FileSpreadsheet,
                 tab_analytics: BarChart3,
                 tab_universities: GraduationCap,
                 tab_settings: Shield,
               };
               const tabLabelMap: Record<string, string> = {
                 tab_dashboard: 'Dashboard',
                 tab_launchpad: 'Launchpad',
                 tab_batches: 'Batches & Cohorts',
                 tab_scheduler: 'Class Scheduler',
                 tab_capacity_scheduler: 'Capacity Scheduler',
                 tab_vault: 'Document Center',
                 tab_evaluator: 'Assignment Evaluator',
                 tab_users: 'Student Database',
                 tab_reports: 'Reports',
                 tab_analytics: 'Analytics & Reports',
                 tab_universities: 'Universities',
                 tab_settings: 'Admin Settings',
               };
               const items = tabVisCategory?.items || [];
               const visibleCount = items.filter(i => i.enabled).length;
               return (
                 <div className="border-b border-slate-200 bg-indigo-50/30">
                   <div className="px-6 py-3.5 bg-indigo-50/70 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-2">
                     <div>
                       <h4 className="text-xs font-bold text-indigo-950 tracking-wider uppercase flex items-center gap-2">
                         <Eye className="w-4 h-4 text-indigo-600" />
                         Sidebar Tab Visibility Controls (1-to-1 Tab Buttons)
                       </h4>
                       <p className="text-xs text-slate-600 mt-0.5">
                         Click any tab button below to show or hide that sidebar tab for <span className="font-semibold text-indigo-700">{selectedRoleForPerms.replace(/_/g, ' ')}</span>.
                       </p>
                     </div>
                     <span className="text-xs font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs">
                       {visibleCount} / {items.length} Tabs Visible
                     </span>
                   </div>
                   <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                     {items.map((tabItem) => {
                       const TabIcon = tabIconMap[tabItem.id] || Shield;
                       const tabTitle = tabLabelMap[tabItem.id] || tabItem.name;
                       const isLockedSettings = tabItem.id === 'tab_settings';
                       return (
                         <button
                           key={tabItem.id}
                           type="button"
                           disabled={isLockedSettings}
                           onClick={() => handleTogglePermission('tab_visibility', tabItem.id)}
                           className={cn(
                             "flex items-center justify-between gap-2.5 p-3 rounded-xl border text-left transition-all",
                             isLockedSettings && selectedRoleForPerms !== 'SYSTEM_ADMIN'
                               ? "bg-rose-50/70 border-rose-200 text-rose-800 cursor-not-allowed opacity-85"
                               : isLockedSettings && selectedRoleForPerms === 'SYSTEM_ADMIN'
                               ? "bg-indigo-600 border-indigo-600 text-white cursor-default shadow-xs"
                               : tabItem.enabled
                               ? "bg-white border-indigo-300 text-slate-900 shadow-xs hover:border-indigo-500 hover:bg-indigo-50/40 cursor-pointer ring-1 ring-indigo-500/15"
                               : "bg-slate-100/80 border-slate-200 text-slate-500 hover:bg-slate-200/60 hover:text-slate-700 cursor-pointer"
                           )}
                         >
                           <div className="flex items-center gap-2.5 min-w-0">
                             <div className={cn(
                               "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                               isLockedSettings && selectedRoleForPerms === 'SYSTEM_ADMIN'
                                 ? "bg-white/20 text-white"
                                 : isLockedSettings
                                 ? "bg-rose-100 text-rose-600"
                                 : tabItem.enabled
                                 ? "bg-indigo-100 text-indigo-700"
                                 : "bg-slate-200 text-slate-400"
                             )}>
                               <TabIcon className="w-4 h-4" />
                             </div>
                             <div className="min-w-0">
                               <p className="text-xs font-bold truncate">{tabTitle}</p>
                               <p className={cn(
                                 "text-[10px] font-semibold",
                                 isLockedSettings && selectedRoleForPerms === 'SYSTEM_ADMIN'
                                   ? "text-indigo-100"
                                   : isLockedSettings
                                   ? "text-rose-600"
                                   : tabItem.enabled
                                   ? "text-emerald-600"
                                   : "text-slate-400"
                               )}>
                                 {isLockedSettings && selectedRoleForPerms !== 'SYSTEM_ADMIN'
                                   ? 'Admin Only'
                                   : isLockedSettings
                                   ? 'Always Visible'
                                   : tabItem.enabled
                                   ? 'Visible'
                                   : 'Hidden'}
                               </p>
                             </div>
                           </div>
                           <div className="shrink-0">
                             {isLockedSettings ? (
                               <Lock className={cn(
                                 "w-4 h-4",
                                 selectedRoleForPerms === 'SYSTEM_ADMIN' ? "text-white/90" : "text-rose-500"
                               )} />
                             ) : tabItem.enabled ? (
                               <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                 <Eye className="w-3 h-3" /> ON
                               </span>
                             ) : (
                               <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-600 text-[10px] font-bold">
                                 <EyeOff className="w-3 h-3" /> OFF
                               </span>
                             )}
                           </div>
                         </button>
                       );
                     })}
                   </div>
                 </div>
               );
             })()}

             {currentCategoryData.filter(category => category.id !== 'tab_visibility').map((category, index) => {
               const categoryToTabMap: Record<string, { tabId: string; label: string }> = {
                 dashboard: { tabId: 'tab_dashboard', label: 'Dashboard Tab' },
                 profile: { tabId: 'tab_users', label: 'Student Database Tab' },
                 schedule: { tabId: 'tab_scheduler', label: 'Class Scheduler Tab' },
                 capacity_scheduler: { tabId: 'tab_capacity_scheduler', label: 'Capacity Scheduler Tab' },
                 batch: { tabId: 'tab_batches', label: 'Batches & Cohorts Tab' },
                 shortlist: { tabId: 'tab_universities', label: 'Universities Tab' },
                 vault: { tabId: 'tab_vault', label: 'Document Center Tab' },
                 tasks: { tabId: 'tab_evaluator', label: 'Assignment Evaluator Tab' },
                 reports: { tabId: 'tab_reports', label: 'Reports Tab' },
                 analytics: { tabId: 'tab_analytics', label: 'Analytics Only Tab' },
                 launchpad: { tabId: 'tab_launchpad', label: 'Launchpad Tab' },
                 admin: { tabId: 'tab_settings', label: 'Admin Settings Tab' },
               };
               const mappedTab = categoryToTabMap[category.id];
               const tabVisCat = currentCategoryData.find(c => c.id === 'tab_visibility');
               const mappedTabItem = mappedTab ? tabVisCat?.items.find(i => i.id === mappedTab.tabId) : undefined;

               return (
                <div key={category.id} className={cn("border-b border-slate-100 last:border-0", index % 2 === 0 ? "bg-white" : "bg-slate-50/50")}>
                  <div className="px-6 py-3 bg-slate-100/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-800 tracking-wider">{category.title}</h4>
                    <div className="flex flex-wrap items-center gap-2">
                      {category.id === 'admin' && selectedRoleForPerms !== 'SYSTEM_ADMIN' && (
                        <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1 shadow-2xs">
                          <Lock className="w-3 h-3 text-rose-600" /> Locked to System Admin Only
                        </span>
                      )}
                      {category.id === 'reports' && (
                        <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1 shadow-2xs">
                          Reports & Audit Engine
                        </span>
                      )}
                      {category.id === 'shortlist' && (
                        <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200 flex items-center gap-1 shadow-2xs">
                          Global Directory & Shortlisting
                        </span>
                      )}
                      {category.id === 'launchpad' && (
                        <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1 shadow-2xs">
                          Unified Launchpad Controls
                        </span>
                      )}
                      {mappedTab && mappedTabItem && category.id !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleTogglePermission('tab_visibility', mappedTab.tabId)}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer shadow-2xs",
                            mappedTabItem.enabled
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-200/80 text-slate-600 border-slate-300 hover:bg-slate-300/70"
                          )}
                        >
                          {mappedTabItem.enabled ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              {mappedTab.label}: Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              {mappedTab.label}: Hidden
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {category.items.map((item) => (
                      <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 gap-4 hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-medium text-slate-700">• {item.name}</span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-6 shrink-0">
                          {/* Toggle Switch */}
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-bold uppercase text-slate-400 w-12 text-right">Toggle:</span>
                            {category.id === 'admin' && selectedRoleForPerms !== 'SYSTEM_ADMIN' ? (
                              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 text-rose-700 rounded-md text-xs font-semibold border border-rose-200 shadow-2xs">
                                <Lock className="w-3.5 h-3.5 text-rose-600" /> Admin Only
                              </div>
                            ) : (
                              <>
                                <button 
                                  onClick={() => handleTogglePermission(category.id, item.id)}
                                  className={cn(
                                    "w-11 h-6 rounded-full relative transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500", 
                                    item.enabled ? "bg-indigo-600" : "bg-slate-300"
                                  )}
                                >
                                  <span className={cn(
                                    "absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 shadow-sm", 
                                    item.enabled ? "translate-x-5" : ""
                                  )}></span>
                                </button>
                                <span className={cn("text-xs font-bold w-6", item.enabled ? "text-indigo-700" : "text-slate-500")}>
                                  {item.enabled ? 'ON' : 'OFF'}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Scope Selector */}
                          <div className="flex items-center gap-3 w-[220px]">
                            {item.scope !== null && item.scope !== undefined ? (
                              <>
                                <span className="text-xs font-bold uppercase text-slate-400 w-12 text-right">Scope:</span>
                                <select 
                                  value={item.scope || (category.id === 'launchpad' ? 'None' : '')}
                                  onChange={(e) => handleChangeScope(category.id, item.id, e.target.value as Scope)}
                                  disabled={!item.enabled && category.id !== 'launchpad'}
                                  className={cn(
                                    "border rounded-lg px-2 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 flex-1",
                                    (!item.enabled && category.id !== 'launchpad') ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed" : "bg-white border-slate-300 text-slate-700 shadow-sm cursor-pointer"
                                  )}
                                >
                                  {category.id === 'launchpad' && item.id === 'launchpad_edit_curriculum_access' ? (
                                    <>
                                      <option value="Enabled">Enabled</option>
                                      <option value="Read-Only Scope">Read-Only Scope</option>
                                      <option value="None">None</option>
                                    </>
                                  ) : category.id === 'launchpad' ? (
                                    <>
                                      <option value="Global Scope">Global Scope</option>
                                      <option value="Assigned Scope">Assigned Scope</option>
                                      <option value="Read-Only Scope">Read-Only Scope</option>
                                      <option value="None">None</option>
                                    </>
                                  ) : (
                                    <>
                                      <option value="Global Scope">Global Scope</option>
                                      <option value="Assigned Scope">Assigned Scope</option>
                                      <option value="Read-Only Scope">Read-Only Scope</option>
                                    </>
                                  )}
                                </select>
                              </>
                            ) : (
                              <div className="w-full"></div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
               );
             })}
           </div>
           <div className="p-6 bg-slate-50 border-t border-slate-200 flex justify-end items-center gap-3">
             {showSaveSuccess && (
               <span className="text-sm font-bold text-emerald-600 flex items-center animate-in fade-in zoom-in duration-300">
                 <CheckCircle2 className="w-4 h-4 mr-1" /> Settings Saved!
               </span>
             )}
             <Button onClick={savePermissions} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm">
               <Save className="w-4 h-4 mr-2" /> Save & Apply Permissions
             </Button>
           </div>
        </Card>
      )}

      {activeTab === 'student_visibility' && (
        <Card className="border-slate-200 shadow-sm overflow-hidden">
          <CardHeader className="bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">Student Portal Tab Visibility</CardTitle>
              <p className="text-xs text-slate-500 mt-1">
                Control which tabs are visible to students: <span className="font-semibold">General Visibility</span> (all students), <span className="font-semibold">Specific Visibility</span> (selected students only), or <span className="font-semibold">No Visibility</span> (hidden for all).
              </p>
            </div>
            <div className="flex items-center gap-3">
              {studentVisSaved && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Saved!
                </span>
              )}
              <Button
                onClick={handleSaveStudentVisibility}
                disabled={studentVisSaving}
                className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
              >
                <Save className="w-4 h-4 mr-2" /> {studentVisSaving ? 'Saving...' : 'Save Student Visibility'}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-200">
            {STUDENT_PORTAL_TABS.map((tab) => {
              const rule = draftStudentVisibility[tab.id] || { mode: 'general' as const, studentIds: [] };
              const assignedStudents = students.filter((s) => rule.studentIds.includes(s.id));
              return (
                <div key={tab.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{tab.name}</span>
                      <span className={cn(
                        "text-[11px] font-semibold px-2 py-0.5 rounded-full",
                        rule.mode === 'general' && "bg-emerald-50 text-emerald-700 border border-emerald-200",
                        rule.mode === 'specific' && "bg-indigo-50 text-indigo-700 border border-indigo-200",
                        rule.mode === 'none' && "bg-rose-50 text-rose-700 border border-rose-200"
                      )}>
                        {rule.mode === 'general' ? 'General Visibility' : rule.mode === 'specific' ? `Specific (${rule.studentIds.length} students)` : 'No Visibility'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{tab.description}</p>

                    {rule.mode === 'specific' && (
                      <div className="pt-2 flex flex-wrap items-center gap-1.5">
                        {assignedStudents.length === 0 ? (
                          <span className="text-xs text-amber-600 font-medium">No students selected yet — tab will be hidden until you add students.</span>
                        ) : (
                          assignedStudents.map((stu) => (
                            <span key={stu.id} className="inline-flex items-center gap-1 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md font-medium">
                              {stu.name}
                              <button
                                type="button"
                                onClick={() => handleToggleStudentForTab(tab.id, stu.id)}
                                className="text-indigo-400 hover:text-indigo-700 font-bold ml-1"
                                title="Remove student"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setStudentVisPickerTabId(tab.id);
                            setStudentVisSearch('');
                          }}
                          className="h-7 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" /> Add / Manage Students
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(
                      [
                        { mode: 'general' as const, label: 'General Visibility', icon: Unlock },
                        { mode: 'specific' as const, label: 'Specific Visibility', icon: Users },
                        { mode: 'none' as const, label: 'No Visibility', icon: EyeOff },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => handleSetStudentTabMode(tab.id, opt.mode)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5",
                          rule.mode === opt.mode
                            ? opt.mode === 'general'
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : opt.mode === 'specific'
                              ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                              : "bg-rose-600 text-white border-rose-600 shadow-sm"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        )}
                      >
                        <opt.icon className="w-3.5 h-3.5" />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {studentVisPickerTabId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Select Students for {STUDENT_PORTAL_TABS.find((t) => t.id === studentVisPickerTabId)?.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only selected students will see this tab in their Student Portal.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setStudentVisPickerTabId(null)}>
                Done
              </Button>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentVisSearch}
                  onChange={(e) => setStudentVisSearch(e.target.value)}
                  placeholder="Search students by name or email..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="overflow-y-auto p-3 space-y-1.5 flex-1">
              {students
                .filter((s) => {
                  const q = studentVisSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (s.name || '').toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q);
                })
                .map((stu) => {
                  const selected = (draftStudentVisibility[studentVisPickerTabId]?.studentIds || []).includes(stu.id);
                  return (
                    <label
                      key={stu.id}
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors",
                        selected ? "bg-indigo-50/70 border-indigo-200" : "bg-white border-slate-200 hover:bg-slate-50"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{stu.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{stu.email}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => handleToggleStudentForTab(studentVisPickerTabId, stu.id)}
                        className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                      />
                    </label>
                  );
                })}
              {students.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">No students found.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'modules_terms' && (
        <div className="space-y-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Global Module Switches</CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Turn entire LMS modules on or off across both the Team Portal and Student Portal without any code changes.
              </p>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  { key: 'launchpad' as const, label: 'Launchpad', desc: 'Foundation modules, weekly exercises, and certificates' },
                  { key: 'mentorChat' as const, label: 'Mentor Chat', desc: 'Student mentor chat requests and Zoho Cliq dispatch' },
                  { key: 'universities' as const, label: 'Universities & Shortlist', desc: 'University explorer and shortlist management' },
                  { key: 'essayTool' as const, label: 'Essay Tool', desc: 'Student essay drafting, AI proofreading, and review' },
                  { key: 'competencyRadar' as const, label: 'Competency Radar', desc: 'Student holistic readiness radar' },
                  { key: 'batches' as const, label: 'Batches & Cohorts', desc: 'Team batch/cohort management' },
                  { key: 'capacityScheduler' as const, label: 'Capacity Scheduler', desc: 'Automated counsellor capacity scheduling' },
                ]
              ).map((mod) => {
                const enabled = draftConfig.modules[mod.key] !== false;
                return (
                  <div key={mod.key} className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                    <div className="pr-3">
                      <div className="font-semibold text-sm text-slate-900">{mod.label}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{mod.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next: PlatformConfig = {
                          ...draftConfig,
                          modules: { ...draftConfig.modules, [mod.key]: !enabled },
                        };
                        void persistPlatformConfig(next, `${!enabled ? 'Enabled' : 'Disabled'} module: ${mod.label}`);
                      }}
                      className={cn(
                        "w-11 h-6 rounded-full relative transition-colors duration-200 shrink-0",
                        enabled ? "bg-indigo-600" : "bg-slate-200"
                      )}
                    >
                      <span className={cn("absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 shadow-sm", enabled ? "translate-x-5" : "")} />
                    </button>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Editable Sidebar Labels & Terminology</CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rename any sidebar tab or core term directly from here. Changes apply immediately to navigation.
                </p>
              </div>
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
                onClick={() => void persistPlatformConfig(draftConfig, 'Updated portal terminology & tab labels')}
              >
                <Save className="w-3.5 h-3.5 mr-1.5" /> Save Labels
              </Button>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Learner Term (Singular)</label>
                  <input
                    type="text"
                    value={draftConfig.terminology.learnerSingular}
                    onChange={(e) => setDraftConfig((prev) => ({ ...prev, terminology: { ...prev.terminology, learnerSingular: e.target.value } }))}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Learner Term (Plural)</label>
                  <input
                    type="text"
                    value={draftConfig.terminology.learnerPlural}
                    onChange={(e) => setDraftConfig((prev) => ({ ...prev, terminology: { ...prev.terminology, learnerPlural: e.target.value } }))}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Mentor Term (Singular)</label>
                  <input
                    type="text"
                    value={draftConfig.terminology.mentorSingular}
                    onChange={(e) => setDraftConfig((prev) => ({ ...prev, terminology: { ...prev.terminology, mentorSingular: e.target.value } }))}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Mentor Term (Plural)</label>
                  <input
                    type="text"
                    value={draftConfig.terminology.mentorPlural}
                    onChange={(e) => setDraftConfig((prev) => ({ ...prev, terminology: { ...prev.terminology, mentorPlural: e.target.value } }))}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Custom Sidebar Tab Names</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    { key: 'tab_launchpad', defaultName: 'Team: Launchpad' },
                    { key: 'tab_mentor_chat', defaultName: 'Team: Mentor Chat Manager' },
                    { key: 'tab_batches', defaultName: 'Team: Batches & Cohorts' },
                    { key: 'tab_scheduler', defaultName: 'Team: Class Scheduler' },
                    { key: 'tab_vault', defaultName: 'Team: Document Center' },
                    { key: 'tab_users', defaultName: 'Team: Student Database' },
                    { key: 'tab_student_launchpad', defaultName: 'Student: Launchpad' },
                    { key: 'tab_student_mentor_chat', defaultName: 'Student: Mentor Chat' },
                    { key: 'tab_student_essays', defaultName: 'Student: Essay Tool' },
                  ].map((item) => (
                    <div key={item.key}>
                      <label className="text-[11px] font-semibold text-slate-500 block mb-1">{item.defaultName}</label>
                      <input
                        type="text"
                        value={draftConfig.terminology.tabLabels[item.key] || ''}
                        placeholder={item.defaultName.split(': ')[1]}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftConfig((prev) => ({
                            ...prev,
                            terminology: {
                              ...prev.terminology,
                              tabLabels: { ...prev.terminology.tabLabels, [item.key]: val },
                            },
                          }));
                        }}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'taxonomies' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Application Rounds & Intakes</CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <p className="text-xs text-slate-500">Define supported university application rounds available across student shortlists.</p>
              <div className="flex flex-wrap gap-1.5">
                {draftConfig.taxonomies.applicationRounds.map((round) => (
                  <span key={round} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-medium border border-indigo-200 flex items-center gap-1.5">
                    {round}
                    <button
                      type="button"
                      onClick={() => {
                        const next: PlatformConfig = {
                          ...draftConfig,
                          taxonomies: {
                            ...draftConfig.taxonomies,
                            applicationRounds: draftConfig.taxonomies.applicationRounds.filter((r) => r !== round),
                          },
                        };
                        void persistPlatformConfig(next, `Removed application round: ${round}`);
                      }}
                      className="text-indigo-400 hover:text-indigo-700 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newRoundInput}
                  onChange={(e) => setNewRoundInput(e.target.value)}
                  placeholder="e.g., ED II"
                  className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const val = newRoundInput.trim();
                    if (!val || draftConfig.taxonomies.applicationRounds.includes(val)) return;
                    const next: PlatformConfig = {
                      ...draftConfig,
                      taxonomies: {
                        ...draftConfig.taxonomies,
                        applicationRounds: [...draftConfig.taxonomies.applicationRounds, val],
                      },
                    };
                    setNewRoundInput('');
                    void persistPlatformConfig(next, `Added application round: ${val}`);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Document Taxonomy Engine</CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <p className="text-xs text-slate-500">Define Vault upload categories and global file size limit.</p>
              <div className="flex flex-wrap gap-1.5">
                {draftConfig.taxonomies.documentCategories.map((cat) => (
                  <span key={cat} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-medium border border-slate-200 flex items-center gap-1.5">
                    {cat}
                    <button
                      type="button"
                      onClick={() => {
                        const next: PlatformConfig = {
                          ...draftConfig,
                          taxonomies: {
                            ...draftConfig.taxonomies,
                            documentCategories: draftConfig.taxonomies.documentCategories.filter((c) => c !== cat),
                          },
                        };
                        void persistPlatformConfig(next, `Removed document category: ${cat}`);
                      }}
                      className="text-slate-400 hover:text-slate-700 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDocCatInput}
                  onChange={(e) => setNewDocCatInput(e.target.value)}
                  placeholder="Add document category..."
                  className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const val = newDocCatInput.trim();
                    if (!val || draftConfig.taxonomies.documentCategories.includes(val)) return;
                    const next: PlatformConfig = {
                      ...draftConfig,
                      taxonomies: {
                        ...draftConfig.taxonomies,
                        documentCategories: [...draftConfig.taxonomies.documentCategories, val],
                      },
                    };
                    setNewDocCatInput('');
                    void persistPlatformConfig(next, `Added document category: ${val}`);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-700 block mb-1">Max Upload File Size</label>
                <select
                  value={draftConfig.system.maxUploadMb}
                  onChange={(e) => {
                    const mb = Number(e.target.value) || 25;
                    const next: PlatformConfig = {
                      ...draftConfig,
                      system: { ...draftConfig.system, maxUploadMb: mb },
                    };
                    void persistPlatformConfig(next, `Updated max upload file size to ${mb} MB`);
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value={10}>10 MB</option>
                  <option value={25}>25 MB</option>
                  <option value={50}>50 MB</option>
                  <option value={100}>100 MB</option>
                </select>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Task & Activity Categories</CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <p className="text-xs text-slate-500">Create & manage categories for extracurriculars and task assignments.</p>
              <div className="flex flex-wrap gap-1.5">
                {draftConfig.taxonomies.taskCategories.map((cat) => (
                  <span key={cat} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-medium border border-indigo-100 flex items-center gap-1.5">
                    {cat}
                    <button
                      type="button"
                      onClick={() => {
                        const next: PlatformConfig = {
                          ...draftConfig,
                          taxonomies: {
                            ...draftConfig.taxonomies,
                            taskCategories: draftConfig.taxonomies.taskCategories.filter((c) => c !== cat),
                          },
                        };
                        void persistPlatformConfig(next, `Removed task category: ${cat}`);
                      }}
                      className="text-indigo-400 hover:text-indigo-700 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTaskCatInput}
                  onChange={(e) => setNewTaskCatInput(e.target.value)}
                  placeholder="Add task category..."
                  className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const val = newTaskCatInput.trim();
                    if (!val || draftConfig.taxonomies.taskCategories.includes(val)) return;
                    const next: PlatformConfig = {
                      ...draftConfig,
                      taxonomies: {
                        ...draftConfig.taxonomies,
                        taskCategories: [...draftConfig.taxonomies.taskCategories, val],
                      },
                    };
                    setNewTaskCatInput('');
                    void persistPlatformConfig(next, `Added task category: ${val}`);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'communications' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="border-slate-200 shadow-sm md:col-span-2">
              <CardHeader className="bg-slate-50 border-b border-slate-200">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-indigo-600" /> Zoho Cliq Webhook Integration (Mentor Chat Dispatch)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Paste your Zoho Cliq incoming webhook URL below. When students request a mentor chat, an interactive notification card with Confirm and Decline buttons will be sent directly to your Zoho Cliq channel.
                </p>
                <form onSubmit={handleSaveWebhook} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Zoho Cliq Webhook URL</label>
                    <input
                      type="url"
                      value={zohoCliqWebhookUrl}
                      onChange={(e) => setZohoCliqWebhookUrl(e.target.value)}
                      placeholder="https://cliq.zoho.com/api/v2/bots/..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Zoho Data Center Region</label>
                    <select
                      value={zohoRegion}
                      onChange={(e) => handleSaveRegion(e.target.value)}
                      className="w-full md:w-1/2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
                    >
                      <option value="com">United States / Global (.com)</option>
                      <option value="eu">Europe (.eu)</option>
                      <option value="in">India (.in)</option>
                      <option value="com.au">Australia (.com.au)</option>
                      <option value="ca">Canada (.ca)</option>
                    </select>
                  </div>
                  {webhookSaveMsg && (
                    <p className={`text-xs font-semibold ${webhookSaveMsg.includes('success') ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {webhookSaveMsg}
                    </p>
                  )}
                   <div className="flex items-center gap-3 pt-1">
                     <Button type="submit" disabled={isSavingWebhook} className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
                       {isSavingWebhook ? 'Saving...' : 'Save Webhook URL'}
                     </Button>
                     <Button type="button" onClick={handleTestWebhook} disabled={isTestingWebhook} variant="outline" className="text-xs font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50">
                       {isTestingWebhook ? 'Testing...' : 'Test Webhook Connection'}
                     </Button>
                   </div>
                 </form>
              </CardContent>
            </Card>

           <Card className="border-slate-200 shadow-sm md:col-span-2">
             <CardHeader className="bg-slate-50 border-b border-slate-200">
               <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Automated Notification Triggers</CardTitle>
             </CardHeader>
             <CardContent className="p-6 space-y-4">
               <div className="space-y-4">
                 {(
                   [
                     { key: 'draftSubmissionAlert' as const, name: 'Draft Submission Alert', desc: 'Notify counselors in-app when a student submits an essay or Launchpad exercise' },
                     { key: 'scheduleReminders' as const, name: 'Schedule Reminders', desc: 'Send session reminders before scheduled counseling & SAT classes' },
                     { key: 'taskOverdueWarning' as const, name: 'Task Overdue Warning', desc: 'Flag overdue tasks on counselor & student dashboards' },
                     { key: 'parentSummaryEmails' as const, name: 'Parent / Guardian Progress Digest', desc: 'Include parent/guardian summary flags on monthly reports' },
                   ]
                 ).map((trigger) => {
                   const isOn = Boolean(draftConfig.notifications[trigger.key]);
                   return (
                     <div key={trigger.key} className="flex justify-between items-center pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                       <div>
                         <div className="font-semibold text-sm text-slate-900">{trigger.name}</div>
                         <div className="text-xs text-slate-500">{trigger.desc}</div>
                       </div>
                       <button
                         type="button"
                         onClick={() => {
                           const next: PlatformConfig = {
                             ...draftConfig,
                             notifications: { ...draftConfig.notifications, [trigger.key]: !isOn },
                           };
                           void persistPlatformConfig(next, `${!isOn ? 'Enabled' : 'Disabled'} notification trigger: ${trigger.name}`);
                         }}
                         className={cn(
                           "w-11 h-6 rounded-full relative transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500",
                           isOn ? "bg-indigo-600" : "bg-slate-200"
                         )}
                       >
                         <span className={cn("absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 shadow-sm", isOn ? "translate-x-5" : "")} />
                       </button>
                     </div>
                   );
                 })}
               </div>
             </CardContent>
           </Card>
        </div>
      )}

      {activeTab === 'counselling_rules' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Class-Wise Frequency & Session Time Configuration
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Set preferred meeting duration (30/45/60 mins), monthly frequency (1/month to 4/month), and buffer time for Grades 7–12. These rules power the dedicated Capacity Scheduler tab for all counsellors.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/team/capacity-scheduler')}
              className="bg-indigo-50/70 hover:bg-indigo-100 border-indigo-200 text-indigo-800 text-xs font-semibold h-9 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
              <span>Open Capacity Scheduler Tab</span>
            </Button>
          </div>
          <SuggestedSchedulerRulesCard />
        </div>
      )}

      {activeTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Academic Intake Cycles & Timezone</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Institution Primary Timezone</label>
                <select
                  value={draftConfig.organization.primaryTimezone}
                  onChange={(e) => {
                    const tz = e.target.value;
                    const next: PlatformConfig = {
                      ...draftConfig,
                      organization: { ...draftConfig.organization, primaryTimezone: tz },
                    };
                    void persistPlatformConfig(next, `Updated primary timezone to ${tz}`);
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option>Asia/Kolkata (IST)</option>
                  <option>America/New_York (EST)</option>
                  <option>Europe/London (GMT)</option>
                  <option>Asia/Dubai (GST)</option>
                  <option>Asia/Singapore (SGT)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Default Active Intake Cycle</label>
                <select
                  value={draftConfig.organization.activeIntake}
                  onChange={(e) => {
                    const intake = e.target.value;
                    const next: PlatformConfig = {
                      ...draftConfig,
                      organization: { ...draftConfig.organization, activeIntake: intake },
                    };
                    void persistPlatformConfig(next, `Set default active intake to ${intake}`);
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {draftConfig.organization.availableIntakes.map((intake) => (
                    <option key={intake} value={intake}>{intake}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-700 block">Available Intakes</label>
                <div className="flex flex-wrap gap-1.5">
                  {draftConfig.organization.availableIntakes.map((intake) => (
                    <span key={intake} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-medium border border-indigo-200 flex items-center gap-1.5">
                      {intake}
                      {draftConfig.organization.availableIntakes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const remaining = draftConfig.organization.availableIntakes.filter((i) => i !== intake);
                            const next: PlatformConfig = {
                              ...draftConfig,
                              organization: {
                                ...draftConfig.organization,
                                availableIntakes: remaining,
                                activeIntake: draftConfig.organization.activeIntake === intake ? remaining[0] : draftConfig.organization.activeIntake,
                              },
                            };
                            void persistPlatformConfig(next, `Removed intake cycle: ${intake}`);
                          }}
                          className="text-indigo-400 hover:text-indigo-700 font-bold"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newIntakeInput}
                    onChange={(e) => setNewIntakeInput(e.target.value)}
                    placeholder="e.g., Fall 2029"
                    className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const val = newIntakeInput.trim();
                      if (!val || draftConfig.organization.availableIntakes.includes(val)) return;
                      const next: PlatformConfig = {
                        ...draftConfig,
                        organization: {
                          ...draftConfig.organization,
                          availableIntakes: [...draftConfig.organization.availableIntakes, val],
                        },
                      };
                      setNewIntakeInput('');
                      void persistPlatformConfig(next, `Added intake cycle: ${val}`);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Global Blocked Dates (Holidays)</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-2">
                {draftConfig.organization.blockedHolidays.map((hol) => (
                  <div key={hol.id} className="flex justify-between items-center text-sm border border-slate-200 p-2.5 rounded-lg bg-slate-50/50">
                    <div>
                      <span className="font-semibold text-slate-900">{hol.name}</span>
                      <span className="text-slate-500 text-xs block">{hol.startDate} → {hol.endDate}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next: PlatformConfig = {
                          ...draftConfig,
                          organization: {
                            ...draftConfig.organization,
                            blockedHolidays: draftConfig.organization.blockedHolidays.filter((h) => h.id !== hol.id),
                          },
                        };
                        void persistPlatformConfig(next, `Removed holiday: ${hol.name}`);
                      }}
                      className="text-rose-500 hover:text-rose-700 p-1"
                      title="Remove holiday"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {draftConfig.organization.blockedHolidays.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-3">No holidays configured.</p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <label className="text-xs font-bold text-slate-700 block">Add Holiday Block</label>
                <input
                  type="text"
                  value={newHolidayName}
                  onChange={(e) => setNewHolidayName(e.target.value)}
                  placeholder="Holiday name (e.g., Spring Break)"
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={newHolidayStart}
                    onChange={(e) => setNewHolidayStart(e.target.value)}
                    className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="date"
                    value={newHolidayEnd}
                    onChange={(e) => setNewHolidayEnd(e.target.value)}
                    className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    if (!newHolidayName.trim() || !newHolidayStart || !newHolidayEnd) return;
                    const next: PlatformConfig = {
                      ...draftConfig,
                      organization: {
                        ...draftConfig.organization,
                        blockedHolidays: [
                          ...draftConfig.organization.blockedHolidays,
                          {
                            id: `hol-${Date.now()}`,
                            name: newHolidayName.trim(),
                            startDate: newHolidayStart,
                            endDate: newHolidayEnd,
                          },
                        ],
                      },
                    };
                    const addedName = newHolidayName.trim();
                    setNewHolidayName('');
                    setNewHolidayStart('');
                    setNewHolidayEnd('');
                    void persistPlatformConfig(next, `Added holiday block: ${addedName}`);
                  }}
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Blocked Holiday
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'billing' && (
        <div className="space-y-6">
          <Card className="border-slate-200 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Service Packages & Session Quotas</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-6 py-4">Package Tier</th>
                    <th className="px-6 py-4">Counseling Sessions</th>
                    <th className="px-6 py-4">Essay Reviews</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {draftConfig.packages.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-bold text-slate-900">{pkg.name}</td>
                      <td className="px-6 py-4 text-slate-600">{pkg.counselingSessions}</td>
                      <td className="px-6 py-4 text-slate-600">{pkg.essayReviews}</td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => {
                            const nextStatus = pkg.status === 'Active' ? 'Paused' : 'Active';
                            const next: PlatformConfig = {
                              ...draftConfig,
                              packages: draftConfig.packages.map((p) => (p.id === pkg.id ? { ...p, status: nextStatus } : p)),
                            };
                            void persistPlatformConfig(next, `Changed package "${pkg.name}" status to ${nextStatus}`);
                          }}
                          className={cn(
                            "px-2.5 py-1 text-xs font-bold rounded-md border",
                            pkg.status === 'Active'
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          )}
                        >
                          {pkg.status}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-500 hover:text-rose-700"
                          onClick={() => {
                            const next: PlatformConfig = {
                              ...draftConfig,
                              packages: draftConfig.packages.filter((p) => p.id !== pkg.id),
                            };
                            void persistPlatformConfig(next, `Removed package tier: ${pkg.name}`);
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
            <div className="p-4 border-t border-slate-100 bg-slate-50 grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newPkgName}
                onChange={(e) => setNewPkgName(e.target.value)}
                placeholder="New package name..."
                className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={newPkgSessions}
                onChange={(e) => setNewPkgSessions(e.target.value)}
                placeholder="Sessions (e.g. 12 Sessions)"
                className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={newPkgEssays}
                onChange={(e) => setNewPkgEssays(e.target.value)}
                placeholder="Essay reviews (e.g. Unlimited)"
                className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
              />
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                onClick={() => {
                  if (!newPkgName.trim()) return;
                  const next: PlatformConfig = {
                    ...draftConfig,
                    packages: [
                      ...draftConfig.packages,
                      {
                        id: `pkg-${Date.now()}`,
                        name: newPkgName.trim(),
                        counselingSessions: newPkgSessions.trim() || '0',
                        essayReviews: newPkgEssays.trim() || '0',
                        status: 'Active',
                      },
                    ],
                  };
                  const created = newPkgName.trim();
                  setNewPkgName('');
                  void persistPlatformConfig(next, `Created service package tier: ${created}`);
                }}
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Package Tier
              </Button>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'developer' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
           {currentUser && <ZohoSetupDiagnosticsPanel currentUser={currentUser} />}
           <Card className="border-slate-200 shadow-sm">
             <CardHeader className="bg-slate-50 border-b border-slate-200">
               <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Active Platform Integrations</CardTitle>
             </CardHeader>
             <CardContent className="p-6 space-y-4">
               {[
                 { name: 'Zoho Meeting OAuth 2.0', status: 'Managed', desc: 'Per-counselor OAuth & automated meeting provisioning configured in Zoho Diagnostics' },
                 { name: 'Zoho Cliq Webhook Dispatch', status: zohoCliqWebhookUrl ? 'Configured' : 'Not Set', desc: 'Mentor chat request cards & confirmations configured under Communication & Alerts' },
                 { name: 'Google Gemini AI (@google/genai)', status: draftConfig.system.aiFeaturesEnabled ? 'Enabled' : 'Disabled', desc: 'Powers live essay proofreading, narrative angles, and Launchpad parsing' }
               ].map((api, idx) => (
                 <div key={idx} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 p-4 border border-slate-200 rounded-xl bg-slate-50/50">
                   <div>
                     <div className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
                       <span className={cn("w-2 h-2 rounded-full", api.status === 'Disabled' || api.status === 'Not Set' ? 'bg-amber-500' : 'bg-emerald-500')} />
                       {api.name}
                     </div>
                     <p className="text-xs text-slate-500 mt-1">{api.desc}</p>
                   </div>
                   <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0">{api.status}</span>
                 </div>
               ))}
             </CardContent>
           </Card>

           <Card className="border-slate-200 shadow-sm md:col-span-2">
             <CardHeader className="bg-slate-50 border-b border-slate-200">
               <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">System Configuration & Security Enforcement</CardTitle>
             </CardHeader>
             <CardContent className="p-6 space-y-6">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="flex justify-between items-center p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                   <div>
                     <div className="font-semibold text-slate-900 text-sm">Environment Mode</div>
                     <div className="text-xs text-slate-500 mt-0.5">Persisted portal environment label</div>
                   </div>
                   <select
                     value={draftConfig.system.environmentMode}
                     onChange={(e) => {
                       const mode = e.target.value as 'Production (Live)' | 'Staging (Testing)';
                       const next: PlatformConfig = { ...draftConfig, system: { ...draftConfig.system, environmentMode: mode } };
                       void persistPlatformConfig(next, `Environment set to ${mode}`);
                     }}
                     className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                   >
                     <option value="Production (Live)">Production (Live)</option>
                     <option value="Staging (Testing)">Staging (Testing)</option>
                   </select>
                 </div>

                 <div className="flex justify-between items-center p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                   <div>
                     <div className="font-semibold text-slate-900 text-sm">AI Features (Gemini)</div>
                     <div className="text-xs text-slate-500 mt-0.5">Enable AI essay & narrative assistants</div>
                   </div>
                   <button
                     type="button"
                     onClick={() => {
                       const nextVal = !draftConfig.system.aiFeaturesEnabled;
                       const next: PlatformConfig = { ...draftConfig, system: { ...draftConfig.system, aiFeaturesEnabled: nextVal } };
                       void persistPlatformConfig(next, `${nextVal ? 'Enabled' : 'Disabled'} Gemini AI features`);
                     }}
                     className={cn("w-12 h-6 rounded-full relative transition-colors duration-200", draftConfig.system.aiFeaturesEnabled ? "bg-indigo-600" : "bg-slate-200")}
                   >
                     <span className={cn("absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200", draftConfig.system.aiFeaturesEnabled ? "translate-x-6" : "")} />
                   </button>
                 </div>

                 <div className="flex justify-between items-center p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                   <div>
                     <div className="font-semibold text-slate-900 text-sm">Global Upload Limit</div>
                     <div className="text-xs text-slate-500 mt-0.5">Maximum allowed upload size</div>
                   </div>
                   <select
                     value={draftConfig.system.maxUploadMb}
                     onChange={(e) => {
                       const mb = Number(e.target.value) || 25;
                       const next: PlatformConfig = { ...draftConfig, system: { ...draftConfig.system, maxUploadMb: mb } };
                       void persistPlatformConfig(next, `Updated Global Upload Limit to ${mb} MB`);
                     }}
                     className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                   >
                     <option value={10}>10 MB</option>
                     <option value={25}>25 MB</option>
                     <option value={50}>50 MB</option>
                     <option value={100}>100 MB</option>
                   </select>
                 </div>

                 <div className="flex justify-between items-center p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                   <div>
                     <div className="font-semibold text-slate-900 text-sm">Idle Session Timeout</div>
                     <div className="text-xs text-slate-500 mt-0.5">Auto sign-out inactive users</div>
                   </div>
                   <select
                     value={draftConfig.system.sessionTimeoutMinutes}
                     onChange={(e) => {
                       const mins = Number(e.target.value);
                       const next: PlatformConfig = { ...draftConfig, system: { ...draftConfig.system, sessionTimeoutMinutes: mins } };
                       void persistPlatformConfig(next, `Updated Session Timeout to ${mins === 0 ? 'Disabled' : `${mins} Mins`}`);
                     }}
                     className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                   >
                     <option value={30}>30 Minutes</option>
                     <option value={60}>60 Minutes</option>
                     <option value={120}>120 Minutes</option>
                     <option value={0}>Never (Disabled)</option>
                   </select>
                 </div>
               </div>

               <div className="p-4 rounded-xl border border-rose-200/80 bg-rose-50/40 space-y-3">
                 <div className="flex justify-between items-center">
                   <div>
                     <div className="font-semibold text-slate-900 text-sm">Student Portal Maintenance Mode</div>
                     <div className="text-xs text-slate-500 mt-0.5">Immediately locks all `/student/*` routes with the maintenance notice below (Team Portal stays accessible)</div>
                   </div>
                   <button
                     type="button"
                     onClick={() => {
                       const nextVal = !draftConfig.system.maintenanceMode;
                       const next: PlatformConfig = { ...draftConfig, system: { ...draftConfig.system, maintenanceMode: nextVal } };
                       void persistPlatformConfig(next, `${nextVal ? 'Enabled' : 'Disabled'} Student Portal Maintenance Mode`);
                     }}
                     className={cn("w-12 h-6 rounded-full relative transition-colors duration-200", draftConfig.system.maintenanceMode ? "bg-rose-600" : "bg-slate-200")}
                   >
                     <span className={cn("absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200", draftConfig.system.maintenanceMode ? "translate-x-6" : "")} />
                   </button>
                 </div>
                 <div className="flex gap-2">
                   <input
                     type="text"
                     value={draftConfig.system.maintenanceMessage}
                     onChange={(e) => setDraftConfig((prev) => ({ ...prev, system: { ...prev.system, maintenanceMessage: e.target.value } }))}
                     placeholder="Maintenance message shown to students..."
                     className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                   />
                   <Button
                     size="sm"
                     variant="outline"
                     onClick={() => void persistPlatformConfig(draftConfig, 'Updated Maintenance Mode message')}
                   >
                     Save Message
                   </Button>
                 </div>
               </div>

               {/* Beta Testing Mode (Testing Only) */}
               <div className="p-5 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-4">
                 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                   <div>
                     <div className="flex items-center gap-2">
                       <span className="font-bold text-slate-900 text-sm">Beta Testing Mode</span>
                       <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-600 text-white">
                         Testing Only
                       </span>
                     </div>
                     <p className="text-xs text-slate-600 mt-0.5">
                       Selected users get unlimited options with no restrictions (unlimited Mentor Chat, all modules/tabs unlocked, bypass maintenance) strictly for testing.
                     </p>
                   </div>
                   <button
                     type="button"
                     onClick={() => {
                       const nextVal = !draftConfig.beta.enabled;
                       const next: PlatformConfig = {
                         ...draftConfig,
                         beta: { ...draftConfig.beta, enabled: nextVal },
                       };
                       void persistPlatformConfig(next, `${nextVal ? 'Enabled' : 'Disabled'} Beta Testing Mode`);
                     }}
                     className={cn("w-12 h-6 rounded-full relative transition-colors duration-200 shrink-0", draftConfig.beta.enabled ? "bg-indigo-600" : "bg-slate-300")}
                   >
                     <span className={cn("absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200", draftConfig.beta.enabled ? "translate-x-6" : "")} />
                   </button>
                 </div>

                 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                   {(
                     [
                       { key: 'unlimitedMentorChat' as const, label: 'Unlimited Mentor Chat' },
                       { key: 'bypassModuleLocks' as const, label: 'Unlock All Modules' },
                       { key: 'bypassTabRestrictions' as const, label: 'Bypass Tab & Maintenance Locks' },
                     ]
                   ).map((cap) => {
                     const checked = draftConfig.beta[cap.key];
                     return (
                       <label key={cap.key} className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-indigo-100 text-xs font-semibold text-slate-700 cursor-pointer">
                         <input
                           type="checkbox"
                           checked={checked}
                           onChange={() => {
                             const next: PlatformConfig = {
                               ...draftConfig,
                               beta: { ...draftConfig.beta, [cap.key]: !checked },
                             };
                             void persistPlatformConfig(next, `Updated beta capability: ${cap.label}`);
                           }}
                           className="rounded border-slate-300 text-indigo-600"
                         />
                         <span>{cap.label}</span>
                       </label>
                     );
                   })}
                 </div>

                 <div className="space-y-2 pt-2 border-t border-indigo-200/60">
                   <label className="text-xs font-bold text-slate-700 block">
                     Selected Beta Testers ({draftConfig.beta.userEmails.length})
                   </label>
                   <div className="flex flex-wrap gap-1.5">
                     {draftConfig.beta.userEmails.map((em) => (
                       <span key={em} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-xs font-semibold text-indigo-800">
                         {em}
                         <button
                           type="button"
                           onClick={() => {
                             const next: PlatformConfig = {
                               ...draftConfig,
                               beta: {
                                 ...draftConfig.beta,
                                 userEmails: draftConfig.beta.userEmails.filter((x) => x !== em),
                               },
                             };
                             void persistPlatformConfig(next, `Removed beta tester: ${em}`);
                           }}
                           className="text-indigo-400 hover:text-rose-600 font-bold"
                         >
                           ×
                         </button>
                       </span>
                     ))}
                     {draftConfig.beta.userEmails.length === 0 && (
                       <span className="text-xs text-slate-500">No beta testers added yet.</span>
                     )}
                   </div>

                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                     <select
                       value=""
                       onChange={(e) => {
                         const picked = e.target.value.trim().toLowerCase();
                         if (!picked || draftConfig.beta.userEmails.includes(picked)) return;
                         const next: PlatformConfig = {
                           ...draftConfig,
                           beta: {
                             ...draftConfig.beta,
                             userEmails: [...draftConfig.beta.userEmails, picked],
                           },
                         };
                         void persistPlatformConfig(next, `Added beta tester: ${picked}`);
                       }}
                       className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium"
                     >
                       <option value="">+ Quick-add Staff or Student...</option>
                       {staff.map((st) => (
                         <option key={`st-${st.id}`} value={st.email?.toLowerCase()}>
                           Staff: {st.name} ({st.email})
                         </option>
                       ))}
                       {students.map((stu) => (
                         <option key={`stu-${stu.id}`} value={stu.email?.toLowerCase()}>
                           Student: {stu.name} ({stu.email})
                         </option>
                       ))}
                     </select>

                     <div className="flex gap-2">
                       <input
                         type="email"
                         value={newBetaEmailInput}
                         onChange={(e) => setNewBetaEmailInput(e.target.value)}
                         placeholder="Or type tester email..."
                         className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                       />
                       <Button
                         type="button"
                         size="sm"
                         variant="outline"
                         onClick={() => {
                           const em = newBetaEmailInput.trim().toLowerCase();
                           if (!em || draftConfig.beta.userEmails.includes(em)) return;
                           const next: PlatformConfig = {
                             ...draftConfig,
                             beta: {
                               ...draftConfig.beta,
                               userEmails: [...draftConfig.beta.userEmails, em],
                             },
                           };
                           setNewBetaEmailInput('');
                           void persistPlatformConfig(next, `Added beta tester: ${em}`);
                         }}
                       >
                         <Plus className="w-3.5 h-3.5" />
                       </Button>
                     </div>
                   </div>
                 </div>
               </div>
             </CardContent>
           </Card>

            {/* BRAND ASSETS & OFFICIAL FAVICON CARD */}
            <Card className="border-slate-200 shadow-sm md:col-span-2">
              <CardHeader className="bg-slate-50 border-b border-slate-200 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">Official Brand Assets & Favicon</CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">Download the official application favicon and branding mark in crisp high-resolution pixel formats and vector SVG.</p>
                </div>
                <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 font-bold text-xs rounded-md border border-indigo-200">
                  Active in Browser
                </span>
              </CardHeader>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row items-center gap-8 bg-slate-50/60 p-6 rounded-2xl border border-slate-200">
                  <div className="flex flex-col items-center">
                    <div className="w-28 h-28 rounded-3xl bg-gradient-to-tr from-indigo-600 via-indigo-700 to-blue-600 p-1 shadow-xl flex items-center justify-center border-4 border-white">
                      <img src="/favicon.svg" alt="App Favicon" className="w-20 h-20 drop-shadow-md" />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 mt-2">favicon.svg (512×512)</span>
                  </div>

                  <div className="flex-1 space-y-3 text-center md:text-left">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">Always Look Up • Graduation Cap Emblem</h4>
                      <p className="text-xs text-slate-600 mt-1 max-w-xl">
                        The official favicon geometry features the white mortarboard graduation cap on a royal indigo-to-blue gradient squircle with top-light highlight and soft depth shadow.
                      </p>
                    </div>

                    <div className="pt-2 flex flex-wrap gap-2.5 justify-center md:justify-start">
                      <Button
                        size="sm"
                        onClick={() => handleDownloadFavicon(512, 'png')}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm"
                      >
                        <Download className="w-3.5 h-3.5 mr-1.5" /> Download 512×512 PNG
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadFavicon(256, 'png')}
                        className="border-slate-300 bg-white hover:bg-slate-50 font-bold text-xs text-slate-700"
                      >
                        <Download className="w-3.5 h-3.5 mr-1.5" /> 256×256 PNG
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadFavicon(64, 'png')}
                        className="border-slate-300 bg-white hover:bg-slate-50 font-bold text-xs text-slate-700"
                      >
                        <Download className="w-3.5 h-3.5 mr-1.5" /> 64×64 PNG
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadFavicon(512, 'svg')}
                        className="border-indigo-200 bg-indigo-50/50 hover:bg-indigo-100/60 font-bold text-xs text-indigo-700"
                      >
                        <Download className="w-3.5 h-3.5 mr-1.5" /> Vector SVG
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
        </div>
      )}

      {activeTab === 'audit' && (
        <Card className="border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Global System Audit Logs</h3>
              <p className="text-xs text-slate-500 mt-0.5">Persisted to Firestore (`portal_settings/audit_logs`)</p>
            </div>
            <Button variant="outline" size="sm" className="bg-white" onClick={handleExportAuditCsv} disabled={auditLogs.length === 0}>
              <Download className="w-3.5 h-3.5 mr-1.5" /> Export Logs (CSV)
            </Button>
          </div>
          <div className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
               <thead className="bg-white border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                 <tr>
                   <th className="px-6 py-4">Timestamp</th>
                   <th className="px-6 py-4">Executed By</th>
                   <th className="px-6 py-4">Action Event</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100 bg-white">
                 {auditLogs.map(log => (
                   <tr key={log.id} className="hover:bg-slate-50">
                     <td className="px-6 py-4 text-xs font-medium text-slate-500">{log.date}</td>
                     <td className="px-6 py-4 font-semibold text-slate-900">{log.user} <span className="font-normal text-slate-500">({log.role})</span></td>
                     <td className="px-6 py-4 text-slate-700">{log.action}</td>
                   </tr>
                 ))}
                 {auditLogs.length === 0 && (
                   <tr>
                     <td colSpan={3} className="px-6 py-8 text-center text-xs text-slate-400">
                       No audit events recorded yet. Configuration changes will appear here automatically.
                     </td>
                   </tr>
                 )}
               </tbody>
            </table>
          </div>
        </Card>
      )}
        </div>
      </div>

      {/* Create Custom Role Modal */}
      {isNewRoleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Create New Role</h3>
              <button onClick={() => setIsNewRoleModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">×</button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Role Name</label>
                <input
                  type="text"
                  value={newRoleNameInput}
                  onChange={(e) => setNewRoleNameInput(e.target.value)}
                  placeholder="e.g., Essay Specialist or Parent Liaison"
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Clone Permissions From (Optional)</label>
                <select
                  value={newRoleCloneFrom}
                  onChange={(e) => setNewRoleCloneFrom(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">Start from Default Template</option>
                  {roles.filter((r) => r !== 'STUDENT_ACCESS').map((r) => (
                    <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Default Data Scope</label>
                <select
                  value={newRoleDefaultScope}
                  onChange={(e) => setNewRoleDefaultScope(e.target.value as 'Global Scope' | 'Assigned Scope')}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="Assigned Scope">Assigned Scope (Only assigned students)</option>
                  <option value="Global Scope">Global Scope (All students)</option>
                </select>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsNewRoleModalOpen(false)}>Cancel</Button>
              <Button
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
                onClick={() => {
                  const created = createCustomRole(newRoleNameInput, newRoleCloneFrom || undefined, newRoleDefaultScope);
                  if (created) {
                    setSelectedRoleForPerms(created);
                    setIsNewRoleModalOpen(false);
                  }
                }}
              >
                Create Role
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Role Modal */}
      {isRenameRoleOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Rename Role</h3>
              <button onClick={() => setIsRenameRoleOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">×</button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-500">Renaming <strong>{selectedRoleForPerms}</strong> will also update all staff members currently assigned to this role.</p>
              <input
                type="text"
                value={renameRoleInput}
                onChange={(e) => setRenameRoleInput(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsRenameRoleOpen(false)}>Cancel</Button>
              <Button
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
                onClick={() => {
                  const renamed = renameCustomRole(selectedRoleForPerms, renameRoleInput);
                  if (renamed) {
                    setSelectedRoleForPerms(renamed);
                    setIsRenameRoleOpen(false);
                  }
                }}
              >
                Rename
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-900 uppercase tracking-wider text-sm">{isEditMode ? 'Edit Team Member' : 'Add New Team Member'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <Power className="w-4 h-4 rotate-45" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input value={formName} onChange={e => setFormName(e.target.value)} type="text" className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <input value={formEmail} onChange={e => setFormEmail(e.target.value)} type="email" className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                {isAdmin && !isEditMode && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Initial Login Password</label>
                    <input value={formPassword} onChange={e => setFormPassword(e.target.value)} type="text" placeholder="Auto-generate if empty" className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-4" />
                  </div>
                )}
                <label className="block text-xs font-bold text-slate-700 mb-1">Role Assignment</label>
                <select value={formRole} onChange={e => {
                  setFormRole(e.target.value);
                  if (e.target.value === 'CATEGORY_MANAGER' || e.target.value === 'SYSTEM_ADMIN' || e.target.value === 'OPERATIONS_LEAD') {
                    setFormScope('Global Scope');
                  }
                }} className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-4">
                  <option value="">Select Role</option>
                  {roles.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                </select>

                <label className="block text-xs font-bold text-slate-700 mb-1">Student Access Scope</label>
                <select value={formScope} onChange={e => setFormScope(e.target.value as any)} className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="Global Scope">Global Scope (Access All Students Across All Counselors/Mentors)</option>
                  <option value="Assigned Scope">Assigned Scope (Access Only Explicitly Assigned Students)</option>
                </select>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsModalOpen(false)} className="bg-white">Cancel</Button>
              <Button onClick={saveStaff} className="bg-indigo-600 hover:bg-indigo-700 text-white">Save Member</Button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Students Modal */}
      {isAssignModalOpen && (() => {
        const targetMember = staff.find(st => st.id === assignTargetId) || null;
        const historicalMatchSet = new Set(
          targetMember
            ? students.filter(st => studentHasHistoricalStaffActivity(st, targetMember)).map(st => st.id)
            : []
        );
        const visibleAssignStudents = students.filter(st => {
          const isChecked = assignedStudentIds.includes(st.id);
          const curCounselor = (st.counselor || '').trim();
          const isUnassigned = !curCounselor || curCounselor.toLowerCase() === 'unassigned';
          if (assignFilterMode === 'assigned' && !isChecked) return false;
          if (assignFilterMode === 'unassigned' && !isUnassigned) return false;
          if (assignFilterMode === 'activity' && !historicalMatchSet.has(st.id)) return false;
          if (assignSearchQuery.trim()) {
            const q = assignSearchQuery.trim().toLowerCase();
            return (
              (st.name || '').toLowerCase().includes(q) ||
              (st.email || '').toLowerCase().includes(q) ||
              curCounselor.toLowerCase().includes(q) ||
              (st.id || '').toLowerCase().includes(q)
            );
          }
          return true;
        });

        return (
          <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <div>
                  <h3 className="font-bold text-slate-900 uppercase tracking-wider text-sm">
                    Assign Students {targetMember ? `• ${targetMember.name}` : ''}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {assignedStudentIds.length} student{assignedStudentIds.length !== 1 ? 's' : ''} selected
                  </p>
                </div>
                <button onClick={() => setIsAssignModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <Power className="w-4 h-4 rotate-45" />
                </button>
              </div>
              <div className="p-4 border-b border-slate-100 space-y-3 bg-white">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={assignSearchQuery}
                    onChange={(e) => setAssignSearchQuery(e.target.value)}
                    placeholder="Search student name, email, or current counselor..."
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: `All (${students.length})` },
                      { id: 'assigned', label: `Selected (${assignedStudentIds.length})` },
                      {
                        id: 'unassigned',
                        label: `Unassigned (${students.filter(st => !(st.counselor || '').trim() || (st.counselor || '').trim().toLowerCase() === 'unassigned').length})`,
                      },
                      ...(historicalMatchSet.size > 0
                        ? [{ id: 'activity', label: `Past Updates (${historicalMatchSet.size})` }]
                        : []),
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAssignFilterMode(tab.id as any)}
                        className={cn(
                          'px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors',
                          assignFilterMode === tab.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {historicalMatchSet.size > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAssignedStudentIds((prev) =>
                            Array.from(new Set([...prev, ...Array.from(historicalMatchSet)]))
                          )
                        }
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        + Add Past Activity ({historicalMatchSet.size})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setAssignedStudentIds((prev) =>
                          Array.from(new Set([...prev, ...visibleAssignStudents.map((st) => st.id)]))
                        )
                      }
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      Select Visible
                    </button>
                  </div>
                </div>
              </div>
              <div className="p-4 max-h-80 overflow-y-auto">
                <div className="space-y-1.5">
                  {visibleAssignStudents.map(student => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between gap-3 p-2.5 hover:bg-slate-50 rounded-lg border border-transparent hover:border-slate-100 transition-colors cursor-pointer"
                      onClick={() => toggleStudentAssignment(student.id)}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={assignedStudentIds.includes(student.id)}
                          onChange={() => {}}
                          className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 text-sm truncate">{student.name}</div>
                          <div className="text-xs text-slate-500 truncate">{student.email}</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {(student.counselor || '').trim() || 'Unassigned'}
                        </span>
                      </div>
                    </div>
                  ))}
                  {visibleAssignStudents.length === 0 && (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No students match the current filter.
                    </div>
                  )}
                </div>
              </div>
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsAssignModalOpen(false)} className="bg-white">Cancel</Button>
                <Button onClick={saveAssignments} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                  Save Assignments ({assignedStudentIds.length})
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Admin Change Password Modal in Team Settings */}
      {isAdmin && userForPasswordChange && (
        <ChangeUserPasswordModal
          isOpen={Boolean(userForPasswordChange)}
          onClose={() => setUserForPasswordChange(null)}
          targetUser={userForPasswordChange}
          onSavePassword={handleSaveUserPassword}
        />
      )}
    </div>
  );
}

