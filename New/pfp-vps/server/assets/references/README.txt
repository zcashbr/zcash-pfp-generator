Imagens de referência para a geração (entram na imagem do app no build).

  style/*.png|jpg  -> referências de estilo. O app sorteia UMA por geração e
                      manda ao provedor como "referência de traço e cores".
  zepe.jpg|png     -> referência fixa do mascote ZEPE, usada só no arquétipo
                      "zepe" (copie de assets/zepe-reference.jpg na raiz do repo).

Como escolher as referências de estilo:
  - Todas no MESMO estilo (aqui: fundo preto, círculo amarelo, traço de
    quadrinhos, cores chapadas). Misturar estilos deixa a coleção irregular.
  - Pessoas, cabelos, roupas e acessórios variados: o modelo tende a copiar
    detalhes da referência (boné, óculos, cor de cabelo) para o avatar novo.
  - Evite elementos que não devem se espalhar: tarjas no rosto, logos de uma
    comunidade específica, textos.
  - Nomes de arquivo neutros (style-01.png...), sem nome de pessoas.
  - Até 512 px bastam: o app reduz para menos de 512 px antes de enviar.

Depois de mudar esta pasta: commit, e na VPS `git pull` e
`docker compose up -d --build app`.
