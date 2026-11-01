import { ChevronLeft, ChevronRight } from "lucide-react";

function Pagination({ pagination, onChange }) {
  if (!pagination || pagination.total === 0) return null;

  const { page, pageSize, total, totalPages } = pagination;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div className="pagination">
      <span>
        {first}-{last} of {total}
      </span>
      <div>
        <button
          className="icon-button"
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="page-indicator">
          Page {page} of {totalPages}
        </span>
        <button
          className="icon-button"
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default Pagination;
