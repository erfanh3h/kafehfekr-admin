import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LangCode } from '../types';
import { computePaginationRange, formatNumber } from '../utils/adminUtils';

interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  limit?: number;
  onPageChange: (nextPage: number) => void;
  onLimitChange?: (nextLimit: number) => void;
  limitOptions?: number[];
  lang: LangCode;
  alwaysShowWhenTotalPositive?: boolean;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onLimitChange,
  limitOptions = [10, 20, 50],
  lang,
  alwaysShowWhenTotalPositive = false,
}) => {
  const safeTotalPages = Math.max(1, totalPages);
  const shouldShow =
    safeTotalPages > 1 || (alwaysShowWhenTotalPositive && (total ?? 0) > 0 && Boolean(onLimitChange));

  if (!shouldShow) return null;

  const tokens = computePaginationRange(page, safeTotalPages, 1);

  return (
    <div className="pagination">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span>
          {lang === 'fa'
            ? `صفحه ${formatNumber(page, lang)} از ${formatNumber(safeTotalPages, lang)}${
                total !== undefined ? ` (کل: ${formatNumber(total, lang)})` : ''
              }`
            : `Page ${page} of ${safeTotalPages}${total !== undefined ? ` (${total} total)` : ''}`}
        </span>
        {onLimitChange && limit !== undefined && (
          <select
            className="select-field"
            style={{ width: 'auto', padding: '4px 8px', fontSize: 12, minHeight: 28 }}
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            aria-label={lang === 'fa' ? 'تعداد در صفحه' : 'Items per page'}
          >
            {limitOptions.map((opt) => (
              <option key={opt} value={opt}>
                {formatNumber(opt, lang)} / {lang === 'fa' ? 'صفحه' : 'page'}
              </option>
            ))}
          </select>
        )}
      </div>

      {safeTotalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label={lang === 'fa' ? 'صفحه قبلی' : 'Previous page'}
          >
            {lang === 'fa' ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            <span>{lang === 'fa' ? 'قبلی' : 'Prev'}</span>
          </button>

          {tokens.map((tok, idx) =>
            tok === 'ellipsis' ? (
              <span key={`el-${idx}`} className="text-muted" style={{ padding: '0 4px' }}>
                …
              </span>
            ) : (
              <button
                key={tok}
                type="button"
                className={`btn btn-sm ${tok === page ? 'btn-primary' : 'btn-secondary'}`}
                style={{ minWidth: 30, padding: '0 8px' }}
                onClick={() => tok !== page && onPageChange(tok)}
                aria-current={tok === page ? 'page' : undefined}
              >
                {formatNumber(tok, lang)}
              </button>
            )
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page >= safeTotalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label={lang === 'fa' ? 'صفحه بعدی' : 'Next page'}
          >
            <span>{lang === 'fa' ? 'بعدی' : 'Next'}</span>
            {lang === 'fa' ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
          </button>
        </div>
      )}
    </div>
  );
};
