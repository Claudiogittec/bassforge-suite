# Planar Horn — Auditoria e contrato de correção (BF-20261210-PLAN)

Status: diagnóstico concluído; implementação deve ocorrer em módulos pequenos e com regressão Guardian.

## Escopo
Corrigir a coerência entre o modelo acústico Planar, a geometria PGS, os desenhos técnicos e o dossiê A4. Não alterar o Physics Core congelado antes de provar que a discrepância está nele.

## Evidências verificadas no relatório BF-20261210-PLAN
- O dossiê mostra câmara interna A×B×C/D = 412×540×366,3 mm e recuo G=227 mm.
- A profundidade externa de 629,3 mm é coerente com 366,3 + 227 + 2×18 mm. As laterais de 611,3 mm são coerentes com 366,3 + 227 + 18 mm. Portanto, estes valores não constituem, isoladamente, uma contradição dimensional.
- O balanço Vb=75 L + Vsub=6,5 L = Vbruto=81,5 L representa a câmara traseira, mas não descreve explicitamente o volume/caminho da guia frontal Planar. O campo genérico Vduto=0 não deve ser interpretado como comprimento zero da guia Planar.
- O checklist imprime “comprimento real do duto Lv = 0 mm”, semanticamente incorreto para Planar: o contrato Planar usa recuo/comprimento G.
- generateBuildPackHtml() chama drawWoodlockBlueprint() com isVented restrito a bass-reflex/BP4/BP6, excluindo planar. Assim, o blueprint do dossiê não recebe os dados de geometria Planar, embora a vista explodida e a BOM incluam peças Planar.
- A validação do pacote permite imprimir com base em lastBuildPack.validation.valid; precisa existir um gate explícito de integridade Planar, não apenas herdar o gate genérico de CAD.
- resolvePlanarTunnelGeometry() é compartilhada pelo solver e CAD. Não duplicar suas fórmulas em exportadores.

## Contrato de dados requerido
O objeto planarGeom deve ser a fonte única para estilo, número de baias, G/recuo, seção transversal St, perímetro molhado, raio hidráulico, raio equivalente de boca, comprimento acústico, dimensões derivadas do baffle, guia/divisórias, profundidade total do casco e metadados para blueprint/3D/BOM. Deve preservar estado auto/manual e avisos/erros de limites.

A geometria exportada deve ser serializada no BuildPack e reutilizada sem recálculo independente por blueprint, vista explodida, plano de corte, DXF/OBJ/FreeCAD e relatório.

## Requisitos de correção
1. O blueprint do dossiê deve renderizar a topologia Planar e cotar G, garganta, boca e seção/caminho com vistas adequadas; não deve representar Planar como duto Bass Reflex convencional.
2. O dossiê deve separar Vduto BR de volume/ocupação da guia Planar; não apresentar Lv=0 como checklist de Planar.
3. O volume líquido da câmara traseira deve ser recalculado a partir das dimensões internas e subtrações físicas efetivas (driver, divisórias/travas que invadam a câmara), com rastreabilidade de cada parcela. O volume da guia frontal deve ser informado separadamente e não subtraído duas vezes.
4. BOM, vista explodida, blueprint e exportadores devem representar as mesmas peças e posições; se a geometria Planar não puder ser verificada, bloquear status “aprovado para construção”.
5. Cotas de furação do driver devem ser explicitamente marcadas como estimadas até existir dado mecânico confirmado no perfil do driver.
6. Potência nominal do driver e potência operacional de simulação devem ser campos distintos. Não substituir automaticamente 740 W por 1100 W: preservar potência operacional configurada e mostrar potência nominal oficial separadamente quando a fonte estiver disponível.
7. O relatório deve exibir frequência/amplitude do pico Planar e G usado, distinguindo aproximação geométrica de resultado TMM/ABCD. Não rotular fQuarterWave como pico calculado do sistema.
8. O status de fabricação deve considerar erros/avisos geométricos Planar e consistência de volume. Zero erros no validador genérico não prova integridade acústica.

## Testes de aceitação antes da implementação
- Unidade: resolvePlanarTunnelGeometry para quadrado/triângulo, 1 e 2 drivers, G manual/automático; validar dimensões, St, Pt, rh, aMouth e valores finitos/positivos.
- Integração: solver e CAD recebem a mesma geometria para as mesmas entradas (sem drift).
- PGS: todas as peças Planar possuem dimensões/origens/espessuras válidas; não há colisões nem peças ausentes; soma de volumes é rastreável.
- Exportação: blueprint contém guia Planar e cotas G; checklist Planar não contém Lv=0; relatório separa Vduto BR de guia Planar.
- Segurança: inconsistência de geometria/volume bloqueia aprovação de fabricação.
- Regressão: node scripts/build.js --mirror, node scripts/build.js --check, node tests/guardian.test.js; preservar Golden Master e demais topologias.

## Sequência de implementação
A. Testes e contrato PGS Planar.
B. Um módulo de cada vez: primeiro geometria/PGS, depois exportação/relatório, depois UI apenas se necessário.
C. Comparação A/B dos resultados do solver antes/depois; nenhuma mudança no solver TMM sem testes específicos e justificativa física.
D. Auditoria final do diff, build offline, Guardian e documentação.

## Não alterar sem justificativa
- Golden Master BR e contratos Small (1973).
- Physics Core / solver TMM Planar existente.
- Topologias Selada, BR, BP4 e BP6.