/** @type {import('next').NextConfig} */
const config = {
  // Upload de fotos pelo CMS: o limite padrão do Next (1 MB) é menor que o limite de 3 MB da imagem.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};

export default config;
