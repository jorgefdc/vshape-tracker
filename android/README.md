# Natural Shape para Android

Android 9 ou mais recente com Android System WebView atualizado. O APK contém a interface React empacotada e uma camada Java nativa. O app mantém a origem local https://appassets.androidplatform.net/ e usa internet para verificar os pacotes assinados na Vercel. A WebView permanece sem acesso direto à rede. Preserve essa origem, o identificador do pacote e a chave de assinatura nas atualizações.

## Instalação e dados

No navegador com o histórico original, abra Histórico → Backup dos treinos → Exportar. Guarde o JSON em local privado. Instale o APK e escolha Importar backup. Confira as quantidades no diálogo e verifique os treinos, metas e medidas após a importação. Não limpe a cópia anterior. Não há sincronização. Uma nova importação substitui os registros locais após confirmação.

## Integrações

Inicie uma faixa no Spotify do aparelho. No treino em foco, abra Spotify ou WhatsApp. O Android pede acesso amplo às notificações. É opcional e revogável. O app consulta os dados apenas com os painéis abertos, sem gravar mensagens. A versão comum do WhatsApp precisa exibir o conteúdo e fornecer resposta direta para que o envio funcione. A confirmação encaminha a resposta ao WhatsApp e não comprova entrega. O Android pode limitar o acesso em instalações fora da loja.

## Compilação

Execute npm ci. Use Java 21, Eclipse ECJ 3.39.0, Android SDK Platform 35, Build Tools 35.0.0 e zip em Linux. Defina ANDROID_JAR com o caminho do android.jar, BUILD_TOOLS com a pasta de ferramentas, ECJ com o caminho do compilador jar, NS_KEY com o caminho do keystore PKCS12 e NS_PASS com sua senha em ambiente seguro. Execute bash android/build.sh. A saída padrão é dist/Natural-Shape.apk. A chave privada deve permanecer fora do repositório. Incremente versionCode ao distribuir uma atualização.

## Validação em aparelho

Confira a importação, feche e abra o aplicativo e exporte outro backup para comparar. Teste o treino offline e a retomada. Confira título, pausa, retomada e avanço no Spotify. Com uma conta de teste, confira notificação sem resposta, cancelamento, confirmação e remoção da notificação antes da confirmação. Verifique bloqueio de tela, retorno do segundo plano e revogação da permissão.

## Atualizações de interface a partir do Android 1.2

O app consulta https://vshape-tracker.vercel.app/ns-ui.txt na abertura e ao retornar após um minuto. Baixa ns-ui.bin apenas quando necessário. Só ativa um pacote compatível com NS1 após conferir assinatura RSA, SHA-256 e revisão. O arquivo verificado fica no armazenamento privado. Se o pacote falhar ao iniciar, o APK volta à interface embutida. O app evita recarregar enquanto há treinos ou formulários abertos. A seção Histórico mostra o estado da atualização e permite aplicar uma versão pendente. Os registros não são sincronizados com o site.

Para publicar uma alteração de interface, execute npm run release:ui com NS_UI_KEY apontando para a chave privada de publicação (fora do projeto). Versione android/ui-release.txt junto com a mudança. A produção confere a assinatura e o conteúdo novamente. Não envie uma chave privada para o repositório ou a Vercel. Em caso de divergência, confira versões de dependências e o build, sem desativar a verificação. Para voltar a uma interface anterior, assine novamente o código desejado com uma revisão nova.

Para mudanças nativas, aumente versionCode, gere o APK com a chave original e atualize android/install/Natural-Shape.apk antes da publicação. A instalação é manual. O endereço https://vshape-tracker.vercel.app/Natural-Shape.apk entrega o APK de produção.
