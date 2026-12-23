// Cabeçalhos de segurança HTTP (ver SEGURANCA.md, seção "Cabeçalhos HTTP").
// script-src mantém 'unsafe-inline' porque o Next injeta scripts inline de hidratação.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://viacep.com.br",
  "frame-src https://www.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

const cabecalhosGerais = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

// Áreas logadas: fora de buscadores e sem cache no navegador ou em intermediários.
const cabecalhosPrivados = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'Cache-Control', value: 'no-store' },
];

/** @type {import('next').NextConfig} */
const config = {
  // Indicador de desenvolvimento do Next (círculo com N) desligado: não aparece no site.
  devIndicators: false,
  // Não anuncia a tecnologia do servidor.
  poweredByHeader: false,
  // PDF.js lido no servidor (leitura do demonstrativo financeiro): fica fora do empacotamento,
  // senão o próprio PDF.js não encontra o arquivo do worker em tempo de execução.
  serverExternalPackages: ['pdfjs-dist'],
  // Upload de fotos pelo CMS e documentos da biblioteca (até 20 MB): o limite padrão do Next (1 MB) é menor que os envios.
  experimental: { serverActions: { bodySizeLimit: '22mb' } },
  async headers() {
    return [
      { source: '/:path*', headers: cabecalhosGerais },
      ...['/admin/:path*', '/portal/:path*', '/entrar/:path*', '/meu-perfil/:path*', '/acompanhamento/:path*', '/api/:path*', '/admin', '/portal', '/entrar', '/meu-perfil', '/acompanhamento'].map(
        (source) => ({ source, headers: cabecalhosPrivados }),
      ),
    ];
  },
};

export default config;
