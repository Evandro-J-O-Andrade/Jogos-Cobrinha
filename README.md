# Arcade Lunar · Charisma

Três jogos de navegador em JavaScript e Canvas. O menu abre cada jogo na mesma página e devolve o foco ao cartão selecionado quando você volta.

[Jogar Arcade Lunar](https://snackeplus.netlify.app/) · [Baixar o código](https://github.com/Evandro-J-O-Andrade/Jogos-Cobrinha/archive/refs/heads/main.zip)

| Jogo | Objetivo | Controles |
| --- | --- | --- |
| Cobrinha Lunar | Escolha Clássico ou Lunar e colete itens sem colidir. | Use os controles da própria Cobrinha. |
| Blocos da Lua | Encaixe peças para completar linhas. | ← → movem, ↑ gira, ↓ desce e espaço solta. |
| Patrulha Estelar | Pilote a nave e enfrente as frotas. | Setas ou WASD e espaço para disparar. |

No menu, use toque ou Tab e Enter. Em Blocos e Patrulha, P pausa.

## Executar no computador

Extraia o ZIP e abra o `index.html` da raiz. Para servir por HTTP, na pasta extraída execute `python3 -m http.server 8000 --bind 127.0.0.1` e abra http://127.0.0.1:8000.

## Como o projeto está organizado

- [index.html](index.html) monta o menu. [assets/html/index.html](assets/html/index.html) é a tela da Cobrinha, carregada dentro do arcade.
- [arcade-engine.js](assets/js/arcade-engine.js) calcula os movimentos dos blocos e da nave. [arcade.js](assets/js/arcade.js) cuida do Canvas, do teclado e do toque.
- [snake-engine.js](assets/js/snake-engine.js) contém a lógica da Cobrinha.
- `python3 scripts/export-arcade.py minha-edicao.html` gera uma cópia offline com os três jogos. Execute novamente após editar os fontes. Os arquivos ZIP e patches antigos são históricos.

O RPG com campanha e servidor cooperativo fica em [Charisma — O Lobo da Penumbra](https://github.com/Evandro-J-O-Andrade/charisma-penumbra).
