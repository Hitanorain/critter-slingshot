import { WORLD } from './constants.js?v=5';

const G = WORLD.groundY; // 660

// Helpers: always compute exact centerY from a supporting surface so structures settle with zero jitter.
function block(cx, bottomY, w, h, material = 'wood', extra = {}) {
  return {
    type: 'block',
    x: cx,
    y: bottomY - h / 2,
    w,
    h,
    material,
    angle: extra.angle || 0,
    isStatic: Boolean(extra.isStatic),
    pinned: Boolean(extra.pinned),
    hp: extra.hp,
  };
}

function platform(cx, topY, w, h, material = 'solid', angle = 0) {
  return {
    type: 'block',
    x: cx,
    y: topY + h / 2,
    w,
    h,
    material,
    angle,
    isStatic: true,
  };
}

function bouncyPad(cx, bottomY, w = 96, h = 24, angle = 0) {
  return {
    type: 'bouncy',
    x: cx,
    y: bottomY - h / 2,
    w,
    h,
    angle,
    material: 'bouncy',
    isStatic: true,
  };
}

function enemy(cx, floorY, r = 22, variant = 'cloud') {
  return {
    type: 'enemy',
    x: cx,
    y: floorY - r,
    r,
    variant, // 'cloud' | 'king' | 'sleepy'
  };
}

function boulder(cx, floorY, r = 26, extra = {}) {
  return {
    type: 'boulder',
    x: cx,
    y: floorY - r,
    r,
    material: 'boulder',
    density: extra.density,
    friction: extra.friction,
  };
}

function puffberry(cx, floorY, r = 20) {
  return {
    type: 'puffberry',
    x: cx,
    y: floorY - r,
    r,
    material: 'puffberry',
  };
}

function starfruit(x, y) {
  return { type: 'starfruit', x, y, r: 19 };
}

function seesaw(cx, pivotY, w = 260, h = 18, material = 'wood') {
  return {
    type: 'seesaw',
    x: cx,
    y: pivotY,
    w,
    h,
    material,
  };
}

function pendulum(anchorX, anchorY, length, bobR = 30, startAngle = 0) {
  return {
    type: 'pendulum',
    anchorX,
    anchorY,
    length,
    bobR,
    startAngle,
  };
}

export const LEVELS = [
  // =========================================================================
  // CHAPTER 1: 晨曦橡果林 · Acorn Meadow (1 - 4)
  // =========================================================================
  {
    id: 1,
    chapter: 0,
    name: '抛物线的秘密',
    subtitle: '第一课 · 拉满弹弓感受弧线飞行',
    critters: ['squirrel', 'squirrel', 'squirrel', 'squirrel'],
    starThresholds: [1400, 2600, 3600],
    hint: '向后拉动弹弓，观察虚线弧线！瞄准木屋中间或轻轻高抛，顺便接住空中的发光星果。',
    science: {
      law: '抛物线运动',
      enTag: 'Parabolic Trajectory',
      diagram: 'parabola',
      summary: '小松鼠飞出弹弓后，向前惯性与向下的地球重力一起作用，画出一道优美的弯弧——这就是抛物线！',
      realLife: '投篮球、公园喷泉的水柱、跳过水坑时身体划出的弧线，全都是抛物线。',
    },
    items: [
      // Simple welcoming timber arch
      block(1040, G, 22, 110, 'wood'),
      block(1180, G, 22, 110, 'wood'),
      block(1110, G - 110, 178, 22, 'wood'),
      // Small decorative cap
      block(1110, G - 132, 64, 20, 'ice'),
      // Enemies
      enemy(1110, G, 23, 'cloud'),
      enemy(1110, G - 152, 20, 'sleepy'),
      // Bonus starfruits along natural arc
      starfruit(720, 400),
      starfruit(915, 455),
    ],
  },

  {
    id: 2,
    chapter: 0,
    name: '重心与倾倒',
    subtitle: '第二课 · 击中底柱让高塔自己倒下',
    critters: ['squirrel', 'squirrel', 'squirrel', 'bear'],
    starThresholds: [1800, 3100, 4100],
    hint: '不必一根根砸碎木头！试着平射撞歪高塔最左下的木柱，看看整座高塔会发生什么。',
    science: {
      law: '重心与稳定性',
      enTag: 'Center of Gravity',
      diagram: 'gravity',
      summary: '又高又窄的积木塔重心很高。一旦底部支点歪斜，重心偏出支撑范围，重力就会帮我们把整座塔拉倒！',
      realLife: '玩叠叠乐（Jenga）抽走底部的积木、不倒翁怎么推都不倒，秘密都在重心的位置。',
    },
    items: [
      // Tall 3-story slender wooden tower
      block(1030, G, 22, 108, 'wood'),
      block(1150, G, 22, 108, 'wood'),
      block(1090, G - 108, 156, 20, 'wood'),

      block(1040, G - 128, 20, 96, 'wood'),
      block(1140, G - 128, 20, 96, 'wood'),
      block(1090, G - 224, 136, 20, 'wood'),

      block(1055, G - 244, 18, 76, 'ice'),
      block(1125, G - 244, 18, 76, 'ice'),
      block(1090, G - 320, 106, 18, 'wood'),

      // Enemies perched across stories + side guard
      enemy(1090, G, 22, 'cloud'),
      enemy(1090, G - 128, 22, 'sleepy'),
      enemy(1245, G, 22, 'cloud'),

      starfruit(870, 480),
      starfruit(1090, G - 365),
    ],
  },

  {
    id: 3,
    chapter: 0,
    name: '多米诺连锁',
    subtitle: '第三课 · 轻轻一推引发连续撞击',
    critters: ['squirrel', 'squirrel', 'frog', 'squirrel'],
    starThresholds: [2000, 3300, 4300],
    hint: '轻轻打倒石台最左边的第一块高木板，让多米诺骨牌把右边的橡果大滚石推下斜坡！',
    science: {
      law: '动能传递与多米诺',
      enTag: 'Domino Chain Reaction',
      diagram: 'domino',
      summary: '直立的高木板储存着重力势能。推倒第一块后，能量像接力棒一样一块接一块传下去，最后撬动大石头！',
      realLife: '多米诺骨牌阵、自行车停放成排倒下、牛顿摆撞击传递，都是能量的连续接力。',
    },
    items: [
      // Elevated terrace for dominoes
      platform(930, 470, 430, 26, 'solid'),
      // Gentle downward ramp off the right end of terrace
      platform(1205, 535, 190, 22, 'solid', 0.44),

      // 5 tall slender domino planks on terrace (top = 470)
      block(756, 470, 18, 112, 'wood'),
      block(816, 470, 18, 112, 'wood'),
      block(876, 470, 18, 112, 'wood'),
      block(936, 470, 18, 112, 'wood'),
      block(996, 470, 18, 112, 'wood'),

      // Heavy rolling boulder poised right next to the last domino & terrace lip!
      boulder(1056, 470, 26, { friction: 0.08 }),

      // Valley targets waiting below the ramp
      block(1365, G, 18, 86, 'wood'),
      block(1475, G, 18, 86, 'wood'),
      block(1420, G - 86, 138, 18, 'ice'),

      enemy(1315, G, 22, 'cloud'),
      enemy(1420, G, 23, 'king'),
      enemy(1420, G - 104, 20, 'sleepy'),

      starfruit(760, 325),
      starfruit(1250, 505),
    ],
  },

  {
    id: 4,
    chapter: 0,
    name: '弹跳反射角',
    subtitle: '第四课 · 借力跳跳菇拐弯进攻',
    critters: ['frog', 'frog', 'frog', 'frog'],
    starThresholds: [2000, 3200, 4300],
    hint: '石屋顶很结实，正面高抛打不穿！试试把「弹弹蛙」射向地上的粉色跳跳菇，或者撞向右侧斜墙反弹进屋！',
    science: {
      law: '弹性碰撞与反射角',
      enTag: 'Elastic Bounce & Reflection',
      diagram: 'bounce',
      summary: '弹性十足的物体撞击后几乎不浪费能量，而且「怎么斜着撞上去，就会以相似角度弹出来」！',
      realLife: '拍皮球、打乒乓球、桌球撞库边反弹，以及手电筒照镜子时的光线反射。',
    },
    items: [
      // Thick stone roof blocking high lob shots
      platform(1160, 415, 290, 28, 'solid'),
      // Back wall behind the cave
      platform(1320, 425, 26, 235, 'solid'),
      // Bouncy mushroom on ground angled neatly toward the cave entrance!
      bouncyPad(860, G, 126, 26, -0.14),
      // Upper bouncy mushroom for trick bank shots
      bouncyPad(1000, 355, 96, 22, 0.36),

      // Fragile ice screen at cave entrance + wood pillars inside
      block(1045, G, 16, 100, 'ice'),
      block(1155, G, 18, 92, 'wood'),
      block(1235, G, 18, 92, 'wood'),
      block(1195, G - 92, 110, 18, 'wood'),

      enemy(1110, G, 22, 'cloud'),
      enemy(1195, G, 22, 'sleepy'),
      enemy(1195, G - 110, 21, 'cloud'),

      starfruit(845, 575),
      starfruit(970, 520),
    ],
  },

  // =========================================================================
  // CHAPTER 2: 微风风车谷 · Windmill Valley (5 - 8)
  // =========================================================================
  {
    id: 5,
    chapter: 1,
    name: '重装动量',
    subtitle: '第五课 · 胖墩熊的千斤坠重击',
    critters: ['bear', 'bear', 'bear', 'squirrel'],
    starThresholds: [2200, 3500, 4600],
    hint: '把「胖墩熊」高抛到石屋正上方，在空中点击屏幕触发「千斤坠」，用大质量把石顶直接砸塌！',
    science: {
      law: '质量与动量',
      enTag: 'Mass & Momentum (p = mv)',
      diagram: 'momentum',
      summary: '物体越重、速度越快，撞击的「动量」就越大！胖墩熊比小松鼠重得多，垂直俯冲能砸开坚固的石板。',
      realLife: '保龄球比乒乓球更容易撞倒球瓶，建筑工地的打桩机靠重锤高空落下把桩打进土里。',
    },
    items: [
      // Heavy stone-roofed fortress
      block(1020, G, 28, 120, 'stone'),
      block(1220, G, 28, 120, 'stone'),
      block(1120, G - 120, 240, 26, 'stone'),

      // Inner wooden bunker
      block(1070, G, 18, 72, 'wood'),
      block(1170, G, 18, 72, 'wood'),
      block(1120, G - 72, 126, 16, 'wood'),

      // Upper lookout
      block(1065, G - 146, 20, 82, 'wood'),
      block(1175, G - 146, 20, 82, 'wood'),
      block(1120, G - 228, 140, 20, 'stone'),

      enemy(1120, G, 24, 'king'),
      enemy(1120, G - 146, 22, 'cloud'),
      enemy(1310, G, 21, 'sleepy'),

      starfruit(1120, 290),
      starfruit(1120, G - 275),
    ],
  },

  {
    id: 6,
    chapter: 1,
    name: '冰晶分身阵',
    subtitle: '第六课 · 三路散射突破冰屋',
    critters: ['hummingbird', 'hummingbird', 'hummingbird', 'hummingbird'],
    starThresholds: [2200, 3600, 4700],
    hint: '发射「分裂蜂鸟」，飞到半途点击屏幕一分为三！冰晶很怕蜂鸟的清脆撞击，一发就能同时击中多层温室！',
    science: {
      law: '材料硬度与矢量分解',
      enTag: 'Material Strength & Vectors',
      diagram: 'split',
      summary: '不同材料性格不同：冰晶脆而光滑、木头有韧性、石头坚硬。把飞行方向分裂成三条路径，就能一次照顾上中下三个目标！',
      realLife: '淋浴喷头把一股水流分成许多小水柱扩大淋浴范围，礼花弹在空中向四面八方散开。',
    },
    items: [
      // Three stepped platforms with ice greenhouses
      platform(980, 520, 150, 20, 'solid'),
      platform(1165, 420, 150, 20, 'solid'),
      platform(1345, 535, 160, 20, 'solid'),

      // Greenhouse 1 (low-left, top=520)
      block(930, 520, 18, 86, 'ice'),
      block(1030, 520, 18, 86, 'ice'),
      block(980, 520 - 86, 128, 16, 'ice'),
      enemy(980, 520, 21, 'cloud'),

      // Greenhouse 2 (high-mid, top=420)
      block(1115, 420, 18, 86, 'ice'),
      block(1215, 420, 18, 86, 'ice'),
      block(1165, 420 - 86, 128, 16, 'ice'),
      enemy(1165, 420, 21, 'sleepy'),

      // Greenhouse 3 (mid-right, top=535)
      block(1290, 535, 18, 86, 'ice'),
      block(1400, 535, 18, 86, 'ice'),
      block(1345, 535 - 86, 138, 16, 'ice'),
      enemy(1345, 535, 22, 'cloud'),

      // Ground bonus enemy under mid ledge
      block(1115, G, 16, 80, 'ice'),
      block(1215, G, 16, 80, 'ice'),
      block(1165, G - 80, 122, 16, 'wood'),
      enemy(1165, G, 21, 'cloud'),

      starfruit(835, 395),
      starfruit(1070, 320),
    ],
  },

  {
    id: 7,
    chapter: 1,
    name: '跷跷板杠杆',
    subtitle: '第七课 · 砸下左端把巨石撬飞',
    critters: ['bear', 'bear', 'squirrel', 'hedgehog'],
    starThresholds: [2200, 3500, 4500],
    hint: '石墙挡住了城堡！用「胖墩熊」砸向跷跷板最左端（离支点越远越省力），把右端的橡果巨石高高抛过石墙！',
    science: {
      law: '杠杆原理',
      enTag: 'Lever & Torque',
      diagram: 'lever',
      summary: '跷跷板是一根绕支点转动的杠杆。砸在离支点更远的一端，力臂更长、撬动力更强，就能把另一端的巨石弹飞！',
      realLife: '公园的跷跷板、拔钉子的羊角锤、剪刀和压蒜器，都是人类发明的巧妙杠杆。',
    },
    items: [
      // Fulcrum base under seesaw (visual + support)
      platform(830, G - 48, 34, 48, 'solid'),
      // Seesaw beam pivoted at (830, G - 62), width 270
      seesaw(830, G - 62, 276, 18, 'wood'),
      // Resting boulder sitting on the right end of the seesaw!
      boulder(932, G - 71, 24, { density: 0.0046, friction: 0.35 }),

      // Protective stone barrier wall between seesaw and target castle
      platform(1085, G - 185, 32, 185, 'solid'),

      // Target wooden castle behind the tall stone barrier
      block(1225, G, 20, 108, 'wood'),
      block(1365, G, 20, 108, 'wood'),
      block(1295, G - 108, 174, 18, 'wood'),

      block(1250, G - 126, 18, 86, 'ice'),
      block(1340, G - 126, 18, 86, 'ice'),
      block(1295, G - 212, 120, 16, 'wood'),

      enemy(1295, G, 23, 'king'),
      enemy(1295, G - 126, 21, 'cloud'),
      enemy(1430, G, 21, 'sleepy'),

      starfruit(725, 445),
      starfruit(1085, 345),
    ],
  },

  {
    id: 8,
    chapter: 1,
    name: '冰滑梯与摩擦力',
    subtitle: '第八课 · 打碎挡块释放极速滚石',
    critters: ['squirrel', 'hummingbird', 'frog', 'hedgehog'],
    starThresholds: [2200, 3600, 4700],
    hint: '看高台上的蓝色超滑冰坡！击碎卡在滚石前面的那块小冰块，摩擦力极小的冰坡会让滚石一路加速冲进下方的石洞！',
    science: {
      law: '摩擦力与斜面加速',
      enTag: 'Low Friction & Inclined Plane',
      diagram: 'friction',
      summary: '粗糙地面摩擦力大，物体容易停下；晶莹的冰面摩擦力极小，滚石在斜坡重力拉动下几乎不受阻碍，越滑越快！',
      realLife: '在冰场滑冰、坐冰雪滑梯嗖一下滑到底，以及下雪天汽车轮胎要绑防滑链增加摩擦力。',
    },
    items: [
      // Elevated ice-slide structure: one continuous gleaming ice chute!
      platform(945, 465, 530, 22, 'iceSlope', 0.36),

      // Giant boulder resting near top of the ice chute, held back by a fragile crystal ice gate!
      boulder(734, 382, 28, { density: 0.014, friction: 0.002 }),
      block(784, 426, 22, 58, 'ice', { hp: 8, angle: 0.36, pinned: true }),

      // Cave roof protecting the valley enemies from direct high shots (plenty of clearance for rolling boulder!)
      platform(1395, 435, 275, 26, 'solid'),
      platform(1535, 435, 26, 225, 'solid'),

      // Valley structures right at the base of the ice slide!
      block(1265, G, 16, 96, 'ice'),
      block(1365, G, 16, 96, 'ice'),
      block(1312, G - 96, 108, 16, 'wood'),
      block(1465, G, 18, 96, 'wood'),
      block(1418, G - 96, 104, 16, 'ice'),

      enemy(1315, G, 22, 'cloud'),
      enemy(1415, G, 23, 'king'),
      enemy(1365, G - 112, 20, 'sleepy'),

      starfruit(802, 235),
      starfruit(1040, 365),
    ],
  },

  // =========================================================================
  // CHAPTER 3: 星辉水晶峰 · Starlight Peaks (9 - 12)
  // =========================================================================
  {
    id: 9,
    chapter: 2,
    name: '空中大钟摆',
    subtitle: '第九课 · 推动巨型橡果摆锤横扫堡垒',
    critters: ['squirrel', 'bear', 'hummingbird', 'hedgehog'],
    starThresholds: [2300, 3600, 4800],
    hint: '发射小动物撞击空中悬挂的巨型橡果摆锤！摆锤荡起来后，会在最低点带着超强动能横扫右侧的整座木石塔！',
    science: {
      law: '单摆与机械能守恒',
      enTag: 'Pendulum & Energy Conservation',
      diagram: 'pendulum',
      summary: '摆锤被推高时储存了重力势能，向下荡回来时能量全部变成动能，到达弧线最低点时速度最快、撞击最猛！',
      realLife: '游乐场里的海盗船、公园荡秋千，还有老式落地钟里嘀嗒摆动的钟摆。',
    },
    items: [
      // Overhead anchor beam (visual platform)
      platform(960, 170, 96, 20, 'solid'),
      // Giant swinging wrecking acorn pendulum!
      pendulum(960, 190, 290, 34, -0.06),

      // Tall two-tower fortress standing right in the pendulum's swing path (x = 1090..1360)
      block(1115, G, 22, 118, 'wood'),
      block(1235, G, 22, 118, 'wood'),
      block(1175, G - 118, 156, 20, 'wood'),

      block(1130, G - 138, 20, 106, 'wood'),
      block(1220, G - 138, 20, 106, 'wood'),
      block(1175, G - 244, 128, 20, 'ice'),

      // Rear tower knocked over by the front tower falling into it!
      block(1305, G, 20, 110, 'wood'),
      block(1405, G, 20, 110, 'wood'),
      block(1355, G - 110, 134, 18, 'wood'),

      enemy(1175, G, 22, 'cloud'),
      enemy(1175, G - 138, 22, 'king'),
      enemy(1355, G, 22, 'sleepy'),
      enemy(1355, G - 128, 20, 'cloud'),

      starfruit(960, 405),
      starfruit(1175, G - 292),
    ],
  },

  {
    id: 10,
    chapter: 2,
    name: '气浪爆破屋',
    subtitle: '第十课 · 刺猬从屋子内部释放 360° 柔风',
    critters: ['hedgehog', 'hedgehog', 'hedgehog', 'squirrel'],
    starThresholds: [2300, 3700, 4800],
    hint: '石屋左右很坚固，但屋顶留了一道天窗！把「泡泡刺猬」轻轻抛进天窗落到屋子中央，再点击触发气球膨胀波！',
    science: {
      law: '气压膨胀与径向推力',
      enTag: 'Air Pressure & Radial Force',
      diagram: 'pressure',
      summary: '压缩空气突然膨胀时会向 360° 四面八方同时用力。把力气藏在封闭结构里面再释放，能一次推开所有墙壁！',
      realLife: '吹得圆鼓鼓的气球、给自行车轮胎打气撑起车身，还有爆米花受热膨胀炸开的那一刻。',
    },
    items: [
      // Left & right thick stone bunkers with an open skylight in the middle!
      block(1010, G, 26, 136, 'stone'),
      block(1085, G, 20, 136, 'wood'),
      block(1047, G - 136, 108, 22, 'stone'),

      block(1235, G, 20, 136, 'wood'),
      block(1310, G, 26, 136, 'stone'),
      block(1272, G - 136, 108, 22, 'stone'),

      // Light ice skylight cover resting across both stone roofs!
      block(1160, G - 158, 174, 16, 'ice'),

      // Upper crowns perched outside the skylight on left & right stone roofs
      block(1030, G - 158, 56, 60, 'wood'),
      block(1290, G - 158, 56, 60, 'wood'),

      enemy(1047, G, 22, 'cloud'),
      enemy(1160, G, 23, 'king'),
      enemy(1272, G, 22, 'sleepy'),
      enemy(1290, G - 218, 20, 'cloud'),

      starfruit(1160, 375),
      starfruit(1160, G - 80),
    ],
  },

  {
    id: 11,
    chapter: 2,
    name: '蒲公英连锁机关',
    subtitle: '第十一课 · 找准发光泡泡果引发全场共振',
    critters: ['frog', 'hummingbird', 'hedgehog', 'bear', 'squirrel'],
    starThresholds: [2500, 3900, 5200],
    hint: '注意石桥上下闪闪发亮的黄色「蒲公英泡泡果」！只要轻轻撞破其中一颗，冲击波就会接连引爆另一颗，掀翻整座天空桥！',
    science: {
      law: '连锁能量释放',
      enTag: 'Stored Energy & Trigger',
      diagram: 'chain',
      summary: '像压缩弹簧或储能泡泡果一样，很多机关把大量能量悄悄存了起来。找准关键「扳机点」，小小一击就能引发全场巨变！',
      realLife: '按一下电灯开关点亮整个房间、拉响礼花拉绳、或者水坝打开小闸门释放奔涌的水流。',
    },
    items: [
      // Sky bridge platforms
      platform(1040, 470, 180, 20, 'solid'),
      platform(1320, 470, 180, 20, 'solid'),

      // Bouncy pad on ground to rebound into the underside or left bridge
      bouncyPad(790, G, 108, 24, -0.10),

      // Left bridge house with Puffberry #1
      block(975, 470, 18, 92, 'wood'),
      block(1105, 470, 18, 92, 'wood'),
      block(1040, 470 - 92, 158, 18, 'ice'),
      puffberry(1022, 470, 20),
      enemy(1068, 470, 21, 'cloud'),

      // Center ground hub with Puffberry #2
      block(1135, G, 20, 104, 'wood'),
      block(1235, G, 20, 104, 'wood'),
      block(1185, G - 104, 134, 18, 'wood'),
      puffberry(1185, G, 21),
      enemy(1185, G - 122, 22, 'king'),

      // Right bridge ice-stone house with Puffberry #3
      block(1255, 470, 18, 92, 'wood'),
      block(1385, 470, 18, 92, 'stone'),
      block(1320, 470 - 92, 158, 18, 'wood'),
      puffberry(1292, 470, 20),
      enemy(1345, 470, 22, 'sleepy'),
      enemy(1320, G, 22, 'cloud'),

      starfruit(790, 565),
      starfruit(1185, 390),
    ],
  },

  {
    id: 12,
    chapter: 2,
    name: '星果大城堡',
    subtitle: '第十二课 · 全明星物理探险终章',
    critters: ['hummingbird', 'bear', 'hedgehog', 'frog', 'bear', 'squirrel'],
    starThresholds: [3000, 4600, 6200],
    hint: '全明星出动！你可以用蜂鸟清开前排冰盾，用胖墩熊砸跷跷板或撞动摆锤，再用刺猬钻进主塔中央引爆蒲公英果——解法不止一种哦！',
    science: {
      law: '物理规律大综合',
      enTag: 'Grand Physics Synthesis',
      diagram: 'finale',
      summary: '恭喜小小物理学家！抛物线、重心、多米诺、弹性、动量、杠杆、摩擦、摆锤与气压合在一起，就能破解最宏伟的星果城堡！',
      realLife: '过山车、游乐场水轮、航天火箭和桥梁设计，全都是工程师把许多条物理规律组合创造的奇迹！',
    },
    items: [
      // 1) Front Ice Gate + Seesaw Launcher
      block(795, G, 18, 110, 'ice'),
      block(845, G, 18, 110, 'ice'),
      block(820, G - 110, 82, 16, 'ice'),
      enemy(820, G, 20, 'cloud'),

      // 2) Mid-field Seesaw with Boulder
      platform(975, G - 44, 30, 44, 'solid'),
      seesaw(975, G - 56, 210, 16, 'wood'),
      boulder(1054, G - 64, 22, { density: 0.005 }),

      // 3) Overhead Pendulum poised right in front of the Grand Castle!
      platform(1135, 165, 86, 18, 'solid'),
      pendulum(1135, 183, 255, 30, -0.04),

      // 4) Grand Starfruit Castle (two-story wood + stone + ice + puffberry core)
      block(1230, G, 22, 118, 'stone'),
      block(1365, G, 24, 118, 'wood'),
      block(1495, G, 24, 118, 'stone'),
      block(1294, G - 118, 140, 20, 'wood'),
      block(1436, G - 118, 140, 20, 'wood'),

      // Second story
      block(1265, G - 138, 20, 102, 'wood'),
      block(1365, G - 138, 18, 102, 'ice'),
      block(1465, G - 138, 20, 102, 'wood'),
      block(1365, G - 240, 232, 20, 'stone'),

      // Crown spire
      block(1320, G - 260, 16, 76, 'ice'),
      block(1410, G - 260, 16, 76, 'ice'),
      block(1365, G - 336, 120, 18, 'wood'),

      // Puffberry nestled in the ground-floor vault
      puffberry(1300, G, 20),

      // Enemies in the Grand Castle
      enemy(1430, G, 23, 'cloud'),
      enemy(1315, G - 138, 22, 'sleepy'),
      enemy(1415, G - 138, 22, 'cloud'),
      enemy(1365, G - 260, 25, 'king'),

      // 3 shining Starfruits!
      starfruit(820, 495),
      starfruit(1145, 355),
      starfruit(1365, G - 385),
    ],
  },
];

export function getLevelById(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}
