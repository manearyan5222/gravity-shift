import * as THREE from '../../vendor/three.module.min.js';

const _invQuat = new THREE.Quaternion();
const _localA = new THREE.Vector3();
const _localB = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _sample = new THREE.Vector3();
const _clamped = new THREE.Vector3();
const _bestSample = new THREE.Vector3();
const _bestClamped = new THREE.Vector3();
const _normalLocal = new THREE.Vector3();
const _normalWorld = new THREE.Vector3();
const _contactPoint = new THREE.Vector3();
const _sharedHit = { normal: _normalWorld, depth: 0, contactPoint: _contactPoint };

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
 * Uses a fast broad-phase bounding-sphere reject and zero-allocation hit object
 * (consumed synchronously inside the collision loop).
 * Pass `out` if you need to retain the result across calls.
 */
export function intersectCapsuleOBB(worldA, worldB, radius, obb, out = _sharedHit) {
    const he = obb.halfExtents;
    // Fast broad-phase sphere reject (avoids quaternion transforms for distant platforms)
    const segLen = worldA.distanceTo(worldB);
    const maxR = Math.hypot(he.x, he.y, he.z) + radius + segLen * 0.5;
    const midX = (worldA.x + worldB.x) * 0.5 - obb.position.x;
    const midY = (worldA.y + worldB.y) * 0.5 - obb.position.y;
    const midZ = (worldA.z + worldB.z) * 0.5 - obb.position.z;
    if (midX * midX + midY * midY + midZ * midZ > maxR * maxR) {
        return null;
    }

    _invQuat.copy(obb.quaternion).invert();

    _localA.copy(worldA).sub(obb.position).applyQuaternion(_invQuat);
    _localB.copy(worldB).sub(obb.position).applyQuaternion(_invQuat);
    _segDir.copy(_localB).sub(_localA);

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

    // Golden-section refinement around bestT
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

    let finalT = (lo + hi) * 0.5;
    _bestSample.copy(_localA).addScaledVector(_segDir, finalT);
    let distSq = closestSqOnAABB(_bestSample, he, _bestClamped);

    // Ensure capsule endcaps (t=0, t=1) are exact without golden-section bias
    const dEnd0 = closestSqOnAABB(_localA, he, _clamped);
    if (dEnd0 < distSq) {
        distSq = dEnd0;
        finalT = 0;
        _bestSample.copy(_localA);
        _bestClamped.copy(_clamped);
    }
    const dEnd1 = closestSqOnAABB(_localB, he, _clamped);
    if (dEnd1 < distSq) {
        distSq = dEnd1;
        finalT = 1;
        _bestSample.copy(_localB);
        _bestClamped.copy(_clamped);
    }

    if (distSq >= radius * radius) {
        return null;
    }

    let depth = 0;
    if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        _normalLocal.copy(_bestSample).sub(_bestClamped).divideScalar(dist);
        depth = radius - dist;
    } else {
        // Center is inside the box: push out along shallowest axis
        const px = he.x - Math.abs(_bestSample.x);
        const py = he.y - Math.abs(_bestSample.y);
        const pz = he.z - Math.abs(_bestSample.z);
        if (px <= py && px <= pz) {
            _normalLocal.set(_bestSample.x >= 0 ? 1 : -1, 0, 0);
            depth = px + radius;
        } else if (py <= px && py <= pz) {
            _normalLocal.set(0, _bestSample.y >= 0 ? 1 : -1, 0);
            depth = py + radius;
        } else {
            _normalLocal.set(0, 0, _bestSample.z >= 0 ? 1 : -1);
            depth = pz + radius;
        }
    }

    out.normal.copy(_normalLocal).applyQuaternion(obb.quaternion).normalize();
    out.depth = depth;
    out.contactPoint.copy(_bestClamped).applyQuaternion(obb.quaternion).add(obb.position);
    return out;
}

/**
 * Resolves a single sphere against an OBB.
 */
export function intersectSphereOBB(worldCenter, radius, obb, out) {
    return intersectCapsuleOBB(worldCenter, worldCenter, radius, obb, out);
}

/**
 * Ray-OBB slab intersection. Returns hit distance [0, maxDist] or null.
 */
export function raycastOBB(origin, dir, maxDist, obb) {
    const he = obb.halfExtents;
    // Fast broad-phase sphere reject for camera boom checks
    const maxR = Math.hypot(he.x, he.y, he.z) + maxDist;
    const dx0 = origin.x - obb.position.x;
    const dy0 = origin.y - obb.position.y;
    const dz0 = origin.z - obb.position.z;
    if (dx0 * dx0 + dy0 * dy0 + dz0 * dz0 > maxR * maxR) {
        return null;
    }

    _invQuat.copy(obb.quaternion).invert();
    const localOrigin = _localA.copy(origin).sub(obb.position).applyQuaternion(_invQuat);
    const localDir = _localB.copy(dir).applyQuaternion(_invQuat);

    let tmin = 0;
    let tmax = maxDist;

    const axes = ['x', 'y', 'z'];
    for (let a = 0; a < 3; a++) {
        const axis = axes[a];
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
