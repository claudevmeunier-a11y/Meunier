// Copia o worker do PDF.js (versão legacy, compatível com Safari antigo) para public/, na mesma versão do pacote instalado.
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('public/pdfjs', { recursive: true });
copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'public/pdfjs/pdf.worker.min.mjs');
