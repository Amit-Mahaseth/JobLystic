export default function DataPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  label = 'items',
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, totalItems)

  return (
    <div className="data-pagination" aria-label={`${label} pagination`}>
      <p className="data-pagination__summary" aria-live="polite">
        {totalItems === 0 ? `0 ${label}` : `${start}-${end} of ${totalItems} ${label}`}
      </p>
      <label className="data-pagination__size">
        <span>Rows</span>
        <select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
          {[10, 20, 50].map((size) => (
            <option key={size} value={size}>{size}</option>
          ))}
        </select>
      </label>
      <nav className="data-pagination__nav" aria-label="Pagination">
        <button type="button" onClick={() => onPageChange(1)} disabled={page <= 1}>First</button>
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">Previous</button>
        <span>Page {page} of {totalPages}</span>
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">Next</button>
        <button type="button" onClick={() => onPageChange(totalPages)} disabled={page >= totalPages}>Last</button>
      </nav>
    </div>
  )
}
