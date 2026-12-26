import * as THREE from '../../vendor/three.module.min.js';

/**
 * Self-contained HDR Bloom + ACES/Vignette Color Grading post-processor
 * built purely with Three.js core WebGLRenderTarget & ShaderMaterial (no external addons).
 * Automatically falls back to direct rendering if unsupported or when Quality is LOW.
 */
export class PostProcessor {
    constructor(renderer, scene, camera) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;

        this.quality = 'HIGH'; // 'LOW' | 'MEDIUM' | 'HIGH'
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

        // 1. Bright-pass extraction for bloom
        this.brightMat = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: null },
                uThreshold: { value: 0.66 },
            },
            vertexShader: baseVertex,
            fragmentShader: /* glsl */ `
                uniform sampler2D tDiffuse;
                uniform float uThreshold;
                varying vec2 vUv;
                void main() {
                    vec4 c = texture2D(tDiffuse, vUv);
                    float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
                    float soft = smoothstep(uThreshold - 0.15, uThreshold + 0.25, lum);
                    gl_FragColor = vec4(c.rgb * soft, 1.0);
                }
            `,
            depthTest: false,
            depthWrite: false,
        });

        // 2. Separable 9-tap Gaussian blur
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

        // 3. Final composite: ACES Filmic tone mapping + restrained bloom + subtle sci-fi color grade & vignette
        this.compositeMat = new THREE.ShaderMaterial({
            uniforms: {
                tScene: { value: null },
                tBloom: { value: null },
                uBloomStrength: { value: 0.62 },
                uVignette: { value: 0.2 },
                uExposure: { value: 1.16 },
            },
            vertexShader: baseVertex,
            fragmentShader: /* glsl */ `
                uniform sampler2D tScene;
                uniform sampler2D tBloom;
                uniform float uBloomStrength;
                uniform float uVignette;
                uniform float uExposure;
                varying vec2 vUv;

                vec3 acesFilm(vec3 x) {
                    float a = 2.51;
                    float b = 0.03;
                    float c = 2.43;
                    float d = 0.59;
                    float e = 0.14;
                    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
                }

                void main() {
                    vec3 col = texture2D(tScene, vUv).rgb;
                    vec3 bloom = texture2D(tBloom, vUv).rgb;
                    col += bloom * uBloomStrength;

                    // Subtle cool shadow / crisp highlight grading
                    col *= uExposure;
                    col = acesFilm(col);

                    // Subtle cinematic vignette
                    vec2 dist = vUv - 0.5;
                    float vig = 1.0 - dot(dist, dist) * uVignette;
                    col *= clamp(vig, 0.72, 1.0);

                    // Gamma correction to sRGB
                    col = pow(col, vec3(1.0 / 2.2));
                    gl_FragColor = vec4(col, 1.0);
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
            // 0.34x bloom targets save ~43% GPU fillrate vs 0.45x with virtually identical soft blur
            const bloomScale = this.quality === 'HIGH' ? 0.38 : 0.30;
            const bw = Math.max(2, Math.floor(rw * bloomScale));
            const bh = Math.max(2, Math.floor(rh * bloomScale));

            const useHalf = this.renderer.capabilities.isWebGL2;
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
        this.quality = quality;
        // HDR bloom + offscreen HalfFloat targets only on HIGH; MEDIUM keeps direct ACES PBR + 512px shadows
        this.enabled = quality === 'HIGH';
        if (this.enabled && !this.sceneTarget) {
            this._allocateTargets();
        }
        if (this.compositeMat) {
            this.compositeMat.uniforms.uBloomStrength.value = 0.62;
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
            const prevToneMapping = this.renderer.toneMapping;
            // Render scene linear HDR into sceneTarget (tone-mapped in composite shader)
            this.renderer.toneMapping = THREE.NoToneMapping;
            this.renderer.setRenderTarget(this.sceneTarget);
            this.renderer.clear();
            this.renderer.render(this.scene, this.camera);

            // Bright pass
            this.brightMat.uniforms.tDiffuse.value = this.sceneTarget.texture;
            this._quadMesh.material = this.brightMat;
            this.renderer.setRenderTarget(this.brightTarget);
            this.renderer.render(this._quadScene, this._quadCam);

            // Horizontal blur
            this.blurMat.uniforms.tDiffuse.value = this.brightTarget.texture;
            this.blurMat.uniforms.uDirection.value.set(1.5, 0);
            this._quadMesh.material = this.blurMat;
            this.renderer.setRenderTarget(this.blurTargetA);
            this.renderer.render(this._quadScene, this._quadCam);

            // Vertical blur
            this.blurMat.uniforms.tDiffuse.value = this.blurTargetA.texture;
            this.blurMat.uniforms.uDirection.value.set(0, 1.5);
            this.renderer.setRenderTarget(this.blurTargetB);
            this.renderer.render(this._quadScene, this._quadCam);

            // Second wider blur pass for creamy bloom on HIGH only
            if (this.quality === 'HIGH') {
                this.blurMat.uniforms.tDiffuse.value = this.blurTargetB.texture;
                this.blurMat.uniforms.uDirection.value.set(2.4, 0);
                this.renderer.setRenderTarget(this.blurTargetA);
                this.renderer.render(this._quadScene, this._quadCam);

                this.blurMat.uniforms.tDiffuse.value = this.blurTargetA.texture;
                this.blurMat.uniforms.uDirection.value.set(0, 2.4);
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
            // Safe automatic fallback on driver errors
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
