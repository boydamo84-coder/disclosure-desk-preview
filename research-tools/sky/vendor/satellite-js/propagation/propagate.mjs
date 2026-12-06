// satellite.js 6.0.1, MIT; original license in LICENSE.md.

import { minutesPerDay } from '../constants.mjs';
import { jday } from '../ext.mjs';
import sgp4 from './sgp4.mjs';

export default function propagate(satrec, ...jdayArgs) {
    const j = jday(...jdayArgs);
    const m = (j - satrec.jdsatepoch) * minutesPerDay;
    return sgp4(satrec, m);
}
