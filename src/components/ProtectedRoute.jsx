import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import Button from './ui/Button';

const ProtectedRoute = ({ children, requiresTree = true, requiredPermission = null, requiresSystemAdmin = false }) => {
  const { isAuthenticated, loading, user } = useAuth();
  const { currentTreeId, hasPermission } = useFamilyTree();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#0a0e17', color: '#fff' }}>
        <div>Đang tải thông tin phiên làm việc...</div>
      </div>
    );
  }

  // 1. Kiểm tra đăng nhập
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiresSystemAdmin && user?.systemRole !== 'system_admin') {
    return <Navigate to="/" replace />;
  }
  if (!requiresSystemAdmin && requiresTree && user?.systemRole === 'system_admin') {
    return <Navigate to="/system-admin" replace />;
  }

  // 2. Kiểm tra xem đã chọn dòng họ chưa (nếu route yêu cầu)
  if (requiresTree && !currentTreeId) {
    return <Navigate to="/select-tree" replace />;
  }

  // 3. Kiểm tra permission cụ thể trong dòng họ hiện tại
  // requiredPermission: một mã quyền, hoặc mảng mã quyền (chỉ cần có một trong số đó).
  const requiredList = Array.isArray(requiredPermission) ? requiredPermission : requiredPermission ? [requiredPermission] : [];
  if (requiredList.length && !requiredList.some(code => hasPermission(code))) {
    return (
      <div className="forbidden-page">
        <p className="forbidden-code">403</p>
        <h1 className="forbidden-title">Bạn không có quyền xem trang này</h1>
        <p className="forbidden-text">Liên hệ trưởng tộc hoặc quản trị viên dòng họ nếu bạn cần được cấp quyền.</p>
        <Button variant="outline" color="neutral" onClick={() => window.history.back()}>Quay lại trang trước</Button>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;