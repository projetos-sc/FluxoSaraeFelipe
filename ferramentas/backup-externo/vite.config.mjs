// Configuração do vite-node só desta ferramenta. O `postcss` inline impede que o Vite procure o postcss.config.js
// do site (na raiz do repositório), que exige o tailwindcss, e a ferramenta instala só as próprias dependências.
export default {
  css: { postcss: { plugins: [] } },
};
