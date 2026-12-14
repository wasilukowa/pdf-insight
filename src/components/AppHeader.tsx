import { Icon } from "./Icon";

export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <span className="app-header__logo" aria-hidden="true">
          <Icon name="file" size={22} />
        </span>
        <div>
          <p className="app-header__name">PDF Insight</p>
          <p className="app-header__tagline">Podsumowanie i dane z dokumentu w kilka sekund</p>
        </div>
      </div>
    </header>
  );
}
