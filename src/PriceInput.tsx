import { digits } from "./api";

function format(value: string) {
  return digits(value)
    .replace(/[,٬،\s]/g, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function PriceInput({
  value,
  onPrice,
  name,
}: {
  value: string;
  onPrice: (raw: string) => void;
  name?: string;
}) {
  return (
    <input
      type="text"
      dir="ltr"
      inputMode="numeric"
      pattern="[0-9,]*"
      required={!name}
      name={name}
      value={format(value)}
      onChange={(event) => {
        const input = event.currentTarget;
        const text = input.value;
        const start = input.selectionStart ?? text.length;
        const remaining = digits(text.slice(start)).replace(/\D/g, "").length;
        const formatted = format(text);
        input.value = formatted;
        let pos = formatted.length;
        for (let n = remaining; n > 0 && pos > 0;)
          if (formatted[--pos] !== ",") n--;
        input.setSelectionRange(pos, pos);
        onPrice(formatted.replaceAll(",", ""));
      }}
    />
  );
}
