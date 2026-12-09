import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useFamilyTree } from "../contexts/FamilyTreeContext";
import authService from "../services/authService";
import chimLacTexture from "../assets/chimlac-background.png";
import cloudOrnament from "../assets/cloud-ornament.png";
import "../styles/login.css";

const quotes = [
  {
    lines: ["Con người có tổ có tông,", "Như cây có cội, như sông có nguồn."],
    source: "Ca dao Việt Nam"
  },
  {
    lines: ["Công cha như núi Thái Sơn,", "Nghĩa mẹ như nước trong nguồn chảy ra."],
    source: "Ca dao Việt Nam"
  },
  {
    lines: ["Anh em như thể tay chân,", "Rách lành đùm bọc, dở hay đỡ đần."],
    source: "Ca dao Việt Nam"
  }
];
const quoteFadeDuration = 700;

const IconUser = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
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

export default function Login() {
  const [emailOrUsername, setEmailOrUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberLogin, setRememberLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [quoteVisible, setQuoteVisible] = useState(true);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const quoteTimeout = useRef(null);
  const activeQuote = useRef(0);
  const { login } = useAuth();
  const { selectTree, clearSelectedTree } = useFamilyTree();
  const navigate = useNavigate();

  const changeQuote = useCallback((nextIndex) => {
    if (nextIndex === activeQuote.current) return;
    window.clearTimeout(quoteTimeout.current);
    activeQuote.current = nextIndex;
    setQuoteVisible(false);
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    quoteTimeout.current = window.setTimeout(() => {
      setQuoteIndex(nextIndex);
      setQuoteVisible(true);
      quoteTimeout.current = null;
    }, prefersReducedMotion ? 0 : quoteFadeDuration);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(
      () => changeQuote((activeQuote.current + 1) % quotes.length),
      10000
    );
    return () => window.clearInterval(interval);
  }, [changeQuote]);

  useEffect(() => () => window.clearTimeout(quoteTimeout.current), []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const identity = emailOrUsername.trim();
    const nextEmailError = identity ? "" : "Vui lòng nhập email hoặc tên đăng nhập.";
    const nextPasswordError = password ? "" : "Vui lòng nhập mật khẩu.";
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setError("");

    if (nextEmailError || nextPasswordError) return;

    setLoading(true);
    try {
      const data = await login(identity, password, rememberLogin);
      clearSelectedTree();
      if (data.user.mustChangePassword) {
        navigate("/change-password");
      } else if (data.user.systemRole === "system_admin") {
        navigate("/system-admin");
      } else if (!data.familyTrees || data.familyTrees.length === 0) {
        navigate("/onboarding");
      } else {
        const lastFamilyTreeId = authService.getLastFamilyTreeId(data.user);
        const lastTree = data.familyTrees.find(
          tree => String(tree.familyTreeId) === String(lastFamilyTreeId)
        );
        if (lastTree) {
          try {
            await selectTree(lastTree.familyTreeId, lastTree.name);
            navigate("/");
          } catch {
            navigate("/select-tree");
          }
        } else {
          if (lastFamilyTreeId) authService.clearLastFamilyTree(data.user);
          const hasJoinRequest = data.joinRequests?.some(
            request => request.status === "Pending" || request.status === "Rejected"
          );
          navigate(hasJoinRequest ? "/onboarding" : "/select-tree");
        }
      }
    } catch (loginError) {
      setError(loginError.response?.data?.message || "Thông tin đăng nhập không chính xác. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const quote = quotes[quoteIndex];

  return (
    <main
      className="auth-page auth-heritage-page heritage-theme"
      style={{ "--chimlac-texture": `url("${chimLacTexture}")` }}
    >
      <aside className="auth-visual login-visual" aria-label="Thông điệp về cội nguồn">
        <div className="login-brand">
          <img className="login-brand-icon" src="/logotrans.png" alt="Logo Lạc Việt Gia Phả" />
          <div className="login-brand-copy">
            <span className="login-brand-name">Lạc Việt</span>
            <span className="login-brand-subtitle">Gia Phả</span>
          </div>
        </div>

        <div className="login-visual-center">
          <figure className="login-quote-frame" aria-live="polite">
            <span className="login-quote-corner is-top-left" aria-hidden="true" />
            <span className="login-quote-corner is-top-right" aria-hidden="true" />
            <span className="login-quote-corner is-bottom-left" aria-hidden="true" />
            <span className="login-quote-corner is-bottom-right" aria-hidden="true" />
            <blockquote className={`login-quote-copy login-quote-text${quoteVisible ? "" : " is-fading"}`}>
              {quote.lines.map(line => <span key={line}>{line}</span>)}
            </blockquote>
            <div className="login-quote-divider" />
            <figcaption className={`login-quote-copy login-quote-source${quoteVisible ? "" : " is-fading"}`}>
              {quote.source}
            </figcaption>
          </figure>
          <div className="login-quote-dots" role="group" aria-label="Chọn câu trích dẫn">
            {quotes.map((item, index) => (
              <button
                key={item.lines[0]}
                type="button"
                className={`login-quote-dot${quoteIndex === index ? " is-active" : ""}`}
                onClick={() => changeQuote(index)}
                aria-label={`Hiển thị câu ${index + 1}`}
                aria-pressed={quoteIndex === index}
              />
            ))}
          </div>
        </div>
      </aside>

      <section className="auth-form-side login-form-side" aria-labelledby="login-heading">
        <div className="auth-card login-card">
          <h1 className="auth-headline login-headline" id="login-heading">Chào mừng trở lại</h1>
          <p className="auth-subline login-subline">Đăng nhập để tiếp tục gìn giữ câu chuyện gia đình.</p>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group login-form-group">
              <label className="form-label login-label" htmlFor="login-identity">Email hoặc tên đăng nhập</label>
              <div className={`login-input-wrapper${emailError ? " has-error" : ""}`}>
                <span className="login-input-icon"><IconUser /></span>
                <input
                  id="login-identity"
                  className="login-input"
                  type="text"
                  placeholder="Nhập email hoặc tên đăng nhập"
                  value={emailOrUsername}
                  onChange={event => {
                    setEmailOrUsername(event.target.value);
                    if (emailError) setEmailError("");
                  }}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck="false"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? "login-identity-error" : undefined}
                  required
                />
              </div>
              {emailError && <p className="login-field-error" id="login-identity-error">{emailError}</p>}
            </div>

            <div className="form-group login-form-group">
              <label className="form-label login-label" htmlFor="login-password">Mật khẩu</label>
              <div className={`login-input-wrapper${passwordError ? " has-error" : ""}`}>
                <span className="login-input-icon"><IconLock /></span>
                <input
                  id="login-password"
                  className="login-input has-suffix"
                  type={showPassword ? "text" : "password"}
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={event => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError("");
                  }}
                  autoComplete="current-password"
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? "login-password-error" : undefined}
                  required
                />
                <button
                  className="login-password-toggle"
                  type="button"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPassword}
                >
                  <IconEye crossed={showPassword} />
                </button>
              </div>
              {passwordError && <p className="login-field-error" id="login-password-error">{passwordError}</p>}
            </div>

            <div className="login-form-options">
              <label className="login-remember">
                <input
                  type="checkbox"
                  checked={rememberLogin}
                  onChange={event => setRememberLogin(event.target.checked)}
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>
              <Link className="login-text-link" to="/forgot-password">Quên mật khẩu?</Link>
            </div>

            {error && <div className="login-server-error" role="alert" aria-live="assertive">{error}</div>}

            <button className="login-submit" type="submit" disabled={loading} aria-busy={loading}>
              {loading ? (
                <>
                  <span className="login-spinner" aria-hidden="true" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <>
                  <img className="login-submit-icon" src={cloudOrnament} alt="" />
                  <span>Đăng nhập</span>
                </>
              )}
            </button>
          </form>

          <div className="login-secondary-links">
            <p>Chưa có tài khoản? <Link to="/register">Đăng ký tài khoản</Link></p>
          </div>
        </div>
      </section>
    </main>
  );
}
