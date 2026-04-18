import { useEffect } from "react";

export default function Modal({ title, onClose, children, actions = [] }) {
  useEffect(() => {
    const h = e => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="modal" onClick={e => e.target === e.currentTarget && onClose?.()}>
      <div className="modal-card">
        <div className="modal-head">
          <div>{title}</div>
          <button className="btn-ghost" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
        <div className="modal-foot">
          {actions.map((a, i) => (
            <button key={i} className={"btn btn-" + (a.kind || "outline")} onClick={a.onClick}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Badge({ status }) {
  const map = {
    Approved:"badge-green", Processed:"badge-green", Settled:"badge-green", Verified:"badge-green", Active:"badge-green", Valid:"badge-green", Released:"badge-green",
    PendingCheck:"badge-yellow", Pending:"badge-yellow", Due:"badge-yellow", InReview:"badge-yellow", Validated:"badge-yellow",
    Rejected:"badge-red", Overdue:"badge-red", Locked:"badge-red", Failed:"badge-red", Invalid:"badge-red",
    OnHold:"badge-purple", Draft:"badge-gray", Uploaded:"badge-gray", Expired:"badge-gray"
  };
  return <span className={"badge " + (map[status] || "badge-gray")}>{status}</span>;
}
