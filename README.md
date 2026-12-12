# UltraOP Minecraft Model Studio — সম্পূর্ণ রিডমি ও ইন্সট্রাকশন গাইড (README)

**UltraOP Minecraft Model Studio** হলো ব্রাউজার-ভিত্তিক একটি প্রফেশনাল 3D Minecraft ক্যারেক্টার পোজার, ৬৭টি অফিশিয়াল মব স্টুডিও, ব্যাকগ্রাউন্ড ওয়ার্ল্ড বিল্ডার, অ্যানিমেশন টাইমলাইন এবং 4K/8K থাম্বনেইল ফটো স্টুডিও। এটি সম্পূর্ণরূপে **অফিশিয়াল Mojang Minecraft Java Edition (1.21.4 / 1.21.1)** টেক্সচার, স্কেল, UV এবং `minecraft.wiki` ডেটা ব্যবহার করে।

> প্রজেক্টের অগ্রগতি, বাকি থাকা কাজ এবং ভবিষ্যৎ রোডম্যাপের জন্য দেখুন: [`BLUEPRINT.md`](./BLUEPRINT.md)

---

## ১. প্রতিটি অংশের কাজের প্রক্রিয়া এবং উৎস (Architecture & Official Sources)

এই অ্যাপের কোনো টেক্সচার বা মব আন্দাজে বানানো হয়নি — প্রতিটি অ্যাসেট অফিশিয়াল সোর্স থেকে নির্দিষ্ট নিয়মে লোড ও রেন্ডার হয়:

| অংশ / মডিউল | কাজের প্রক্রিয়া | অফিশিয়াল উৎস (Source) |
|---|---|---|
| **Player Character Rig** | Classic (`4px`) ও Slim (`3px`) আর্ম অটো-ডিটেক্ট করে, ৬৪×৬৪ / ৬৪×৩২ স্কিন UV ম্যাপ করে এবং `0.9375` স্কেলে (`1.875b` উচ্চতা) রেন্ডার করে। | Official Minecraft Wiki `PlayerRenderer` স্পেসিফিকেশন |
| **Flexible Limb & Armor Bend** | কনুই (Elbow) ও হাঁটু (Knee) বাঁকালে মেশ কাটা না পড়ে মাল্টি-রিং স্মুথ কার্ভড জিওমেট্রি দিয়ে মসৃণভাবে ভাঁজ হয় এবং কব্জিতে (Wrist) ধরা অস্ত্র সঠিকভাবে ফলো করে। | `src/engine/minecraftBendGeometry.ts` (Watertight Curved Mesh Math) |
| **Armor & 18 Armor Trims** | অফিশিয়াল ৬৪×৩২ `HumanoidArmorLayer` UV-তে ১৮টি ট্রিম প্যাটার্ন ও ১১টি ম্যাটেরিয়াল প্যালেট পিক্সেল-বাই-পিক্সেল রিম্যাপ করে। | Mojang 1.21.4 `textures/models/armor/*` ও `textures/trims/*` |
| **Vanilla Enchantment Glint** | হানিকম্ব প্যাটার্ন ছাড়াই অফিশিয়াল সিঙ্গেল-সুইপ ডায়াগোনাল শাইন (`GL_SRC_COLOR + GL_ONE` ব্লেন্ডিং)। | Mojang 1.21.4 `textures/misc/enchanted_glint_entity.png` ও `enchanted_glint_item.png` |
| **67 Official Mobs** | প্রতিটি মবের প্রকৃত উচ্চতা, HP, `ModelPart` পিভট ও UV অনুযায়ী রিগ তৈরি হয় এবং আসল ফুল-বডি 3D থাম্বনেইল রেন্ডার হয়। | Mojang 1.21.4 `textures/entity/**/*.png` ও Minecraft Wiki Mob Specs |
| **Mob Behavior & 2D Particle Sprites** | শুধুমাত্র স্পেশাল অ্যাকশনযুক্ত মবে `0% → 100%` প্রোগ্রেস স্লাইডার দেখায়। সব পার্টিকেল ও `Hurt / Crit / Poof / Angry / Hearts` ইফেক্ট ক্যামেরা-ফেসিং 2D `THREE.Sprite` (`NearestFilter`) দিয়ে রেন্ডার হয় (ZERO 3D cubes)। | Mojang 1.21.4 `textures/particle/*.png` (৩৭টি ভেরিফায়েড স্প্রাইট) |
| **Mob Bone Posing & Equipment** | মবের ৬টি অংশে (`Head`, `Body`, `Right Arm`, `Left Arm`, `Right Leg`, `Left Leg`) ক্লিক করলে `TransformControls` গিজমো যুক্ত হয়; `Body Flex` ও Right/Left হাতে যেকোনো অফিশিয়াল আইটেম/টুল দেওয়া যায়। | `src/engine/minecraftMobRig.ts` + `src/engine/assetCatalog.ts` |
| **Weapons, Tools, Items & Blocks** | ২১০+ অফিশিয়াল আইটেম ১৬×১৬ PNG থেকে পিক্সেল-পারফেক্ট 3D এক্সট্রুড হয়; ১৮০+ ব্লক, ৮ রঙের 3D বেড, `destroy_stage_0..9` ক্র্যাক ও ৫-ধাপের TNT ব্লাস্ট সাপোর্ট করে। | Mojang 1.21.4 `textures/item/*.png`, `textures/block/*.png` ও `minecraft.wiki` |
| **Import / Export & Photo Studio** | `.bbmodel`, Java Model `.json`, `.glb/.gltf/.obj`, Resource Pack `.zip` ও `.uoproj` ফাইল সাপোর্ট; 1080p / 4K / 8K এবং ট্রান্সপারেন্ট PNG এক্সপোর্ট। | Blockbench Spec, Mojang Java Model JSON Spec, Three.js Loaders/Exporters |

---

## ২. কীভাবে কাজ করবে এবং ঠিকভাবে কাজ করছে তা নিশ্চিত করার উপায় (How It Works & QA Guide)

### ক. ইন্টারনাল ডাটা ফ্লো (System Flow)
```text
User UI / 3D Canvas Click
        │
        ▼
Zustand Store (src/store/useStudioStore.ts)  ◄──►  localStorage + Undo/Redo Stack
        │
        ▼
Viewport3D (src/components/Viewport3D.tsx)
   ├── Pure 3D Rig & Geometry Engines (src/engine/*.ts)
   ├── Raycaster Picking (character / bone / mob / mobBone / attachment / cube / breakable)
   └── TransformControls Gizmo (Move / Rotate / Scale) + On-Demand WebGL Renderer
        │
        ▼ (Official PNG Textures)
Express Proxy Server (server.ts :3000) ──► Mojang 1.21.4 CDN / minecraft.wiki API (Cached)
```

### খ. সবকিছু ঠিকভাবে কাজ করছে তা নিশ্চিত করার ৪টি ধাপ (Verification Checklist)

১. **অটোমেটেড ইউনিট টেস্ট রান করুন (২২টি টেস্ট)**:
```bash
npx --yes tsx --test src/engine/studio.test.ts
```
এটি যাচাই করে:
- Classic/Slim UV, স্কিন ভ্যারিয়েন্ট ডিটেকশন ও এনাটোমিকাল স্কেল (`0.9375`)।
- Smooth Bent Limb জিওমেট্রি (জিরো `NaN`, নিখুঁত রিস্ট/অ্যাঙ্কেল পজিশন)।
- ১৮টি আর্মার ট্রিম ও প্যালেট রিম্যাপিং।
- ভ্যানিলা সিঙ্গেল-সুইপ এনচ্যান্টমেন্ট গ্লিন্ট (`GL_SRC_COLOR + GL_ONE`)।
- ৬৭টি মব, সিলেক্টিভ বিহেভিয়ার কনফিগ (`Cow`/`Zombie`-তে `null`, `Enderman`/`Creeper`/`Witch`-এ ৪ স্টেজ), এবং সব পার্টিকেল কী `OFFICIAL_PARTICLE_TEXTURE_FILES`-এ ভেরিফায়েড।
- Destroy Stage `0..9`, TNT ব্লাস্ট ফেজ, `.bbmodel`, Java JSON ও `.uoproj` সিরিয়ালাইজেশন।

২. **TypeScript টাইপ-চেক (Lint)**:
```bash
npm run lint
```
(`tsc --noEmit` — ০টি এরর থাকতে হবে।)

৩. **প্রোডাকশন বিল্ড চেক**:
```bash
npm run build
```
(Vite ক্লিনলি `dist/` বান্ডল তৈরি করে কি না নিশ্চিত করে।)

৪. **ব্যাকএন্ড টেক্সচার প্রক্সি ও ব্রাউজার চেক**:
```bash
# সার্ভার চালু থাকা অবস্থায় (port 3000):
curl -I "http://localhost:3000/api/mojang/texture?path=particle/damage.png"
curl -I "http://localhost:3000/api/mojang/texture?path=entity/enderman/enderman.png"
```
দুটিতেই `HTTP/1.1 200 OK` ও `Content-Type: image/png` আসতে হবে এবং ব্রাউজার কনসোলে ০টি JavaScript বা WebGL এরর থাকবে।

---

## ৩. পরিচালনার পদ্ধতি এবং ব্যাকএন্ডের বর্তমান অবস্থা (Operating Guide & Backend Status)

### ক. প্রজেক্ট চালানোর কমান্ড (Commands)
```bash
# ১. ডিপেন্ডেন্সি ইনস্টল
npm install

# ২. ডেভেলপমেন্ট মোড চালু (Express + Vite middleware on http://localhost:3000)
npm run dev

# ৩. প্রোডাকশন বিল্ড ও স্টার্ট
npm run build
NODE_ENV=production npm start
```

### খ. স্টুডিও পরিচালনার সহজ গাইড (User Workflow)
- **ক্যামেরা নিয়ন্ত্রণ**: Left-Drag = Orbit, Right-Drag = Pan, Scroll = Zoom। টপ বার থেকে `Hero / Front / Back / Left / Right / Top` বা `Frame Selected` ব্যবহার করা যায়।
- **সিলেক্ট ও ডিসিলেক্ট**: যেকোনো ক্যারেক্টার, ক্যারেক্টারের অঙ্গ, মব বা মবের যেকোনো অংশে (`Head`, `Body`, `R Arm`, `L Arm`, `R Leg`, `L Leg`) ক্লিক করলে সেটি সিলেক্ট হয়। **ফাঁকা জায়গায় ক্লিক করলে সব সিলেকশন সরে যায়**।
- **গিজমো শর্টকাট**: `G` = Move, `R` = Rotate, `S` = Scale, `Ctrl+Z` / `Ctrl+Y` = Undo / Redo।
- **মব স্পন ও পোজিং**:
  1. বাম পাশের **Asset Library → Mobs** ট্যাব থেকে যেকোনো মব স্পন করুন।
  2. মবের যেকোনো অঙ্গ সরাসরি 3D-তে ক্লিক করুন অথবা ডান পাশের **Flexible Part & Body Pose** থেকে সিলেক্ট করুন।
  3. **Hand Equipment** থেকে বা বাম পাশের **Weapons / Tools / Items** ট্যাবে ক্লিক করে মবের হাতে Pickaxe, Sword, Axe, Bow ইত্যাদি (Glint-সহ) দিন।
  4. **Official Hit & Status FX** থেকে `Hurt / Crit Hit / Poof / Angry / Hearts` 2D Mojang স্প্রাইট ইফেক্ট অন করুন।
- **ব্যাকগ্রাউন্ড ও 4K/8K ফটো এক্সপোর্ট**: টপ বারে `Background` মোডে গিয়ে ব্লক ব্রাশ বা প্রিসেট (Bedwars Island, Nether Portal ইত্যাদি) দিয়ে সিন সাজান, তারপর `Photo` / `Camera` ওপেন করে 1080p/4K/8K PNG ডাউনলোড করুন।

### গ. ব্যাকএন্ডের বর্তমান অবস্থা (`server.ts`)
- **রানটাইম**: Node.js + Express (`server.ts`, পোর্ট `3000`, `0.0.0.0`-এ বাইন্ড করা)। ডেভেলপমেন্ট মোডে `vite.middlewares` মাউন্ট করে এবং প্রোডাকশন মোডে (`NODE_ENV=production`) `dist/` স্ট্যাটিক ফাইল পরিবেশন করে।
- **বর্তমান লাইভ API এন্ডপয়েন্টসমূহ**:
  1. `GET /api/mojang/texture?path=<relative.png>` — অফিশিয়াল Mojang Java Edition `1.21.4` (ফলব্যাক `1.21.1`) CDN (`assets.mcasset.cloud`) থেকে PNG প্রক্সি করে। স্ট্রিক্ট regex অ্যালাউলিস্ট (`/^[a-z0-9_]+(?:\/[a-z0-9_]+)*\.png$/`) থাকায় Path Traversal অসম্ভব।
  2. `GET /api/wiki/image?url=<https://minecraft.wiki/images/...>` — শুধুমাত্র `https://minecraft.wiki/images/` হোস্ট অনুমোদিত (SSRF সুরক্ষিত)।
  3. `GET /api/wiki/sync-core` — মূল অস্ত্র, টুল ও ব্লকের অফিশিয়াল উইকি টেক্সচার ব্যাচ রিজলভ করে (৩০ মিনিট ইন-মেমরি ক্যাশ)।
  4. `GET /api/wiki/search?q=<query>&kind=<all|block|item>` — `minecraft.wiki` থেকে লাইভ টেক্সচার ও আর্টিকেল সার্চ।
- **ক্যাশিং ও ডাটাবেস স্ট্যাটাস**:
  - ইন-মেমরি ক্যাশ: `mojangCache` (সর্বোচ্চ ১,০০০ টেক্সচার) এবং `imageCache` (সর্বোচ্চ ৭০০ ইমেজ), `Cache-Control: public, max-age=86400` হেডারসহ।
  - কোনো এক্সটার্নাল ডাটাবেস (SQL/NoSQL) বর্তমানে সংযুক্ত নেই — প্রজেক্ট ডেটা সম্পূর্ণ ক্লায়েন্ট-সাইড (`localStorage` + `.uoproj` / `.uobg.json` এক্সপোর্ট-ইমপোর্ট)।

---

## ৪. কীভাবে পরিবর্তন করলে আরও উন্নত হবে (How to Extend & Improve Safely)

1. **নতুন অফিশিয়াল মব যোগ করতে চাইলে**:
   - `src/types/studio.ts`-এ `MobType` ইউনিয়নে নতুন নাম যোগ করুন।
   - `src/engine/officialMojangAssets.ts`-এ `OFFICIAL_MOB_TEXTURE_FILES`-এ ভেরিফায়েড `entity/.../*.png` পাথ যোগ করুন।
   - `src/engine/minecraftMobRig.ts`-এর `MOB_CATALOG`-এ মবের অফিশিয়াল উচ্চতা, HP, `pivots` ও `parts` UV যোগ করুন।
   - যদি মবটির বাস্তব Minecraft স্পেশাল অ্যাকশন থাকে, `src/engine/mobBehaviorEngine.ts`-এর `getMobBehaviorConfig`-এ ৪ স্টেজ যুক্ত করুন।

2. **নতুন অফিশিয়াল পার্টিকেল বা হিট ইফেক্ট যোগ করতে চাইলে**:
   - প্রথমে `curl -I "http://localhost:3000/api/mojang/texture?path=particle/<name>.png"` দিয়ে `200 OK` যাচাই করুন।
   - `src/engine/officialMojangAssets.ts`-এর `OFFICIAL_PARTICLE_TEXTURE_FILES`-এ রেজিস্টার করুন।
   - `src/engine/mobBehaviorEngine.ts`-এর `getOfficialParticleSpriteSpec()`-এ স্প্রাইট কী ও লেআউট (`ambient_halo | side_burst | forward_plume | head_crown | smoke_rise`) ম্যাপ করুন।

3. **কোড কাঠামো আরও ক্লিন ও দ্রুত করতে চাইলে**:
   - `RightInspectorPanel.tsx` ও `minecraftMobRig.ts` কে ছোট সাব-মডিউলে ভাগ করুন।
   - `Viewport3D.tsx`-এ ব্যাকগ্রাউন্ড ব্লকগুলোকে `THREE.InstancedMesh`-এ রূপান্তর করুন।
   - `server.ts`-এ ফাইল-ভিত্তিক ডিস্ক ক্যাশ ও `/api/health` এন্ডপয়েন্ট যোগ করুন।

---

## ৫. ব্যবহৃত কোড এবং সাজানো কোড ফাইল (Tech Stack & Organized Codebase Map)

### ক. ব্যবহৃত প্রযুক্তি (Tech Stack)
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Motion
- **3D Engine**: Three.js (`three` + `OrbitControls`, `TransformControls`, `GLTFLoader`, `GLTFExporter`, `OBJLoader`, `OBJExporter`)
- **State & Archive**: Zustand (`zustand`), JSZip (`jszip`)
- **Backend & Build**: Express (`express`), Vite (`vite`), `tsx`, Node built-in test runner (`node:test`)

### খ. সাজানো ফোল্ডার ও ফাইল ম্যাপ (Project Directory Structure)
```text
/
├── server.ts                         # Express ব্যাকএন্ড + Mojang/Wiki প্রক্সি + Vite middleware (Port 3000)
├── package.json                      # ডিপেন্ডেন্সি ও স্ক্রিপ্ট (dev, build, start, lint)
├── index.html                        # HTML এন্ট্রি পয়েন্ট ও SEO মেটাডেটা
├── BLUEPRINT.md                      # প্রজেক্ট ব্লুপ্রিন্ট (অগ্রগতি, বাকি কাজ ও উন্নয়ন পরিকল্পনা)
├── README.md                         # সম্পূর্ণ রিডমি ও ইন্সট্রাকশন ম্যানুয়াল
└── src/
    ├── main.tsx                      # React রুট মাউন্ট
    ├── App.tsx                       # মেইন স্টুডিও লেআউট (Toolbar + Left + Viewport + Right + Timeline + Modals)
    ├── index.css                     # Tailwind CSS v4 গ্লোবাল স্টাইল
    │
    ├── types/
    │   └── studio.ts                 # সম্পূর্ণ TypeScript ইন্টারফেস (Character, Mob, MobBone, Equipment, Background, Project)
    │
    ├── store/
    │   └── useStudioStore.ts         # Zustand গ্লোবাল স্টেট, Undo/Redo, Mob Bone & Equipment অ্যাকশন, localStorage পার্সিস্টেন্স
    │
    ├── engine/                       # পিওর 3D জিওমেট্রি, UV, টেক্সচার, বিহেভিয়ার ও পার্সার ইঞ্জিন (১৮টি ফাইল)
    │   ├── officialMojangAssets.ts   # অফিশিয়াল Mojang 1.21.4 আইটেম, ব্লক, মব, আর্মার ও ৩৭টি পার্টিকেল স্প্রাইট রেজিস্ট্রি
    │   ├── minecraftSkinUV.ts        # Classic/Slim প্লেয়ার UV, ৬৪×৬৪ / ৬৪×৩২ স্কিন অ্যানালাইসিস ও অটো-ভ্যারিয়েন্ট ডিটেকশন
    │   ├── minecraftBendGeometry.ts  # স্মুথ ফ্লেক্সিবল এলবো ও নি কার্ভড মেশ ও রিস্ট/অ্যাঙ্কেল ফ্রেম ক্যালকুলেটর
    │   ├── minecraftCharacterRig.ts  # প্লেয়ার 3D রিগ, আর্মার, Elytra, Cape ও অ্যাট্যাচমেন্ট বিল্ডার
    │   ├── minecraftArmorTexture.ts  # ৬৪×৩২ অফিশিয়াল আর্মার + ১৮টি ট্রিম প্যাটার্ন ও ১১টি ম্যাটেরিয়াল প্যালেট রিম্যাপার
    │   ├── enchantmentShader.ts      # ভ্যানিলা Mojang সিঙ্গেল-সুইপ GL_SRC_COLOR/GL_ONE এনচ্যান্টমেন্ট গ্লিন্ট ওভারলে
    │   ├── minecraftMobRig.ts        # ৬৭টি অফিশিয়াল মব ব্লুপ্রিন্ট, বোন রিগ, হ্যান্ড ইকুইপমেন্ট ও 2D বিলবোর্ড পার্টিকেল স্প্রাইট
    │   ├── mobBehaviorEngine.ts      # সিলেক্টিভ মব বিহেভিয়ার ইঞ্জিন + পার্টিকেল স্প্রাইট স্পেক (Enderman/Creeper/Witch/Iron Golem ইত্যাদি)
    │   ├── minecraftItemExtruder.ts  # ১৬×১৬ অফিশিয়াল আইটেম PNG থেকে 3D পিক্সেল এক্সট্রুডার
    │   ├── assetCatalog.ts           # ২১০+ অফিশিয়াল অস্ত্র, টুল, আইটেম ও ব্লক ক্যাটালগ + 3D মেশ বিল্ডার
    │   ├── destroyStageEngine.ts     # Block Destroy Stage (0..9), ৮ রঙের 3D বেড ও ৫-ধাপের TNT ব্লাস্ট + অফিশিয়াল স্প্রাইট
    │   ├── backgroundBuilder.ts      # ১৮০+ ব্লক প্যালেট, ব্রাশ, টেমপ্লেট (Bedwars, Nether Portal), স্মোক/ব্যাকড্রপ ও .uobg.json
    │   ├── animationEngine.ts        # কীফ্রেম ইন্টারপোলেশন, ইজিং ও পোজ মিররিং লজিক
    │   ├── modelParsers.ts           # Blockbench (.bbmodel) ও Java Model (.json) ইমপোর্ট/এক্সপোর্ট পার্সার
    │   ├── resourcePackImporter.ts   # Minecraft Resource Pack (.zip) এক্সট্র্যাক্টর ও প্রায়োরিটি মার্জার
    │   ├── proceduralSkins.ts        # বিল্ট-ইন Steve, Alex ও থিমড স্টার্টার স্কিন জেনারেটর
    │   ├── projectSchema.ts          # .uoproj প্রজেক্ট ফাইল ভ্যালিডেশন ও সিরিয়ালাইজেশন
    │   └── studio.test.ts            # ২২টি অটোমেটেড ইউনিট টেস্ট (node:test)
    │
    └── components/                   # স্টুডিও UI ও WebGL ভিউপোর্ট কম্পোনেন্ট (৯টি ফাইল)
        ├── Viewport3D.tsx            # Three.js ক্যানভাস, Orbit/TransformControls, Raycasting ও অন-ডিমান্ড রেন্ডারিং
        ├── TopToolbar.tsx            # ফাইল মেনু, মোড সুইচার (Model/Background), Undo/Redo ও এক্সপোর্ট বাটন
        ├── LeftAssetPanel.tsx        # Scene Hierarchy (এক্সপ্যান্ডেবল ক্যারেক্টার ও মব বোনস) + Asset Library (২১০+ আইটেম, ৬৭ মব)
        ├── RightInspectorPanel.tsx   # ক্যারেক্টার, মব (বিহেভিয়ার, হিট FX, পার্ট পোজ, হ্যান্ড ইকুইপমেন্ট), ব্লক ও কিউব ইন্সপেক্টর
        ├── BackgroundBuilderBar.tsx  # ব্যাকগ্রাউন্ড ব্লক ব্রাশ, ক্যাটাগরি প্যালেট, প্রিসেট ও অ্যাটমস্ফিয়ার বার
        ├── CameraPhotoStudio.tsx     # ফটো ফ্রেমিং, লাইটিং ও 1080p/4K/8K PNG এক্সপোর্ট স্টুডিও
        ├── AnimationTimeline.tsx     # কীফ্রেম ট্র্যাক, প্লেব্যাক ও ইজিং কন্ট্রোল
        ├── WikiBrowserModal.tsx      # লাইভ অফিশিয়াল Minecraft Wiki সার্চ ও টেক্সচার ইম্পোর্ট মোডাল
        └── StudioModals.tsx          # Skin Studio, UV Editor, Import/Export ও Shortcuts মোডাল
```
