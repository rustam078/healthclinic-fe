import { Card } from '../ui/Card';
import { QueryState } from '../ui/States';
import DataTable from './DataTable';
import Pagination from './Pagination';

/**
 * Card containing an optional toolbar, the paged table and pagination, with loading/error/empty states.
 * Keep overflow visible on the outer Card and toolbar so filter dropdowns never clip on short tables.
 */
export default function ResourceList({
  query, columns, toolbar, empty, onRowClick, onPageChange, rowClassName, compact = false, caption, className = '',
}) {
  return (
    <Card className={`flex flex-col ${className}`}>
      {toolbar && <div className="rounded-t-xl border-b border-slate-100 p-4">{toolbar}</div>}
      <div className={`flex flex-1 flex-col overflow-hidden ${toolbar ? 'rounded-b-xl' : 'rounded-xl'} ${query.isFetching && !query.isPending ? 'opacity-70 transition-opacity' : ''}`}>
        <QueryState
          query={query}
          isEmpty={(page) => page.content.length === 0}
          empty={<div className="flex flex-1 items-center justify-center">{empty}</div>}
        >
          {(page) => (
            <>
              <div className="flex-1">
                <DataTable columns={columns} rows={page.content} onRowClick={onRowClick} rowClassName={rowClassName} compact={compact} caption={caption} />
              </div>
              <Pagination {...page} onChange={onPageChange} />
            </>
          )}
        </QueryState>
      </div>
    </Card>
  );
}
