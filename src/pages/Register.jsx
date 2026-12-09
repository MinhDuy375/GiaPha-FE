import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import chimLacTexture from "../assets/chimlac-background.png";
import { PasswordStrength } from "../components/PasswordInputs";
import { PASSWORD_MIN_LENGTH, validatePassword } from "../utils/passwordRules";

const registerNotes = [
  "Dùng email đang hoạt động để xác nhận và khôi phục tài khoản.",
  `Mật khẩu cần tối thiểu ${PASSWORD_MIN_LENGTH} ký tự; nên kết hợp chữ hoa và chữ số.`,
  "Sau khi đăng ký, bạn có thể tạo gia phả hoặc gửi yêu cầu tham gia dòng họ."
];

const IconUser = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const IconMail = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const IconLock = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconEye = ({ crossed = false }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {crossed ? (
      <>
        <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
        <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c7 0 10 7 10 7a14 14 0 0 1-3.1 4.1M6.2 6.2C3.5 8 2 12 2 12s3 7 10 7a10.7 10.7 0 0 0 2.1-.2" />
      </>
    ) : (
      <>
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    )}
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

export default function Register() {
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const setField = (field) => (event) => {
    setForm(current => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.fullName.trim() || !form.email || !form.password) return;
    const passwordError = validatePassword(form.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setError("");
    setLoading(true);
    try {
      await register(form.fullName, form.email, form.password);
      setSuccess(true);
      setTimeout(() => navigate("/login"), 2200);
    } catch (registerError) {
      setError(registerError.response?.data?.message || "Đăng ký thất bại. Vui lòng kiểm tra lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="auth-page auth-heritage-page heritage-theme"
      style={{ "--chimlac-texture": `url("${chimLacTexture}")` }}
    >
      <aside className="auth-visual login-visual" aria-label="Lưu ý khi đăng ký tài khoản">
        <div className="login-brand">
          <img className="login-brand-icon" src="/logotrans.png" alt="Logo Lạc Việt Gia Phả" />
          <div className="login-brand-copy">
            <span className="login-brand-name">Lạc Việt</span>
            <span className="login-brand-subtitle">Gia Phả</span>
          </div>
        </div>

        <div className="login-visual-center auth-notice-center">
          <section className="auth-notice-frame" aria-labelledby="register-notice-title">
            <h2 className="auth-notice-title" id="register-notice-title">Lưu ý khi đăng ký</h2>
            <ul className="auth-notice-list">
              {registerNotes.map(note => <li key={note}>{note}</li>)}
            </ul>
          </section>
        </div>
      </aside>

      <section className="auth-form-side login-form-side" aria-labelledby="register-heading">
        <div className="auth-card login-card register-card">
          <h1 className="auth-headline login-headline" id="register-heading">Tạo tài khoản</h1>
          <p className="auth-subline login-subline">Điền thông tin để bắt đầu gìn giữ ký ức dòng họ.</p>

          {error && (
            <div className="alert alert-error register-alert" role="alert" aria-live="assertive">
              <IconAlert /><span>{error}</span>
            </div>
          )}
          {success && (
            <div className="alert alert-success register-alert" role="status" aria-live="polite">
              <IconCheck /><span>Đăng ký thành công! Đang chuyển hướng...</span>
            </div>
          )}

          <form className="register-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group login-form-group">
              <label className="form-label login-label" htmlFor="reg-fullname">Tên gọi của bạn</label>
              <div className="login-input-wrapper">
                <span className="login-input-icon"><IconUser /></span>
                <input
                  id="reg-fullname"
                  type="text"
                  className="login-input"
                  placeholder="Nguyễn Văn A"
                  value={form.fullName}
                  onChange={setField("fullName")}
                  autoComplete="name"
                  required
                />
              </div>
            </div>

            <div className="form-group login-form-group">
              <label className="form-label login-label" htmlFor="reg-email">Email</label>
              <div className="login-input-wrapper">
                <span className="login-input-icon"><IconMail /></span>
                <input
                  id="reg-email"
                  type="email"
                  className="login-input"
                  placeholder="you@email.com"
                  value={form.email}
                  onChange={setField("email")}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="form-group login-form-group">
              <label className="form-label login-label" htmlFor="reg-password">Mật khẩu</label>
              <div className="login-input-wrapper">
                <span className="login-input-icon"><IconLock /></span>
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  className="login-input has-suffix"
                  placeholder={`Tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`}
                  value={form.password}
                  onChange={setField("password")}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPassword}
                >
                  <IconEye crossed={showPassword} />
                </button>
              </div>
              <PasswordStrength password={form.password} />
            </div>

            <button type="submit" className="login-submit register-submit" disabled={loading || success} aria-busy={loading}>
              {loading ? (
                <>
                  <span className="login-spinner" aria-hidden="true" />
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : "Tạo tài khoản"}
            </button>
          </form>

          <div className="login-secondary-links register-secondary-links">
            <p>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
          </div>
        </div>
      </section>
    </main>
  );
}
