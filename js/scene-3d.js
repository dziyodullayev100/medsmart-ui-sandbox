/**
 * scene-3d.js — MedSmart AI Engine 3D Immersive Core
 * =================================================
 * Custom Three.js implementation for the Hero section.
 * Features: Interactive Neural Core, Mouse-tracking Light, and Parallax.
 */

class MedSmart3DEngine {
  constructor() {
    this.container = document.getElementById('hero-canvas-container');
    if (!this.container) return;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.core = null;
    this.particles = null;
    this.mouse = { x: 0, y: 0 };
    this.targetMouse = { x: 0, y: 0 };
    this.scrollPos = 0;
    this.targetScrollPos = 0;

    this.init();
  }

  async init() {
    // Check if Three.js is loaded, if not, wait or use fallback
    if (typeof THREE === 'undefined') {
      console.warn('Three.js not found. 3D features will be limited.');
      return;
    }

    this.setupScene();
    this.createNeuralCore();
    this.createStarfield();
    this.addLights();
    this.bindEvents();
    this.animate();
    
    // Smooth reveal
    this.container.style.opacity = '1';
  }

  setupScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, this.container.offsetWidth / this.container.offsetHeight, 0.1, 1000);
    this.camera.position.z = 5;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.container.offsetWidth, this.container.offsetHeight);
    this.container.appendChild(this.renderer.domElement);
  }

  createNeuralCore() {
    // Create a geometric 'brain' or 'heart' core
    const geometry = new THREE.IcosahedronGeometry(1.8, 2);
    const material = new THREE.MeshPhongMaterial({
      color: 0x1a56db,
      wireframe: true,
      transparent: true,
      opacity: 0.4,
      emissive: 0x1a56db,
      emissiveIntensity: 0.2
    });

    this.core = new THREE.Mesh(geometry, material);
    this.scene.add(this.core);

    // Inner glowing core
    const innerGeo = new THREE.SphereGeometry(0.8, 32, 32);
    const innerMat = new THREE.MeshPhongMaterial({
      color: 0x34d399,
      emissive: 0x34d399,
      emissiveIntensity: 1,
      transparent: true,
      opacity: 0.8
    });
    const innerCore = new THREE.Mesh(innerGeo, innerMat);
    this.core.add(innerCore);
  }

  createStarfield() {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    for (let i = 0; i < 1500; i++) {
      vertices.push(
        Math.random() * 20 - 10,
        Math.random() * 20 - 10,
        Math.random() * 20 - 10
      );
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    
    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.02,
      transparent: true,
      opacity: 0.5
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  addLights() {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);

    this.pointLight = new THREE.PointLight(0x60a5fa, 2, 10);
    this.pointLight.position.set(2, 2, 2);
    this.scene.add(this.pointLight);
  }

  bindEvents() {
    window.addEventListener('mousemove', (e) => {
      this.targetMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.targetMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener('scroll', () => {
      this.targetScrollPos = window.scrollY / (document.documentElement.scrollHeight - window.innerHeight);
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    // Lerp mouse
    this.mouse.x += (this.targetMouse.x - this.mouse.x) * 0.05;
    this.mouse.y += (this.targetMouse.y - this.mouse.y) * 0.05;
    
    // Lerp scroll
    this.scrollPos += (this.targetScrollPos - this.scrollPos) * 0.08;

    // Rotate core
    if (this.core) {
      this.core.rotation.y += 0.005 + (this.scrollPos * 0.02);
      this.core.rotation.x += 0.002;
      
      // Mouse interaction
      this.core.rotation.y += this.mouse.x * 0.2;
      this.core.rotation.x += this.mouse.y * 0.2;

      // Scroll vertical shift (Parallax)
      this.core.position.y = -this.scrollPos * 10 + 0.5;
      this.core.position.z = this.scrollPos * 2;
    }

    // Move light
    if (this.pointLight) {
      this.pointLight.position.x = this.mouse.x * 5;
      this.pointLight.position.y = (this.mouse.y * 5) - (this.scrollPos * 10);
      this.pointLight.intensity = 2 + (this.mouse.x * this.mouse.y * 0.5);
    }

    // Animate particles
    if (this.particles) {
      this.particles.rotation.y += 0.001;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

// Initialise on load
document.addEventListener('DOMContentLoaded', () => {
  window.medSmart3D = new MedSmart3DEngine();
});
