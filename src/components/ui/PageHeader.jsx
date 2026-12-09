// Tiêu đề màn hình chức năng: tên, mô tả, vùng nút bên phải.
export default function PageHeader({ title, subtitle, actions, children }) {
  return (
    <div className="ui-page-head">
      <div className="ui-page-head__titles">
        <h1 className="ui-page-head__title">{title}</h1>
        {subtitle && <p className="ui-page-head__sub">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="ui-page-head__actions">{actions}</div>}
    </div>
  );
}
