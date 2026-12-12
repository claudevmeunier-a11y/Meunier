/** @type {import('next').NextConfig} */
const config = {
  // Indicador de desenvolvimento do Next (círculo com N) desligado: não aparece no site.
  devIndicators: false,
  // Upload de fotos pelo CMS e documentos da biblioteca (até 20 MB): o limite padrão do Next (1 MB) é menor que os envios.
  experimental: { serverActions: { bodySizeLimit: '22mb' } },
};

export default config;
