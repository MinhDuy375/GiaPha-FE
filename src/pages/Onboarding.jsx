import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import familyTreeService from "../services/familyTreeService";
import "../styles/onboarding.css";

const IconTree = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22V12M12 12 5 7M12 12l7-5M5 7V4M19 7V4M5 7l-2 0M19 7l2 0" />
  </svg>
);
const IconKey = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
  </svg>
);
const IconAlert = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

export default function Onboarding() {
  const [mode, setMode] = useState("create"); // "create" | "join"
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [joinRequests, setJoinRequests] = useState([]);
  const { user } = useAuth();
  const navigate = useNavigate();

  const loadJoinRequests = async () => {
    try {
      setJoinRequests(await familyTreeService.getMyJoinRequests());
    } catch {
      setJoinRequests([]);
    }
  };

  useEffect(() => {
    Promise.resolve().then(loadJoinRequests);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!value.trim()) return;
    setError(""); setSuccess(""); setLoading(true);
    try {
      if (mode === "create") {
        // Tạo dòng họ mới
        await familyTreeService.createTree(value.trim(), '');
        navigate("/select-tree");
      } else {
        // Tham gia bằng mã
        const result = await familyTreeService.joinTree(value);
        if (result.status === 'Pending') {
          setSuccess(result.message);
          setValue("");
          await loadJoinRequests();
        } else {
          navigate("/select-tree");
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || "Có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onb-page">
      <div className="onb-wrap">
        <header className="onb-head">
          <p className="onb-brand">Lạc Việt Gia Phả</p>
          <h1 className="onb-title">Xin chào, {user?.fullName || user?.username}</h1>
          <p className="onb-sub">Tài khoản của bạn chưa thuộc dòng họ nào. Hãy lập gia phả mới hoặc tham gia một dòng họ đã có.</p>
        </header>

        <section className="onb-card">
          <div className="onb-switch" role="tablist" aria-label="Chọn cách bắt đầu">
            <button
              type="button" role="tab" aria-selected={mode === "create"}
              className={mode === "create" ? "is-active" : ""}
              onClick={() => { setMode("create"); setValue(""); setError(""); }}
            >
              Lập gia phả mới
            </button>
            <button
              type="button" role="tab" aria-selected={mode === "join"}
              className={mode === "join" ? "is-active" : ""}
              onClick={() => { setMode("join"); setValue(""); setError(""); }}
            >
              Tham gia bằng mã
            </button>
          </div>

          <div className="onb-intro">
            {mode === "create" ? (
              <>
                <h2>Tên dòng họ</h2>
                <p>Bạn sẽ là người quản trị đầu tiên và có thể mời thêm người thân sau.</p>
              </>
            ) : (
              <>
                <h2>Mã tham gia</h2>
                <p>Mã gồm 6 ký tự, do trưởng tộc hoặc quản trị viên dòng họ cung cấp.</p>
              </>
            )}
          </div>

          {joinRequests.map(request => (
            <div key={`${request.familyTreeId}-${request.statusText}`} className={`alert ${request.statusText === 'Rejected' ? 'alert-error' : 'alert-success'}`} role="status" style={{ marginBottom: 16 }}>
              {request.statusText === 'Rejected'
                ? `Yêu cầu tham gia gia phả "${request.familyTreeName}" đã bị từ chối. Bạn có thể gửi lại yêu cầu bằng mã gia phả.`
                : `Yêu cầu tham gia gia phả "${request.familyTreeName}" đang chờ quản trị viên duyệt.`}
            </div>
          ))}

          {error && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
              <IconAlert /><span>{error}</span>
            </div>
          )}
          {success && (
            <div className="alert alert-success" role="status" style={{ marginBottom: 16 }}>
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="onb-field">
              <span className="onb-field-icon">{mode === "create" ? <IconTree /> : <IconKey />}</span>
              <input
                type="text"
                className={mode === "join" ? "is-code" : ""}
                placeholder={mode === "create" ? "VD: Họ Nguyễn Văn – Nam Định" : "VD: A1B2C3"}
                aria-label={mode === "create" ? "Tên dòng họ" : "Mã tham gia"}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={loading || !value.trim()}
            >
              {loading ? (
                <span className="spinner" aria-label="Đang xử lý..." />
              ) : (
                mode === "create" ? "Tạo gia phả" : "Gửi yêu cầu tham gia"
              )}
            </button>
          </form>
        </section>

        <p className="onb-foot">Sau này bạn vẫn có thể tham gia thêm dòng họ khác.</p>
      </div>
    </div>
  );
}
