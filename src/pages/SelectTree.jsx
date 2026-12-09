import { Alert, Button, Icon, ModalShell, Spinner, TextField, useFeedback } from '../components/ui';
import { normalizeText } from '../components/ui/internal/utils';
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useFamilyTree } from "../contexts/FamilyTreeContext";
import { useAuth } from "../contexts/AuthContext";
import familyTreeService from "../services/familyTreeService";
import authService from "../services/authService";
import chimLacTexture from "../assets/chimlac-background.png";

const IconArrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);
const getTreeSubtitle = (tree) => {
  const locations = [tree.origin, tree.address].filter(Boolean);
  return locations.join(" · ") || tree.description || "Chưa cập nhật quê quán / chi nhánh";
};

const roleChipClass = (role) => {
  const value = (role || "").toLowerCase();
  if (value.includes("admin") || value.includes("quản trị")) return "st-chip st-chip-admin";
  if (value.includes("editor") || value.includes("biên tập")) return "st-chip st-chip-editor";
  return "st-chip st-chip-member";
};

const requestStatus = (status) => {
  const value = String(status ?? "");
  if (value === "0" || value.toLowerCase() === "pending") return { label: "Chờ phê duyệt", className: "st-chip st-chip-amber" };
  if (value === "2" || value.toLowerCase() === "rejected") return { label: "Từ chối", className: "st-chip st-chip-muted" };
  return { label: value || "Đang xử lý", className: "st-chip st-chip-muted" };
};

export default function SelectTree() {
  const [trees, setTrees] = useState([]);
  const [joinRequests, setJoinRequests] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openModal, setOpenModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [openJoinModal, setOpenJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinSuccess, setJoinSuccess] = useState("");
  const [joinError, setJoinError] = useState("");
  const { selectTree, clearSelectedTree } = useFamilyTree();
  const { toast } = useFeedback();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const fetchTreeData = useCallback(async () => Promise.all([
    familyTreeService.getMyTrees(),
    familyTreeService.getMyJoinRequests().catch(() => []),
  ]), []);

  const refreshTrees = useCallback(async () => {
    setLoading(true);
    try {
      const [treeData, requestData] = await fetchTreeData();
      setTrees(treeData);
      setJoinRequests(Array.isArray(requestData) ? requestData : []);
    } catch {
      setError("Không thể tải danh sách gia phả.");
    } finally {
      setLoading(false);
    }
  }, [fetchTreeData]);

  useEffect(() => {
    clearSelectedTree();
    let active = true;
    fetchTreeData()
      .then(([treeData, requestData]) => {
        if (!active) return;
        setTrees(treeData);
        setJoinRequests(Array.isArray(requestData) ? requestData : []);
      })
      .catch(() => {
        if (active) setError("Không thể tải danh sách gia phả.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clearSelectedTree, fetchTreeData]);

  const handleSelect = async (tree) => {
    try {
      await selectTree(tree.familyTreeId, tree.name);
      authService.rememberLastFamilyTree(user, tree.familyTreeId);
      navigate("/");
    } catch {
      setError("Có lỗi xảy ra khi truy cập dòng họ này.");
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreateLoading(true);
    try {
      await familyTreeService.createTree(newName);
      setOpenModal(false);
      setNewName("");
      toast.success("Đã tạo gia phả mới.");
      refreshTrees();
    } catch {
      setError("Không thể tạo gia phả mới.");
    } finally {
      setCreateLoading(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoinLoading(true);
    setJoinError("");
    setJoinSuccess("");
    try {
      const result = await familyTreeService.joinTree(joinCode);
      if (result.status === "Pending" || result.message) {
        setJoinSuccess(result.message || "Yêu cầu tham gia đã được gửi. Chờ quản trị viên duyệt.");
        setJoinCode("");
        await refreshTrees();
      } else {
        setOpenJoinModal(false);
        setJoinCode("");
        setJoinSuccess("");
        await refreshTrees();
      }
    } catch (err) {
      setJoinError(err.response?.data?.message || "Mã tham gia không hợp lệ hoặc đã xảy ra lỗi.");
    } finally {
      setJoinLoading(false);
    }
  };

  const displayName = user?.fullName || user?.username || user?.email || "Nguoidung";
  const filteredTrees = trees.filter((tree) => {
    const query = normalizeText(search);
    return !query || normalizeText(`${tree.name} ${getTreeSubtitle(tree)}`).includes(query);
  });

  return (
    <div
      className="select-tree-page"
      role="main"
      style={{ "--chimlac-texture": `url("${chimLacTexture}")` }}
    >
      <style>{`
        /* --- CHUNG & RESET CHUẨN --- */
        .select-tree-page {
          position: relative;
          isolation: isolate;
          min-height: 100vh;
          background-color: var(--color-bg);
          color: var(--color-text-primary);
          font-family: var(--font-sans, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
        }
        .select-tree-page::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 0;
          background-image: var(--chimlac-texture);
          background-repeat: repeat;
          background-size: 240px 147px;
          opacity: 0.025;
          pointer-events: none;
        }

        .st-navbar {
          position: sticky;
          z-index: 1;
          background-color: var(--color-surface);
          border-bottom: 1px solid var(--color-border);
          top: 0;
        }
        .st-navbar-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 20px;
          height: 48px;
          max-width: 1100px;
          margin: 0 auto;
          width: 100%;
          box-sizing: border-box;
        }
        .st-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-weight: 800;
          font-size: 1.1rem;
          color: var(--color-primary);
          text-decoration: none;
        }
        .st-brand img {
          height: 32px;
          width: auto;
        }
        .st-nav-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .st-btn-logout {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: transparent;
          border: 1px solid var(--color-border);
          color: var(--color-text-secondary);
          padding: 8px 16px;
          border-radius: 999px;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .st-btn-logout:hover {
          background-color: #F3ECE2;
          color: var(--color-primary);
          border-color: var(--color-primary);
        }

        /* Chips */
        .st-chip {
          display: inline-block;
          padding: 3px 10px;
          border-radius: 12px;
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }
        .st-chip-admin { background: var(--color-accent-bg); color: #9A6B16; border: 1px solid #E2D4B7; }
        .st-chip-editor { background: #FFFBEB; color: #D97706; border: 1px solid #FCD34D; }
        .st-chip-member { background: #F0FDF4; color: #16A34A; border: 1px solid #86EFAC; }
        .st-chip-amber { background: #FFFBEB; color: #D97706; border: 1px solid #FCD34D; }
        .st-chip-muted { background: #F3F4F6; color: #6B7280; border: 1px solid #E5E7EB; }
        /* Modal Overlay */
        .st-modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(var(--shadow-rgb), 0.55);
          backdrop-filter: blur(4px);
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .st-modal {
          background: var(--color-surface);
          border-radius: 18px;
          width: 100%;
          max-width: 480px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
          border: 1px solid var(--color-border);
          overflow: hidden;
          animation: stModalFadeIn 0.25s ease-out;
        }
        @keyframes stModalFadeIn {
          from { opacity: 0; transform: translateY(12px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .st-modal-header {
          padding: 18px 20px;
          border-bottom: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: var(--color-bg);
        }
        .st-modal-title {
          font-size: 1.1rem;
          font-weight: 800;
          color: var(--color-text-primary);
          margin: 0;
        }
        .st-modal-close {
          background: transparent;
          border: none;
          color: var(--color-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 4px;
          border-radius: 6px;
        }
        .st-modal-close:hover { background: var(--color-border); color: var(--color-text-primary); }
        .st-modal-body { padding: 20px; }
        .st-modal-footer {
          padding: 14px 20px;
          border-top: 1px solid var(--color-border);
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          background: var(--color-bg);
        }

        /* Form elements inside modals */
        .st-field-group { margin-bottom: 16px; }
        .st-label {
          display: block;
          font-size: 0.82rem;
          font-weight: 700;
          color: var(--color-text-primary);
          margin-bottom: 6px;
        }
        .st-input {
          width: 100%;
          box-sizing: border-box;
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: 10px;
          padding: 10px 14px;
          font-size: 0.9rem;
          color: var(--color-text-primary);
          outline: none;
          transition: all 0.2s ease;
        }
        .st-input:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px rgba(var(--color-primary-rgb), 0.12);
        }
        .st-btn-primary {
          background: var(--color-primary);
          color: var(--color-surface);
          border: none;
          padding: 10px 18px;
          border-radius: 10px;
          font-weight: 700;
          font-size: 0.88rem;
          cursor: pointer;
          transition: background 0.2s;
        }
        .st-btn-primary:hover:not(:disabled) { background: #A03E16; }
        .st-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
        .st-btn-secondary {
          background: var(--color-surface);
          color: var(--color-text-primary);
          border: 1px solid var(--color-border);
          padding: 10px 18px;
          border-radius: 10px;
          font-weight: 600;
          font-size: 0.88rem;
          cursor: pointer;
        }
        .st-btn-secondary:hover { background: var(--color-bg); }

        /* Alert Box */
        .st-alert {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 16px;
          border-radius: 10px;
          font-size: 0.85rem;
          margin-bottom: 20px;
        }
        .st-alert-error { background: #FEF2F2; border: 1px solid #FCA5A5; color: #991B1B; }
        .st-alert-success { background: #F0FDF4; border: 1px solid #86EFAC; color: #166534; }

        /* --- DESKTOP STYLES (>= 768px) --- */
        @media (min-width: 768px) {
          .mobile-only { display: none !important; }

          .st-container {
            position: relative;
            z-index: 1;
            max-width: 1000px;
            margin: 0 auto;
            padding: 40px 24px 60px 24px;
            width: 100%;
            box-sizing: border-box;
          }
          .st-hero {
            text-align: center;
            margin-bottom: 28px;
          }
          .st-kicker {
            color: var(--color-primary);
            font-size: 0.8rem;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            margin-bottom: 6px;
          }
          .st-hero h1 {
            font-size: 2rem;
            font-weight: 800;
            margin: 0 0 10px 0;
            color: var(--color-text-primary);
            font-family: var(--font-display, Georgia, serif);
          }
          .st-hero p {
            color: var(--color-text-secondary);
            font-size: 0.95rem;
            margin: 0;
            max-width: 580px;
            margin-left: auto;
            margin-right: auto;
          }
          .st-hero .st-kicker {
            color: #9A6B16;
            font-size: 0.8rem;
            font-weight: 600;
            text-transform: none;
            letter-spacing: 0.01em;
            max-width: none;
            margin: 0 0 6px;
          }
          .st-hero h1 { margin: 0; }
          .st-section-title {
            font-size: 0.85rem;
            font-weight: 700;
            color: var(--color-text-secondary);
            text-transform: uppercase;
            letter-spacing: 0.05em;
            margin: 0;
          }
          .st-section-heading {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 14px;
          }
          .st-section-actions { display: flex; align-items: center; gap: 8px; }
          .st-compact-button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 5px;
            min-height: 36px;
            padding: 7px 12px;
            border: 1px solid #E2D4B7;
            border-radius: 10px;
            background: var(--color-surface);
            color: #805A19;
            font: inherit;
            font-size: 0.82rem;
            font-weight: 700;
            cursor: pointer;
            white-space: nowrap;
            transition: background 0.2s, border-color 0.2s;
          }
          .st-compact-button:hover { background: var(--color-accent-bg); border-color: var(--color-accent); }
          .st-compact-button-primary { background: var(--color-primary); border-color: var(--color-primary); color: var(--color-surface); }
          .st-compact-button-primary:hover { background: #A03E16; border-color: #A03E16; }
          .st-search { width: 100%; max-width: 360px; margin: 0 0 14px; }
          .st-tree-subtitle {
            color: var(--color-text-secondary);
            font-size: 0.82rem;
            margin: 0 0 8px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .st-card-stats {
            flex-shrink: 0;
            color: var(--color-text-secondary);
            font-size: 0.77rem;
            font-weight: 600;
            text-align: right;
            white-space: nowrap;
          }
          .st-card-side { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
          .st-card-icon {
            width: 48px;
            height: 48px;
            border-radius: 12px;
            background: var(--color-primary);
            color: #FFF9EF;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            font-family: var(--font-display, Georgia, serif);
            font-size: 1.3rem;
            font-weight: 700;
          }
          .st-card-icon.is-gold { background: var(--color-accent); color: #382B14; }
          .st-hero, .st-tree-grid, .st-requests-box, .st-alert { position: relative; }
          
          /* Card grid */
          .st-tree-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 16px;
            margin-bottom: 32px;
          }
          .st-card {
            background: var(--color-surface);
            border: 1px solid #E2D4B7;
            border-radius: 14px;
            padding: 12px 20px;
            display: grid;
            grid-template-columns: 48px minmax(0, 1fr) max-content 18px;
            align-items: center;
            gap: 12px;
            min-height: 88px;
            cursor: pointer;
            transition: all 0.22s ease;
            box-shadow: 0 2px 8px rgba(var(--shadow-rgb), 0.05);
            position: relative;
          }
          .st-card:hover {
            border-color: var(--color-accent);
            transform: translateY(-2px);
            box-shadow: 0 8px 20px rgba(154, 107, 22, 0.1);
          }
          .st-card-body { flex: 1; min-width: 0; }
          .st-card-title {
            font-size: 1.05rem;
            font-weight: 700;
            color: var(--color-text-primary);
            margin-bottom: 4px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .st-card-arrow {
            color: var(--color-primary);
            align-self: center;
            opacity: 0.5;
            transition: opacity 0.2s, transform 0.2s;
          }
          .st-card:hover .st-card-arrow { opacity: 1; transform: translateX(3px); }

          /* Actions Grid */
          .st-actions-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 16px;
            margin-bottom: 32px;
          }
          .st-action-card {
            background: var(--color-surface);
            border: 2px dashed #D6C9BC;
            border-radius: 999px;
            padding: 18px;
            display: flex;
            align-items: center;
            gap: 14px;
            cursor: pointer;
            transition: all 0.2s ease;
            text-align: left;
            width: 100%;
          }
          .st-action-card:hover {
            border-color: var(--color-primary);
            background: #FFFDF9;
          }
          .st-action-icon {
            width: 42px;
            height: 42px;
            border-radius: 10px;
            background: var(--color-bg);
            color: var(--color-primary);
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .st-action-text strong {
            display: block;
            font-size: 0.95rem;
            color: var(--color-text-primary);
            margin-bottom: 2px;
          }
          .st-action-text span {
            font-size: 0.8rem;
            color: var(--color-text-secondary);
          }

          /* Requests */
          .st-requests-box {
            background: var(--color-surface);
            border: 1px solid var(--color-border);
            border-radius: 16px;
            padding: 20px;
          }
          .st-request-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 10px 0;
            border-bottom: 1px solid var(--color-bg);
          }
          .st-request-item:last-child { border-bottom: none; }
        }

        /* --- MOBILE STYLES (< 767px) --- */
        @media (max-width: 767px) {
          .desktop-only { display: none !important; }

          .st-navbar-inner {
            padding: 0 16px;
            height: 56px;
          }
          .st-container {
            position: relative;
            z-index: 1;
            padding: 16px 16px 32px 16px;
            flex: 1;
            box-sizing: border-box;
          }
          .st-hero {
            text-align: center;
            margin-bottom: 24px;
            padding: 0;
            background: transparent;
            border: 0;
          }
          .st-kicker {
            color: var(--color-primary);
            font-size: 0.72rem;
            font-weight: 600;
            letter-spacing: 0.01em;
            margin-bottom: 2px;
          }
          .st-hero h1 {
            font-size: 1.3rem;
            font-weight: 800;
            margin: 0;
            font-family: var(--font-display, Georgia, serif);
          }
          .st-hero p {
            font-size: 0.8rem;
            color: var(--color-text-secondary);
            margin: 0;
            line-height: 1.35;
          }
          .st-hero .st-kicker {
            color: #9A6B16;
            font-size: 0.78rem;
            font-weight: 600;
            text-transform: none;
            letter-spacing: 0.01em;
            max-width: none;
            margin: 0 0 4px;
          }
          .st-section-title {
            font-size: 0.78rem;
            font-weight: 700;
            color: var(--color-text-secondary);
            text-transform: uppercase;
            letter-spacing: 0.04em;
            margin: 0;
          }
          .st-section-heading {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 10px;
            margin-bottom: 12px;
          }
          .st-section-actions { display: flex; align-items: center; gap: 6px; }
          .st-compact-button { min-height: 34px; padding: 6px 9px; font-size: 0.75rem; border-radius: 9px; }
          .st-search { width: 100%; margin: 0 0 12px; }
          .st-tree-grid {
            display: flex;
            flex-direction: column;
            gap: 10px;
            margin-bottom: 20px;
          }
          .st-card {
            background: var(--color-surface);
            border: 1px solid #E2D4B7;
            border-radius: 12px;
            padding: 8px 12px;
            display: grid;
            grid-template-columns: 40px minmax(0, 1fr) 16px;
            grid-template-rows: auto auto;
            align-items: center;
            gap: 10px;
            box-shadow: 0 2px 6px rgba(var(--shadow-rgb), 0.04);
          }
          .st-card-icon {
            width: 40px;
            height: 40px;
            border-radius: 11px;
            background: var(--color-primary);
            color: #FFF9EF;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            font-family: var(--font-display, Georgia, serif);
            font-size: 1.1rem;
            font-weight: 700;
          }
          .st-card-icon.is-gold { background: var(--color-accent); color: #382B14; }
          .st-card-icon { grid-column: 1; grid-row: 1 / span 2; }
          .st-card-body { grid-column: 2; grid-row: 1; min-width: 0; }
          .st-card-title {
            font-size: 0.95rem;
            font-weight: 700;
            color: var(--color-text-primary);
            margin-bottom: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .st-tree-subtitle {
            color: var(--color-text-secondary);
            font-size: 0.73rem;
            line-height: 1.35;
            margin: 0 0 7px;
            white-space: normal;
          }
          .st-card-side {
            grid-column: 2;
            grid-row: 2;
            display: flex;
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            min-width: 0;
          }
          .st-card-stats { color: var(--color-text-secondary); font-size: 0.66rem; font-weight: 600; text-align: right; white-space: normal; }
          .st-card-arrow { grid-column: 3; grid-row: 1 / span 2; color: var(--color-primary); align-self: center; }

          .st-actions-grid {
            display: flex;
            flex-direction: column;
            gap: 10px;
            margin-bottom: 20px;
          }
          .st-action-card {
            background: var(--color-surface);
            border: 1px solid var(--color-border);
            border-radius: 999px;
            padding: 12px 16px;
            display: flex;
            align-items: center;
            gap: 12px;
            text-align: left;
            width: 100%;
            box-sizing: border-box;
          }
          .st-action-icon {
            width: 36px;
            height: 36px;
            border-radius: 8px;
            background: var(--color-bg);
            color: var(--color-primary);
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .st-action-text strong {
            display: block;
            font-size: 0.88rem;
            color: var(--color-text-primary);
          }
          .st-action-text span {
            font-size: 0.75rem;
            color: var(--color-text-secondary);
          }

          .st-requests-box {
            background: var(--color-surface);
            border: 1px solid var(--color-border);
            border-radius: 14px;
            padding: 14px;
          }
          .st-request-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid var(--color-bg);
          }
          .st-request-item:last-child { border-bottom: none; }
        }
      `}</style>

      {/* Header Navigation */}
      <nav className="st-navbar" aria-label="Thanh điều hướng">
        <div className="st-navbar-inner">
          <div className="st-brand">
            <img src="/logotrans.png" alt="Logo Lạc Việt" />
            <span>Lạc Việt</span>
          </div>
          <div className="st-nav-actions">
            <Button variant="outline" color="neutral" size="sm" icon={<Icon name="external" />} onClick={logout} aria-label="Đăng xuất">Đăng xuất</Button>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="st-container">
        <div className="st-hero">
          <p className="st-kicker">Kính chào, <strong>{displayName}</strong></p>
          <h1>Chọn gia phả làm việc</h1>
        </div>

        {error && <Alert variant="error" style={{ marginBottom: 16 }} onClose={() => setError("")} action={<Button size="sm" variant="soft" color="danger" onClick={refreshTrees}>Thử lại</Button>}>{error}</Alert>}

        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--color-primary)" }}>
            <Spinner size="lg" label="Đang tải danh sách gia phả" />
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.9rem", marginTop: 14 }}>Đang tải danh sách gia phả...</p>
          </div>
        ) : (
          <>
            <section aria-labelledby="trees-heading">
              <div className="st-section-heading">
                <p className="st-section-title" id="trees-heading">Gia phả của bạn ({trees.length})</p>
                <div className="st-section-actions">
                  <Button size="sm" id="btn-create-tree" icon={<Icon name="plus" />} onClick={() => setOpenModal(true)}>Tạo gia phả</Button>
                  <Button
                    size="sm"
                    variant="outline"
                    color="neutral"
                    onClick={() => {
                      setOpenJoinModal(true);
                      setJoinSuccess("");
                      setJoinError("");
                      setJoinCode("");
                    }}
                  >
                    Nhập mã tham gia
                  </Button>
                </div>
              </div>

              {trees.length >= 5 && (
                <div className="st-search" style={{ marginBottom: 14 }}>
                  <TextField icon={<Icon name="search" />} aria-label="Tìm gia phả" placeholder="Tìm theo tên hoặc quê quán..." value={search} onChange={(event) => setSearch(event.target.value)} />
                </div>
              )}

              {trees.length > 0 && filteredTrees.length > 0 && (
                <div className="st-tree-grid">
                  {filteredTrees.map((tree, index) => (
                    <div
                      key={tree.familyTreeId}
                      className="st-card"
                      role="button"
                      tabIndex={0}
                      aria-label={"Mở gia phả " + tree.name}
                      onClick={() => handleSelect(tree)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          handleSelect(tree);
                        }
                      }}
                    >
                      <div className={`st-card-icon${index % 2 ? " is-gold" : ""}`} aria-hidden="true">
                        {tree.name?.trim().charAt(0).toLocaleUpperCase("vi-VN") || "G"}
                      </div>
                      <div className="st-card-body">
                        <div className="st-card-title">{tree.name}</div>
                        <p className="st-tree-subtitle">{getTreeSubtitle(tree)}</p>
                      </div>
                      <div className="st-card-side">
                        <span className={roleChipClass(tree.role)}>{tree.role}</span>
                        <span className="st-card-stats">
                          {Number(tree.generationCount || 0).toLocaleString("vi-VN")} đời
                          {" · "}
                          {Number(tree.memberCount || 0).toLocaleString("vi-VN")} thành viên
                        </span>
                      </div>
                      <div className="st-card-arrow">
                        <IconArrow />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {trees.length === 0 && (
                <p style={{ textAlign: "center", color: "var(--color-text-secondary)", fontSize: "0.88rem", margin: "20px 0" }}>
                  Bạn chưa thuộc gia phả nào. Hãy tạo gia phả hoặc nhập mã tham gia bên dưới.
                </p>
              )}
              {trees.length > 0 && filteredTrees.length === 0 && (
                <p style={{ textAlign: "center", color: "var(--color-text-secondary)", fontSize: "0.88rem", margin: "20px 0" }}>
                  Không tìm thấy gia phả phù hợp.
                </p>
              )}
            </section>

            {/* Pending Requests */}
            {joinRequests.length > 0 && (
              <div style={{ marginTop: 24 }}>
                <p className="st-section-title">Yêu cầu tham gia đã gửi</p>
                <div className="st-requests-box">
                  {joinRequests.map((request) => {
                    const status = requestStatus(request.statusText || request.status);
                    return (
                      <div className="st-request-item" key={request.familyTreeId + String(request.createdAt)}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--color-text-primary)" }}>
                            {request.familyTreeName}
                          </div>
                          <small style={{ color: "var(--color-text-secondary)", fontSize: "0.75rem" }}>
                            Gửi lúc: {request.createdAt ? new Date(request.createdAt).toLocaleDateString("vi-VN") : "—"}
                          </small>
                        </div>
                        <span className={status.className}>{status.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <ModalShell
        open={openModal}
        onClose={() => setOpenModal(false)}
        as="form"
        onSubmit={handleCreate}
        size="sm"
        title="Tạo gia phả mới"
        icon={<Icon name="tree" />}
        busy={createLoading}
        mobileSheet
        footer={<>
          <Button variant="outline" color="neutral" onClick={() => setOpenModal(false)} disabled={createLoading}>Hủy</Button>
          <Button type="submit" id="btn-confirm-create" loading={createLoading} disabled={!newName.trim()}>Tạo gia phả</Button>
        </>}
      >
        <div className="ui-stack">
          <p className="ui-muted" style={{ fontSize: '.85rem' }}>Khởi tạo không gian lưu trữ cho dòng họ. Bạn sẽ trở thành Quản trị viên của gia phả này.</p>
          <TextField label="Tên gia phả / Dòng họ" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="VD: Gia phả họ Nguyễn Văn, Gia tộc Trần..." maxLength={255} data-autofocus />
        </div>
      </ModalShell>

      <ModalShell
        open={openJoinModal}
        onClose={() => setOpenJoinModal(false)}
        as="form"
        onSubmit={handleJoin}
        size="sm"
        title="Tham gia gia phả"
        icon={<Icon name="users" />}
        busy={joinLoading}
        mobileSheet
        footer={<>
          <Button variant="outline" color="neutral" onClick={() => setOpenJoinModal(false)}>Đóng</Button>
          {!joinSuccess && <Button type="submit" id="btn-confirm-join" loading={joinLoading} disabled={joinCode.trim().length !== 6}>Gửi yêu cầu</Button>}
        </>}
      >
        <div className="ui-stack">
          <p className="ui-muted" style={{ fontSize: '.85rem' }}>Nhập mã chia sẻ 6 ký tự do quản trị viên dòng họ cung cấp.</p>
          {joinError && <Alert variant="error" compact>{joinError}</Alert>}
          {joinSuccess && <Alert variant="success" compact>{joinSuccess}</Alert>}
          {!joinSuccess && (
            <TextField
              label="Mã tham gia"
              required
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase())}
              maxLength={6}
              autoComplete="off"
              placeholder="A1B2C3"
              data-autofocus
              style={{ textTransform: 'uppercase', letterSpacing: '0.2em', fontWeight: 700, textAlign: 'center', fontSize: '1.1rem' }}
              helperText={`${joinCode.length}/6 ký tự`}
            />
          )}
        </div>
      </ModalShell>

    </div>
  );
}