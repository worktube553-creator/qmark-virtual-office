/* المقر ثلاثي الأبعاد: مشهد Three.js خفيف + تفاعل بالضغط */
(function (global) {
  'use strict';
  var QM = global.QM = global.QM || {};

  var FLOOR_W = 34, FLOOR_D = 24;
  var ROOM_W = 9, ROOM_D = 6;

  // مواضع الغرف: صف خلفي، صف النص، صف أمامي
  var DEPT_SLOTS = [
    { x: -11, z: -7.5 }, { x: 0, z: -7.5 }, { x: 11, z: -7.5 },
    { x: -11, z: 7.5 }, { x: 0, z: 7.5 }, { x: 11, z: 7.5 }
  ];
  var RECEPTION = { x: -11, z: 0 };
  var MEETING = { x: 0, z: 0 };
  var BOARD = { x: 11, z: 0 };

  var PERSON_SLOTS = [
    [-2.7, 0.7], [0.1, -1.5], [2.7, 0.7], [-1.7, -1.9], [1.7, 1.9], [3.2, 2.0], [-3.2, 2.0], [0, 2.2]
  ];

  var SKIN = [0xE8B98F, 0xC98F63, 0xA9714B, 0xF0C9A4, 0x8E5A3A];
  var AVAIL_COLOR = { available: 0x37c08d, busy: 0xe0b95f, away: 0x8fa3a0 };

  var office = {
    ready: false,
    supported: true,
    scene: null, camera: null, renderer: null, raycaster: null, pointer: null,
    root: null, pickables: [], avatars: {}, signs: {},
    target: null, targetRadius: 40, radius: 40, azimuth: -0.42, polar: 0.92,
    animTarget: null, animRadius: null, selRing: null, selected: null,
    opts: {}, running: false, clock: null
  };

  function isSupported() {
    try {
      var c = document.createElement('canvas');
      return !!(global.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  /* ============ نصوص عربية على كانفس ============ */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function hex(c) {
    if (typeof c === 'number') return '#' + c.toString(16).padStart(6, '0');
    return c || '#B88A2E';
  }
  function makeLabel(text, sub, color) {
    var cv = document.createElement('canvas');
    cv.width = 512; cv.height = 176;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    roundRect(ctx, 8, 8, 496, 160, 26);
    ctx.fillStyle = 'rgba(7,17,15,0.90)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2f6f4';
    ctx.font = 'bold 54px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(text, 256, sub ? 82 : 104, 460);
    if (sub) {
      ctx.fillStyle = 'rgba(200,220,214,0.85)';
      ctx.font = '36px "Segoe UI", Tahoma, sans-serif';
      ctx.fillText(sub, 256, 136, 460);
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    var sp = new THREE.Sprite(mat);
    sp.scale.set(2.6, 0.9, 1);
    return sp;
  }

  /* ============ أشكال مساعدة ============ */
  function mat(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color: color, roughness: 0.82, metalness: 0.06
    }, opts || {}));
  }
  function box(w, h, d, color, x, y, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function makeDesk(color) {
    var g = new THREE.Group();
    var top = box(1.9, 0.1, 0.95, 0xd8cfbc, 0, 0.76, 0);
    g.add(top);
    var legMat = mat(0x3a4a46);
    [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]].forEach(function (p) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), legMat);
      leg.position.set(p[0], 0.37, p[1]);
      g.add(leg);
    });
    var screen = box(0.75, 0.5, 0.05, 0x1b2b28, 0, 1.06, -0.2);
    g.add(screen);
    var glow = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.4), new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.55 }));
    glow.position.set(0, 1.06, -0.17);
    g.add(glow);
    return g;
  }
  function makeChair() {
    var g = new THREE.Group();
    var seat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.08, 12), mat(0x27332f));
    seat.position.y = 0.46;
    g.add(seat);
    var back = box(0.5, 0.5, 0.07, 0x27332f, 0, 0.72, -0.26);
    g.add(back);
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.44, 8), mat(0x2f3c38));
    pole.position.y = 0.23;
    g.add(pole);
    return g;
  }
  function makePlant() {
    var g = new THREE.Group();
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.36, 10), mat(0x8a5a3b));
    pot.position.y = 0.18;
    g.add(pot);
    var leafMat = mat(0x2f7a5c);
    [[0, 0.72, 0, 0.42], [0.16, 0.96, 0.1, 0.3], [-0.15, 0.94, -0.08, 0.28]].forEach(function (p) {
      var leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(p[3], 0), leafMat);
      leaf.position.set(p[0], p[1], p[2]);
      g.add(leaf);
    });
    return g;
  }

  /* ============ بناء المشهد ============ */
  office.init = function (canvas, opts) {
    office.opts = opts || {};
    if (!isSupported()) { office.supported = false; return false; }
    try {
      office.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    } catch (e) {
      office.supported = false;
      return false;
    }
    var r = office.renderer;
    r.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace;

    office.scene = new THREE.Scene();
    office.scene.background = new THREE.Color(0x08110f);
    office.scene.fog = new THREE.Fog(0x08110f, 52, 104);

    office.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 240);
    office.target = new THREE.Vector3(0, 0.6, 0);
    office.animTarget = office.target.clone();
    office.raycaster = new THREE.Raycaster();
    office.pointer = new THREE.Vector2();

    var hemi = new THREE.HemisphereLight(0xcdece4, 0x08110f, 1.05);
    office.scene.add(hemi);
    var dir = new THREE.DirectionalLight(0xfff3d6, 1.15);
    dir.position.set(14, 26, 12);
    office.scene.add(dir);
    var dir2 = new THREE.DirectionalLight(0x7fd6c4, 0.35);
    dir2.position.set(-16, 12, -14);
    office.scene.add(dir2);

    office.root = new THREE.Group();
    office.scene.add(office.root);

    buildStatic();
    bindPointer(canvas);
    office.ready = true;
    office.radius = fitRadius();
    office.targetRadius = office.radius;
    office.resize();
    start();
    return true;
  };

  function fitRadius() {
    var cam = office.camera;
    var aspect = cam ? cam.aspect : 1.6;
    var fov = (cam ? cam.fov : 45) * Math.PI / 180;
    var tanV = Math.tan(fov / 2);
    var needV = 13 / tanV;
    var needH = 18.5 / (tanV * aspect);
    return Math.min(80, Math.max(18, Math.max(needV, needH) * 1.15));
  }

  function buildStatic() {
    office.staticGroup = new THREE.Group();
    office.root.add(office.staticGroup);
    var g = office.staticGroup;

    var floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), mat(0x102723, { roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.userData = { type: 'floor' };
    g.add(floor);

    var grid = new THREE.GridHelper(FLOOR_W, 34, 0x1d3d37, 0x16302b);
    grid.scale.z = FLOOR_D / FLOOR_W;
    grid.position.y = 0.004;
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    g.add(grid);

    // جدران محيطة
    var wallMat = mat(0x0c1f1c, { roughness: 0.95 });
    var walls = [
      [FLOOR_W, 1.5, 0.3, 0, 0.75, -FLOOR_D / 2],
      [FLOOR_W, 1.5, 0.3, 0, 0.75, FLOOR_D / 2],
      [0.3, 1.5, FLOOR_D, -FLOOR_W / 2, 0.75, 0],
      [0.3, 1.5, FLOOR_D, FLOOR_W / 2, 0.75, 0]
    ];
    walls.forEach(function (w) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w[0], w[1], w[2]), wallMat);
      m.position.set(w[3], w[4], w[5]);
      g.add(m);
    });
    // شريط ذهبي أعلى الجدران
    var trimMat = new THREE.MeshBasicMaterial({ color: 0xB88A2E, transparent: true, opacity: 0.55 });
    [[FLOOR_W, 0.05, 0.06, 0, 1.52, -FLOOR_D / 2], [FLOOR_W, 0.05, 0.06, 0, 1.52, FLOOR_D / 2],
     [0.06, 0.05, FLOOR_D, -FLOOR_W / 2, 1.52, 0], [0.06, 0.05, FLOOR_D, FLOOR_W / 2, 1.52, 0]].forEach(function (t) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(t[0], t[1], t[2]), trimMat);
      m.position.set(t[3], t[4], t[5]);
      g.add(m);
    });

    office.selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.66, 28),
      new THREE.MeshBasicMaterial({ color: 0xE0B95F, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
    );
    office.selRing.rotation.x = -Math.PI / 2;
    office.selRing.position.y = 0.03;
    office.selRing.visible = false;
    g.add(office.selRing);
  }

  function padFor(x, z, color, label, sub, kind, id, w, d) {
    var grp = new THREE.Group();
    grp.position.set(x, 0, z);
    var ww = w || ROOM_W, dd = d || ROOM_D;

    var pad = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.7, dd - 0.7),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.13, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.02;
    pad.userData = { type: kind, id: id };
    grp.add(pad);
    office.pickables.push(pad);

    var edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(ww - 0.7, 0.04, dd - 0.7)),
      new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.65 })
    );
    edges.position.y = 0.03;
    grp.add(edges);

    var sign = makeLabel(label, sub, hex(color));
    sign.scale.set(3.25, 1.12, 1);
    sign.position.set(0, 3.0, -dd / 2 + 0.45);
    sign.userData = { type: kind, id: id };
    grp.add(sign);
    office.signs[id] = sign;
    office.pickables.push(sign);

    office.root.add(grp);
    return grp;
  }

  office.build = function (state) {
    if (!office.ready) return;
    // إزالة كل الغرف والأشخاص السابقين
    office.root.children.slice().forEach(function (ch) {
      if (ch === office.selRing || ch === office.staticGroup) return;
      office.root.remove(ch);
    });
    office.deptPos = {};
    office.pickables = [];
    office.avatars = {};
    office.signs = {};

    var depts = state.departments.slice(0, DEPT_SLOTS.length);

    depts.forEach(function (dep, i) {
      var slot = DEPT_SLOTS[i];
      var tasks = state.tasks.filter(function (t) { return t.deptId === dep.id && t.status !== 'done'; });
      padFor(slot.x, slot.z, new THREE.Color(dep.color), dep.name, tasks.length + ' مهمة مفتوحة', 'dept', dep.id);
      office.deptPos[dep.id] = { x: slot.x, z: slot.z };

      var room = new THREE.Group();
      room.position.set(slot.x, 0, slot.z);
      var desk1 = makeDesk(dep.color); desk1.position.set(-2.6, 0, -1.9); room.add(desk1);
      var desk2 = makeDesk(dep.color); desk2.position.set(2.6, 0, -1.9); room.add(desk2);
      var ch1 = makeChair(); ch1.position.set(-2.6, 0, -1.1); room.add(ch1);
      var ch2 = makeChair(); ch2.position.set(2.6, 0, -1.1); room.add(ch2);
      var plant = makePlant(); plant.position.set(-3.9, 0, 2.3); room.add(plant);
      office.root.add(room);
    });

    // الاستقبال
    padFor(RECEPTION.x, RECEPTION.z, new THREE.Color(0x4a5b58), 'الاستقبال', 'مدخل المقر', 'reception', 'reception');
    var rec = new THREE.Group();
    rec.position.set(RECEPTION.x, 0, RECEPTION.z);
    var counter = box(4.2, 0.95, 0.8, 0x1c332e, 0, 0.48, -0.6);
    rec.add(counter);
    var counterTop = box(4.4, 0.08, 0.95, 0xd8cfbc, 0, 0.99, -0.6);
    rec.add(counterTop);
    var logoWall = box(3.4, 1.1, 0.12, 0x14524B, 0, 1.6, -2.7);
    rec.add(logoWall);
    var plant1 = makePlant(); plant1.position.set(-3.5, 0, 1.6); rec.add(plant1);
    var plant2 = makePlant(); plant2.position.set(3.5, 0, 1.6); rec.add(plant2);
    office.root.add(rec);

    // غرفة الاجتماعات
    padFor(MEETING.x, MEETING.z, new THREE.Color(0x1F6F63), 'غرفة الاجتماعات', 'قرارات وتسليم', 'meeting', 'meeting');
    var meet = new THREE.Group();
    meet.position.set(MEETING.x, 0, MEETING.z);
    var table = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.1, 24), mat(0xc9bfa8));
    table.position.y = 0.74;
    meet.add(table);
    var tleg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.72, 12), mat(0x3a4a46));
    tleg.position.y = 0.36;
    meet.add(tleg);
    [[0, 2.2], [0, -2.2], [2.2, 0], [-2.2, 0]].forEach(function (p) {
      var ch = makeChair();
      ch.position.set(p[0], 0, p[1]);
      ch.rotation.y = Math.atan2(-p[0], -p[1]);
      meet.add(ch);
    });
    office.root.add(meet);

    // لوحة المهام
    var boardGroup = new THREE.Group();
    boardGroup.position.set(BOARD.x, 0, BOARD.z);
    var frame = box(6.2, 3.4, 0.18, 0x0d2420, 0, 1.85, 0);
    boardGroup.add(frame);
    var legs = box(0.2, 1.2, 0.5, 0x243a35, 0, 0.6, 0);
    boardGroup.add(legs);
    boardGroup.rotation.y = -Math.PI / 2;
    var panel = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 3.15), new THREE.MeshBasicMaterial({ map: boardTexture(state) }));
    panel.position.set(0, 1.85, 0.11);
    panel.userData = { type: 'board', id: 'board' };
    boardGroup.add(panel);
    office.pickables.push(panel);
    var hit = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 0.5), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 1.9, 0);
    hit.userData = { type: 'board', id: 'board' };
    boardGroup.add(hit);
    office.pickables.push(hit);
    office.root.add(boardGroup);
    office.boardGroup = boardGroup;

    var boardSign = makeLabel('لوحة المهام', 'اضغط للتفاصيل', '#B88A2E');
    boardSign.scale.set(2.7, 0.93, 1);
    boardSign.position.set(BOARD.x + 0.2, 3.9, BOARD.z);
    boardSign.userData = { type: 'board', id: 'board' };
    office.pickables.push(boardSign);
    office.root.add(boardSign);

    // الأشخاص
    depts.forEach(function (dep, i) {
      var slot = DEPT_SLOTS[i];
      var people = state.people.filter(function (p) { return p.deptId === dep.id; });
      people.forEach(function (p, idx) {
        var off = PERSON_SLOTS[idx % PERSON_SLOTS.length];
        var av = makeAvatar(p, dep.color, idx);
        av.group.position.set(slot.x + off[0], 0, slot.z + off[1]);
        office.root.add(av.group);
        office.avatars[p.id] = av;
        office.pickables.push(av.hitbox);
      });
    });

    // أشخاص في أقسام غير موجودة في الغرف (أكثر من ٦ أقسام)
    if (state.departments.length > DEPT_SLOTS.length) {
      var extra = [];
      state.departments.slice(DEPT_SLOTS.length).forEach(function (dep) {
        state.people.filter(function (p) { return p.deptId === dep.id; }).forEach(function (p) { extra.push({ p: p, color: dep.color }); });
      });
      extra.forEach(function (item, idx) {
        var av = makeAvatar(item.p, item.color, idx);
        av.group.position.set(-14 + (idx % 6) * 1.6, 0, 10.4);
        office.root.add(av.group);
        office.avatars[item.p.id] = av;
        office.pickables.push(av.hitbox);
      });
    }

    if (office.selected && office.avatars[office.selected]) office.setSelected(office.selected);
    else office.setSelected(null);
  };

  function boardTexture(state) {
    var cv = document.createElement('canvas');
    cv.width = 900; cv.height = 480;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#0b1d1a';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#E0B95F';
    ctx.font = 'bold 52px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('لوحة المهام', 850, 78);
    var counts = { 'new': 0, 'doing': 0, 'review': 0, 'done': 0 };
    state.tasks.forEach(function (t) { if (counts[t.status] !== undefined) counts[t.status]++; });
    var rows = [
      ['جديدة', counts['new'], '#7fb2e0'],
      ['قيد التنفيذ', counts['doing'], '#E0B95F'],
      ['بانتظار المراجعة', counts['review'], '#b79ce6'],
      ['مكتملة', counts['done'], '#4fd1a5']
    ];
    rows.forEach(function (row, i) {
      var y = 168 + i * 74;
      ctx.fillStyle = row[2];
      roundRect(ctx, 770, y - 34, 26, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#eaf2ef';
      ctx.font = '40px "Segoe UI", Tahoma, sans-serif';
      ctx.fillText(row[0], 730, y - 8);
      ctx.fillStyle = row[2];
      ctx.font = 'bold 46px "Segoe UI", Tahoma, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(row[1]), 90, y - 6);
      ctx.textAlign = 'right';
    });
    ctx.fillStyle = 'rgba(200,220,214,0.6)';
    ctx.font = '30px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('محدّثة تلقائيًا', 850, 452);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeAvatar(person, color, idx) {
    var group = new THREE.Group();
    var torsoMat = mat(color);
    var skin = SKIN[idx % SKIN.length];

    var shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    group.add(shadow);

    var ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.46, 22),
      new THREE.MeshBasicMaterial({ color: AVAIL_COLOR[person.availability] || 0x37c08d, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    group.add(ring);

    var legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.62, 10), mat(0x27332f));
    legs.position.y = 0.31;
    group.add(legs);

    var torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.46, 6, 12), torsoMat);
    torso.position.y = 0.98;
    group.add(torso);

    var head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), mat(skin));
    head.position.y = 1.52;
    group.add(head);

    if (person.isOwner) {
      var crown = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 18), new THREE.MeshStandardMaterial({ color: 0xE0B95F, metalness: 0.6, roughness: 0.3 }));
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.72;
      group.add(crown);
    }

    var label = makeLabel(person.name, person.title, hex(color));
    label.scale.set(2.15, 0.74, 1);
    label.position.set(0, 2.2, 0);
    label.userData = { type: 'person', id: person.id };
    group.add(label);

    var hitbox = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.5, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.y = 1.2;
    hitbox.userData = { type: 'person', id: person.id };
    group.add(hitbox);

    return { group: group, torso: torso, label: label, hitbox: hitbox, phase: Math.random() * Math.PI * 2, baseY: 0 };
  }

  /* ============ التفاعل ============ */
  function bindPointer(canvas) {
    var down = null, moved = 0, lastX = 0, lastY = 0, pinchDist = 0;

    canvas.addEventListener('pointerdown', function (e) {
      down = { x: e.clientX, y: e.clientY, t: Date.now() };
      moved = 0; lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 4) {
        office.azimuth -= dx * 0.006;
        office.polar = Math.min(1.42, Math.max(0.34, office.polar - dy * 0.005));
      }
    });

    canvas.addEventListener('pointerup', function (e) {
      if (!down) return;
      var isClick = moved <= 8 && Date.now() - down.t < 650;
      down = null;
      if (isClick) pick(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointercancel', function () { down = null; });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      office.userZoomed = true;
      office.targetRadius = Math.min(80, Math.max(12, office.targetRadius + (e.deltaY > 0 ? 3 : -3)));
    }, { passive: false });

    canvas.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2) {
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (pinchDist) {
          office.userZoomed = true;
          office.targetRadius = Math.min(80, Math.max(12, office.targetRadius + (pinchDist - d) * 0.12));
        }
        pinchDist = d;
      }
    }, { passive: true });
    canvas.addEventListener('touchend', function () { pinchDist = 0; });
  }

  function pick(cx, cy) {
    if (!office.renderer) return;
    var rect = office.renderer.domElement.getBoundingClientRect();
    office.pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
    office.pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
    office.raycaster.setFromCamera(office.pointer, office.camera);
    var hits = office.raycaster.intersectObjects(office.pickables, false);
    if (!hits.length) return;
    var obj = hits[0].object;
    var data = obj.userData || {};
    if (!data.type) return;
    if (data.type === 'person' && office.opts.onPerson) office.opts.onPerson(data.id);
    else if (data.type === 'dept' && office.opts.onDept) office.opts.onDept(data.id);
    else if (data.type === 'board' && office.opts.onBoard) office.opts.onBoard();
    else if (data.type === 'meeting' && office.opts.onMeeting) office.opts.onMeeting();
    else if (data.type === 'reception' && office.opts.onReception) office.opts.onReception();
  }

  office.setSelected = function (personId) {
    office.selected = personId;
    if (!office.selRing) return;
    var av = personId && office.avatars[personId];
    if (!av) { office.selRing.visible = false; return; }
    office.selRing.visible = true;
    office.selRing.position.set(av.group.position.x, 0.035, av.group.position.z);
    office.target = new THREE.Vector3(av.group.position.x, 0.9, av.group.position.z);
    office.targetRadius = Math.min(office.targetRadius, 26);
  };

  office.focus = function (kind, id) {
    var pos = null;
    if (kind === 'dept' && office.deptPos && office.deptPos[id]) {
      pos = new THREE.Vector3(office.deptPos[id].x, 0.9, office.deptPos[id].z);
    }
    if (kind === 'reception') pos = new THREE.Vector3(RECEPTION.x, 0.9, RECEPTION.z);
    if (kind === 'meeting') pos = new THREE.Vector3(MEETING.x, 0.9, MEETING.z);
    if (kind === 'board') pos = new THREE.Vector3(BOARD.x, 1.6, BOARD.z);
    if (kind === 'person' && office.avatars[id]) {
      var g = office.avatars[id].group.position;
      pos = new THREE.Vector3(g.x, 0.9, g.z);
    }
    if (pos) {
      office.target = pos;
      office.targetRadius = Math.min(office.targetRadius, kind === 'person' ? 24 : 28);
    }
  };

  office.zoom = function (dir) {
    if (dir === 'in') { office.userZoomed = true; office.targetRadius = Math.max(12, office.targetRadius - 5); }
    else if (dir === 'out') { office.userZoomed = true; office.targetRadius = Math.min(80, office.targetRadius + 5); }
    else {
      office.userZoomed = false;
      office.azimuth = -0.42; office.polar = 0.92;
      office.target = new THREE.Vector3(0, 0.6, 0);
      office.targetRadius = fitRadius();
    }
  };

  office.resize = function () {
    if (!office.renderer || !office.camera) return;
    var el = office.renderer.domElement.parentElement;
    var w = el ? el.clientWidth : global.innerWidth;
    var h = el ? el.clientHeight : global.innerHeight;
    if (!w || !h) return;
    office.renderer.setSize(w, h, false);
    office.camera.aspect = w / h;
    office.camera.fov = office.camera.aspect < 1 ? 58 : 45;
    office.camera.updateProjectionMatrix();
    office.renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
    if (!office.userZoomed) {
      office.targetRadius = fitRadius();
      office.radius = office.targetRadius;
    }
  };

  office.pause = function (p) {
    office.paused = !!p;
  };

  function start() {
    if (office.running) return;
    office.running = true;
    office.clock = new THREE.Clock();
    office.renderer.setAnimationLoop(function () {
      if (office.paused) return;
      tick();
    });
  }

  function tick() {
    var t = office.clock.getElapsedTime();

    // تنعيم الكاميرا
    office.radius += (office.targetRadius - office.radius) * 0.12;
    if (office.target) {
      office.cameraTarget = office.cameraTarget || office.target.clone();
      office.cameraTarget.lerp(office.target, 0.1);
    } else {
      office.cameraTarget = office.cameraTarget || new THREE.Vector3(0, 0.6, 0);
    }

    var r = office.radius;
    var sinP = Math.sin(office.polar), cosP = Math.cos(office.polar);
    var cx = office.cameraTarget.x + r * sinP * Math.sin(office.azimuth);
    var cy = office.cameraTarget.y + r * cosP;
    var cz = office.cameraTarget.z + r * sinP * Math.cos(office.azimuth);
    office.camera.position.set(cx, Math.max(4, cy), cz);
    office.camera.lookAt(office.cameraTarget);

    // حركة خفيفة للأشخاص
    Object.keys(office.avatars).forEach(function (k) {
      var av = office.avatars[k];
      av.group.position.y = Math.sin(t * 1.3 + av.phase) * 0.025;
      if (office.selected === k) av.group.scale.setScalar(1.06 + Math.sin(t * 3) * 0.01);
      else av.group.scale.setScalar(1);
    });

    office.renderer.render(office.scene, office.camera);
  }

  office.dispose = function () {
    if (office.renderer) {
      office.renderer.setAnimationLoop(null);
      office.renderer.dispose();
    }
    office.running = false;
    office.ready = false;
  };

  QM.office3d = office;
})(window);

export const office = window.QM.office3d;

