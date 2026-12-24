import { host } from './sim.js';
const handle = host(m => postMessage(m));
onmessage = e => handle(e.data);
