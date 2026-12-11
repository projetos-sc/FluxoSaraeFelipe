// Ponto de entrada do backup externo: vite-node cli.mjs <pasta-de-saída>
// Imprime só contagens e o nome dos arquivos, nunca dados financeiros.
import { openAdminDb, runBackup } from "./backup.mjs";

try {
  const outDir = process.argv[2] || "backups";
  const db = await openAdminDb();
  const { names, counts, format } = await runBackup({ outDir, db });
  console.log(`Backup gerado (${format}): ${names.app}, ${names.raw}`);
  console.log(`Lançamentos ${counts.transactions}, cartões ${counts.cards}, compras no cartão ${counts.cardPurchases}, investimentos ${counts.investments}`);
  process.exit(0);
} catch (e) {
  console.error("Backup NÃO gerado:", e.message);
  process.exit(1);
}
