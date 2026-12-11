// Compara dois StoreDocs e devolve só o que mudou, uma operação por item ou campo.
export function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function diffDocs(prev, next) {
  const ops = [];
  const ids = new Set([...prev.keys(), ...next.keys()]);
  for (const docId of [...ids].sort()) {
    for (const section of ["items", "fields"]) {
      const a = prev.get(docId)?.[section] || {};
      const b = next.get(docId)?.[section] || {};
      for (const key of Object.keys(b)) {
        if (!(key in a) || stable(a[key]) !== stable(b[key])) ops.push({ docId, path: [section, key], value: b[key] });
      }
      for (const key of Object.keys(a)) {
        if (!(key in b)) ops.push({ docId, path: [section, key], remove: true });
      }
    }
  }
  // Gravações antes de remoções: se algo falhar no meio, sobra uma cópia (que a leitura descarta), nunca falta o item.
  return [...ops.filter((o) => !o.remove), ...ops.filter((o) => o.remove)];
}
