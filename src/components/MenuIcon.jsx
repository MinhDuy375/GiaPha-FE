import { MENU_ICONS } from '../utils/menuIcons';

export default function MenuIcon({ name, className = 'sidebar-icon', size }) {
  const icon = MENU_ICONS[name] || MENU_ICONS.tree;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={icon.path} />
    </svg>
  );
}
