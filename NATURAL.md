# Natural Shape no Personal Gorila

A aba Treinos gera o plano e a agenda. A sessão iniciada ali fica disponível em Treinar até a conclusão ou o descarte. Os registros de séries alimentam Histórico e Evolução. As marcações manuais só alteram a agenda. Reinicie a semana manualmente. As séries de exercícios extras fora do catálogo do planejador ficam no histórico e não entram na estimativa de volume por grupo.

Avatar permite inserir circunferências bilaterais e salvar medições. Na primeira abertura, medidas anteriores de braço, coxa e panturrilha usam a média dos lados. Os registros originais continuam disponíveis. As proporções são aproximações visuais. O perfil e a agenda ficam no armazenamento local e fazem parte do backup JSON em Histórico.

## Modelo

public/shape.bin contém JSON comprimido com gzip, derivado da malha e dos alvos de deformação [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data), CC0. Contém vértices dos dois modelos, deslocamentos de musculatura e peso, triângulos e ajustes de circunferência. A leitura requer DecompressionStream no navegador. O modelo anterior permanece acessível.

## Verificação

Execute npm install, npm test e npm run build. Use npm run preview para testar o aplicativo compilado.
