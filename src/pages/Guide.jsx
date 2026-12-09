import Navbar from '../components/Navbar';
import UiShowcase from './uiShowcase/UiShowcase';

// Trang hướng dẫn sử dụng — tạm thời hiển thị bộ component dùng chung để kiểm tra giao diện.
export default function Guide() {
  return (
    <div className="page">
      <Navbar />
      <main className="page-content">
        <UiShowcase />
      </main>
    </div>
  );
}
