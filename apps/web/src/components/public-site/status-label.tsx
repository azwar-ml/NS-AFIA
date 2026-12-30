export type Status = 'Available' | 'Preview' | 'Planned';

/** Available: works today. Preview: works, with sample or incomplete data. Planned: not built yet. */
export function StatusLabel({ status }: { status: Status }) {
  return <span className="status-label" data-status={status}>{status}</span>;
}
