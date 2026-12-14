---
name: cad-instrument-ui
description: Diretrizes de interface de instrumento técnico/CAD, ergonomia contextual, canvas 2D/3D, acessibilidade e zero vícios visuais de IA para BassForge SUITE.
---

# CAD Instrument UI (Interface & UX)

Use esta skill ao editar `landing.html`, `drivers-db.html`, `src/sim/template.html`, `src/sim/styles.css`, `src/sim/04-charts-canvas.js` ou `src/sim/06-cad-pgs-3d.js`.

## 1. Estética de Instrumento Técnico (Zero Clichês de IA)
- **Tokens & Tipografia:** usar os tokens do projeto (`--bg`, `--panel`, `--card`, `--accent`, `--mono`) e fallbacks offline reais; nunca misturar estilos genéricos de SaaS.
- **Banido:** gradientes roxos/índigo decorativos, glassmorphism sem função, sombras exageradas, cards idênticos sem densidade técnica e emojis decorativos (`✅`, `⚠️`, `⚡`, etc.).
- **Badges de status em 3 níveis:** verde (`< 90%` do limite), âmbar (`90%–100%`: atenção/margem reduzida) e vermelho (`> 100%`: violação).

## 2. Ergonomia Contextual & Responsividade
- Exibir no painel lateral apenas controles válidos para a topologia ativa (ex.: ocultar `Vb`/`dutos` em `free-air`, exibir `Vr` apenas em `bp4`/`bp6`, dutos da `planar` no painel lateral).
- Garantir zero overflow horizontal (`scrollWidth <= innerWidth`) em desktop e mobile.
- Manter hierarquia numérica clara nos KPIs e leitura dupla quando houver DSP (`F3 Caixa` vs. `F3 Sistema`).

## 3. Gráficos 2D & Canvas 3D
- Evitar sobreposição de legendas/rótulos; manter contraste entre curva principal e overlays tracejados (ex.: `Caixa Pura` em `G4`).
- Validar vista opaca (MDF) e Raio-X sem faces ocultas indevidas nem recorte de peças na rotação.

## 4. Acessibilidade (A11y), Acabamento & QA Visual
- Todo `<label>` deve ter `for="..."` ou envolver o controle; botões icônicos exigem `aria-label`.
- Garantir estados interativos explícitos (`:hover`, `:focus-visible`, `:disabled`), alinhamento óptico e contraste WCAG AA (`>= 4.5:1` texto normal; `>= 3:1` controles e ícones).
- Toda mudança de layout/estilo deve ser verificada ao vivo no navegador em desktop e mobile (`0` erros JS no console, `0` overflow horizontal).
