// Each control provides its own translated label. The sprite stays local to the renderer.
export function icon(name) {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <use href={'#icon-' + name} />
  </svg>;
}
