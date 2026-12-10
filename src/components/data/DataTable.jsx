/**
 * Table on tablets/desktops, stacked cards on phones.
 * columns: [{ key, header, render(row), className, primary, hideOnMobile }]
 * The `primary` column becomes the card title; an `actions` column goes to the card footer.
 */
export default function DataTable({ columns, rows, onRowClick, rowKey = 'id', rowClassName, compact = false, caption }) {
  const pad = compact ? 'px-2.5 py-2.5' : 'px-4 py-3';
  return (
    <>
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <tr>{columns.map((column) => <th key={column.key} scope="col" className={`${pad} whitespace-nowrap ${column.className || ''}`}>{column.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => <TableRow key={row[rowKey]} row={row} columns={columns} onRowClick={onRowClick} rowClassName={rowClassName} pad={pad} />)}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-slate-100 md:hidden">
        {rows.map((row) => <MobileCard key={row[rowKey]} row={row} columns={columns} onRowClick={onRowClick} rowClassName={rowClassName} />)}
      </ul>
    </>
  );
}

const cellValue = (column, row) => (column.render ? column.render(row) : row[column.key] ?? '—');

function TableRow({ row, columns, onRowClick, rowClassName, pad }) {
  const clickable = Boolean(onRowClick);
  const extra = rowClassName ? rowClassName(row) : '';
  return (
    <tr
      onClick={clickable ? () => onRowClick(row) : undefined}
      className={`${clickable ? 'cursor-pointer hover:bg-slate-50' : ''} ${extra}`}
    >
      {columns.map((column) => (
        <td
          key={column.key}
          className={`${pad} align-middle text-slate-700 ${column.className || ''}`}
          onClick={column.key === 'actions' ? (event) => event.stopPropagation() : undefined}
        >
          {cellValue(column, row)}
        </td>
      ))}
    </tr>
  );
}

function MobileCard({ row, columns, onRowClick, rowClassName }) {
  const primary = columns.find((column) => column.primary) || columns[0];
  const actions = columns.find((column) => column.key === 'actions');
  const details = columns.filter((column) => column !== primary && column !== actions && !column.hideOnMobile);
  const extra = rowClassName ? rowClassName(row) : '';
  const body = (
    <>
      <div className="text-sm font-medium text-slate-900">{cellValue(primary, row)}</div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
        {details.map((column) => (
          <div key={column.key} className="min-w-0">
            <dt className="text-xs text-slate-500">{column.header}</dt>
            <dd className="truncate text-slate-700">{cellValue(column, row)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
  return (
    <li className={`px-4 py-3 ${extra}`}>
      {onRowClick ? (
        <button type="button" onClick={() => onRowClick(row)} className="block w-full text-left">
          {body}
        </button>
      ) : (
        <div className="block w-full text-left">{body}</div>
      )}
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions.render(row)}</div>}
    </li>
  );
}
