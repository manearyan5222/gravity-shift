import * as THREE from '../../vendor/three.module.min.js';

const _invQuat = new THREE.Quaternion();
const _localA = new THREE.Vector3();
const _localB = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _sample = new THREE.Vector3();
const _clamped = new THREE.Vector3();
const _diff = new THREE.Vector3();
const _bestSample = new THREE.Vector3();
const _bestClamped = new THREE.Vector3();

function closestSqOnAABB(point, halfExtents, outClamped) {
    outClamped.set(
        Math.max(-halfExtents.x, Math.min(halfExtents.x, point.x)),
        Math.max(-halfExtents.y, Math.min(halfExtents.y, point.y)),
        Math.max(-halfExtents.z, Math.min(halfExtents.z, point.z))
    );
    const dx = point.x - outClamped.x;
    const dy = point.y - outClamped.y;
    const dz = point.z - outClamped.z;
    return dx * dx + dy * dy + dz * dz;
}

/**
 * Resolves a capsule (segment A->B with radius) against an OBB.
 * Returns null if no collision, or { normal, depth, contactPoint } in world space.
 */
export function intersectCapsuleOBB(worldA, worldB, radius, obb) {
    _invQuat.copy(obb.quaternion).invert();

    _localA.copy(worldA).sub(obb.position).applyQuaternion(_invQuat);
    _localB.copy(worldB).sub(obb.position).applyQuaternion(_invQuat);
    _segDir.copy(_localB).sub(_localA);

    const he = obb.halfExtents;

    // Coarse 5-sample scan along segment to locate minimum bracket
    let bestT = 0;
    let bestDistSq = Infinity;
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        _sample.copy(_localA).addScaledVector(_segDir, t);
        const dSq = closestSqOnAABB(_sample, he, _clamped);
        if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestT = t;
        }
    }

    // Golden-section / ternary refinement around bestT
    let lo = Math.max(0, bestT - 1 / steps);
    let hi = Math.min(1, bestT + 1 / steps);
    for (let i = 0; i < 6; i++) {
        const t1 = lo + (hi - lo) * 0.381966;
        const t2 = lo + (hi - lo) * 0.618034;
        _sample.copy(_localA).addScaledVector(_segDir, t1);
        const d1 = closestSqOnAABB(_sample, he, _clamped);
        _sample.copy(_localA).addScaledVector(_segDir, t2);
        const d2 = closestSqOnAABB(_sample, he, _clamped);
        if (d1 < d2) {
            hi = t2;
        } else {
            lo = t1;
        }
    }

    const finalT = (lo + hi) * 0.5;
    _bestSample.copy(_localA).addScaledVector(_segDir, finalT);
    const distSq = closestSqOnAABB(_bestSample, he, _bestClamped);

    if (distSq >= radius * radius) {
        return null;
    }

    const normalLocal = new THREE.Vector3();
    let depth = 0;

    if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        normalLocal.copy(_bestSample).sub(_bestClamped).divideScalar(dist);
        depth = radius - dist;
    } else {
        // Center is inside the box: push out along shallowest axis
        const px = he.x - Math.abs(_bestSample.x);
        const py = he.y - Math.abs(_bestSample.y);
        const pz = he.z - Math.abs(_bestSample.z);
        if (px <= py && px <= pz) {
            normalLocal.set(_bestSample.x >= 0 ? 1 : -1, 0, 0);
            depth = px + radius;
        } else if (py <= px && py <= pz) {
            normalLocal.set(0, _bestSample.y >= 0 ? 1 : -1, 0);
            depth = py + radius;
        } else {
            normalLocal.set(0, 0, _bestSample.z >= 0 ? 1 : -1);
            depth = pz + radius;
        }
    }

    const normalWorld = normalLocal.applyQuaternion(obb.quaternion).normalize();
    const contactPoint = _bestClamped.clone().applyQuaternion(obb.quaternion).add(obb.position);

    return {
        normal: normalWorld,
        depth,
        contactPoint,
    };
}

/**
 * Resolves a single sphere against an OBB.
 */
export function intersectSphereOBB(worldCenter, radius, obb) {
    return intersectCapsuleOBB(worldCenter, worldCenter, radius, obb);
}

/**
 * Ray-OBB slab intersection. Returns hit distance [0, maxDist] or null.
 */
export function raycastOBB(origin, dir, maxDist, obb) {
    _invQuat.copy(obb.quaternion).invert();
    const localOrigin = _localA.copy(origin).sub(obb.position).applyQuaternion(_invQuat);
    const localDir = _localB.copy(dir).applyQuaternion(_invQuat);
    const he = obb.halfExtents;

    let tmin = 0;
    let tmax = maxDist;

    const axes = ['x', 'y', 'z'];
    for (const axis of axes) {
        const o = localOrigin[axis];
        const d = localDir[axis];
        const minB = -he[axis];
        const maxB = he[axis];

        if (Math.abs(d) < 1e-7) {
            if (o < minB || o > maxB) return null;
        } else {
            let t1 = (minB - o) / d;
            let t2 = (maxB - o) / d;
            if (t1 > t2) {
                const tmp = t1;
                t1 = t2;
                t2 = tmp;
            }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return null;
        }
    }

    return tmin >= 0 && tmin <= maxDist ? tmin : null;
}
