import { onRequest as gate } from './_gen/consent-gate.js';
/* TS-1201: UK/EEA consent gate for every HTML response. All the logic is in _gen/consent-gate.js. */
export const onRequest = gate;
