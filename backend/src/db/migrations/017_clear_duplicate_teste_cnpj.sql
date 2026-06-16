-- Remove CNPJ duplicado da loja de teste quando o mesmo CNPJ existe em outra loja ativa.
UPDATE ref_clientes rc_teste
SET cnpj_digits = NULL
WHERE (lower(trim(rc_teste.fantasia)) = 'teste' OR lower(trim(rc_teste.codigo)) = 'teste')
   AND rc_teste.cnpj_digits IS NOT NULL
   AND EXISTS (
     SELECT 1 FROM ref_clientes rc2
     WHERE rc2.cnpj_digits = rc_teste.cnpj_digits
       AND rc2.codigo <> rc_teste.codigo
   );
