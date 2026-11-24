// Punto de entrada para Vercel: la app de Express funciona como una función serverless.
// En local se usa src/index.js (servidor normal con app.listen).
import { app } from '../src/app.js';

export default app;
