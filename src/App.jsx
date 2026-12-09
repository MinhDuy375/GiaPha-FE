import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { FamilyTreeProvider } from './contexts/FamilyTreeContext';
import { MessagingProvider } from './contexts/MessagingContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { FeedbackProvider } from './components/ui';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ChangePassword from './pages/ChangePassword';
import Onboarding from './pages/Onboarding';
import SelectTree from './pages/SelectTree';
import Dashboard from './pages/Dashboard';
import Permissions from './pages/Permissions';
import Profile from './pages/Profile';
import FamilyTree from './pages/FamilyTree';
import FamilyTreeBuilder from './pages/FamilyTreeBuilder';
import Members from './pages/Members';
import Relationships from './pages/Relationships';
import Statistics from './pages/Statistics';
import Events from './pages/Events';
import Kinship from './pages/Kinship';
import Gallery from './pages/Gallery';
import Membership from './pages/Membership';
import Users from './pages/Users';
import ImportExport from './pages/ImportExport';
import FamilyInformation from './pages/FamilyInformation';
const DeceasedProfiles = lazy(() => import('./pages/DeceasedProfiles'));
const AncestralHalls = lazy(() => import('./pages/AncestralHalls'));
const FamilyHistory = lazy(() => import('./pages/FamilyHistory'));
const FamilyDocuments = lazy(() => import('./pages/FamilyDocuments'));
const FinanceFunds = lazy(() => import('./pages/finance/FinanceFunds'));
const FinanceCampaigns = lazy(() => import('./pages/finance/FinanceCampaigns'));
const FinanceCampaignDetail = lazy(() => import('./pages/finance/FinanceCampaignDetail'));
const FinanceTransactions = lazy(() => import('./pages/finance/FinanceTransactions'));
const FinanceReports = lazy(() => import('./pages/finance/FinanceReports'));
const MemberDetail = lazy(() => import('./pages/MemberDetail'));
const Messages = lazy(() => import('./pages/Messages'));
import SystemAdminDashboard from './pages/SystemAdminDashboard';
import SystemAdminAccounts from './pages/SystemAdminAccounts';
import SystemAdminFamilies from './pages/SystemAdminFamilies';
import SystemAdminMasterData from './pages/SystemAdminMasterData';
import SystemAdminMenus from './pages/SystemAdminMenus';
// Bong bóng chatbot đang tạm tắt. Bật lại: import ChatWidget từ './components/ChatWidget' và render <ChatWidget /> sau <Routes>.
import Guide from './pages/Guide';
const UiKit = lazy(() => import('./pages/UiKit'));

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
      <FeedbackProvider>
      <FamilyTreeProvider>
      <MessagingProvider>
        <Router>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/system-admin" element={<ProtectedRoute requiresTree={false} requiresSystemAdmin><SystemAdminDashboard /></ProtectedRoute>} />
            <Route path="/system-admin/accounts" element={<ProtectedRoute requiresTree={false} requiresSystemAdmin><SystemAdminAccounts /></ProtectedRoute>} />
            <Route path="/system-admin/families" element={<ProtectedRoute requiresTree={false} requiresSystemAdmin><SystemAdminFamilies /></ProtectedRoute>} />
            <Route path="/system-admin/master-data" element={<ProtectedRoute requiresTree={false} requiresSystemAdmin><SystemAdminMasterData /></ProtectedRoute>} />
            <Route path="/system-admin/menus" element={<ProtectedRoute requiresTree={false} requiresSystemAdmin><SystemAdminMenus /></ProtectedRoute>} />

            {/* Semi-protected: cần đăng nhập nhưng chưa cần chọn dòng họ */}
            <Route
              path="/change-password"
              element={
                <ProtectedRoute requiresTree={false}>
                  <ChangePassword />
                </ProtectedRoute>
              }
            />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute requiresTree={false}>
                  <Onboarding />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ui-kit"
              element={
                <ProtectedRoute requiresTree={false}>
                  <Suspense fallback={null}><UiKit /></Suspense>
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute requiresTree={false}>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/family-tree"
              element={
                <ProtectedRoute requiresTree={true} requiredPermission="tree_view.view">
                  <FamilyTree />
                </ProtectedRoute>
              }
            />
            <Route
              path="/family-tree-builder"
              element={
                <ProtectedRoute requiresTree={true} requiredPermission="tree_builder.view">
                  <FamilyTreeBuilder />
                </ProtectedRoute>
              }
            />
            <Route
              path="/members"
              element={
                <ProtectedRoute requiresTree={true} requiredPermission="member_list.view">
                  <Members />
                </ProtectedRoute>
              }
            />
            <Route path="/members/:id" element={<ProtectedRoute requiresTree={true} requiredPermission="member_list.view"><Suspense fallback={<div className="page-content">Đang tải hồ sơ thành viên...</div>}><MemberDetail /></Suspense></ProtectedRoute>} />
            <Route
              path="/relationships"
              element={
                <ProtectedRoute requiresTree={true} requiredPermission="relationship.view">
                  <Relationships />
                </ProtectedRoute>
              }
            />
            <Route
              path="/statistics"
              element={
                <ProtectedRoute requiresTree={true} requiredPermission="statistics.view">
                  <Statistics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/events"
              element={
                <ProtectedRoute requiresTree={true} requiredPermission="event.view">
                  <Events />
                </ProtectedRoute>
              }
            />
            <Route path="/guide" element={<ProtectedRoute requiresTree={true}><Guide /></ProtectedRoute>} />
            <Route path="/kinship" element={<ProtectedRoute requiresTree={true} requiredPermission="kinship.view"><Kinship /></ProtectedRoute>} />
            <Route path="/gallery" element={<ProtectedRoute requiresTree={true} requiredPermission="gallery.view"><Gallery /></ProtectedRoute>} />
            <Route path="/membership" element={<ProtectedRoute requiresTree={true} requiredPermission="membership.view"><Membership /></ProtectedRoute>} />
            <Route path="/users" element={<ProtectedRoute requiresTree={true} requiredPermission="user.view"><Users /></ProtectedRoute>} />
            <Route path="/import-export" element={<ProtectedRoute requiresTree={true} requiredPermission="import_export.view"><ImportExport /></ProtectedRoute>} />
            <Route path="/family-information" element={<ProtectedRoute requiresTree={true} requiredPermission="family_info.view"><FamilyInformation /></ProtectedRoute>} />
            <Route path="/deceased-profiles" element={<ProtectedRoute requiresTree={true} requiredPermission="deceased_profile.view"><Suspense fallback={<div className="page-content">Đang tải phân hệ người đã mất...</div>}><DeceasedProfiles /></Suspense></ProtectedRoute>} />
            <Route path="/ancestral-halls" element={<ProtectedRoute requiresTree={true}><Suspense fallback={<div className="page-content">Đang tải danh sách nhà thờ...</div>}><AncestralHalls /></Suspense></ProtectedRoute>} />
            <Route path="/family-history" element={<ProtectedRoute requiresTree={true} requiredPermission="family_history.view"><Suspense fallback={<div className="page-content">Đang tải lịch sử dòng họ...</div>}><FamilyHistory /></Suspense></ProtectedRoute>} />
            <Route path="/family-documents" element={<ProtectedRoute requiresTree={true} requiredPermission="family_document.view"><Suspense fallback={<div className="page-content">Đang tải tư liệu dòng họ...</div>}><FamilyDocuments /></Suspense></ProtectedRoute>} />
            <Route path="/finance/funds" element={<ProtectedRoute requiresTree={true} requiredPermission={['finance_fund.view', 'finance_fund.manage']}><Suspense fallback={<div className="page-content">Đang tải danh mục quỹ...</div>}><FinanceFunds /></Suspense></ProtectedRoute>} />
            <Route path="/finance/campaigns" element={<ProtectedRoute requiresTree={true} requiredPermission={['finance_campaign.view', 'finance_campaign.manage']}><Suspense fallback={<div className="page-content">Đang tải đợt thu...</div>}><FinanceCampaigns /></Suspense></ProtectedRoute>} />
            <Route path="/finance/campaigns/:id" element={<ProtectedRoute requiresTree={true} requiredPermission={['finance_campaign.view', 'finance_campaign.manage']}><Suspense fallback={<div className="page-content">Đang tải đợt thu...</div>}><FinanceCampaignDetail /></Suspense></ProtectedRoute>} />
            <Route path="/finance/income" element={<ProtectedRoute requiresTree={true} requiredPermission={['finance_income.view', 'finance_income.manage']}><Suspense fallback={<div className="page-content">Đang tải phiếu thu...</div>}><FinanceTransactions key="income" type={1} /></Suspense></ProtectedRoute>} />
            <Route path="/finance/expense" element={<ProtectedRoute requiresTree={true} requiredPermission={['finance_expense.view', 'finance_expense.manage', 'finance_expense.approve']}><Suspense fallback={<div className="page-content">Đang tải phiếu chi...</div>}><FinanceTransactions key="expense" type={2} /></Suspense></ProtectedRoute>} />
            <Route path="/finance/reports" element={<ProtectedRoute requiresTree={true} requiredPermission={['finance_report.view', 'finance_ledger.view', 'finance_period.close', 'finance_period.reopen']}><Suspense fallback={<div className="page-content">Đang tải báo cáo tài chính...</div>}><FinanceReports /></Suspense></ProtectedRoute>} />
            <Route path="/messages" element={<ProtectedRoute requiresTree={true} requiredPermission="messaging.use"><Suspense fallback={<div className="page-content">Đang tải tin nhắn...</div>}><Messages /></Suspense></ProtectedRoute>} />
            <Route path="/messages/:conversationId" element={<ProtectedRoute requiresTree={true} requiredPermission="messaging.use"><Suspense fallback={<div className="page-content">Đang tải tin nhắn...</div>}><Messages /></Suspense></ProtectedRoute>} />
            <Route
              path="/select-tree"
              element={
                <ProtectedRoute requiresTree={false}>
                  <SelectTree />
                </ProtectedRoute>
              }
            />

            {/* Protected Routes (Requires Auth + Requires selecting a FamilyTree first) */}
            <Route
              path="/"
              element={
                <ProtectedRoute requiresTree={true}>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/permissions"
              element={
                <ProtectedRoute requiresTree={true} requiredPermission="role_group.view">
                  <Permissions />
                </ProtectedRoute>
              }
            />

            {/* Fallback redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </MessagingProvider>
      </FamilyTreeProvider>
      </FeedbackProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;