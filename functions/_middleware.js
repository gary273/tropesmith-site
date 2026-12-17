import { onRequest as gate } from './_gen/query-gate.js';
import { withSquare } from './_gen/square.js';
/* TS-1201: UK/EEA consent gate for every HTML response (logic in _gen/consent-gate.js).
   TS-1208QUERY: wrapped by _gen/query-gate.js, which takes every measuring tag out of a page whose address has a personal query (a key other than utm_* / fbclid / gclid). */
/* TS-1209SQUARE: square corners on every HTML answer (logic in _gen/square.js), applied outside both gates. */
export const onRequest = withSquare(gate);
