import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import OfficerDashboard from './pages/OfficerDashboard';
import PersonnelPage from './pages/PersonnelPage';
import { DeploymentsPage, DutySchedulesPage, LeaveHistoryPage } from './pages/OperationsPage';
import AIPredictionsPage from './pages/AIPredictionsPage';
import { AlertsPage, FollowupsPage } from './pages/AlertsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import {
  PersonnelAssessmentPage,
  PersonnelDashboard,
  PersonnelHistoryPage,
  PersonnelResourcesPage,
  ProfilePage,
  WellnessMonitoringPage,
} from './pages/WellnessPages';
import { SettingsLogsPage, UserManagementPage } from './pages/AdminExtraPages';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Loading PersonnelCare AI...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const dest =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'welfare_officer'
        ? '/officer'
        : '/personnel';
    return <Navigate to={dest} replace />;
  }
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'welfare_officer') return <Navigate to="/officer" replace />;
  return <Navigate to="/personnel" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Administrator Routes */}
      <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/personnel" element={<ProtectedRoute allowedRoles={['admin']}><PersonnelPage /></ProtectedRoute>} />
      <Route path="/admin/deployments" element={<ProtectedRoute allowedRoles={['admin']}><DeploymentsPage /></ProtectedRoute>} />
      <Route path="/admin/duties" element={<ProtectedRoute allowedRoles={['admin']}><DutySchedulesPage /></ProtectedRoute>} />
      <Route path="/admin/leave" element={<ProtectedRoute allowedRoles={['admin']}><LeaveHistoryPage /></ProtectedRoute>} />
      <Route path="/admin/wellness" element={<ProtectedRoute allowedRoles={['admin']}><WellnessMonitoringPage /></ProtectedRoute>} />
      <Route path="/admin/predictions" element={<ProtectedRoute allowedRoles={['admin']}><AIPredictionsPage /></ProtectedRoute>} />
      <Route path="/admin/alerts" element={<ProtectedRoute allowedRoles={['admin']}><AlertsPage /></ProtectedRoute>} />
      <Route path="/admin/analytics" element={<ProtectedRoute allowedRoles={['admin']}><AnalyticsPage /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute allowedRoles={['admin']}><UserManagementPage /></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['admin']}><SettingsLogsPage /></ProtectedRoute>} />

      {/* Welfare Officer Routes */}
      <Route path="/officer" element={<ProtectedRoute allowedRoles={['welfare_officer']}><OfficerDashboard /></ProtectedRoute>} />
      <Route path="/officer/cases" element={<ProtectedRoute allowedRoles={['welfare_officer']}><PersonnelPage /></ProtectedRoute>} />
      <Route path="/officer/alerts" element={<ProtectedRoute allowedRoles={['welfare_officer']}><AlertsPage title="Assigned Welfare Alerts" /></ProtectedRoute>} />
      <Route path="/officer/followups" element={<ProtectedRoute allowedRoles={['welfare_officer']}><FollowupsPage /></ProtectedRoute>} />
      <Route path="/officer/predictions" element={<ProtectedRoute allowedRoles={['welfare_officer']}><AIPredictionsPage /></ProtectedRoute>} />
      <Route path="/officer/analytics" element={<ProtectedRoute allowedRoles={['welfare_officer']}><AnalyticsPage /></ProtectedRoute>} />
      <Route path="/officer/profile" element={<ProtectedRoute allowedRoles={['welfare_officer']}><ProfilePage /></ProtectedRoute>} />

      {/* Personnel Routes */}
      <Route path="/personnel" element={<ProtectedRoute allowedRoles={['personnel']}><PersonnelDashboard /></ProtectedRoute>} />
      <Route path="/personnel/profile" element={<ProtectedRoute allowedRoles={['personnel']}><ProfilePage /></ProtectedRoute>} />
      <Route path="/personnel/assessment" element={<ProtectedRoute allowedRoles={['personnel']}><PersonnelAssessmentPage /></ProtectedRoute>} />
      <Route path="/personnel/history" element={<ProtectedRoute allowedRoles={['personnel']}><PersonnelHistoryPage /></ProtectedRoute>} />
      <Route path="/personnel/resources" element={<ProtectedRoute allowedRoles={['personnel']}><PersonnelResourcesPage /></ProtectedRoute>} />

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
