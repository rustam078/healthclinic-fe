import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePageTitle } from '../../hooks/useBrowserTab';

/**
 * Compact page title, optional smart Back button (uses browser history when navigated in-app,
 * falling back to `backTo` or the first breadcrumb route if opened directly), and action buttons.
 */
export default function PageHeader({ title, subtitle, breadcrumbs, backTo, actions }) {
  usePageTitle(title);
  const navigate = useNavigate();
  const location = useLocation();
  const fallback = backTo || breadcrumbs?.find((crumb) => crumb.to)?.to;

  const goBack = () => {
    if (location.key !== 'default') navigate(-1);
    else if (fallback) navigate(fallback, { replace: true });
  };

  return (
    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {fallback && (
            <>
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                <ArrowLeft className="size-3.5" aria-hidden />
                <span>Back</span>
              </button>
              <span className="text-slate-300" aria-hidden>/</span>
            </>
          )}
          <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">{title}</h1>
        </div>
        {subtitle && <div className="mt-0.5 text-sm text-slate-500">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
