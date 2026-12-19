import { describe, expect, it } from 'vitest';
import { comVisual, htmlDoAviso } from '../src/servicos/email_visual.js';

describe('e-mail visual do Food Truck', () => {
  it('tem logo, botão do portal e escapa o texto', () => {
    const h = htmlDoAviso('Vaga <aberta>', 'Truck <b>X</b> & cia\nConfirme: https://www.goldenpark.eco.br/portal/food-truck');
    expect(h).toContain('/marca/logo-email.png');
    expect(h).toContain('Vaga &lt;aberta&gt;');
    expect(h).toContain('Truck &lt;b&gt;X&lt;/b&gt; &amp; cia');
    expect(h).toContain('href="https://www.goldenpark.eco.br/portal/food-truck"');
    expect(h).toContain('Abrir o portal do Food Truck');
    expect(h).not.toContain('<script');
  });
  it('sem link do portal, não mostra botão; comVisual mantém o texto', () => {
    expect(htmlDoAviso('Aviso', 'Só texto')).not.toContain('Abrir o portal');
    const a = comVisual({ para: 'a@b.test', assunto: 'A', texto: 'T' });
    expect(a.texto).toBe('T');
    expect(a.html).toContain('<!DOCTYPE html>');
  });
});
