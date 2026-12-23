import { number } from "./api";
export function Pager({
  page,
  more,
  go,
}: {
  page: number;
  more: boolean;
  go: (page: number) => void;
}) {
  return page > 1 || more ? (
    <div className="row">
      {page > 1 && (
        <button className="light" onClick={() => go(page - 1)}>
          قبلی
        </button>
      )}
      <span>صفحه {number(page)}</span>
      {more && (
        <button className="light" onClick={() => go(page + 1)}>
          بعدی
        </button>
      )}
    </div>
  ) : null;
}
