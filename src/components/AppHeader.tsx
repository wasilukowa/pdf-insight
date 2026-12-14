import { UI_TEXT } from "../content/uiText";
import { Icon } from "./Icon";

export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <span className="app-header__logo" aria-hidden="true">
          <Icon name="file" size={22} />
        </span>
        <div>
          <p className="app-header__name">{UI_TEXT.app.name}</p>
          <p className="app-header__tagline">{UI_TEXT.app.tagline}</p>
        </div>
      </div>
    </header>
  );
}
