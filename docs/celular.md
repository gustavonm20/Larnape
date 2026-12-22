# Larnape no celular

O Larnape continua no seu computador. O celular chega a ele pelo **Tailscale**, uma rede privada só entre os seus aparelhos. O computador precisa estar ligado, com o Larnape aberto.

Informações conferidas no site do Tailscale em 21/12/2026.

## 1. No computador (uma vez)

1. Confira o nome do computador (Configurações do Windows > Sistema > Sobre). Ao ligar o HTTPS, esse nome vai para um registro público de certificados. Use um nome neutro, sem o seu nome nem o da empresa.
2. Instale o Tailscale e entre com uma conta sua (não a da empresa):

   ```powershell
   winget install --id Tailscale.Tailscale --exact
   ```

3. No painel do Tailscale (login.tailscale.com), na página **DNS**, ligue **MagicDNS** e **HTTPS Certificates**.
4. Com o Larnape aberto, rode:

   ```powershell
   tailscale serve --bg 3717
   ```

   Ele mostra o endereço, no formato `https://<computador>.<rede>.ts.net`. Continua valendo depois de reiniciar.

**Não use `tailscale funnel`**: ele publica o endereço na internet.

## 2. No celular (Android 8 ou mais novo)

1. Instale o **Tailscale** pela Play Store e entre na mesma conta. O Android só aceita uma VPN ligada por vez.
2. Abra no Chrome o endereço do passo anterior.
3. No computador, em **Configurações > Celular**, gere um código e digite no celular.
4. No menu do Chrome, escolha **Instalar app** (ou **Adicionar à tela inicial**).

No trabalho, use os dados móveis, e não o Wi-Fi da empresa. Confirme com o gestor antes de anotar informações do trabalho num aparelho pessoal.

## Sem conexão

A nota rápida funciona mesmo sem o computador. Ela fica no celular e vai sozinha quando o app estiver aberto e o computador responder.

## Perdi o celular

No computador, em **Configurações > Celular**, toque em **Desparear**. Depois, remova o aparelho também no painel do Tailscale. Notas que ainda não tinham sido enviadas ficam no celular perdido.

## Como desfazer

```powershell
tailscale serve reset
```

Isso desliga o acesso do celular. Para remover tudo: desinstale o Tailscale em Configurações do Windows > Aplicativos e remova os aparelhos no painel.
