import Navbar from '../components/Navbar';
import UiShowcase from './uiShowcase/UiShowcase';

// Trang xem bộ component dùng chung (không cần chọn dòng họ).
export default function UiKit() {
  return (
    <div className="page">
      <Navbar />
      <main className="page-content">
        <UiShowcase />
      </main>
    </div>
  );
}
