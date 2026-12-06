// satellite.js 6.0.1, MIT; original license in LICENSE.md.

const earthRotation = 7.292115E-5;
const c = 299792.458;
export default function dopplerFactor(observerCoordsEcf, positionEcf, velocityEcf) {
    const rangeX = positionEcf.x - observerCoordsEcf.x;
    const rangeY = positionEcf.y - observerCoordsEcf.y;
    const rangeZ = positionEcf.z - observerCoordsEcf.z;
    const length = Math.sqrt(rangeX ** 2 + rangeY ** 2 + rangeZ ** 2);
    const rangeVel = {
        x: velocityEcf.x + earthRotation * observerCoordsEcf.y,
        y: velocityEcf.y - earthRotation * observerCoordsEcf.x,
        z: velocityEcf.z
    };
    const rangeRate = (rangeX * rangeVel.x + rangeY * rangeVel.y + rangeZ * rangeVel.z) / length;
    return 1 - rangeRate / c;
}
