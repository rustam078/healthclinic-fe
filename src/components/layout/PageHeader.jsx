import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePageTitle } from '../../hooks/useBrowserTab';

/** Compact page title, optional inline breadcrumbs, and action buttons. Also sets the browser tab title. */
export default function PageHeader({ title, subtitle, breadcrumbs, actions }) {
  usePageTitle(title);
  const linkCrumbs = breadcrumbs?.filter((crumb) => crumb.to) || [];

  return (
    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {linkCrumbs.map((crumb, index) => (
            <span key={crumb.label} className="inline-flex items-center gap-2">
              <Link to={crumb.to} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700">
                {index === 0 && <ArrowLeft className="size-4" aria-hidden />}
                {crumb.label}
              </Link>
              <span className="text-slate-300" aria-hidden>/</span>
            </span>
          ))}
          <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">{title}</h1>
        </div>
        {subtitle && <div className="mt-0.5 text-sm text-slate-500">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
