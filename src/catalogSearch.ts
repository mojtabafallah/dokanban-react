import type { Category, Product } from "./api";

export function normalizeSearch(text: string) {
  return text.normalize("NFKC").toLowerCase()
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآ]/g, "ا")
    .replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) & 15))
    .replace(/ـ|\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    .replace(/ه ای(?= |$)/g, "های");
}

export function indexCatalog(products: Product[], categories: Category[]) {
  const names = new Map(categories.map(c => [c.id, c.name]));
  return products.map(product => {
    const name = normalizeSearch(product.name);
    const base = [name, normalizeSearch(names.get(product.category_id ?? 0) ?? ""),
      normalizeSearch(product.description ?? "")].join(" ");
    const variants: {variant:Product['variants'][number]|undefined;text:string}[] = product.variants.map(v => ({
      variant: v,
      text: base + " " + normalizeSearch(Object.values(v.options).join(" ")),
    }));
    if(!variants.length)variants.push({variant:undefined,text:base});
    return { product, name, variants };
  });
}

export function searchCatalog(index: ReturnType<typeof indexCatalog>, query: string, category: number) {
  const terms = [...new Set(normalizeSearch(query).split(" ").filter(Boolean))];
  const ranked = index.map(({product, name, variants}) => {
    // All requested attributes must belong to the same variant.
    const best = variants.map(({text, variant}) => {
      let hits = 0, score = 0;
      for (const word of terms) {
        if (text.includes(word)) {
          hits++;
          score += name.includes(word) ? 5 : 3;
        } else if (word.length >= 3) {
          for (let i = 1; i < word.length; i++) {
            if (text.includes(word.slice(i - 1, i + 1))) score += 1 / word.length;
          }
        }
      }
      return { product, variant, hits, score, available: (variant?.stock ?? product.stock) > 0 };
    }).sort((a, b) => b.hits - a.hits || Number(b.available) - Number(a.available) || b.score - a.score)[0];
    return best;
  });
  ranked.sort((a, b) => Number(b.available) - Number(a.available) || b.hits - a.hits || b.score - a.score);
  const exact = ranked.filter(r => r.hits === terms.length);
  const results = exact.filter(r => !category || r.product.category_id === category);
  const missed = !!terms.length && !exact.length;
  const alternatives = missed ? ranked.filter(r => r.available) : [];
  const pool = alternatives.length ? alternatives : ranked;
  const similar = missed ? pool.filter(r => r.score > 0).slice(0, 6) : [];
  return {
    results, missed, similar: similar.length > 0,
    suggestions: missed ? (similar.length ? similar : pool.slice(0, 4)) : [],
  };
}
