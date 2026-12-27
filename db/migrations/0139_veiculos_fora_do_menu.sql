-- 0139 | Veículos dos moradores saem do menu: o morador vê os da própria casa em "Minha unidade" e a
-- administração chega ao cadastro por "Cadastros". A tela /admin/veiculos e as permissões continuam.
UPDATE identidade.funcionalidades SET ativo = false WHERE codigo = 'admin.veiculos';
