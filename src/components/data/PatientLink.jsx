import { Link } from 'react-router-dom';

/**
 * Renders a patient name link when the patient record is active, or plain text with a
 * subtle Deleted tag when showing historical appointments/IPD/payments for a deleted patient.
 */
export default function PatientLink({
  id, name, deleted = false, className = 'font-medium text-slate-900 hover:text-brand-700 hover:underline', onClick,
}) {
  if (!id || deleted) {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
        <span>{name}</span>
        {deleted && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">Deleted</span>}
      </span>
    );
  }
  return (
    <Link to={`/patients/${id}`} onClick={onClick} className={className}>
      {name}
    </Link>
  );
}
