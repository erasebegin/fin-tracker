import type { JSX } from "solid-js";

export default function Modal(props: {
  title: string;
  onClose: () => void;
  children: JSX.Element;
  headerAction?: JSX.Element;
}) {
  return (
    <div class="modal-backdrop" onClick={props.onClose}>
      <section
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        onClick={(event) => event.stopPropagation()}
      >
        <header class="modal-header">
          <h2>{props.title}</h2>
          <div class="modal-header-actions">
            {props.headerAction}
            <button class="icon-button" type="button" aria-label="Close dialog" onClick={props.onClose}>×</button>
          </div>
        </header>
        {props.children}
      </section>
    </div>
  );
}
