/* 袁岳庭美食街 · 游戏静态配置数据 */
window.GAME_DATA = (() => {
  const CHAINS = {
    dimsum: {
      id: 'dimsum',
      name: '暖心面点',
      color: '#f59e0b',
      generator: {
        id: 'gen_dimsum',
        name: '暖心面点篮',
        desc: '点击产出面点食材，两两合成美味点心！',
        img: 'assets/items/gen_dimsum.png',
        spawns: 'dimsum_1',
        feverSpawns: 'dimsum_2',
      },
      cookStation: {
        id: 'cook_steamer',
        name: '竹香大蒸笼',
        img: 'assets/items/cook_steamer.png',
        accepts: 'dimsum_3', // 鲜肉小笼 -> 招牌鲜虾蒸饺
        produces: 'sig_dimsum',
        duration: 5, // 秒
        shortHint: '放小笼包',
        verb: '热气蒸制中',
      },
      items: [
        { id: 'dimsum_1', level: 1, name: '雪白面粉袋', img: 'assets/items/dimsum_1.png', sell: 2, desc: '松软细腻的麦香面粉' },
        { id: 'dimsum_2', level: 2, name: '软糯小面团', img: 'assets/items/dimsum_2.png', sell: 5, desc: '胖橘猫亲手揉圆的面团' },
        { id: 'dimsum_3', level: 3, name: '鲜肉小笼包', img: 'assets/items/dimsum_3.png', sell: 12, desc: '可继续合成，也可放进【竹香大蒸笼】精蒸！', cookable: 'cook_steamer' },
        { id: 'dimsum_4', level: 4, name: '蟹黄灌汤包', img: 'assets/items/dimsum_4.png', sell: 26, desc: '轻轻咬一口，金黄汤汁溢满嘴' },
        { id: 'dimsum_5', level: 5, name: '水晶虾饺皇', img: 'assets/items/dimsum_5.png', sell: 55, desc: '晶莹剔透，里头藏着整颗弹牙大虾' },
        { id: 'dimsum_6', level: 6, name: '全家福蒸笼宴', img: 'assets/items/dimsum_6.png', sell: 120, desc: '面点铺镇店之宝，猫猫们排长队抢着吃！' },
      ],
      signature: {
        id: 'sig_dimsum',
        level: 7,
        isSignature: true,
        name: '招牌翡翠虾饺',
        img: 'assets/items/sig_dimsum.png',
        sell: 42,
        desc: '由【鲜肉小笼包】放入【竹香大蒸笼】精蒸而成！',
      },
    },

    bbq: {
      id: 'bbq',
      name: '深夜烧烤',
      color: '#ef4444',
      generator: {
        id: 'gen_bbq',
        name: '炭火烧烤盒',
        desc: '点击产出烧烤食材，滋滋冒油超解压！',
        img: 'assets/items/gen_bbq.png',
        spawns: 'bbq_1',
        feverSpawns: 'bbq_2',
      },
      cookStation: {
        id: 'cook_skillet',
        name: '滋滋铁板锅',
        img: 'assets/items/cook_skillet.png',
        accepts: 'bbq_3', // 滋滋烤肉串 -> 秘制蜜汁烤排
        produces: 'sig_bbq',
        duration: 6,
        shortHint: '放烤肉串',
        verb: '旺火炙烤中',
      },
      items: [
        { id: 'bbq_1', level: 1, name: '鲜嫩雪花肉', img: 'assets/items/bbq_1.png', sell: 2, desc: '纹理漂亮的新鲜五花肉' },
        { id: 'bbq_2', level: 2, name: '秘制生肉串', img: 'assets/items/bbq_2.png', sell: 5, desc: '刷好香料酱汁的鲜肉串' },
        { id: 'bbq_3', level: 3, name: '滋滋烤肉串', img: 'assets/items/bbq_3.png', sell: 12, desc: '可继续合成，也可放进【滋滋铁板锅】秘烤！', cookable: 'cook_skillet' },
        { id: 'bbq_4', level: 4, name: '蜜汁烤鸡翅', img: 'assets/items/bbq_4.png', sell: 26, desc: '外焦里嫩，撒满白芝麻香飘整条街' },
        { id: 'bbq_5', level: 5, name: '黄金大烤腿', img: 'assets/items/bbq_5.png', sell: 55, desc: '比胖橘猫脸还大的多汁烤肉腿！' },
        { id: 'bbq_6', level: 6, name: '豪华炭火拼盘', img: 'assets/items/bbq_6.png', sell: 120, desc: '深夜美食街人气王，一口下去幸福翻倍' },
      ],
      signature: {
        id: 'sig_bbq',
        level: 7,
        isSignature: true,
        name: '秘制蜜汁烤排',
        img: 'assets/items/sig_bbq.png',
        sell: 45,
        desc: '由【滋滋烤肉串】放入【滋滋铁板锅】大火炙烤而成！',
      },
    },

    drink: {
      id: 'drink',
      name: '甜品茶饮',
      color: '#ec4899',
      generator: {
        id: 'gen_drink',
        name: '喵喵茶饮机',
        desc: '修缮【喵喵鲜果奶茶屋】后解锁，产出甜品奶茶！',
        img: 'assets/items/gen_drink.png',
        spawns: 'drink_1',
        feverSpawns: 'drink_2',
      },
      cookStation: {
        id: 'cook_blender',
        name: '鲜果刨冰机',
        img: 'assets/items/cook_blender.png',
        accepts: 'drink_3', // 黑糖珍珠奶茶 -> 招牌杨枝甘露
        produces: 'sig_drink',
        duration: 5,
        shortHint: '放珍珠茶',
        verb: '冰沙搅拌中',
      },
      items: [
        { id: 'drink_1', level: 1, name: '晨露嫩茶叶', img: 'assets/items/drink_1.png', sell: 2, desc: '带着露珠的清香高山茶叶' },
        { id: 'drink_2', level: 2, name: '暖暖鲜奶茶', img: 'assets/items/drink_2.png', sell: 5, desc: '丝滑醇厚的招牌手作奶茶' },
        { id: 'drink_3', level: 3, name: '黑糖珍珠奶茶', img: 'assets/items/drink_3.png', sell: 12, desc: '可继续合成，也可放进【鲜果刨冰机】特调！', cookable: 'cook_blender' },
        { id: 'drink_4', level: 4, name: '草莓奶油杯', img: 'assets/items/drink_4.png', sell: 26, desc: '顶着大颗鲜草莓的云朵奶油杯' },
        { id: 'drink_5', level: 5, name: '焦糖布丁塔', img: 'assets/items/drink_5.png', sell: 55, desc: 'duangduang 晃动的蜂蜜焦糖布丁' },
        { id: 'drink_6', level: 6, name: '梦幻甜品城堡', img: 'assets/items/drink_6.png', sell: 120, desc: '岳庭美食街最甜的梦幻限定甜品！' },
      ],
      signature: {
        id: 'sig_drink',
        level: 7,
        isSignature: true,
        name: '招牌杨枝甘露',
        img: 'assets/items/sig_drink.png',
        sell: 48,
        desc: '由【黑糖珍珠奶茶】放入【鲜果刨冰机】特调而成！',
      },
    },
  };

  // 建立全物品快速索引表
  const ITEMS_BY_ID = {};
  const COOK_STATIONS_BY_ID = {};

  Object.values(CHAINS).forEach((chain) => {
    ITEMS_BY_ID[chain.generator.id] = {
      ...chain.generator,
      type: 'generator',
      chainId: chain.id,
      level: 0,
    };
    chain.items.forEach((it, idx) => {
      ITEMS_BY_ID[it.id] = {
        ...it,
        type: 'item',
        chainId: chain.id,
        nextId: chain.items[idx + 1] ? chain.items[idx + 1].id : null,
      };
    });
    ITEMS_BY_ID[chain.signature.id] = {
      ...chain.signature,
      type: 'signature',
      chainId: chain.id,
      nextId: null,
    };
    COOK_STATIONS_BY_ID[chain.cookStation.id] = {
      ...chain.cookStation,
      chainId: chain.id,
    };
  });

  // 角色列表（胖橘猫主角 + 3位可爱猫猫食客）
  const CATS = {
    chef: {
      id: 'chef',
      name: '胖橘大厨 · 小橘',
      img: 'assets/cats/cat_chef_orange.png',
      idleQuotes: [
        '岳庭老板，今天也要热热闹闹开张喵～',
        '小橘把蒸笼烧得热乎乎啦，点点篮子开始合成吧！',
        '不用充一分钱，小鱼干体力管够喵！',
        '合成两个一样的食材就能升级，试试看嘛～',
        '攒满火焰就能开启【爆炒时刻】，无限出菜超解压！',
      ],
    },
    customers: [
      {
        id: 'calico',
        name: '花花',
        title: '贪吃胖三花',
        img: 'assets/cats/cat_guest_calico.png',
        wantQuotes: ['闻着味儿就跑来啦，快给我来一份！', '今天想吃点热乎乎的美味喵～', '岳庭老板的手艺全城第一！'],
        happyQuotes: ['呜哇太香啦！明天还来光顾！', '幸福得尾巴都要翘起来啦～', '这一口直接治愈一整天！'],
      },
      {
        id: 'white',
        name: '团子',
        title: '软萌胖白猫',
        img: 'assets/cats/cat_guest_white.png',
        wantQuotes: ['星星眼期待中，想要这个美食～', '肚子咕噜噜叫啦，拜托小橘主厨！', '听说这里的点心超级好吃！'],
        happyQuotes: ['软软糯糯太好吃了喵！', '给岳庭美食街打一百分！', '开心转圈圈～谢谢款待！'],
      },
      {
        id: 'tuxedo',
        name: '墨墨',
        title: '美食家奶牛猫',
        img: 'assets/cats/cat_guest_tuxedo.png',
        wantQuotes: ['作为美食评委，今天专门来打卡！', '请来一份招牌菜，让我品鉴一下～', '这香气太地道了，赶紧上一份！'],
        happyQuotes: ['米其林三星猫猫认证！', '火候完美，不愧是袁岳庭美食街！', '太惊艳了，我一定要发朋友圈！'],
      },
      {
        id: 'orange_vip',
        name: '大橘',
        title: '圆滚滚老顾客',
        img: 'assets/cats/cat_chef_orange.png',
        wantQuotes: ['十只橘猫九只胖，今天还要再吃一顿！', '老板，照旧来一份最顶的！', '为了这口美食，减肥明天再说！'],
        happyQuotes: ['满足地拍拍圆肚皮，超赞！', '吃饱喝足，快乐无边喵～', '岳庭老板大气，下次带朋友一起来！'],
      },
    ],
  };

  // 美食街 4 座可修缮升级的小店（每家 3 个等级，共 12 个里程碑）
  const SHOPS = [
    {
      id: 'shop_dimsum',
      name: '小橘蒸汽包子铺',
      img: 'assets/shops/shop_dimsum.png',
      pos: { left: '6%', top: '34%' },
      levels: [
        {
          title: '待修缮的老摊位',
          cost: 60,
          action: '挂上暖灯开张',
          rewardText: '解锁：街区灯笼 + 免费体力+30',
          rewardEnergy: 30,
          story: '小橘把老蒸笼擦得锃亮，第一缕热气在袁岳庭美食街升起啦！',
        },
        {
          title: '热气腾腾包子铺',
          cost: 160,
          action: '扩建竹香早茶座',
          rewardText: '订单金币 +10% & 体力+40',
          rewardEnergy: 40,
          story: '早起的猫猫们排起了长队，都在夸小笼包汤汁鲜甜！',
        },
        {
          title: '金牌老字号茶楼',
          cost: 340,
          action: '升级金牌招牌',
          rewardText: '点心铺满级！金币收益再 +15%',
          rewardEnergy: 50,
          story: '小橘蒸汽包子铺成了全街最温暖的清晨地标！',
        },
      ],
    },
    {
      id: 'shop_bbq',
      name: '滋滋深夜烧烤摊',
      img: 'assets/shops/shop_bbq.png',
      pos: { left: '54%', top: '38%' },
      levels: [
        {
          title: '蒙尘的木炭烤架',
          cost: 110,
          action: '点燃炭火营业',
          rewardText: '解锁【滋滋铁板锅】烹饪槽 + 体力+30',
          unlockCookStation: 'cook_skillet',
          rewardEnergy: 30,
          story: '炭火啪嗒啪嗒响起来，滋滋铁板锅正式上线，香气飘出三条街！',
        },
        {
          title: '烟火气深夜烧烤',
          cost: 240,
          action: '挂起红灯笼棚',
          rewardText: '订单金币 +10% & 体力+40',
          rewardEnergy: 40,
          story: '夜风微凉，暖红灯笼亮起来，猫猫们围坐撸串聊天好治愈！',
        },
        {
          title: '人气露营烧烤坊',
          cost: 460,
          action: '升级星光露台',
          rewardText: '烧烤坊满级！爆炒时刻时长 +3 秒',
          rewardEnergy: 50,
          story: '滋滋深夜烧烤摊成为全城宵夜顶流！',
        },
      ],
    },
    {
      id: 'shop_drink',
      name: '喵喵鲜果奶茶屋',
      img: 'assets/shops/shop_drink.png',
      pos: { left: '8%', top: '63%' },
      levels: [
        {
          title: '空荡荡的粉色小亭',
          cost: 190,
          action: '进购喵喵茶饮机',
          rewardText: '解锁新发射器【喵喵茶饮机】+ 甜品链！',
          unlockGenerator: 'gen_drink',
          rewardEnergy: 40,
          story: '铛铛铛！全新的【喵喵茶饮机】送到后厨啦，快去合成黑糖珍珠奶茶和草莓杯！',
        },
        {
          title: '粉嫩手作奶茶屋',
          cost: 360,
          action: '安装鲜果刨冰机',
          rewardText: '解锁【鲜果刨冰机】烹饪槽 + 体力+50',
          unlockCookStation: 'cook_blender',
          rewardEnergy: 50,
          story: '招牌杨枝甘露上线！咬一口冰冰甜甜的芒果，开心翻倍！',
        },
        {
          title: '网红猫耳甜茶馆',
          cost: 620,
          action: '装扮花朵打卡墙',
          rewardText: '奶茶屋满级！订单金币再 +15%',
          rewardEnergy: 60,
          story: '所有路过的小猫咪都要在奶茶屋门口拍一张美照！',
        },
      ],
    },
    {
      id: 'shop_dessert',
      name: '岳庭星光甜品屋',
      img: 'assets/shops/shop_dessert.png',
      pos: { left: '53%', top: '66%' },
      levels: [
        {
          title: '神秘蝴蝶结礼盒屋',
          cost: 320,
          action: '拆开梦幻礼盒',
          rewardText: '开启星光灯串 + 体力+50',
          rewardEnergy: 50,
          story: '哇！原来是专属定制的【岳庭星光甜品屋】，满屋都是奶油香草味！',
        },
        {
          title: '童话奶油蛋糕坊',
          cost: 550,
          action: '点亮旋转甜品柜',
          rewardText: '订单金币 +20% & 体力+60',
          rewardEnergy: 60,
          story: '橱窗里摆满了焦糖布丁和草莓蛋糕，整条街都泛着甜甜的光～',
        },
        {
          title: '袁岳庭梦幻旗舰店',
          cost: 880,
          action: '举行街区烟花庆典',
          rewardText: '解锁【给妹妹的专属通关纪念贺卡】！',
          isGrandFinale: true,
          rewardEnergy: 100,
          story: '整条【袁岳庭美食街】焕然一新！胖橘小橘和全体猫猫祝岳庭天天开心，吃嘛嘛香！',
        },
      ],
    },
  ];

  return {
    CHAINS,
    ITEMS_BY_ID,
    COOK_STATIONS_BY_ID,
    CATS,
    SHOPS,
    BOARD_COLS: 6,
    BOARD_ROWS: 7,
    MAX_ENERGY: 100,
    ENERGY_RECOVER_SEC: 25,
    FEVER_TARGET: 4, // 每完成 4 份订单开启一次「爆炒时刻」
  };
})();
