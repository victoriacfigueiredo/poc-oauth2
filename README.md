# PoC OAuth2 com Keycloak

Prova de conceito de OAuth2 / OpenID Connect com **Authorization Code + PKCE**. O usuário faz login no Keycloak e usa o access token para chamar uma API protegida.

> Somente para estudo. Usa HTTP, senha de admin fraca e mostra o token na tela.

## Papéis

| Papel OAuth2 | Nesta PoC |
|---|---|
| Resource Owner | usuário `maria` |
| Client | rotas `/login` e `/callback` |
| Authorization Server | Keycloak (porta 8180) |
| Resource Server | rota `/api/me` (porta 3000) |

## Pré-requisitos

- Docker em execução
- Node.js 22 ou superior
- Portas 8180 e 3000 livres

## Como rodar

### 1. Subir o Keycloak

```bash
docker run --name keycloak -p 127.0.0.1:8180:8080 -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:26.8.2 start-dev
```

Para parar e voltar depois: `docker stop keycloak` e `docker start keycloak`.

### 2. Configurar o Keycloak

Painel: http://127.0.0.1:8180/admin (usuário `admin`, senha `admin`).

1. **Realm:** *Manage realms → Create realm*, nome `poc`.
2. **Client:** *Clients → Create client*.
   - Client type `OpenID Connect`, Client ID `poc-app`
   - Client authentication **Off**, Standard flow marcado
   - Require PKCE **On**, PKCE Method `S256`
   - Valid redirect URIs: `http://127.0.0.1:3000/callback`
3. **Audience:** em `poc-app`, *Client scopes → poc-app-dedicated → Configure a new mapper → Audience*.
   - Name `poc-api-audience`
   - Included Custom Audience `poc-api`
   - Add to access token **On**
4. **Usuário:** *Users → Create new user*.
   - Username `maria`, e-mail, nome e sobrenome preenchidos, Email verified **On**
   - Aba *Credentials → Set password*, com *Temporary* **Off**

### 3. Rodar a aplicação

```bash
npm install
npm start
```

## Testar

1. Abra numa janela anônima: http://127.0.0.1:3000/login
2. Entre com `maria` e a senha definida.
3. Copie o valor de `access_token` do JSON exibido.
4. Chame a API:

```bash
curl -i http://127.0.0.1:3000/api/me -H "Authorization: Bearer SEU_TOKEN"
```

| Teste | Resultado esperado |
|---|---|
| Token válido | 200 com `{"user":"maria"}` |
| Sem token | 401 |
| Token adulterado | 401 |
| Token expirado (após ~5 min) | 401 |
| Recarregar a página do `/callback` | 400 |

> Use sempre `127.0.0.1` (e não `localhost`) no navegador, no `curl` e no `server.js`. O endereço do token (`iss`) precisa ser igual ao `ISSUER` configurado na API.
