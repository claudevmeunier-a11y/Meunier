/** @type {import('next').NextConfig} */
const config = {
  // Upload de fotos pelo CMS: o limite padrão do Next (1 MB) é menor que o tamanho dos envios (fotos de 3 MB e documentos de 5 MB).
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
};

export default config;
