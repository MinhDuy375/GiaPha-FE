import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import chimLacTexture from "../assets/chimlac-background.png";

const recoveryNotes = [
  "Nhập đúng email bạn đã dùng khi đăng ký tài khoản.",
  "Kiểm tra cả thư mục Spam hoặc Quảng cáo nếu chưa thấy email.",
  "Sau khi đăng nhập bằng mật khẩu tạm thời, hãy đổi sang mật khẩu mới."
];

const IconMail = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const IconAlert = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 8v4m0 4h.01" />
  </svg>
);

const IconCheck = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12 4 4L19 6" />
  </svg>
);

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { forgotPassword } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim()) return;

    setError("");
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setSuccess(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="auth-page auth-heritage-page heritage-theme"
      style={{ "--chimlac-texture": `url("${chimLacTexture}")` }}
    >
      <aside className="auth-visual login-visual" aria-label="Lưu ý khi lấy lại mật khẩu">
        <div className="login-brand">
          <img className="login-brand-icon" src="/logotrans.png" alt="Logo Lạc Việt Gia Phả" />
          <div className="login-brand-copy">
            <span className="login-brand-name">Lạc Việt</span>
            <span className="login-brand-subtitle">Gia Phả</span>
          </div>
        </div>

        <div className="login-visual-center auth-notice-center">
          <section className="auth-notice-frame" aria-labelledby="recovery-notice-title">
            <h2 className="auth-notice-title" id="recovery-notice-title">Lưu ý khi lấy lại mật khẩu</h2>
            <ul className="auth-notice-list">
              {recoveryNotes.map(note => <li key={note}>{note}</li>)}
            </ul>
          </section>
        </div>
      </aside>

      <section className="auth-form-side login-form-side" aria-labelledby="recovery-heading">
        <div className="auth-card login-card recovery-card">
          <h1 className="auth-headline login-headline" id="recovery-heading">Lấy lại mật khẩu</h1>
          <p className="auth-subline login-subline">
            Nhập email đã đăng ký để nhận hướng dẫn khôi phục tài khoản.
          </p>

          {error && (
            <div className="alert alert-error recovery-alert" role="alert" aria-live="assertive">
              <IconAlert /><span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="recovery-success" role="status" aria-live="polite">
              <span className="recovery-success-icon"><IconCheck /></span>
              <h2>Đã gửi yêu cầu</h2>
              <p>
                Nếu email <strong>{email}</strong> tồn tại trong hệ thống, bạn sẽ nhận được mật khẩu tạm thời trong vài phút.
              </p>
            </div>
          ) : (
            <form className="recovery-form" onSubmit={handleSubmit} noValidate>
              <div className="form-group login-form-group">
                <label className="form-label login-label" htmlFor="forgot-email">Địa chỉ email</label>
                <div className="login-input-wrapper">
                  <span className="login-input-icon"><IconMail /></span>
                  <input
                    id="forgot-email"
                    type="email"
                    className="login-input"
                    placeholder="Nhập email đã đăng ký"
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    autoComplete="email"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <button className="login-submit recovery-submit" type="submit" disabled={loading} aria-busy={loading}>
                {loading ? (
                  <>
                    <span className="login-spinner" aria-hidden="true" />
                    <span>Đang gửi...</span>
                  </>
                ) : "Gửi hướng dẫn"}
              </button>
            </form>
          )}

          <div className="login-secondary-links recovery-secondary-links">
            <p><Link to="/login">Quay lại đăng nhập</Link></p>
          </div>
        </div>
      </section>
    </main>
  );
}
