import * as THREE from '../../vendor/three.module.min.js';

/**
 * Self-contained restrained HDR Bloom + ACES Filmic Tone Mapping + micro-contrast/color balance
 * + subtle radial sci-fi vignette & edge-only chromatic polish (HIGH only), built purely with
 * Three.js core WebGLRenderTarget & ShaderMaterial (no external addons, WebGL1/WebGL2 safe).
 * Automatically falls back to direct rendering if unsupported or when Quality is LOW.
 */
export class PostProcessor {
    constructor(renderer, scene, camera) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;

        this.quality = 'HIGH'; // 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA'
        this.supported = true;
        this.enabled = true;

        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.sceneTarget = null;
        this.brightTarget = null;
        this.blurTargetA = null;
        this.blurTargetB = null;

        this._quadScene = new THREE.Scene();
        this._quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this._quadGeo = new THREE.PlaneGeometry(2, 2);
        this._quadMesh = new THREE.Mesh(this._quadGeo, null);
        this._quadScene.add(this._quadMesh);

        this._initMaterials();
        this.resize(this.width, this.height);
    }

    _initMaterials() {
        const baseVertex = /* glsl */ `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = vec4(position.xy, 0.0, 1.0);
            }
        `;

        // 1. Tight soft-knee HDR bright-pass extraction (keeps lit titanium & HUD razor sharp!)
        this.brightMat = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: null },
                uThreshold: { value: 0.72 },
                uKnee: { value: 0.22 },
            },
            vertexShader: baseVertex,
            fragmentShader: /* glsl */ `
                uniform sampler2D tDiffuse;
                uniform float uThreshold;
                uniform float uKnee;
                varying vec2 vUv;
                void main() {
                    vec3 c = texture2D(tDiffuse, vUv).rgb;
                    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
                    float soft = clamp(lum - uThreshold + uKnee, 0.0, 2.0 * uKnee);
                    soft = (soft * soft) / max(4.0 * uKnee, 0.0001);
                    float contrib = max(soft, lum - uThreshold) / max(lum, 0.0001);
                    gl_FragColor = vec4(c * clamp(contrib, 0.0, 1.0), 1.0);
                }
            `,
            depthTest: false,
            depthWrite: false,
        });

        // 2. Separable 5-tap optimized Gaussian blur (linear-sampled 9-tap effective kernel)
        this.blurMat = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: null },
                uDirection: { value: new THREE.Vector2(1, 0) },
                uResolution: { value: new THREE.Vector2(512, 512) },
            },
            vertexShader: baseVertex,
            fragmentShader: /* glsl */ `
                uniform sampler2D tDiffuse;
                uniform vec2 uDirection;
                uniform vec2 uResolution;
                varying vec2 vUv;
                void main() {
                    vec2 texel = uDirection / uResolution;
                    vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
                    sum += texture2D(tDiffuse, vUv + texel * 1.384615).rgb * 0.316216;
                    sum += texture2D(tDiffuse, vUv - texel * 1.384615).rgb * 0.316216;
                    sum += texture2D(tDiffuse, vUv + texel * 3.230769).rgb * 0.070270;
                    sum += texture2D(tDiffuse, vUv - texel * 3.230769).rgb * 0.070270;
                    gl_FragColor = vec4(sum, 1.0);
                }
            `,
            depthTest: false,
            depthWrite: false,
        });

        // 3. Final composite: ultra-subtle radial chromatic edge polish + restrained bloom +
        //    ACES Filmic tone mapping + crisp micro-contrast/color balance + radial vignette + sRGB
        this.compositeMat = new THREE.ShaderMaterial({
            uniforms: {
                tScene: { value: null },
                tBloom: { value: null },
                uBloomStrength: { value: 0.46 },
                uVignette: { value: 0.22 },
                uExposure: { value: 1.08 },
                uChromatic: { value: 0.0010 },
            },
            vertexShader: baseVertex,
            fragmentShader: /* glsl */ `
                uniform sampler2D tScene;
                uniform sampler2D tBloom;
                uniform float uBloomStrength;
                uniform float uVignette;
                uniform float uExposure;
                uniform float uChromatic;
                varying vec2 vUv;

                vec3 acesFilm(vec3 x) {
                    float a = 2.51;
                    float b = 0.03;
                    float c = 2.43;
                    float d = 0.59;
                    float e = 0.14;
                    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
                }

                vec3 linearToSrgb(vec3 c) {
                    vec3 lo = c * 12.92;
                    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
                    return mix(lo, hi, step(vec3(0.0031308), c));
                }

                void main() {
                    vec2 dist = vUv - 0.5;
                    float r2 = dot(dist, dist);

                    // Ultra-subtle radial edge-only chromatic dispersion (center stays razor sharp!)
                    vec3 col;
                    if (uChromatic > 0.00001) {
                        vec2 offset = dist * r2 * (uChromatic * 4.0);
                        float r = texture2D(tScene, vUv + offset).r;
                        float g = texture2D(tScene, vUv).g;
                        float b = texture2D(tScene, vUv - offset).b;
                        col = vec3(r, g, b);
                    } else {
                        col = texture2D(tScene, vUv).rgb;
                    }

                    // Restrained additive bloom glow
                    vec3 bloom = texture2D(tBloom, vUv).rgb;
                    col += bloom * uBloomStrength;

                    // Balanced ACES Filmic tone mapping
                    col = acesFilm(col * uExposure);

                    // Crisp micro-contrast S-curve & subtle cool-shadow / warm-highlight sci-fi balance
                    col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);
                    col *= mix(vec3(0.985, 0.995, 1.02), vec3(1.02, 1.005, 0.99), smoothstep(0.18, 0.82, dot(col, vec3(0.299, 0.587, 0.114))));

                    // Subtle radial cinematic vignette
                    float vig = 1.0 - r2 * uVignette;
                    col *= clamp(vig, 0.76, 1.0);

                    // Exact linear-to-sRGB output encode
                    gl_FragColor = vec4(linearToSrgb(clamp(col, 0.0, 1.0)), 1.0);
                }
            `,
            depthTest: false,
            depthWrite: false,
        });
    }

    _allocateTargets() {
        this._disposeTargets();
        try {
            const dpr = this.renderer.getPixelRatio();
            const rw = Math.max(2, Math.floor(this.width * dpr));
            const rh = Math.max(2, Math.floor(this.height * dpr));
            const bloomScale = this.quality === 'ULTRA' ? 0.50 : (this.quality === 'HIGH' ? 0.38 : 0.28);
            const bw = Math.max(2, Math.floor(rw * bloomScale));
            const bh = Math.max(2, Math.floor(rh * bloomScale));

            const useHalf = this.renderer.capabilities.isWebGL2 && (this.quality === 'HIGH' || this.quality === 'ULTRA');
            const rtOpts = {
                type: useHalf ? THREE.HalfFloatType : THREE.UnsignedByteType,
                minFilter: THREE.LinearFilter,
                magFilter: THREE.LinearFilter,
                format: THREE.RGBAFormat,
            };

            this.sceneTarget = new THREE.WebGLRenderTarget(rw, rh, {
                ...rtOpts,
                depthBuffer: true,
                stencilBuffer: false,
            });
            this.brightTarget = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });
            this.blurTargetA = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });
            this.blurTargetB = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });

            this.blurMat.uniforms.uResolution.value.set(bw, bh);
            this.supported = true;
        } catch {
            this.supported = false;
            this._disposeTargets();
        }
    }

    setQuality(quality) {
        const prevQuality = this.quality;
        this.quality = quality;
        const isUltra = quality === 'ULTRA';
        const isHigh = quality === 'HIGH';
        const isMed = quality === 'MEDIUM';
        this.enabled = isUltra || isHigh || isMed;

        if (!this.enabled) {
            this._disposeTargets();
        } else if (!this.sceneTarget || prevQuality !== quality) {
            this._allocateTargets();
        }

        if (this.brightMat) {
            this.brightMat.uniforms.uThreshold.value = isUltra ? 0.68 : 0.72;
            this.brightMat.uniforms.uKnee.value = isUltra ? 0.24 : 0.22;
        }
        if (this.compositeMat) {
            this.compositeMat.uniforms.uBloomStrength.value = isUltra ? 0.54 : (isHigh ? 0.46 : (isMed ? 0.30 : 0.0));
            this.compositeMat.uniforms.uChromatic.value = isUltra ? 0.0012 : (isHigh ? 0.0010 : 0.0);
            this.compositeMat.uniforms.uVignette.value = isUltra ? 0.24 : (isHigh ? 0.22 : 0.16);
            this.compositeMat.uniforms.uExposure.value = isUltra ? 1.09 : (isHigh ? 1.08 : 1.06);
        }
    }

    resize(width, height) {
        this.width = Math.max(1, width);
        this.height = Math.max(1, height);
        if (this.enabled) {
            this._allocateTargets();
        }
    }

    render() {
        if (!this.enabled || !this.supported || !this.sceneTarget) {
            this.renderer.render(this.scene, this.camera);
            return;
        }

        try {
            const gl = this.renderer.getContext?.();
            if (gl && gl.isContextLost && gl.isContextLost()) return;

            const prevToneMapping = this.renderer.toneMapping;
            // Render scene linear HDR into sceneTarget (tone-mapped + graded in composite shader)
            this.renderer.toneMapping = THREE.NoToneMapping;
            this.renderer.setRenderTarget(this.sceneTarget);
            this.renderer.clear();
            this.renderer.render(this.scene, this.camera);

            // Bright pass (tight soft-knee threshold)
            this.brightMat.uniforms.tDiffuse.value = this.sceneTarget.texture;
            this._quadMesh.material = this.brightMat;
            this.renderer.setRenderTarget(this.brightTarget);
            this.renderer.render(this._quadScene, this._quadCam);

            // Horizontal blur
            this.blurMat.uniforms.tDiffuse.value = this.brightTarget.texture;
            this.blurMat.uniforms.uDirection.value.set(1.4, 0);
            this._quadMesh.material = this.blurMat;
            this.renderer.setRenderTarget(this.blurTargetA);
            this.renderer.render(this._quadScene, this._quadCam);

            // Vertical blur
            this.blurMat.uniforms.tDiffuse.value = this.blurTargetA.texture;
            this.blurMat.uniforms.uDirection.value.set(0, 1.4);
            this._quadMesh.material = this.blurMat;
            this.renderer.setRenderTarget(this.blurTargetB);
            this.renderer.render(this._quadScene, this._quadCam);

            // Second wider blur pass for creamy soft halos on HIGH & ULTRA
            if (this.quality === 'HIGH' || this.quality === 'ULTRA') {
                this.blurMat.uniforms.tDiffuse.value = this.blurTargetB.texture;
                this.blurMat.uniforms.uDirection.value.set(2.5, 0);
                this._quadMesh.material = this.blurMat;
                this.renderer.setRenderTarget(this.blurTargetA);
                this.renderer.render(this._quadScene, this._quadCam);

                this.blurMat.uniforms.tDiffuse.value = this.blurTargetA.texture;
                this.blurMat.uniforms.uDirection.value.set(0, 2.5);
                this._quadMesh.material = this.blurMat;
                this.renderer.setRenderTarget(this.blurTargetB);
                this.renderer.render(this._quadScene, this._quadCam);
            }

            // Composite to screen
            this.compositeMat.uniforms.tScene.value = this.sceneTarget.texture;
            this.compositeMat.uniforms.tBloom.value = this.blurTargetB.texture;
            this._quadMesh.material = this.compositeMat;
            this.renderer.setRenderTarget(null);
            this.renderer.render(this._quadScene, this._quadCam);

            this.renderer.toneMapping = prevToneMapping;
        } catch {
            // Safe automatic fallback on driver / render-target errors
            this.supported = false;
            this.renderer.setRenderTarget(null);
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.render(this.scene, this.camera);
        }
    }

    _disposeTargets() {
        this.sceneTarget?.dispose();
        this.brightTarget?.dispose();
        this.blurTargetA?.dispose();
        this.blurTargetB?.dispose();
        this.sceneTarget = null;
        this.brightTarget = null;
        this.blurTargetA = null;
        this.blurTargetB = null;
    }

    dispose() {
        this._disposeTargets();
        this._quadGeo.dispose();
        this.brightMat.dispose();
        this.blurMat.dispose();
        this.compositeMat.dispose();
    }
}
