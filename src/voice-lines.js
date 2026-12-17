// Spoken voice guidance script for 《星果弹射团 · Critter Slingshot》
// Synthesized via Google Gemini 3.8 Flash TTS (voice_z9z7f74wfxnd · 风格 C 温柔治愈绘本姐姐)
// into compact MP3s under assets/voice/<key>.mp3, with Web Speech fallback if offline.

export const VOICE_LINES = {
  // 12 Level kid-friendly voice guides (auto-played on level start & replayable via hint button)
  level_1: '第一关来啦！把小弹弓往后拉一拉，看准白点点，把栗子松鼠放飞出去，撞跑贪吃的小云怪吧！',
  level_2: '哇，好高的积木塔呀！瞄准最下面左边的木柱子，一撞，整座高塔就会自己哗啦啦倒下来哦！',
  level_3: '这关像玩多米诺骨牌！轻轻推倒高台最左边的第一块高木板，木板就会一块接一块，把大石头推下去！',
  level_4: '石屋顶太硬啦！把弹弹蛙射向地上的粉色跳跳菇，咚的一声，它就会拐个弯弹进山洞里哦！',
  level_5: '胖墩熊出场啦！把它高高抛到石屋正上方，在空中点一下屏幕，千斤坠咚的一下就能砸塌石顶！',
  level_6: '小蓝蜂鸟会分身术哦！发射后飞到半空，快点一下屏幕，一只变三只，啪啦啪啦敲碎晶莹的冰屋！',
  level_7: '看，地上有个大跷跷板！用胖墩熊砸向跷跷板最左边，就能把右边的大石头高高撬飞过去啦！',
  level_8: '高台上有蓝色超滑冰滑梯！打碎挡在石头前面的小冰块，大石头就会嗖的一下冲进洞里哦！',
  level_9: '空中挂着大橡果秋千！用小动物轻轻撞一下大橡果，它荡起来就会帮我们把木头堡垒横扫倒下！',
  level_10: '泡泡刺猬会变大气球！把它轻轻抛进屋顶中间的小天窗，掉进屋里后再点一下屏幕，呼的一声把墙壁全推开！',
  level_11: '看那些金闪闪的蒲公英泡泡果！只要撞破其中一颗，就会砰砰砰连环开花，把整座天空桥都掀翻哦！',
  level_12: '最后一关星果大城堡！萌兽小队全员出动，先敲碎前排冰盾，再用跷跷板、大秋千和泡泡果，加油呀！',

  // Critter ability quick voice tips (triggered by tapping the bottom-left critter badge)
  critter_squirrel: '栗子松鼠飞在空中时，点一下屏幕就能向前冲刺，撞出小气浪！',
  critter_frog: '弹弹蛙最会蹦啦！飞起来点一下屏幕，弹得更高更有力！',
  critter_bear: '胖墩熊力气超大！飞到目标头顶时点一下屏幕，来一招千斤坠！',
  critter_hummingbird: '分裂蜂鸟飞到半空点一下屏幕，立刻变成三只，最克制冰块啦！',
  critter_hedgehog: '泡泡刺猬飞进屋子里再点一下屏幕，鼓成大气球，把周围全推开！',

  // Contextual encouragement, reinforcement & victory praise
  last_one: '太棒啦，只剩最后一只小云怪咯！瞄准白点点再来一发！',
  retry_encourage: '差一点点就成功啦！别着急，点一下绿色按钮，派萌兽援军接着打吧！',
  reinforce_go: '耶，萌兽援军来帮忙啦！接着瞄准小云怪，加油加油！',
  win_0: '哇，太厉害啦！贪吃小云怪全都被你赶跑啦，真棒！',
  win_1: '闯关成功！你发现了一个好玩的物理小秘密，给你点赞！',
  win_2: '耶，好聪明呀！萌兽救星团为你欢呼鼓掌！',
};
