import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { DatabaseProvider, useDatabase, isBetaTester } from './context/DatabaseContext';
import ErrorBoundary from './components/ErrorBoundary';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import { canAccessTeamRoute, canAccessStudentRoute } from './lib/staffPermissions';

const StudentDashboard = lazy(() => import('./pages/student/Dashboard'));
const TeamDashboard = lazy(() => import('./pages/team/Dashboard'));
const StudentProfile = lazy(() => import('./pages/student/Profile'));
const StudentSchedule = lazy(() => import('./pages/student/Schedule'));
const StudentVault = lazy(() => import('./pages/student/Vault'));
const StudentUniversities = lazy(() => import('./pages/student/Universities'));
const TeamScheduler = lazy(() => import('./pages/team/Scheduler'));
const TeamUsers = lazy(() => import('./pages/team/Users'));
const TeamSettings = lazy(() => import('./pages/team/Settings'));
const TeamVault = lazy(() => import('./pages/team/Vault'));
const Batches = lazy(() => import('./pages/team/Batches'));
const Evaluator = lazy(() => import('./pages/team/Evaluator'));
const TeamReports = lazy(() => import('./pages/team/Reports'));
const TeamAnalytics = lazy(() => import('./pages/team/Analytics'));
const TeamUniversities = lazy(() => import('./pages/team/Universities'));
const StudentEssays = lazy(() => import('./pages/student/Essays'));
const StudentTasks = lazy(() => import('./pages/student/Tasks'));
const CompetencyRadar = lazy(() => import('./pages/student/CompetencyRadar'));
const StudentActivityLog = lazy(() => import('./pages/student/ActivityLog'));
const StudentLaunchpad = lazy(() => import('./pages/student/Launchpad'));
const TeamLaunchpad = lazy(() => import('./pages/team/Launchpad'));
const CapacityScheduler = lazy(() => import('./pages/team/CapacityScheduler'));
const StudentMentorChat = lazy(() =>
  import('./pages/student/MentorChat').then((m) => ({ default: m.StudentMentorChat }))
);
const TeamMentorChatManager = lazy(() => import('./pages/team/MentorChatManager'));

const PageLoadingFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-7 h-7 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        Loading view...
      </p>
    </div>
  </div>
);

const ProtectedRoute = ({
  children,
  allowedRoleType,
}: {
  children: React.ReactNode;
  allowedRoleType?: 'student' | 'team';
}) => {
  const { isAuthenticated, isFirebaseAuthReady, currentUser, permissionsMatrix, studentTabVisibility, launchpadPermissions, platformConfig, signOutAll } = useDatabase();
  const location = useLocation();

  if (!isFirebaseAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Verifying Portal Session...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace />;
  }

  const isStudent = (currentUser.role || '').toUpperCase() === 'STUDENT';
  if (allowedRoleType === 'team' && isStudent) {
    return <Navigate to="/student/dashboard" replace />;
  }
  if (allowedRoleType === 'student' && !isStudent) {
    return <Navigate to="/team/dashboard" replace />;
  }

  const userInBeta = isBetaTester(currentUser, platformConfig);
  const bypassLocks = userInBeta && platformConfig?.beta?.bypassTabRestrictions !== false;
  const bypassModules = userInBeta && platformConfig?.beta?.bypassModuleLocks !== false;

  if (allowedRoleType === 'student' && platformConfig?.system?.maintenanceMode && !bypassLocks) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-lg p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 font-bold text-2xl">
            !
          </div>
          <h1 className="text-xl font-bold text-slate-900">Portal Under Maintenance</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {platformConfig.system.maintenanceMessage || 'The Student Portal is currently undergoing scheduled maintenance. Please check back shortly.'}
          </p>
          <button
            onClick={() => void signOutAll()}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const mods = platformConfig?.modules;
  if (mods && !bypassModules) {
    const path = location.pathname;
    const isBlockedByModule =
      ((path.startsWith('/team/launchpad') || path.startsWith('/student/launchpad')) && mods.launchpad === false) ||
      ((path.startsWith('/team/mentor-chat') || path.startsWith('/student/mentor-chat')) && mods.mentorChat === false) ||
      ((path.startsWith('/team/universities') || path.startsWith('/student/universities')) && mods.universities === false) ||
      (path.startsWith('/student/essays') && mods.essayTool === false) ||
      (path.startsWith('/student/competency-radar') && mods.competencyRadar === false) ||
      (path.startsWith('/team/batches') && mods.batches === false) ||
      (path.startsWith('/team/capacity-scheduler') && mods.capacityScheduler === false);
    if (isBlockedByModule) {
      return <Navigate to={isStudent ? '/student/dashboard' : '/team/dashboard'} replace />;
    }
  }

  if (!bypassLocks && allowedRoleType === 'team' && !canAccessTeamRoute(location.pathname, currentUser as any, permissionsMatrix, launchpadPermissions)) {
    return <Navigate to="/team/dashboard" replace />;
  }
  if (!bypassLocks && allowedRoleType === 'student' && !canAccessStudentRoute(location.pathname, permissionsMatrix, studentTabVisibility, currentUser)) {
    return <Navigate to="/student/dashboard" replace />;
  }

  return <Suspense fallback={<PageLoadingFallback />}>{children}</Suspense>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <DatabaseProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          
          {/* Student Routes */}
          <Route path="/student" element={<ProtectedRoute allowedRoleType="student"><AppLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="profile" element={<StudentProfile />} />
            <Route path="universities" element={<StudentUniversities />} />
            <Route path="schedules" element={<StudentSchedule />} />
            <Route path="vault" element={<StudentVault />} />
            <Route path="essays" element={<StudentEssays />} />
            <Route path="tasks" element={<StudentTasks />} />
            <Route path="competency-radar" element={<CompetencyRadar />} />
            <Route path="activity-log" element={<StudentActivityLog />} />
            <Route path="activity" element={<Navigate to="activity-log" replace />} />
            <Route path="launchpad" element={<StudentLaunchpad />} />
            <Route path="mentor-chat" element={<StudentMentorChat />} />
          </Route>

          {/* Team Routes */}
          <Route path="/team" element={<ProtectedRoute allowedRoleType="team"><AppLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<TeamDashboard />} />
            <Route path="scheduler" element={<TeamScheduler />} />
            <Route path="capacity-scheduler" element={<CapacityScheduler />} />
            <Route path="vault" element={<TeamVault />} />
            <Route path="evaluator" element={<Evaluator />} />
            <Route path="users" element={<TeamUsers />} />
            <Route path="batches" element={<Batches />} />
            <Route path="reports" element={<TeamReports />} />
            <Route path="report" element={<Navigate to="reports" replace />} />
            <Route path="analytics" element={<TeamAnalytics />} />
            <Route path="universities" element={<TeamUniversities />} />
            <Route path="launchpad" element={<TeamLaunchpad />} />
            <Route path="mentor-chat" element={<TeamMentorChatManager />} />
            <Route path="settings" element={<TeamSettings />} />
          </Route>

          {/* Fallback route */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
      </DatabaseProvider>
    </ErrorBoundary>
  );
}
