// 所有内容数据。内置在 JS 里，避免 fetch 跨域和路径问题。

export const TOOLS = [
  {
    id: "jimeng",
    name: "即梦 AI",
    vendor: "字节",
    url: "https://jimeng.jianying.com/",
    color: "#7B6CF6",
    best: "综合最稳，中文理解好",
    ratio: "4:5",
    tip: "图生图时把参考图权重调到 0.6–0.7",
  },
  {
    id: "wanx",
    name: "通义万相",
    vendor: "阿里",
    url: "https://tongyi.aliyun.com/wanxiang/",
    color: "#4FA3D1",
    best: "出图快、便宜，适合批量",
    ratio: "16:9",
    tip: "支持负面提示词，单独填在下面一栏",
  },
  {
    id: "kling",
    name: "可灵",
    vendor: "快手",
    url: "https://klingai.kuaishou.com/",
    color: "#E08A4F",
    best: "画面质感好，适合定稿",
    ratio: "4:3",
    tip: "创意强度调低保结构",
  },
  {
    id: "xuezhang",
    name: "建筑学长",
    vendor: "建筑垂类",
    url: "https://www.jianzhuxuezhang.com",
    color: "#5FA87A",
    best: "建筑术语友好",
    ratio: "16:9",
    tip: "已预置网址，可直接用；不对就点 ⋯ 改",
  },
  {
    id: "aidmaster",
    name: "Aidmaster",
    vendor: "自定义",
    url: "https://www.aidmaster.cn/",
    color: "#C9788F",
    best: "AI 设计工具",
    ratio: "4:5",
    tip: "已预置网址，可直接用；不对就点 ⋯ 改",
  },
];

export const CHIP_GROUPS = [
  {
    id: "type",
    name: "建筑类型",
    multi: false,
    hint: "决定整句话的主语，先选它",
    options: [
      { id: "res", zh: "住宅立面", en: "residential facade" },
      { id: "com", zh: "商业立面", en: "commercial facade" },
      { id: "office", zh: "办公塔楼", en: "office tower" },
      { id: "culture", zh: "文化建筑", en: "cultural building" },
      { id: "school", zh: "学校建筑", en: "school campus building" },
      { id: "res-int", zh: "住宅室内", en: "residential interior" },
      { id: "com-int", zh: "商业室内", en: "commercial interior" },
      { id: "landscape", zh: "景观节点", en: "landscape courtyard" },
      { id: "aerial", zh: "鸟瞰全景", en: "aerial overview" },
    ],
  },
  {
    id: "style",
    name: "风格",
    multi: true,
    hint: "最多选 2 个，多了会打架",
    options: [
      { id: "modern", zh: "现代简约", en: "modern minimalist" },
      { id: "stone", zh: "石材精工", en: "refined stone detailing" },
      { id: "newcn", zh: "新中式", en: "contemporary Chinese" },
      { id: "curtain", zh: "金属幕墙", en: "metal curtain wall" },
      { id: "concrete", zh: "清水混凝土", en: "fair-faced concrete" },
      { id: "glass", zh: "玻璃盒子", en: "glass box" },
      { id: "industrial", zh: "工业风", en: "industrial" },
      { id: "japandi", zh: "侘寂/日式", en: "wabi-sabi" },
    ],
  },
  {
    id: "material",
    name: "主材",
    multi: true,
    hint: "写具体材质名，别写「高级感」",
    options: [
      { id: "paint", zh: "米白色真石漆", en: "off-white textured render" },
      { id: "limestone", zh: "浅灰石材", en: "light grey limestone" },
      { id: "alu", zh: "香槟色铝板", en: "champagne aluminium panels" },
      { id: "darkmetal", zh: "深灰色金属", en: "dark grey metal frames" },
      { id: "wood", zh: "暖色木饰面", en: "warm oak veneer" },
      { id: "microcement", zh: "微水泥", en: "micro-cement" },
      { id: "brick", zh: "红砖", en: "red brick" },
      { id: "terrazzo", zh: "水磨石", en: "terrazzo" },
    ],
  },
  {
    id: "light",
    name: "光线",
    multi: false,
    hint: "光线决定「像不像照片」",
    options: [
      { id: "morning", zh: "上午侧光", en: "morning side light" },
      { id: "noon", zh: "正午顶光", en: "midday overhead light" },
      { id: "afternoon", zh: "午后暖光", en: "warm afternoon light" },
      { id: "dusk", zh: "黄昏", en: "dusk" },
      { id: "overcast", zh: "阴天柔光", en: "overcast soft light" },
      { id: "night", zh: "夜景暖光", en: "night scene with warm lights" },
      { id: "rain", zh: "雨夜", en: "rainy night" },
      { id: "indoor", zh: "室内自然光", en: "indoor natural light" },
    ],
  },
  {
    id: "lens",
    name: "镜头",
    multi: false,
    hint: "别用超广角，透视会崩",
    options: [
      { id: "eye", zh: "人视平视", en: "eye-level view" },
      { id: "low", zh: "低角度仰拍", en: "low-angle shot" },
      { id: "45", zh: "45 度角", en: "45-degree angle" },
      { id: "aerial", zh: "鸟瞰视角", en: "aerial view" },
      { id: "35mm", zh: "35mm 焦段", en: "35mm lens" },
      { id: "24mm", zh: "24mm 广角", en: "24mm wide angle" },
      { id: "close", zh: "材质近景", en: "close-up on materials" },
    ],
  },
  {
    id: "mood",
    name: "氛围",
    multi: true,
    hint: "最多选 1 个，选多了会飘",
    options: [
      { id: "clean", zh: "干净克制", en: "clean and restrained" },
      { id: "life", zh: "生活感", en: "lived-in atmosphere" },
      { id: "biz", zh: "商业氛围", en: "commercial atmosphere" },
      { id: "premium", zh: "高级感", en: "premium feel" },
      { id: "drawing", zh: "施工图感", en: "technical drawing feel" },
    ],
  },
  {
    id: "quality",
    name: "画质",
    multi: true,
    hint: "这两条基本是必选",
    options: [
      { id: "photo", zh: "写实摄影", en: "photorealistic" },
      { id: "8k", zh: "8k 高清", en: "8k resolution" },
      { id: "detail", zh: "材质细节清晰", en: "crisp material details" },
      { id: "cinema", zh: "电影感", en: "cinematic" },
      { id: "depth", zh: "自然景深", en: "natural depth of field" },
    ],
  },
];

export const NEGATIVES = [
  { id: "text", zh: "文字", en: "text" },
  { id: "watermark", zh: "水印", en: "watermark" },
  { id: "people", zh: "人物", en: "people" },
  { id: "distort", zh: "透视畸变", en: "distorted perspective" },
  { id: "blur", zh: "模糊", en: "blurry" },
  { id: "lowpoly", zh: "塑料感", en: "plastic look" },
  { id: "overexpose", zh: "过曝", en: "overexposed" },
  { id: "messy", zh: "杂乱配景", en: "cluttered surroundings" },
];

export const PRESETS = [
  { id: "p1", name: "住宅·快出图", tag: "最常用", type: "res", style: ["modern"], material: ["paint"], light: "morning", lens: "eye", mood: ["clean"], quality: ["photo", "8k"], ratio: "4:5", desc: "白天平视、米白外墙，几乎不会翻车" },
  { id: "p2", name: "住宅·石材高级感", tag: "汇报", type: "res", style: ["stone", "modern"], material: ["limestone", "darkmetal"], light: "afternoon", lens: "eye", mood: ["premium"], quality: ["photo", "detail"], ratio: "4:5", desc: "石材分缝 + 午后侧光，甲方最爱" },
  { id: "p3", name: "住宅·黄昏氛围", tag: "封面", type: "res", style: ["modern"], material: ["alu"], light: "dusk", lens: "45", mood: ["life"], quality: ["cinema", "photo"], ratio: "3:4", desc: "适合做方案文本封面，但结构别指望准" },
  { id: "p4", name: "商业·首层通透", tag: "常用", type: "com", style: ["curtain"], material: ["glass", "darkmetal"], light: "dusk", lens: "eye", mood: ["biz"], quality: ["photo", "8k"], ratio: "16:9", desc: "首层玻璃要透，招牌别写具体字" },
  { id: "p5", name: "商业·街角夜景", tag: "投标", type: "com", style: ["modern", "glass"], material: ["alu", "glass"], light: "night", lens: "45", mood: ["biz"], quality: ["cinema", "detail"], ratio: "16:9", desc: "夜景出氛围，注意别过曝" },
  { id: "p6", name: "办公·塔楼正面", tag: "常用", type: "office", style: ["curtain"], material: ["alu", "darkmetal"], light: "morning", lens: "eye", mood: ["clean"], quality: ["photo", "8k"], ratio: "4:5", desc: "幕墙分格要写清楚，不然会糊成一片" },
  { id: "p7", name: "文化·清水混凝土", tag: "小体量", type: "culture", style: ["concrete", "modern"], material: ["microcement"], light: "afternoon", lens: "45", mood: ["clean"], quality: ["photo", "detail"], ratio: "4:3", desc: "清水混凝土要写模板拼缝，否则像水泥墙" },
  { id: "p8", name: "室内·客厅平视", tag: "常用", type: "res-int", style: ["japandi"], material: ["wood", "microcement"], light: "indoor", lens: "24mm", mood: ["life"], quality: ["photo", "depth"], ratio: "4:3", desc: "镜头高度必须写，1.5–1.6m 最稳" },
  { id: "p9", name: "室内·材质近景", tag: "细节", type: "res-int", style: ["modern"], material: ["wood", "terrazzo"], light: "indoor", lens: "close", mood: ["premium"], quality: ["detail", "photo"], ratio: "4:3", desc: "近景拼材质，比全景更容易出好图" },
  { id: "p10", name: "景观·庭院节点", tag: "配图", type: "landscape", style: ["japandi"], material: ["wood", "brick"], light: "morning", lens: "eye", mood: ["life"], quality: ["photo", "depth"], ratio: "4:3", desc: "树别太多，否则抢建筑" },
  { id: "p11", name: "鸟瞰·总图关系", tag: "规划", type: "aerial", style: ["modern"], material: [], light: "afternoon", lens: "aerial", mood: ["clean"], quality: ["photo", "8k"], ratio: "16:9", desc: "鸟瞰最容易被模型自由发挥，慎用" },
  { id: "p12", name: "阴天·保险牌", tag: "稳妥", type: "res", style: ["modern"], material: ["paint", "limestone"], light: "overcast", lens: "eye", mood: ["clean"], quality: ["photo"], ratio: "4:5", desc: "阴天没有强对比，材质不容易穿帮" },
];

export const FLOW_STEPS = [
  { n: 1, t: "选项目", d: "填项目名、层数和比例，层数会自动进提示词" },
  { n: 2, t: "拼提示词", d: "点几个 chip，中文/英文自动成句" },
  { n: 3, t: "一键跳转", d: "点头部工具卡：复制提示词 + 打开即梦" },
  { n: 4, t: "粘贴生成", d: "Ctrl+V，选比例，点生成；满意的存进历史" },
];


/* ---------------- 访问统计（默认关闭） ----------------
 * 把 provider 改成对应平台、填入 id 就会生效。不懂就别动，保持 "none" 即可。
 *   "baidu"      百度统计：id 是 hm.js 后面那串（如 abc123）
 *   "umami"      Umami：id 是 website-id，host 是自建地址（如 https://umami.xxx.com）
 *   "ga4"        Google Analytics 4：id 是 G-XXXXXXX
 *   "clarity"    Microsoft Clarity：id 是项目 ID
 *   "cloudflare" Cloudflare Web Analytics：脚本由 CF 自动注入，这里不用填
 * 只记录匿名操作，不记录提示词内容与用户输入。
 */
export const ANALYTICS = {
  provider: "baidu",
  id: "386312200949aac349e0e821d552fb19",
  host: "",
};
