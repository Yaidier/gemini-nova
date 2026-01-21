import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.166.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.166.0/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.166.0/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from "https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js";

(() => {
    
    const loaderEl = document.querySelector('.loader');
    const progressEl = loaderEl.querySelector('.progress');
    const pctEl = document.getElementById('pct');

    const radius = 54;
    const circumference = 2 * Math.PI * radius;

    let event50Fired = false;
    let event95Fired = false;

    loaderEl.style.setProperty('--circumference', circumference);

    /**
     * Updates the loader progress.
     *
     * @param {number} value Progress value from 0 to 100.
     * @return {void}
     */
    const setProgress = (value) => {
        const clamped = Math.max(0, Math.min(100, Math.round(value)));

        loaderEl.style.setProperty('--value', clamped);
        loaderEl.setAttribute('aria-valuenow', String(clamped));
        pctEl.textContent = String(clamped);

        progressEl.style.strokeDasharray = circumference;
        progressEl.style.strokeDashoffset =
            circumference * (1 - clamped / 100);

        /**
         * Fire custom event once when progress reaches 85%.
         */
        if (clamped >= 50 && !event50Fired) {
            event50Fired = true;

            const event = new CustomEvent('loader:50', {
                detail: {
                    progress: clamped,
                },
            });

            window.dispatchEvent(event);
        }

        /**
         * Fire custom event once when progress reaches 85%.
         */
        if (clamped >= 99 && !event95Fired) {
            event95Fired = true;

            const event = new CustomEvent('loader:99', {
                detail: {
                    progress: clamped,
                },
            });

            window.dispatchEvent(event);
        }
    };

    // Demo animation
    let current = 0;
    const target = 100;

    const animate = () => {
        if (current >= target) {
            setProgress(target);
            return;
        }

        current += 1;
        setProgress(current);
        window.setTimeout(animate, 30);
    };

    setProgress(0);

    setTimeout(() => {
        animate();
        
    }, 500);


    window.setLoadingProgress = setProgress;

    /**
     * Listen for loader reaching 85%.
     *
     * @return {void}
     */
    window.addEventListener('loader:50', (event) => {
        document.body.classList.add('prep');
        console.log('Loader reached 50%', event.detail);
    });

    window.addEventListener('loader:99', (event) => {
        
        setTimeout(() => {
            document.body.classList.add('intro');
        }, 600);

        console.log('Loader reached 95%', event.detail);
    });
})();

const engineRenderer = () => {
    // return;
    let isRightMouseDown = false;
    let rotateYaw = 0;   // left/right
    let rotatePitch = 0; // up/down
    let orbitRadius = 500;
    let isLeftMouseDown = false;
    const minRadius = 5;
    const maxRadius = 500;
    
    // --------------------------------------------------
    // CAMERA
    // --------------------------------------------------
    const camera = new THREE.PerspectiveCamera(
    10,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
    );
    camera.position.x = 0;
    camera.position.y = 0;
    // camera.position.z = 20;
    
    camera.rotation.x = 0;
    // camera.rotation.y = 0.1;
    
    // --------------------------------------------------
    // SCENE
    // --------------------------------------------------
    const scene = new THREE.Scene();
    
    
    // --------------------------------------------------
    // RENDERER
    // --------------------------------------------------
    const renderer = new THREE.WebGLRenderer({ 
        alpha: true, 
        antialias: true, 
        powerPreference: 'high-performance', 
    });

    renderer.setSize(window.innerWidth, window.innerHeight);

    document.querySelector(".nova").appendChild(renderer.domElement);
    
    // const safeRenderer = new THREE.WebGLRenderer({ alpha: true });
    // safeRenderer.setSize(window.innerWidth, window.innerHeight);
    // document.querySelector(".safe_model").appendChild(safeRenderer.domElement);
    
    // --------------------------------------------------
    // LIGHTS
    // --------------------------------------------------
    // const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
    // scene.add(ambientLight);

    // Renderer (recommended with PBR)
    renderer.physicallyCorrectLights = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.5; // lower = darker, higher = brighter



    let envFadeRafId = 0;
    let envFadeTimeoutId = 0;

    /**
     * Fade renderer exposure (environment perceived intensity) safely.
     *
     * @param {THREE.WebGLRenderer} renderer
     * @param {number} to Target exposure.
     * @param {number} duration Duration in ms.
     * @param {number} delay Delay in ms.
     * @return {void}
     */
    const fadeEnvironment = ( renderer, to = 0.5, duration = 1500, delay = 0 ) => {
        // Cancel any scheduled/active fade so animations don't fight.
        if ( envFadeTimeoutId ) {
            clearTimeout( envFadeTimeoutId );
            envFadeTimeoutId = 0;
        }
        if ( envFadeRafId ) {
            cancelAnimationFrame( envFadeRafId );
            envFadeRafId = 0;
        }

        /**
         * Ease-out cubic.
         *
         * @param {number} t
         * @return {number}
         */
        const easeOutCubic = ( t ) => 1 - Math.pow( 1 - t, 3 );

        envFadeTimeoutId = setTimeout( () => {
            const from = renderer.toneMappingExposure; // ✅ read at start time
            let start = 0;

            const tick = ( ts ) => {
                if ( ! start ) {
                    start = ts;
                }

                const t = Math.min( 1, ( ts - start ) / duration );
                const e = easeOutCubic( t );

                renderer.toneMappingExposure = from + ( to - from ) * e;

                if ( t < 1 ) {
                    envFadeRafId = requestAnimationFrame( tick );
                    return;
                }

                // Ensure exact final value.
                renderer.toneMappingExposure = to;
                envFadeRafId = 0;
            };

            envFadeRafId = requestAnimationFrame( tick );
        }, delay );
    };

    /**
     * Fade a THREE.Light intensity over time.
     *
     * @param {THREE.Light} light
     * @param {number} to Target intensity.
     * @param {number} duration Duration in ms.
     * @param {number} delay Delay in ms.
     * @return {void}
     */
    const fadeLight = ( light, to, duration = 1000, delay = 0 ) => {
        const from = light.intensity;
        let start = null;

        setTimeout( () => {
            const tick = ( time ) => {
                if ( ! start ) {
                    start = time;
                }

                const t = Math.min( 1, ( time - start ) / duration );
                const eased = 1 - Math.pow( 1 - t, 3 ); // easeOutCubic

                light.intensity = from + ( to - from ) * eased;

                if ( t < 1 ) {
                    requestAnimationFrame( tick );
                }
            };

            requestAnimationFrame( tick );
        }, delay );
    };

    // Lights (lower than your current values)
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
    
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(6, 6, 6);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.7);
    fillLight.position.set(-6, 3, 6);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
    rimLight.position.set(0, 6, -6);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);

    const environment = pmremGenerator.fromScene(
        new RoomEnvironment(),
        0.04
    ).texture;

    ambientLight.intensity = 0;
    keyLight.intensity = 0;
    fillLight.intensity = 0;
    rimLight.intensity = 0;

    scene.add(ambientLight);
    scene.add(keyLight);
    scene.add(fillLight);
    scene.add(rimLight);

    scene.environment = environment;
    renderer.toneMappingExposure = 0;
    
    // --------------------------------------------------
    // PIVOT (this is new) 👇
    // everything we want to rotate will go inside this group
    // --------------------------------------------------
    const safePivot = new THREE.Group();
    safePivot.visible = false;
    scene.add(safePivot);
    
    // --------------------------------------------------
    // LOADER
    // --------------------------------------------------
    const loader = new GLTFLoader();
    let safeModel = null;

    let scaleFactor = 200;
    
    loader.load(
        "./models/nova-device.glb",
        (gltf) => {
        
            // return;

            console.log("Engine Load process completed");
            safeModel = gltf.scene;
        
            // --- OPTION 1: simplest, like you had ---
            // safeModel.position.y = -2;
        
            
            // safeModel.scale.set( scaleFactor, scaleFactor, scaleFactor );
            safePivot.scale.set( scaleFactor, scaleFactor, scaleFactor );

        
            // --- OPTION 2: center the model around (0,0,0) first ---
            // (helps make rotation look "around center")
            const box = new THREE.Box3().setFromObject(safeModel);
            const center = new THREE.Vector3();
            box.getCenter(center);
            safeModel.position.sub(center); // move model so its center is at (0,0,0)

            // safeModel.rotation.x = 0.3;
            // safeModel.rotation.y = 2.6;
            safeModel.rotation.x = 0;
            safeModel.rotation.y = 1.58;
        
            // IMPORTANT: add to pivot, not scene
            safePivot.add(safeModel);

            // setWireframe(safeModel, true);
        },
        (xhr) => {
            console.log("Loading");
        },
        (error) => {
            console.log("Error", error);
        }
    );

    // /**
    //  * Animate a model entrance and reveal it when starting.
    //  *
    //  * @param {THREE.Object3D} model
    //  * @param {Object} options
    //  * @return {Function}
    //  */
    // const playEntranceAnimation = ( model, options = {} ) => {
    //     const {
    //         duration = 1600,
    //         fromY = -60,
    //         toY = 0,
    //         fromRotY = Math.PI,
    //         toRotY = 0,
    //         fromRotX = 0,
    //         toRotX = 0,
    //         onComplete = null,
    //     } = options;

    //     const easeOutCubic = ( t ) => 1 - Math.pow( 1 - t, 3 );
    //     const lerp = ( a, b, t ) => a + ( b - a ) * t;

    //     // Prepare initial state but keep hidden.
    //     model.visible = false;
    //     model.position.y = fromY;
    //     model.rotation.y = fromRotY;
    //     model.rotation.x = fromRotX;

    //     let rafId = 0;
    //     let start = 0;
    //     let revealed = false;

    //     const tick = ( ts ) => {
    //         if ( ! start ) {
    //             start = ts;
    //         }

    //         // Reveal exactly when animation starts.
    //         if ( ! revealed ) {
    //             model.visible = true;
    //             revealed = true;
    //         }

    //         const t = Math.min( 1, ( ts - start ) / duration );
    //         const e = easeOutCubic( t );

    //         model.position.y = lerp( fromY, toY, e );
    //         model.rotation.y = lerp( fromRotY, toRotY, e );
    //         model.rotation.x = lerp( fromRotX, toRotX, e );

    //         if ( t < 1 ) {
    //             rafId = requestAnimationFrame( tick );
    //             return;
    //         }

    //         if ( typeof onComplete === 'function' ) {
    //             onComplete();
    //         }
    //     };

    //     rafId = requestAnimationFrame( tick );

    //     return () => {
    //         if ( rafId ) {
    //             cancelAnimationFrame( rafId );
    //         }
    //     };
    // };

    /**
     * Animate a model entrance and reveal it when starting.
     *
     * @param {THREE.Object3D} model
     * @param {Object} options
     * @return {Function} Cancel function.
     */
    const playEntranceAnimation = ( model, options = {} ) => {
        const {
            duration = 1600,
            fromY = -60,
            toY = 0,
            fromRotY = Math.PI,
            toRotY = 0,
            fromRotX = 0,
            toRotX = 0,
            fromRotZ = 0,
            toRotZ = 0,
            onComplete = null,
        } = options;

        /**
         * Ease-out cubic.
         *
         * @param {number} t Normalized time (0..1).
         * @return {number}
         */
        const easeOutCubic = ( t ) => 1 - Math.pow( 1 - t, 3 );

        /**
         * Linear interpolation.
         *
         * @param {number} a Start value.
         * @param {number} b End value.
         * @param {number} t Normalized time (0..1).
         * @return {number}
         */
        const lerp = ( a, b, t ) => a + ( b - a ) * t;

        // Prepare initial state but keep hidden.
        model.visible = false;
        model.position.y = fromY;
        model.rotation.y = fromRotY; // yaw (left/right)
        model.rotation.x = fromRotX; // pitch (up/down)
        model.rotation.z = fromRotZ; // roll (vertical axis twist)

        let rafId = 0;
        let start = 0;
        let revealed = false;

        /**
         * Tick animation.
         *
         * @param {number} ts Timestamp.
         * @return {void}
         */
        const tick = ( ts ) => {
            if ( ! start ) {
                start = ts;
            }

            if ( ! revealed ) {
                model.visible = true;
                revealed = true;
            }

            const t = Math.min( 1, ( ts - start ) / duration );
            const e = easeOutCubic( t );

            model.position.y = lerp( fromY, toY, e );
            model.rotation.y = lerp( fromRotY, toRotY, e );
            model.rotation.x = lerp( fromRotX, toRotX, e );
            model.rotation.z = lerp( fromRotZ, toRotZ, e );

            if ( t < 1 ) {
                rafId = requestAnimationFrame( tick );
                return;
            }

            // Ensure final values.
            model.position.y = toY;
            model.rotation.y = toRotY;
            model.rotation.x = toRotX;
            model.rotation.z = toRotZ;

            if ( typeof onComplete === 'function' ) {
                onComplete();
            }
        };

        rafId = requestAnimationFrame( tick );

        return () => {
            if ( rafId ) {
                cancelAnimationFrame( rafId );
            }
        };
    };

    const navigationListneres = () => {
          // --------------------------------------------------
        // INPUT
        // --------------------------------------------------
        let isMouseDown = false;
        
        document.addEventListener("mousedown", (event) => {
        if (event.button === 0) {           // 0 = left, 1 = middle, 2 = right
            isLeftMouseDown = true;
        }
        });
        
        window.addEventListener("mouseup", (event) => {
        if (event.button === 0) {
            isLeftMouseDown = false;
        }
        });
        
        
        window.addEventListener("mousemove", (event) => {
        if (!isLeftMouseDown) return;
        
        const rotationSpeed = 0.005;
        safePivot.rotation.y += event.movementX * rotationSpeed;
        safePivot.rotation.x += event.movementY * rotationSpeed;
        });
        
        const maxRotationAllowed = {
            x: 70,
            y: 70,
        };

        window.addEventListener("mousemove", (event) => {
            // return;
            if (isLeftMouseDown || isRightMouseDown){
                return;
            } 
        
            const rotationSpeed = 0.005;
        
            // console.clear();
        
            let xRotation =  ( ( window.innerWidth / 2 ) - event.clientX ) * -1 ;
            let yRotation =  ( ( window.innerHeight / 2 ) - event.clientY ) * -1 ;
        
            // Clamp the rotation.
            xRotation = Math.min(Math.max(xRotation, maxRotationAllowed.x * -1), maxRotationAllowed.x);
            yRotation = Math.min(Math.max(yRotation, maxRotationAllowed.y * -1), maxRotationAllowed.y);
        
            console.log('X movement ' + xRotation);
            console.log('Y movement ' + yRotation);
        
            const targetX = yRotation * rotationSpeed;
            const targetY = xRotation * rotationSpeed;
        
            // 👇 GSAP part
            gsap.to(safePivot.rotation, {
                x: targetX,
                y: targetY,
                duration: 1.5,       // shorter = snappier
                ease: "poweri.out",   // nice ease
                overwrite: true       // kill previous mouse tweens
            });
        });
        
        document.addEventListener('mouseout', (event) => {
        // If there's no related target, the cursor left the document
        if (!event.relatedTarget && !event.toElement) {
            gsap.to(safePivot.rotation, {
                x: 0,
                y: 0,
                duration: 0.7,       // shorter = snappier
                ease: "power2.out",   // nice ease
                overwrite: true       // kill previous mouse tweens
            });
        }
        });
        
        
        window.addEventListener('wheel', (event) => {
        event.preventDefault();
        
        const zoomSpeed = 0.02; // smaller = smoother
        orbitRadius += event.deltaY * zoomSpeed;
        
        // clamp
        orbitRadius = Math.min(Math.max(orbitRadius, minRadius), maxRadius);
        }, { passive: false });
        
        const canvas = renderer.domElement;
        // const safeCanvas = safeRenderer.domElement;
        
        canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // stop menu
        // safeCanvas.addEventListener('contextmenu', (e) => e.preventDefault()); // stop menu
        
        canvas.addEventListener('mousedown', (event) => {
        if (event.button === 2) {        // 2 = right button
            isRightMouseDown = true;
        }
        });
        
        window.addEventListener('mouseup', (event) => {
        if (event.button === 2) {
            isRightMouseDown = false;
        }
        });
        
        window.addEventListener('mousemove', (event) => {
        if (!isRightMouseDown) return;
        
        // tweak these to slow/speed it
        const rotSpeed = 0.005;
        
        rotateYaw   -= event.movementX * rotSpeed; // left/right
        rotatePitch -= event.movementY * rotSpeed; // up/down
        
        // clamp pitch so we don't flip over
        const maxPitch = Math.PI / 2 - 0.1;
        rotatePitch = Math.max(-maxPitch, Math.min(maxPitch, rotatePitch));
        });
    }

    /**
     * Animate model scale.
     *
     * @param {THREE.Object3D} model
     * @param {Object} options
     * @return {Function}
     */
    const animateScale = ( model, options = {} ) => {
        const {
            from = 120,
            to = 100,
            duration = 1200,
            delay = 0,
            ease = ( t ) => 1 - Math.pow( 1 - t, 3 ), // easeOutCubic
            onComplete = null,
        } = options;

        let rafId = 0;
        let start = 0;

        const tick = ( ts ) => {
            if ( ! start ) {
                start = ts;
            }

            const elapsed = ts - start;

            if ( elapsed < delay ) {
                rafId = requestAnimationFrame( tick );
                return;
            }

            const t = Math.min( 1, ( elapsed - delay ) / duration );
            const e = ease( t );
            const scale = from + ( to - from ) * e;

            model.scale.set( scale, scale, scale );

            if ( t < 1 ) {
                rafId = requestAnimationFrame( tick );
                return;
            }

            if ( typeof onComplete === 'function' ) {
                onComplete();
            }
        };

        rafId = requestAnimationFrame( tick );

        return () => {
            if ( rafId ) {
                cancelAnimationFrame( rafId );
            }
        };
    };

    window.addEventListener('loader:99', (event) => {
        
        setTimeout(() => {
            // document.body.classList.add('intro');
            //     playEntranceAnimation( safePivot, {
            //     duration: 10000,
            //     fromY: -80,
            //     toY: 0,
            //     fromRotY: 5,  // facing backward
            //     toRotY: 0,          // facing forward
            // } );

            playEntranceAnimation( safePivot, {
                fromY: -80,
                toY: 0,
                fromRotY: 5,
                toRotY: 0,
                fromRotX: 0.4,
                toRotX: 0,
                fromRotZ: -1.2,
                toRotZ: 0,
                duration: 10000,
            } );

        }, 300);

        // fadeEnvironment( renderer, 0.5, 1800, 2000  );

        fadeEnvironment( renderer, 0.1, 1800 );
        
        fadeLight( ambientLight, 0.25, 10, 2000 );
        fadeLight( keyLight, 1.6, 10, 4000 );
        fadeLight( fillLight, 0.7, 10, 5000 );
        fadeLight( rimLight, 0.5, 10, 6000 );

        setTimeout(() => {
            fadeEnvironment( renderer, 0.3, 2000 );

            document.body.classList.add('ready');
        }, 8000);

        setTimeout(() => {
            navigationListneres();

            // scaleFactor = 120;
            // safeModel.scale.set( scaleFactor, scaleFactor, scaleFactor );
        }, 11000);

        animateScale( safePivot, {
            from: 200,
            to: 105,
            duration: 11000,
            delay: 1800,
        } );

        
        // fadeEnvironment( 0.1, 1800, 2000 );

        // fadeLight( ambientLight, 0.25, 1200, 2000 );
        // fadeLight( keyLight, 1.6, 1200, 4000 );
        // fadeLight( fillLight, 0.7, 1200, 5000 );
        // fadeLight( rimLight, 0.5, 1200, 6000 );

        // fadeEnvironment( 0.5, 1800, 7200 );
        
        // console.log('Loader reached 95%', event.detail);
    });


    
    
    // --------------------------------------------------
    // ANIMATION LOOP
    // --------------------------------------------------
    function rerender3D() {
    const x = Math.sin(rotateYaw) * Math.cos(rotatePitch) * orbitRadius;
    const y = Math.sin(rotatePitch) * orbitRadius;
    const z = Math.cos(rotateYaw) * Math.cos(rotatePitch) * orbitRadius;
    
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
    
    renderer.render(scene, camera);
    //   safeRenderer.render(scene, camera);
    requestAnimationFrame(rerender3D);
    }
    
    rerender3D();
}

engineRenderer();