let camera, scene, renderer, controls;
const objects = [];
let raycaster;
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false;
let velocity = new THREE.Vector3();
let direction = new THREE.Vector3();
let prevTime = performance.now();
let score = 0;
let gun;
let isRecoil = false;

init();
animate();

function init() {
    scene = new THREE.Scene();
    // CS Dust2 osmoniga o'xshash rang
    scene.background = new THREE.Color(0xa0c4d8); 
    scene.fog = new THREE.Fog(0xa0c4d8, 10, 300);

    const light = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    light.position.set(0.5, 1, 0.75);
    scene.add(light);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(100, 200, 50);
    dirLight.castShadow = true;
    scene.add(dirLight);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 1000);
    camera.position.y = 10;

    controls = new THREE.PointerLockControls(camera, document.body);

    const blocker = document.getElementById('blocker');
    const instructions = document.getElementById('instructions');

    instructions.addEventListener('click', function () {
        controls.lock();
    });

    controls.addEventListener('lock', function () {
        instructions.style.display = 'none';
        blocker.style.display = 'none';
    });

    controls.addEventListener('unlock', function () {
        blocker.style.display = 'block';
        instructions.style.display = '';
    });

    scene.add(controls.getObject());

    const onKeyDown = function (event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW': moveForward = true; break;
            case 'ArrowLeft':
            case 'KeyA': moveLeft = true; break;
            case 'ArrowDown':
            case 'KeyS': moveBackward = true; break;
            case 'ArrowRight':
            case 'KeyD': moveRight = true; break;
            case 'Space':
                if (canJump === true) velocity.y += 150;
                canJump = false;
                break;
        }
    };

    const onKeyUp = function (event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW': moveForward = false; break;
            case 'ArrowLeft':
            case 'KeyA': moveLeft = false; break;
            case 'ArrowDown':
            case 'KeyS': moveBackward = false; break;
            case 'ArrowRight':
            case 'KeyD': moveRight = false; break;
        }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    raycaster = new THREE.Raycaster();

    // Yer (Qum rangida - Dust2)
    const floorGeometry = new THREE.PlaneGeometry(1000, 1000, 50, 50);
    floorGeometry.rotateX(-Math.PI / 2);
    const floorMaterial = new THREE.MeshLambertMaterial({ color: 0xc2a67a }); 
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    scene.add(floor);

    // Binolar va devorlar qo'shish (Xaritaga o'xshatib)
    createMap();

    // Qurol (Soddalashtirilgan qora M4A1 yoki AK modeliga o'xshash uchburchak quti)
    const gunGroup = new THREE.Group();
    const gunGeo = new THREE.BoxGeometry(0.5, 0.5, 3);
    const gunMat = new THREE.MeshPhongMaterial({ color: 0x222222 });
    gun = new THREE.Mesh(gunGeo, gunMat);
    gun.position.set(1.5, -1.5, -3); // O'ng pastda ko'rinadi
    
    // Qurol tumshug'i
    const barrelGeo = new THREE.CylinderGeometry(0.1, 0.1, 2);
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, gunMat);
    barrel.position.set(1.5, -1.3, -5);
    
    gunGroup.add(gun);
    gunGroup.add(barrel);
    camera.add(gunGroup);

    // Dushmanlar (Nishonlar)
    for (let i = 0; i < 15; i++) {
        spawnTarget();
    }

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    // Hit marker
    const hitMarker = document.createElement('div');
    hitMarker.className = 'hit-marker';
    hitMarker.id = 'hitMarker';
    document.body.appendChild(hitMarker);

    window.addEventListener('resize', onWindowResize);
    document.addEventListener('mousedown', onMouseDown);
}

function createMap() {
    const wallGeo = new THREE.BoxGeometry(40, 20, 2);
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xa99676 });

    // Bir nechta devorlar
    const positions = [
        { x: 0, y: 10, z: -50, ry: 0 },
        { x: -30, y: 10, z: -20, ry: Math.PI/2 },
        { x: 30, y: 10, z: -20, ry: Math.PI/2 },
        { x: -50, y: 10, z: 20, ry: 0 },
        { x: 50, y: 10, z: 20, ry: 0 }
    ];

    positions.forEach(p => {
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(p.x, p.y, p.z);
        wall.rotation.y = p.ry;
        scene.add(wall);
    });

    // Markaziy karobkalar
    const boxGeo = new THREE.BoxGeometry(8, 8, 8);
    for(let i=0; i<5; i++) {
        const box = new THREE.Mesh(boxGeo, wallMat);
        box.position.set(Math.random()*40-20, 4, Math.random()*40-20);
        scene.add(box);
    }
}

function spawnTarget() {
    // Qizil nishon (Dushman)
    const targetGeo = new THREE.CylinderGeometry(2, 2, 8, 16);
    const targetMat = new THREE.MeshPhongMaterial({ color: 0xff3333 });
    const target = new THREE.Mesh(targetGeo, targetMat);
    
    target.position.x = Math.floor(Math.random() * 80 - 40);
    target.position.y = 4;
    target.position.z = Math.floor(Math.random() * 80 - 40);
    
    // O'yinchiga juda yaqin tug'ilmasligi uchun
    if (Math.abs(target.position.x) < 20 && Math.abs(target.position.z) < 20) {
        target.position.x += 30;
    }

    scene.add(target);
    objects.push(target);
}

function onMouseDown(e) {
    if (!controls.isLocked) return;
    if (e.button !== 0) return; // Faqat chap tugma bosilganda

    // Qurol orqaga tepishi (Recoil)
    if (!isRecoil) {
        isRecoil = true;
        camera.children[0].position.z += 0.5;
        camera.children[0].rotation.x += 0.05;
        setTimeout(() => {
            camera.children[0].position.z -= 0.5;
            camera.children[0].rotation.x -= 0.05;
            isRecoil = false;
        }, 100);
    }

    // Kamera markazidan nur uchirish
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const intersects = raycaster.intersectObjects(objects);

    if (intersects.length > 0) {
        const target = intersects[0].object;
        
        // Urilganda qizil oqarib ketadi
        target.material.color.setHex(0xffffff); 
        
        // Hit markerni ko'rsatish
        const hitMarker = document.getElementById('hitMarker');
        hitMarker.style.opacity = 1;
        setTimeout(() => hitMarker.style.opacity = 0, 150);

        // Yo'q qilish
        setTimeout(() => {
            scene.remove(target);
            const index = objects.indexOf(target);
            if (index > -1) objects.splice(index, 1);
            
            score++;
            document.getElementById('score').innerText = 'Nishonlar urildi: ' + score;
            
            // Yangidan bitta tug'dirish
            spawnTarget();
        }, 80);
    }
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();

    if (controls.isLocked === true) {
        const delta = (time - prevTime) / 1000;

        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        velocity.y -= 9.8 * 80.0 * delta; // Tortishish kuchi

        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize(); 

        const speed = 400.0;
        if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta); // CS tezligi

        controls.getObject().position.y += (velocity.y * delta); 

        // Yerga urilish
        if (controls.getObject().position.y < 10) {
            velocity.y = 0;
            controls.getObject().position.y = 10;
            canJump = true;
        }
    }

    prevTime = time;
    renderer.render(scene, camera);
}
