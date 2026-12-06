// satellite.js 6.0.1, MIT; original license in LICENSE.md.

import { deg2rad, xpdotp } from './constants.mjs';
import { jday, days2mdhms } from './ext.mjs';

import sgp4init from './propagation/sgp4init.mjs';
export function twoline2satrec(longstr1, longstr2) {
    const opsmode = 'i';
    const error = 0;
    const satnum = longstr1.substring(2, 7);
    const epochyr = parseInt(longstr1.substring(18, 20), 10);
    const epochdays = parseFloat(longstr1.substring(20, 32));
    const ndot = parseFloat(longstr1.substring(33, 43));
    const nddot = parseFloat(`${longstr1.substring(44, 45)}.${longstr1.substring(45, 50)}E${longstr1.substring(50, 52)}`);
    const bstar = parseFloat(`${longstr1.substring(53, 54)}.${longstr1.substring(54, 59)}E${longstr1.substring(59, 61)}`);
    const inclo = parseFloat(longstr2.substring(8, 16)) * deg2rad;
    const nodeo = parseFloat(longstr2.substring(17, 25)) * deg2rad;
    const ecco = parseFloat(`.${longstr2.substring(26, 33)}`);
    const argpo = parseFloat(longstr2.substring(34, 42)) * deg2rad;
    const mo = parseFloat(longstr2.substring(43, 51)) * deg2rad;
    const no = parseFloat(longstr2.substring(52, 63)) / xpdotp;
    const year = epochyr < 57 ? epochyr + 2000 : epochyr + 1900;
    const mdhmsResult = days2mdhms(year, epochdays);
    const { mon, day, hr, minute, sec } = mdhmsResult;
    const jdsatepoch = jday(year, mon, day, hr, minute, sec);
    const satrec = {
        error,
        satnum,
        epochyr,
        epochdays,
        ndot,
        nddot,
        bstar,
        inclo,
        nodeo,
        ecco,
        argpo,
        mo,
        no,
        jdsatepoch
    };
    sgp4init(satrec, {
        opsmode,
        satn: satrec.satnum,
        epoch: satrec.jdsatepoch - 2433281.5,
        xbstar: satrec.bstar,
        xecco: satrec.ecco,
        xargpo: satrec.argpo,
        xinclo: satrec.inclo,
        xmo: satrec.mo,
        xno: satrec.no,
        xnodeo: satrec.nodeo
    });
    return satrec;
}
export function json2satrec(jsonobj, opsmode = 'i') {
    const error = 0;
    const satnum = jsonobj.NORAD_CAT_ID.toString();
    const epoch = new Date(jsonobj.EPOCH.endsWith('Z') ? jsonobj.EPOCH : jsonobj.EPOCH + 'Z');
    const year = epoch.getUTCFullYear();
    const epochyr = Number(year.toString().slice(-2));
    const epochdays = (epoch.valueOf() - new Date(Date.UTC(year, 0, 1, 0, 0, 0)).valueOf()) / (86400 * 1000) + 1;
    const ndot = Number(jsonobj.MEAN_MOTION_DOT);
    const nddot = Number(jsonobj.MEAN_MOTION_DDOT);
    const bstar = Number(jsonobj.BSTAR);
    const inclo = Number(jsonobj.INCLINATION) * deg2rad;
    const nodeo = Number(jsonobj.RA_OF_ASC_NODE) * deg2rad;
    const ecco = Number(jsonobj.ECCENTRICITY);
    const argpo = Number(jsonobj.ARG_OF_PERICENTER) * deg2rad;
    const mo = Number(jsonobj.MEAN_ANOMALY) * deg2rad;
    const no = Number(jsonobj.MEAN_MOTION) / xpdotp;
    const mdhmsResult = days2mdhms(year, epochdays);
    const { mon, day, hr, minute, sec } = mdhmsResult;
    const jdsatepoch = jday(year, mon, day, hr, minute, sec);
    const satrec = {
        error,
        satnum,
        epochyr,
        epochdays,
        ndot,
        nddot,
        bstar,
        inclo,
        nodeo,
        ecco,
        argpo,
        mo,
        no,
        jdsatepoch
    };
    sgp4init(satrec, {
        opsmode,
        satn: satrec.satnum,
        epoch: satrec.jdsatepoch - 2433281.5,
        xbstar: satrec.bstar,
        xecco: satrec.ecco,
        xargpo: satrec.argpo,
        xinclo: satrec.inclo,
        xmo: satrec.mo,
        xno: satrec.no,
        xnodeo: satrec.nodeo
    });
    return satrec;
}
