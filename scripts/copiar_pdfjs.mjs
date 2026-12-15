// Copia para public/pdfjs/ os arquivos que o PDF.js busca à parte, na mesma versão do pacote instalado:
// worker (versão legacy, compatível com Safari antigo), CMaps (codificações de texto), fontes padrão do PDF,
// decodificadores wasm (JPEG 2000 e JBIG2 de documentos digitalizados) e perfis de cor ICC.
// Sem eles, fontes, textos e imagens podem sair diferentes do original.
import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
const origem = 'node_modules/pdfjs-dist';
mkdirSync('public/pdfjs', { recursive: true });
copyFileSync(`${origem}/legacy/build/pdf.worker.min.mjs`, 'public/pdfjs/pdf.worker.min.mjs');
for (const pasta of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`${origem}/${pasta}`, `public/pdfjs/${pasta}`, { recursive: true });
