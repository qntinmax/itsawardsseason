export function SeenButton({ on, onToggle }) {
  return (
    <button
      type="button"
      className={on ? "seen on" : "seen"}
      aria-pressed={on}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
    >
      {on ? "Seen" : "Mark seen"}
    </button>
  );
}
