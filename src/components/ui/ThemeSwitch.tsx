import { useDarkSwitch } from '../../theme';

/** Sun and moon switch beside the bell, on every app. Its colours live in index.css (.gf-theme-switch) and stay the same in both themes. */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const [dark, toggle] = useDarkSwitch();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggle}
      className={`gf-theme-switch shrink-0 ${className}`}
      data-dark={dark ? '' : undefined}
    >
      <span className="gf-theme-switch__sky" aria-hidden="true">
        <span className="gf-theme-switch__cloud" />
        <span className="gf-theme-switch__stars" />
      </span>
      <span className="gf-theme-switch__knob" aria-hidden="true">
        <span className="gf-theme-switch__crater" />
      </span>
    </button>
  );
}
