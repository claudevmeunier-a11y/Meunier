import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Golden Park Ecolazer Residence',
    short_name: 'Golden Park',
    description: 'Site e portal do morador do Golden Park Ecolazer Residence.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fbfaf6',
    theme_color: '#1f3d2b',
    lang: 'pt-BR',
    icons: [
      { src: '/marca/icone-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/marca/icone-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
