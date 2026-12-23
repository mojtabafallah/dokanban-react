import { SaleCountdown } from "./SaleCountdown";
import { colorName, colorCode, isColor, type Variant } from "./colors";
import { number } from "./api";

export function VariantColors({
  variants,
  current,
  choose,
}: {
  variants: Variant[];
  current: Variant;
  choose: (v: Variant) => void;
}) {
  const colors = Array.from(new Set(variants.map(colorName)));
  const name = colorName(current);
  const group = variants.filter((v) => colorName(v) === name);
  const label = (v: Variant) =>
    Object.entries(v.options)
      .filter(([k]) => !isColor(k))
      .map(([k, value]) => k + " " + value)
      .join(" · ");
  return (
    <section className="variantColors">
      <strong>رنگ انتخابی · {name || "بدون رنگ"}</strong>
      <div className="colorDots" role="group" aria-label="انتخاب رنگ">
        {colors.map((n) => {
          const rows = variants.filter((v) => colorName(v) === n);
          const available = rows.filter((v) => v.stock > 0);
          const next =
            available.find((v) => label(v) === label(current)) ??
            available[0] ??
            rows[0];
          const hex = rows.find((v) => v.color_hex)?.color_hex ?? colorCode(n);
          return (
            <button
              type="button"
              key={n}
              className={available.length ? "" : "soldOut"}
              aria-label={
                (n || "بدون رنگ") + (available.length ? "" : " ناموجود")
              }
              title={n || "بدون رنگ"}
              aria-pressed={name === n}
              onClick={() => choose(next)}
            >
              {hex ? (
                <span style={{ backgroundColor: hex }} />
              ) : (
                n || "بدون رنگ"
              )}
            </button>
          );
        })}
      </div>
      {group.length > 1 ? (
        <div className="chips">
          {group.map((v) => (
            <button
              type="button"
              key={v.id}
              className={current.id === v.id ? "" : "light"}
              aria-pressed={current.id === v.id}
              onClick={() => choose(v)}
            >
              {label(v) || "معمولی"}
              {!v.stock ? " · ناموجود" : ""}
            </button>
          ))}
        </div>
      ) : (
        <small>{label(current)}</small>
      )}
      <div className="variantPrice" aria-live="polite">
        <div>
          {current.original_price != null && (
            <del>{number(current.original_price)}</del>
          )}{" "}
          <strong>{number(current.price)} تومان</strong>
        </div>
        <span>
          {current.stock ? number(current.stock) + " عدد موجود" : "ناموجود"}
        </span>
        {current.special_until && (
          <SaleCountdown until={current.special_until} />
        )}
      </div>
    </section>
  );
}
