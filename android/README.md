# Natural Shape para Android

Android 9 ou mais recente com Android System WebView atualizado. O APK contém a interface React empacotada e uma camada Java nativa. O app abre os arquivos locais na origem fixa https://appassets.androidplatform.net/ e não pede acesso à internet. Preserve essa origem, o identificador do pacote e a chave de assinatura nas atualizações.

## Instalação e dados

No navegador com o histórico original, abra Histórico → Backup dos treinos → Exportar. Guarde o JSON em local privado. Instale o APK e escolha Importar backup. Confira as quantidades no diálogo e verifique os treinos, metas e medidas após a importação. Não limpe a cópia anterior. Não há sincronização. Uma nova importação substitui os registros locais após confirmação.

## Integrações

Inicie uma faixa no Spotify do aparelho. No treino em foco, abra Spotify ou WhatsApp. O Android pede acesso amplo às notificações. É opcional e revogável. O app consulta os dados apenas com os painéis abertos, sem gravar mensagens. A versão comum do WhatsApp precisa exibir o conteúdo e fornecer resposta direta para que o envio funcione. A confirmação encaminha a resposta ao WhatsApp e não comprova entrega. O Android pode limitar o acesso em instalações fora da loja.

## Compilação

Execute npm ci. Use Java 21, Eclipse ECJ 3.39.0, Android SDK Platform 35, Build Tools 35.0.0 e zip em Linux. Defina ANDROID_JAR com o caminho do android.jar, BUILD_TOOLS com a pasta de ferramentas, ECJ com o caminho do compilador jar, NS_KEY com o caminho do keystore PKCS12 e NS_PASS com sua senha em ambiente seguro. Execute bash android/build.sh. A saída padrão é dist/Natural-Shape.apk. A chave privada deve permanecer fora do repositório. Incremente versionCode ao distribuir uma atualização.

## Validação em aparelho

Confira a importação, feche e abra o aplicativo e exporte outro backup para comparar. Teste o treino offline e a retomada. Confira título, pausa, retomada e avanço no Spotify. Com uma conta de teste, confira notificação sem resposta, cancelamento, confirmação e remoção da notificação antes da confirmação. Verifique bloqueio de tela, retorno do segundo plano e revogação da permissão.
