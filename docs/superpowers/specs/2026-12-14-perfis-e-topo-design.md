# Perfis sempre à vista e topo mais enxuto — desenho curto

**Por quê:** o casal usa o app assim: cada um lança o que é seu (Felipe, Sara) e o "Juntos" só soma. Hoje trocar de perfil custa um toque a mais todo dia, o aparelho abre sempre em "Casal" e o topo do celular gasta altura com uma linha de status.

**Aprovado pelo usuário:** manter os perfis separados e o "Juntos" como soma (nada disso muda).

## Escopo (só casca; nenhum dado nem regra de acesso muda)
1. **Seletor de perfil sempre visível**, em uma faixa compacta (controle segmentado) com o nome e a cor de cada um: `Juntos | Felipe | Sara | Outros`. "Casal (Visão Geral)" passa a se chamar "Juntos". Os nomes vêm dos perfis já cadastrados.
2. **Abrir no último perfil usado, por aparelho.** Guardado só no navegador (`localStorage`, chave `fluxo-casal-profile`), como o tema e o olhinho. Valor inexistente ou perfil que não existe mais → "Juntos". Nada vai para a nuvem.
3. **Status da nuvem vira um pontinho** (verde = sincronizada, âmbar = sincronizando/conectando, vermelho = erro) ao lado do título, com texto acessível (`aria-label`/`title`). Some a linha com emoji do topo do celular e do menu lateral.
4. **Topo do celular**: título + pontinho + ícones; faixa do seletor; faixa do mês só nas telas que usam mês (como hoje).

## Esboço (celular)
```
[$] Fluxo do Casal  ●           [👁][☾][⚙]
[ Juntos | Felipe | Sara | Outros ]
              ‹  dezembro de 2026  ›
```

## Fora desta etapa
- "Novo lançamento" já pergunta "Quem" quando está em Juntos (continua assim).
- Barra de quem gastou quanto dentro do "Juntos" (Dashboard): etapa seguinte.
- Esconder o topo ao rolar para baixo: avaliar depois de ver o resultado.

## Abordagens consideradas
- **Segmentado fixo (escolhida):** tudo visível, um toque, cores de cada um. Cabe em 390 px com até 4 nomes curtos.
- Menu suspenso: poupa espaço, mas volta a custar dois toques.
- Perfil por e-mail do login: exigiria guardar e-mails (o repositório é público) ou dados novos na nuvem; descartada.

## Testes
- Lembrar e restaurar o perfil (valor válido, inexistente, `localStorage` indisponível).
- Seletor mostra nomes dos perfis cadastrados, marca o ativo e troca ao clicar; "Outros" continua limitando as abas como hoje.
- Pontinho muda de cor conforme o status e tem texto acessível.
- Suíte inteira e build; conferir no navegador (390 px e 1280 px) com dados de exemplo.
