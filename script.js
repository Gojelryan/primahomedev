(() => {
  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  // =========================================================================
  // 1. Three.js 3D Background Scene (Driven by GSAP ScrollTrigger)
  // =========================================================================
  const canvas = document.getElementById('bg-3d-canvas');
  let threeState = null;

  if (canvas && typeof THREE !== 'undefined' && !prefersReducedMotion) {
    const isLandingPage = Boolean(document.querySelector('.hero'));
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, 0, 10.5);

    // Volumetric deep-blue & cyan lighting matching video
    const ambientLight = new THREE.AmbientLight(0x60a5fa, 0.85);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x38bdf8, 2.5);
    keyLight.position.set(5, 6, 8);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x1d4ed8, 3.8, 28);
    fillLight.position.set(-5, -3, 5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x22d3ee, 3.0, 28);
    rimLight.position.set(4, -4, -3);
    scene.add(rimLight);

    // 3x3x3 Translucent Cube Cluster (landing) or subtle floating cubes (detail pages)
    const clusterGroup = new THREE.Group();
    const cubes = [];
    const boxGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    const edgeGeo = new THREE.EdgesGeometry(boxGeo);
    const palette = [0x0c2461, 0x102a6b, 0x0a1e54, 0x17377d, 0x0f2d5e, 0x09183f];

    if (isLandingPage) {
      let idx = 0;
      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            const mat = new THREE.MeshPhysicalMaterial({
              color: palette[idx % palette.length],
              emissive: 0x06133a,
              emissiveIntensity: 0.28,
              roughness: 0.22,
              metalness: 0.25,
              transparent: true,
              opacity: 0.25,
              clearcoat: 0.9,
              clearcoatRoughness: 0.16,
            });

            const mesh = new THREE.Mesh(boxGeo, mat);
            const edgeMat = new THREE.LineBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.24,
            });
            mesh.add(new THREE.LineSegments(edgeGeo, edgeMat));

            // Target formations for ScrollTrigger:
            // 1. rubik (Tight 3x3x3 Rubik's cube at Hero)
            // 2. exploded (Separated pieces flying outward on scroll)
            // 3. dispersed (Wide deep-space drift at lower sections)
            const rubik = new THREE.Vector3(x * 1.0, y * 1.0, z * 1.0);
            const spread = 2.35 + ((idx * 37) % 10) * 0.16;
            const exploded = new THREE.Vector3(
              x * spread + Math.sin(idx * 1.7) * 0.9,
              y * spread + Math.cos(idx * 1.3) * 0.8,
              z * spread + Math.sin(idx * 2.1) * 0.9
            );
            const dispersed = new THREE.Vector3(
              x * 4.4 + Math.sin(idx * 2.3) * 1.4,
              y * 3.4 + Math.cos(idx * 1.9) * 1.1,
              z * 3.8 - 2.6
            );

            mesh.position.copy(rubik);
            clusterGroup.add(mesh);

            cubes.push({
              mesh,
              mat,
              baseOpacity: 0.25,
              rubik,
              exploded,
              dispersed,
              spinDirX: (idx % 2 === 0 ? 1 : -1) * (0.6 + (idx % 4) * 0.25),
              spinDirY: (idx % 3 === 0 ? -1 : 1) * (0.6 + (idx % 5) * 0.2),
              phase: idx * 0.55,
            });
            idx++;
          }
        }
      }
      scene.add(clusterGroup);
    }

    // Starfield / Warp Particles (video 00:18)
    const starCount = isLandingPage ? 320 : 200;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 34;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 24;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 30 - 4;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.075,
      transparent: true,
      opacity: 0.7,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Master state driven by GSAP ScrollTrigger
    threeState = {
      explode: 0,       // 0 = tight Rubik's cube -> 1 = separated pieces
      disperse: 0,      // 0 = separated pieces -> 1 = wide deep-space drift
      rotY: 0.45,       // isometric Rubik angle at hero
      rotX: 0.35,
      clusterScale: 1.05,
      clusterZ: 0,
      cubeOpacity: 1,
      warpSpeed: 0.014,
      cameraZ: 10.2,
    };

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const clock = new THREE.Clock();
    const tempVec = new THREE.Vector3();

    function animate() {
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      camera.position.z = threeState.cameraZ;
      clusterGroup.rotation.y = t * 0.18 + threeState.rotY;
      clusterGroup.rotation.x = t * 0.11 + threeState.rotX;
      clusterGroup.scale.setScalar(threeState.clusterScale);
      clusterGroup.position.z = threeState.clusterZ;

      for (let i = 0; i < cubes.length; i++) {
        const c = cubes[i];
        if (isLandingPage) {
          tempVec.lerpVectors(c.rubik, c.exploded, threeState.explode);
          c.mesh.position.lerpVectors(tempVec, c.dispersed, threeState.disperse);
          const floatAmt = threeState.explode * 0.2;
          c.mesh.position.y += Math.sin(t * 1.1 + c.phase) * floatAmt;
          // Pieces stay aligned when whole Rubik's cube, then tumble gently as they break apart
          const spinAmt = threeState.explode * 0.9 + threeState.disperse * 0.8;
          c.mesh.rotation.x = spinAmt * c.spinDirX;
          c.mesh.rotation.y = spinAmt * c.spinDirY;
        } else {
          c.mesh.rotation.x = t * 0.25 + c.phase;
          c.mesh.rotation.y = t * 0.2 + c.phase;
        }
        c.mat.opacity = c.baseOpacity * threeState.cubeOpacity;
      }

      // Warp starfield drift
      const posArr = starGeo.attributes.position.array;
      for (let i = 0; i < starCount; i++) {
        posArr[i * 3 + 2] += threeState.warpSpeed;
        if (posArr[i * 3 + 2] > 11) {
          posArr[i * 3 + 2] = -19;
        }
      }
      starGeo.attributes.position.needsUpdate = true;
      stars.rotation.z = t * 0.015 + threeState.rotY * 0.08;

      renderer.render(scene, camera);
    }

    animate();
  }

  // =========================================================================
  // 4. GSAP + ScrollTrigger Background & Content Choreography
  // =========================================================================
  if (typeof gsap === 'undefined' || prefersReducedMotion) return;

  if (typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
  }

  const EASE_OUT = 'power3.out';

  // Shared header entrance
  gsap.from('.site-header .header-inner', {
    y: -16,
    opacity: 0,
    duration: 0.6,
    ease: EASE_OUT,
    clearProps: 'transform,opacity',
  });

  // Master ScrollTrigger Timeline for Background 3D + Light Beams
  const lightBeams = document.querySelector('.bg-light-beams');

  if (typeof ScrollTrigger !== 'undefined') {
    const bgMasterTl = gsap.timeline({
      scrollTrigger: {
        trigger: document.body,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1,
      },
    });

    if (document.querySelector('.hero') && threeState) {
      // Stage 1 (0% -> 36%): Tight Rubik's cube breaks apart & separates outward on scroll
      bgMasterTl
        .to(
          threeState,
          {
            explode: 1,
            rotY: Math.PI * 0.95,
            rotX: 0.6,
            clusterScale: 0.96,
            clusterZ: -1.4,
            warpSpeed: 0.032,
            duration: 0.36,
            ease: 'power1.inOut',
          },
          0
        )
        // Stage 2 (36% -> 72%): Pieces disperse wider across deep space behind products
        .to(
          threeState,
          {
            disperse: 1,
            rotY: Math.PI * 1.7,
            rotX: -0.15,
            clusterScale: 1.12,
            clusterZ: -2.8,
            warpSpeed: 0.055,
            duration: 0.36,
            ease: 'power1.inOut',
          },
          0.36
        )
        // Stage 3 (72% -> 100%): Wide deep-space drift & warp stars for Primahome section
        .to(
          threeState,
          {
            rotY: Math.PI * 2.4,
            clusterScale: 1.35,
            clusterZ: -5.2,
            warpSpeed: 0.095,
            cameraZ: 9.2,
            duration: 0.28,
            ease: 'power1.inOut',
          },
          0.72
        );
    } else if (threeState) {
      // Product detail pages: smooth continuous 3D rotation & warp acceleration on scroll
      bgMasterTl.to(
        threeState,
        {
          rotY: Math.PI * 1.5,
          rotX: 0.4,
          warpSpeed: 0.065,
          duration: 1,
          ease: 'none',
        },
        0
      );
    }

    if (lightBeams) {
      bgMasterTl
        .fromTo(
          lightBeams,
          { opacity: 0, scale: 0.92, rotation: -4 },
          { opacity: 0.85, scale: 1.04, rotation: 2, duration: 0.28, ease: 'power1.inOut' },
          0.32
        )
        .to(
          lightBeams,
          { opacity: 0.15, scale: 1.12, rotation: 6, duration: 0.32, ease: 'power1.inOut' },
          0.66
        );
    }
  }

  // -------------------------------------------------------------------------
  // Landing Page (index.html)
  // -------------------------------------------------------------------------
  const heroSection = document.querySelector('.hero');
  if (heroSection) {
    const heroTl = gsap.timeline({ defaults: { ease: EASE_OUT } });

    heroTl
      .from('.hero-title', {
        y: 36,
        opacity: 0,
        duration: 0.85,
        clearProps: 'transform,opacity',
      })
      .from(
        '.hero-subtitle',
        {
          y: 22,
          opacity: 0,
          duration: 0.65,
          clearProps: 'transform,opacity',
        },
        '-=0.45'
      )
      .from(
        '.hero-actions',
        {
          y: 18,
          opacity: 0,
          duration: 0.55,
          clearProps: 'transform,opacity',
        },
        '-=0.35'
      );

    // Highlight 3D Cards — Option 1: Scroll-Scrubbed 3D Wing Unfold
    const highlightCards = document.querySelectorAll('.highlights-grid .highlight-card');
    if (highlightCards.length === 3 && typeof ScrollTrigger !== 'undefined') {
      const mm = gsap.matchMedia();

      mm.add('(min-width: 901px)', () => {
        const [leftCard, centerCard, rightCard] = highlightCards;

        const unfoldTl = gsap.timeline({
          scrollTrigger: {
            trigger: '.highlights-section',
            start: 'top 92%',
            end: 'center 54%',
            scrub: 1,
          },
        });

        // Center card rises forward from depth first
        unfoldTl
          .fromTo(
            centerCard,
            { y: 84, z: -70, scale: 0.84, opacity: 0 },
            { y: 14, z: 26, scale: 1, opacity: 1, duration: 0.75, ease: 'power2.out' },
            0
          )
          // Left wing unfolds outward into 3D angled pose (rotateY: 11deg)
          .fromTo(
            leftCard,
            { x: 85, y: 72, z: -100, rotateY: 38, rotateX: 8, scale: 0.86, opacity: 0 },
            { x: 0, y: 0, z: -10, rotateY: 11, rotateX: 0, scale: 1, opacity: 1, duration: 0.88, ease: 'power2.out' },
            0.12
          )
          // Right wing unfolds outward into 3D angled pose (rotateY: -11deg)
          .fromTo(
            rightCard,
            { x: -85, y: 72, z: -100, rotateY: -38, rotateX: 8, scale: 0.86, opacity: 0 },
            { x: 0, y: 0, z: -10, rotateY: -11, rotateX: 0, scale: 1, opacity: 1, duration: 0.88, ease: 'power2.out' },
            0.12
          );
      });

      mm.add('(max-width: 900px)', () => {
        highlightCards.forEach((card) => {
          gsap.fromTo(
            card,
            { y: 48, scale: 0.92, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: card,
                start: 'top 92%',
                end: 'top 62%',
                scrub: 0.8,
              },
            }
          );
        });
      });
    }

    gsap.from('.products-section .section-header', {
      y: 28,
      opacity: 0,
      duration: 0.7,
      ease: EASE_OUT,
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.products-section',
        start: 'top 85%',
        toggleActions: 'play none none reverse',
      },
    });

    // 3x3 Product Cards — Option 1: Center-Out Radial Wave (Scrubbed)
    const allProductCards = document.querySelectorAll('.products-grid .product-card');
    if (allProductCards.length && typeof ScrollTrigger !== 'undefined') {
      gsap.fromTo(
        allProductCards,
        {
          y: 38,
          scale: 0.86,
          opacity: 0,
        },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.75,
          ease: 'power2.out',
          stagger: {
            grid: [3, 3],
            from: 'center',
            amount: 0.48,
          },
          scrollTrigger: {
            trigger: '.products-grid',
            start: 'top 90%',
            end: 'center 52%',
            scrub: 0.9,
          },
        }
      );
    }

    gsap.from('.primahome-card', {
      y: 40,
      scale: 0.97,
      opacity: 0,
      duration: 0.8,
      ease: EASE_OUT,
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.primahome-card',
        start: 'top 85%',
        once: true,
      },
    });

    // Scroll-linked word-by-word text highlight
    const primahomeDesc = document.querySelector('.primahome-description');
    if (primahomeDesc && typeof ScrollTrigger !== 'undefined') {
      function wrapTextNodes(node) {
        if (node.nodeType === Node.TEXT_NODE) {
          const parts = node.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((part) => {
            if (part.trim().length > 0) {
              const span = document.createElement('span');
              span.className = 'reveal-word';
              span.textContent = part;
              frag.appendChild(span);
            } else if (part.length > 0) {
              frag.appendChild(document.createTextNode(part));
            }
          });
          node.parentNode.replaceChild(frag, node);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          Array.from(node.childNodes).forEach(wrapTextNodes);
        }
      }

      wrapTextNodes(primahomeDesc);
      const words = primahomeDesc.querySelectorAll('.reveal-word');

      if (words.length) {
        gsap.fromTo(
          words,
          { opacity: 0.22 },
          {
            opacity: 1,
            stagger: 0.04,
            ease: 'none',
            scrollTrigger: {
              trigger: '.primahome-card',
              start: 'top 78%',
              end: 'center 52%',
              scrub: 0.5,
            },
          }
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // Product Detail Pages (pinisi.html, primatrack.html, radar.html, etc.)
  // -------------------------------------------------------------------------
  const productHero = document.querySelector('.product-hero');
  if (productHero) {
    const detailHeroTl = gsap.timeline({ defaults: { ease: EASE_OUT } });

    detailHeroTl
      .from('.product-hero-badge', {
        y: 20,
        opacity: 0,
        duration: 0.55,
        clearProps: 'transform,opacity',
      })
      .from(
        '.product-headline',
        {
          y: 28,
          opacity: 0,
          duration: 0.7,
          clearProps: 'transform,opacity',
        },
        '-=0.3'
      )
      .from(
        '.ui-hero-panel--center',
        {
          y: 36,
          scale: 0.95,
          opacity: 0,
          duration: 0.75,
          clearProps: 'opacity',
        },
        '-=0.35'
      )
      .from(
        '.ui-hero-panel--left',
        {
          x: -44,
          opacity: 0,
          duration: 0.7,
          clearProps: 'transform,opacity',
        },
        '-=0.5'
      )
      .from(
        '.ui-hero-panel--right',
        {
          x: 44,
          opacity: 0,
          duration: 0.7,
          clearProps: 'transform,opacity',
        },
        '<'
      );

    if (typeof ScrollTrigger !== 'undefined') {
      gsap.to('.ui-hero-panel--left', {
        y: -22,
        ease: 'none',
        scrollTrigger: {
          trigger: '.ui-hero-stage',
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });

      gsap.to('.ui-hero-panel--right', {
        y: 22,
        ease: 'none',
        scrollTrigger: {
          trigger: '.ui-hero-stage',
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    }

    gsap.from('.product-intro', {
      y: 24,
      opacity: 0,
      duration: 0.7,
      ease: EASE_OUT,
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.product-intro',
        start: 'top 86%',
        once: true,
      },
    });

    document.querySelectorAll('.feature-row').forEach((row) => {
      const media = row.querySelector('.feature-media');
      const items = row.querySelectorAll('.feature-eyebrow, .feature-item');
      const isMediaLeft = row.classList.contains('feature-row--media-left');

      const rowTl = gsap.timeline({
        defaults: { ease: EASE_OUT },
        scrollTrigger: {
          trigger: row,
          start: 'top 84%',
          toggleActions: 'play none none reverse',
        },
      });

      if (media) {
        rowTl.from(media, {
          x: isMediaLeft ? -36 : 36,
          opacity: 0,
          duration: 0.75,
          clearProps: 'transform,opacity',
        });
      }

      if (items.length) {
        rowTl.from(
          items,
          {
            y: 30,
            rotateX: 12,
            opacity: 0,
            duration: 0.55,
            stagger: 0.1,
            clearProps: 'transform,opacity',
          },
          '-=0.5'
        );
      }
    });

    gsap.from('.product-cta-section', {
      y: 24,
      opacity: 0,
      duration: 0.65,
      ease: EASE_OUT,
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.product-cta-section',
        start: 'top 90%',
        once: true,
      },
    });
  }
})();
