# Refatoração da Cobrinha Lunar

Base: [Evandro-J-O-Andrade/Jogos-Cobrinha](https://github.com/Evandro-J-O-Andrade/Jogos-Cobrinha) no commit `cda781be4e9ad4545fd81bc6418844516854785a`.

Aplique `jogos-cobrinha-lunar.patch` na raiz de um checkout limpo dessa versão:

```sh
git apply --check /caminho/jogos-cobrinha-lunar.patch
git apply /caminho/jogos-cobrinha-lunar.patch
```

Abra `index.html` na raiz do jogo e clique em **Iniciar Jogo**. A arena volta a funcionar com um único loop, controles de teclado e toque, pausa, recordes e reinício. Os recordes clássicos existentes são lidos no formato anterior.

- **Clássico**. Maçãs dão 100 pontos e aumentam a cauda. A primeira mudança de fase acontece após 10 maçãs, depois a cada 20. As paredes começam na segunda fase. As colisões com paredes, borda ou corpo encerram a partida. A grade clássica é fixa em 65 × 36 para que redimensionar a janela preserve a partida.
- **Lunar**. O orbe fornece duas cargas. **Q** dispara e pode quebrar uma pedra. **E** ativa a Guarda, que absorve uma batida. Se a Guarda absorver uma colisão na borda ou no corpo, vire antes da próxima atualização. As paredes existem desde a primeira fase e este modo tem recordes próprios.
- **Áudio**. O seletor preserva os efeitos originais de maçã, mudança de fase e fim de partida. A arena já desenha o Charisma usando as poses existentes.

Para gerar um HTML independente a partir da fonte após aplicar o patch:

```sh
python scripts/export-offline.py Cobrinha-Lunar.html
```
