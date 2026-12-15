import express from 'express';
import crypto from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const ISSUER = 'http://127.0.0.1:8180/realms/poc';
const OIDC = `${ISSUER}/protocol/openid-connect`;
const CLIENT_ID = 'poc-app';
const REDIRECT_URI = 'http://127.0.0.1:3000/callback';
const JWKS = createRemoteJWKSet(new URL(`${OIDC}/certs`));

const app = express();
const pending = new Map(); 
const random = () => crypto.randomBytes(32).toString('base64url');

app.get('/login', (req, res) => {
  const state = random();
  const verifier = random();
  pending.set(state, verifier);
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

  res.cookie('state', state, { httpOnly: true, sameSite: 'lax' });
  res.redirect(`${OIDC}/auth?` + new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: 'openid profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }));
});

app.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  const sameBrowser = req.headers.cookie?.split('; ').includes(`state=${state}`);
  if (!code || !pending.has(state) || !sameBrowser) {
    return res.status(400).send('Callback inválido');
  }
  const verifier = pending.get(state);
  pending.delete(state);

  const response = await fetch(`${OIDC}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code,
      code_verifier: verifier,
    }),
  });
  res.status(response.status).json(await response.json());
});

app.get('/api/me', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: ISSUER,
      audience: 'poc-api',
    });
    res.json({ user: payload.preferred_username });
  } catch (err) {
    console.log('Token recusado:', err.message);
    res.status(401).json({ error: 'token inválido' });
  }
});

app.listen(3000, '127.0.0.1', () => console.log('http://localhost:3000/login'));