# UltraOP Minecraft Model Studio — প্রজেক্ট ব্লুপ্রিন্ট (Project Blueprint)

এই ব্লুপ্রিন্টে **UltraOP Minecraft Model Studio** প্রজেক্টের বর্তমান অগ্রগতি, তৈরির ধাপসমূহ, বাকি থাকা কাজ এবং ভবিষ্যতে প্রজেক্টটিকে আরও পেশাদার ও দ্রুততর করার সম্পূর্ণ রোডম্যাপ তুলে ধরা হয়েছে।

---

## ১. কাজের বর্তমান অগ্রগতি এবং তৈরির প্রক্রিয়া (Current Progress & Build Process)

প্রজেক্টটি একটি পূর্ণাঙ্গ ওয়েব-ভিত্তিক 3D Minecraft মডেলিং, পোজিং, থাম্বনেইল ফটো স্টুডিও এবং অ্যানিমেশন অ্যাপ্লিকেশন হিসেবে তৈরি করা হয়েছে। নিচে প্রতিটি সম্পন্ন মডিউল ও তৈরির প্রক্রিয়া দেওয়া হলো:

### ক. সম্পন্ন হওয়া মূল মডিউলসমূহ (Completed — 100% Verified)

1. **অফিশিয়াল প্লেয়ার ক্যারেক্টার রিগ ও স্মুথ ফ্লেক্সিবল জয়েন্ট (`minecraftCharacterRig.ts`, `minecraftBendGeometry.ts`, `minecraftSkinUV.ts`)**
   - অফিশিয়াল Minecraft Wiki `PlayerRenderer` স্কেল (`0.9375`, মোট উচ্চতা `1.875` ব্লক) এবং `Classic (4px)` ও `Slim (3px)` অটো-ডিটেকশন।
   - ৬৪×৬৪, লিগ্যাসি ৬৪×৩২ ও HD স্কিনের পূর্ণ UV ম্যাপিং, ৬টি আউটার লেয়ার (Hat, Jacket, Sleeves, Pants) এবং ওপেক ইনার-পাস।
   - **স্মুথ ফ্লেক্সিবল এলবো ও নি বেন্ড (Watertight Curved Joint)**: হাত বা পা ভাঁজ করলে কাটা-কাটা না হয়ে মানুষের হাত-পায়ের মতো মসৃণভাবে দুমড়ে/ভাঁজ হয় — স্কিন, আউটার লেয়ার ও আর্মার সবকিছুর জন্যই নিরবচ্ছিন্ন কার্ভড মেশ ও সঠিকভাবে যুক্ত রিস্ট/হ্যান্ড অ্যাঙ্কর।

2. **অফিশিয়াল ১.২১.৪ আর্মার ও ১৮টি আর্মার ট্রিম (`minecraftArmorTexture.ts`)**
   - Leather, Chainmail, Iron, Golden, Diamond, Netherite ও Turtle আর্মার — অফিশিয়াল ৬৪×৩২ `HumanoidArmorLayer` UV ও ইনফ্লেট মেট্রিক্সসহ।
   - সব **১৮টি অফিশিয়াল Mojang Armor Trim প্যাটার্ন** এবং **১১টি ম্যাটেরিয়াল প্যালেট** (একই ম্যাটেরিয়ালের আর্মারে অটোমেটিক ডার্কার প্যালেট রিম্যাপিংসহ)।

3. **ভ্যানিলা Minecraft এনচ্যান্টমেন্ট গ্লিন্ট শেডার (`enchantmentShader.ts`)**
   - হানিকম্ব বা ক্রস-হ্যাচ প্যাটার্ন পুরোপুরি বাদ দিয়ে অফিশিয়াল Mojang Java Edition-এর `enchanted_glint_entity.png` ও `enchanted_glint_item.png` টেক্সচার এবং `GL_SRC_COLOR + GL_ONE` সিঙ্গেল-সুইপ ডায়াগোনাল শাইন ইমপ্লিমেন্ট করা হয়েছে।

4. **৬৭টি অফিশিয়াল Mojang ১.২১.৪ মব ও আর্টিকুলেটেড রিগ (`minecraftMobRig.ts`, `mobBehaviorEngine.ts`)**
   - কোনো মব মনগড়াভাবে না বানিয়ে অফিশিয়াল Minecraft Java Edition ১.২১.৪-এর প্রকৃত উচ্চতা (যেমন: Enderman `2.9b`, Iron Golem `2.7b`, Ghast `4.0b`, Creeper `1.7b`), HP, `ModelPart` বক্স, UV এবং অফিশিয়াল `textures/entity/*.png` ও `assets.mcasset.cloud` / `minecraft.wiki` থেকে লোড করা হয়েছে।
   - মব সেকশনে শুধু হেড নয় — প্রতিটি মবের আসল ফুল-বডি 3D প্রিভিউ রেন্ডার হয়।
   - **সিলেক্টিভ স্পেশাল বিহেভিয়ার বার (`0% → 100%`)**: শুধুমাত্র যেসব মবের বাস্তব Minecraft স্পেশাল অ্যাকশন/ট্রান্সফর্মেশন আছে (Iron Golem ক্র্যাক স্টেজ, Enderman স্ক্রিমিং জ-স্প্লিট ও কাঁপুনি, Creeper ফুলে ওঠা ও সাদা ফ্ল্যাশ, Witch পশন ছোড়া, Warden সনিক বুম, Wither, Ender Dragon, Ghast, Shulker, Blaze, Breeze, Creaking ইত্যাদি), কেবল সেগুলোতেই স্টেট স্লাইডার দেখানো হয়। সাধারণ মবে (Cow, Pig, Sheep, Zombie, Skeleton, Villager ইত্যাদি) অপ্রয়োজনীয় বার লুকানো থাকে।
   - **অফিশিয়াল 2D বিলবোর্ড পার্টিকেল ও হিট/হার্ট ইফেক্ট (ZERO 3D Cubes)**: সব 3D ব্লক পার্টিকেল সরিয়ে অফিশিয়াল Mojang `textures/particle/*.png` (`generic_0..7`, `damage.png`, `critical_hit.png`, `big_smoke_2/5/8`, `explosion_2/6/10`, `effect_*`, `spell_*`, `flame.png`, `gust_*`, `sonic_boom_*`, `angry.png`, `heart.png`) দিয়ে ক্যামেরা-ফেসিং `THREE.Sprite` ইফেক্ট তৈরি করা হয়েছে। পাশাপাশি যেকোনো মবে `Hurt`, `Crit Hit`, `Poof`, `Angry`, `Hearts` কমব্যাট সাইড ইফেক্ট দেওয়া যায়।
   - **ফ্লেক্সিবল পার্ট-বাই-পার্ট মব পোজিং ও হ্যান্ড ইকুইপমেন্ট**: 3D ভিউপোর্ট বা Scene Hierarchy থেকে যেকোনো মবের ৬টি অংশে (`Head`, `Body`, `Right Arm`, `Left Arm`, `Right Leg`, `Left Leg`) সরাসরি ক্লিক করে `Move / Rotate / Scale` গিজমো দিয়ে নড়ানো যায়, `Body Flex` (Forward Lean, Torso Twist, Side Lean), `Mirror` ও `Reset` করা যায় এবং Right/Left হাতে যেকোনো অফিশিয়াল Pickaxe, Sword, Axe, Bow, Shield, Torch ইত্যাদি (Enchantment Glint-সহ) দেওয়া যায়।

5. **ইন্টারেক্টিভ ব্রেকএবল ব্লক (`destroy_stage_0..9`), ৩ডি বেড এবং ৫-ধাপের TNT ব্লাস্ট (`destroyStageEngine.ts`)**
   - ব্লক ভাঙার ০%–১০০% (`destroy_stage_0` থেকে `destroy_stage_9`) প্রোগ্রেস কন্ট্রোল।
   - ৮ রঙের অফিশিয়াল 3D Bed এবং ৫-ধাপের (`intact → fuse → swell → fireball → smoke`) TNT বিস্ফোরণ অফিশিয়াল `explosion_0..15.png` ও `big_smoke_0..11.png` স্প্রাইটসহ।

6. **ব্যাকগ্রাউন্ড ওয়ার্ল্ড বিল্ডার, ২১০+ আইটেম ও ১৮০+ ব্লক (`assetCatalog.ts`, `backgroundBuilder.ts`, `minecraftItemExtruder.ts`)**
   - ১×১ ও ৩×৩ ব্রাশ, বেডওয়ার্স আইল্যান্ড/নেদার পোর্টাল/লাইফস্টিল ক্রেটার/মিডো প্রিসেট, কাস্টম ব্যাকড্রপ ইমেজ, স্মোক ও কালার গ্রেডিং, `.uobg.json` সেভ/লোড।
   - ১৬×১৬ Mojang আইটেম স্প্রাইট থেকে পিক্সেল-পারফেক্ট 3D এক্সট্রুডেড মেশ।

7. **স্টুডিও টুলস, ফটো রেন্ডারার, ইমপোর্ট/এক্সপোর্ট ও টেস্ট স্যুট**
   - খালি জায়গায় ক্লিক করলে সব সিলেকশন ক্লিয়ার হয় (Deselect on empty canvas click)।
   - Blockbench `.bbmodel`, Java Model `.json`, `.glb/.gltf/.obj`, Minecraft Resource Pack `.zip` ইমপোর্ট/এক্সপোর্ট এবং `.uoproj` প্রজেক্ট ফাইল।
   - Camera Photo Studio (1080p, 4K UHD `3840×2160`, 8K `7680×4320`, Transparent PNG) ও Animation Timeline।
   - **ভেরিফিকেশন স্ট্যাটাস**: `src/engine/studio.test.ts`-এ **২২/২২ ইউনিট টেস্ট পাস**, `tsc --noEmit` ০ এরর, `vite build` সফল এবং Playwright হেডলেস Chromium-এ রিয়েল WebGL ভিজ্যুয়াল চেক ০ কনসোল এররসহ সম্পন্ন।

### খ. তৈরির প্রক্রিয়া (Engineering Build Pipeline)
1. **ডাটা ও টাইপ ডিজাইন (`src/types/studio.ts`)** → পুরো অ্যাপের স্টেট, ক্যারেক্টার, মব, অ্যাট্যাচমেন্ট, ব্রেকএবল প্রপ ও ব্যাকগ্রাউন্ডের স্ট্রিক্ট TypeScript স্কিমা।
2. **পিওর লজিক ইঞ্জিন (`src/engine/*`)** → DOM-নির্ভরতাহীন UV, বেন্ড জিওমেট্রি, মব বিহেভিয়ার ও পার্টিকেল ম্যাপিং লজিক, যা সরাসরি `node:test` দিয়ে ইউনিট-টেস্ট করা যায়।
3. **ব্যাকএন্ড প্রক্সি সার্ভার (`server.ts`)** → CORS ছাড়াই অফিশিয়াল Mojang ১.২১.৪ CDN ও `minecraft.wiki` থেকে ভেরিফায়েড PNG টেক্সচার ক্যাশ করে পরিবেশন।
4. **স্টেট ম্যানেজমেন্ট (`src/store/useStudioStore.ts`)** → Zustand-ভিত্তিক সেন্ট্রাল স্টোর + Undo/Redo হিস্ট্রি স্ট্যাক + `localStorage` অটো-সেভ।
5. **3D ভিউপোর্ট ও UI প্যানেল (`src/components/*`)** → Three.js + OrbitControls + TransformControls + অন-ডিমান্ড রেন্ডারিং লুপ এবং রেসপন্সিভ স্টুডিও প্যানেল।

---

## ২. কী কী কাজ বাকি আছে (Remaining Work & Roadmap)

মূল ফিচারগুলো সম্পূর্ণ কাজ করলেও প্রজেক্টটিকে আরও বৃহৎ ও প্রোডাকশন-লেভেলে নেওয়ার জন্য নিচের কাজগুলো বাকি রয়েছে:

### উচ্চ অগ্রাধিকার (High Priority)
1. **মব-এর জন্য কীফ্রেম অ্যানিমেশন টাইমলাইন সাপোর্ট**: বর্তমানে `AnimationTimeline.tsx` মূলত প্লেয়ার ক্যারেক্টারের বোন ও বেন্ড অ্যানিমেট করে। মবের প্রতিটি হাড় (`boneRotations`, `bodyFlex`) এবং `stateProgress` (যেমন Creeper swell বা Enderman rage) টাইমলাইন কীফ্রেমে রেকর্ড ও ইন্টারপোলেট করার ব্যবস্থা যোগ করা বাকি।
2. **মবের জন্য আর্মার স্লট ও অফিশিয়াল মব ভ্যারিয়েন্ট টেক্সচার**: Zombie/Skeleton/Piglin-এর শরীরে অফিশিয়াল Minecraft আর্মার (Helmet/Chestplate/Leggings/Boots) পরানোর সুবিধা এবং Villager বায়োম/প্রফেশন ও Cat/Horse/Axolotl/Frog রঙের ভ্যারিয়েন্ট সুইচার যোগ করা।
3. **ভিডিও এক্সপোর্ট (WebM / MP4 রেকর্ডার)**: টাইমলাইন অ্যানিমেশন সরাসরি ব্রাউজার `MediaRecorder` / `canvas.captureStream()` দিয়ে ৬০ FPS ভিডিও হিসেবে ডাউনলোড করার ফিচার যোগ করা।

### মধ্যম অগ্রাধিকার (Medium Priority)
4. **মাল্টি-সিলেক্ট ও সিন গ্রুপিং**: একসাথে একাধিক ক্যারেক্টার, মব বা ব্লক সিলেক্ট করে একযোগে Move/Rotate/Scale করা এবং Scene Hierarchy-তে ফোল্ডার গ্রুপে সাজানো।
5. **স্মার্ট স্ন্যাপিং ও গ্রাউন্ড অ্যালাইনমেন্ট**: মব বা ক্যারেক্টার ড্র্যাগ করার সময় ব্যাকগ্রাউন্ড ব্লকের উপরের সারফেসে অটো-স্ন্যাপ (`Snap to Block Surface`)।
6. **কাস্টম টেক্সচার পেইন্টিং ব্রাশ (2D/3D Skin Painter)**: বর্তমানে Skin Studio প্রিসেট/আপলোড/ভ্যারিয়েন্ট ডিটেকশন সাপোর্ট করে; সরাসরি 3D মডেলের গায়ে পিক্সেল পেইন্ট করার টুল যোগ করা যায়।

### দীর্ঘমেয়াদী (Long-Term)
7. **ক্লাউড প্রজেক্ট সেভ ও অ্যাকাউন্ট সিস্টেম**: বর্তমানে প্রজেক্ট ব্রাউজার `localStorage` ও লোকাল `.uoproj` ফাইলে সেভ হয়। Firebase/Cloud SQL যোগ করলে ইউজার যেকোনো ডিভাইস থেকে প্রজেক্ট সেভ ও শেয়ার লিংক তৈরি করতে পারবেন।
8. **রাইডেবল/লিঙ্কড প্যারেন্টিং**: প্লেয়ারকে ঘোড়া (Horse), পিগ (Pig) বা স্ট্রাইডার (Strider)-এর পিঠে বসিয়ে প্যারেন্ট-চাইল্ড লিংক করা।

---

## ৩. কীভাবে প্রজেক্টটি আরও উন্নত করা যায় (How to Improve the Project Further)

### ১. কোড আর্কিটেকচার ও মেইনটেনেবিলিটি
- **বড় ফাইল বিভাজন (Modularization)**:
  - `src/engine/minecraftMobRig.ts` (~৪,১০০ লাইন) থেকে ৬৭টি মবের ডাটা ডেফিনিশন আলাদা করে `src/engine/mobCatalogData.ts`-এ এবং রেন্ডার/পার্টিকেল বিল্ডার `src/engine/mobRigBuilder.ts`-এ ভাগ করলে কোড পড়া ও মেইনটেইন করা অনেক সহজ হবে।
  - `src/components/RightInspectorPanel.tsx` (~২,৯০০ লাইন) কে `CharacterInspector.tsx`, `MobInspector.tsx`, `BreakableInspector.tsx`, `AttachmentInspector.tsx` — এই ৪টি আলাদা কম্পোনেন্টে ভাঙা উচিত।
  - `src/store/useStudioStore.ts` (~২,৮৪০ লাইন) কে Zustand slices (`characterSlice`, `mobSlice`, `backgroundSlice`, `historySlice`) হিসেবে ভাগ করা।

### ২. ৩ডি রেন্ডারিং ও পারফরম্যান্স অপ্টিমাইজেশন
- **InstancedMesh ব্যাকগ্রাউন্ড ব্লক রেন্ডারিং**: ব্যাকগ্রাউন্ডে ২০০+ ব্লক থাকলে প্রতিটি ব্লকের জন্য আলাদা `THREE.Mesh` না বানিয়ে একই টেক্সচারের ব্লকগুলোকে `THREE.InstancedMesh` দিয়ে ড্র করলে Draw Call ৮০–৯০% কমবে।
- **পোস্ট-প্রসেসিং ও শ্যাডো কোয়ালিটি**: `EffectComposer` দিয়ে অপশনাল হালকা `Bloom` (Nether Portal, Warden Heart, Enchanted Glint, Blaze Fire-এর জন্য) এবং `PCFSoftShadowMap` + `ContactShadows` যোগ করলে থাম্বনেইল রেন্ডার আরও সিনেমাটিক হবে।
- **Web Worker দিয়ে হেভি পার্সিং**: বড় `.zip` রিসোর্স প্যাক বা `.bbmodel` ফাইল মেইন থ্রেড ব্লক না করে Web Worker-এ পার্স করা।

### ৩. ব্যাকএন্ড ও অ্যাসেট ডেলিভারি উন্নয়ন
- **Persistent Disk/Edge Cache**: বর্তমানে `server.ts`-এ `mojangCache` (সর্বোচ্চ ১,০০০ ফাইল) ও `imageCache` (সর্বোচ্চ ৭০০ ফাইল) র‍্যামে (RAM) থাকে — সার্ভার রিস্টার্ট হলে মুছে যায়। ডিস্ক ক্যাশ বা CDN হেডার + ETag যোগ করলে টেক্সচার লোড সময় প্রায় শূন্যে নেমে আসবে।
- **Rate Limiting ও Health Check Endpoint**: `/api/health` এন্ডপয়েন্ট এবং প্রক্সি রাউটে বেসিক রেট-লিমিট যোগ করা যাতে প্রোডাকশনে সার্ভার নিরাপদ থাকে।

### ৪. ইউজার এক্সপেরিয়েন্স (UX) উন্নয়ন
- **বাংলা/ইংরেজি ভাষা সুইচার (i18n)**: যেহেতু অনেক ক্রিয়েটর বাংলায় কাজ করেন, সেটিংসে `English / বাংলা` টগল যোগ করা।
- **কীবোর্ড শর্টকাট ওভারলে ও কুইক সার্চ (`Ctrl+K`)**: যেকোনো মব, ব্লক বা আইটেম মুহূর্তেই সার্চ করে সিনে স্পন করার কমান্ড প্যালেট।
