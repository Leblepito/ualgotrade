# Rooster World — Realistic 3D Asset Generation Design (Meshy.ai)

## Overview
Generate all 3D assets for RoosterVerse game using Meshy.ai Text-to-3D with **realistic art style**. Replaces the previous voxel/Minecraft approach. Total: 68 models across 3 production waves.

**Previous spec superseded:** `2026-03-25-rooster-world-meshy-3d-upgrade-design.md` (voxel style)

## Art Style: Realistic

- **Visual:** Photorealistic proportions, detailed textures, natural lighting
- **Meshy art_style parameter:** `"realistic"` for all models
- **Scale reference:** All models use 40cm rooster height as base unit
- **Technical:** PBR textures (4K diffuse, normal, roughness), clean UV, low-poly optimized, game-ready
- **Prompt limit:** Max 800 characters per prompt

## Approach: 3-Wave Production (MVP First)

| Wave | Content | Assets | Credits |
|------|---------|--------|---------|
| **Wave 1 — MVP** | 9 roosters + 3 hens + village arena + small coop + 3 basic equipment + 3 basic props | 19 | ~450 |
| **Wave 2 — Expansion** | 2 arenas + 2 farms + 6 NPCs + 13 equipment (incl. body armor) + 6 food + 3 eggs | 32 | ~550 |
| **Wave 3 — Detail** | 7 equipment + 3 rewards + 6 world elements (incl. bridge) | 16 | ~300 |
| **Total** | | **67** | **~1300** |

## Scale Reference System

All models proportioned relative to 40cm rooster height:
- Rooster: 40cm (base unit)
- NPC Roosters: 40cm (same as player)
- Leg equipment: 5-7cm
- Head equipment: 6-8cm
- Wing equipment: 10cm span
- Neck cosmetics: 4-5cm
- Food items: 4-8cm
- Eggs: 5-7cm (in 8-10cm nests)
- Coins: 3cm diameter
- Trophy: 12cm
- Trees: 80-100cm (2-2.5x rooster height)
- Torii gate: 90cm (rooster walks beneath)
- Fence: 30cm (chest height)
- Hay bale: 15cm (half rooster)
- Bridge: 60cm long, 20cm wide

---

## WAVE 1 — MVP ASSETS

### 1. Roosters (9 models)

All breeds styled as Indian fighting roosters (game fowl): muscular, athletic, sharp spurs, fierce stance. Each includes rigged skeleton, 5 bone attachment points (head, left/right spur, left/right wing).

#### 1.1 Asil (Aseel) — Hint Dövüş Horozu
```
Highly detailed realistic 3D model of an Aseel Indian game rooster, tall upright aggressive fighting stance, muscular compact athletic body, long bare neck with minimal feathering, small red pea comb, bright red wattles, fierce dark piercing eyes, dark iridescent black-blue glossy plumage with green sheen on wings, short drooping tail feathers, strong thick yellow legs with sharp prominent natural spurs, detailed scaly skin texture on legs and four-toed feet with sharp claws, battle-ready combat pose, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.2 Shamo — Japon Savaşçı
```
Highly detailed realistic 3D model of a Shamo Japanese fighting rooster, extremely tall upright warrior stance, heavily muscular broad-chested body, very long thick bare neck, small walnut-shaped pea comb, minimal wattles, intense fierce predatory eyes, dark brown plumage with reddish-black highlights on hackle and saddle feathers, short tight tail held low, massive powerful yellow legs with long sharp spurs, prominent thick scaly shanks, broad shoulders and narrow hips, battle-hardened combat posture, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.3 Silkie — Gizli Savaşçı
```
Highly detailed realistic 3D model of a fighting Silkie rooster, compact muscular body with dense tight white silk-like feathering, dark mulberry-black skin visible on face and comb, walnut comb dark purple, fierce small dark eyes contrasting white plumage, five toes on each foot with feathered shanks, short strong legs with hidden spurs beneath feathered feet, compact upright fighting stance with puffed chest, short rounded tail with flowing silk feathers, mysterious warrior appearance, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.4 Ogye — Kore Siyah Şövalye
```
Highly detailed realistic 3D model of an Ogye Korean black fighting rooster, medium athletic build, completely jet-black appearance including skin beak comb and legs, iridescent dark feathers with deep purple-green metallic sheen, single upright black comb, fierce dark eyes, sleek tight plumage close to body, muscular thighs with black scaly legs and sharp dark spurs, mystical shadowy warrior aura, upright proud aggressive fighting stance, medium-length black tail with curved sickle feathers, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.5 Betong — Tayland Dengecisi
```
Highly detailed realistic 3D model of a Betong Thai fighting rooster, medium balanced athletic build, golden-brown body plumage with rich amber hackle feathers, bright red single upright comb, alert fierce orange-red eyes, iridescent dark green-black tail and wing tips, well-proportioned muscular body, strong yellow-green legs with sharp curved spurs, smooth tight feathering, confident balanced fighting stance weight centered, medium curved tail sickle feathers, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.6 Onagadori — Japon Kılıçlı
```
Highly detailed realistic 3D model of an Onagadori Japanese fighting rooster, medium agile athletic build, vibrant deep red body plumage with golden-orange hackle, bright red single comb, fierce sharp eyes, dramatically long flowing tail feathers with iridescent dark green-black coloring, sleek aerodynamic body built for speed, strong yellow legs with razor-sharp spurs, tight feathering with long saddle hackle feathers, agile nimble fighting stance slight forward lean, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.7 Malay — Dev Gladyatör
```
Highly detailed realistic 3D model of a Malay fighting rooster, tallest breed extremely tall imposing stance, massive muscular body with broad powerful chest, very long thick neck held high, small strawberry comb, fierce downward-gazing predatory eyes, wheaten-brown plumage with dark red-black wing and tail feathers, extremely long thick yellow legs with large deadly spurs, heavy bone structure, minimal tight feathering showing muscular definition, towering gladiator posture, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.8 Cochin — Ağır Zırhlı
```
Highly detailed realistic 3D model of a Cochin fighting rooster, large heavy powerful build with massive round body, abundant golden-spangled plumage with black lacing, bright red single comb and large wattles, calm but deadly fierce eyes, extremely fluffy dense feathering covering body including feathered legs and feet, short strong legs hidden beneath feather armor, broad chest and wide stance, short fan-shaped tail with curved feathers, tank-like fighting presence, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1.9 Sumatra — Gölge Suikastçı
```
Highly detailed realistic 3D model of a Sumatra Indonesian fighting rooster, sleek slim athletic assassin build, glossy jet-black plumage with intense beetle-green iridescent sheen, small pea comb dark red, fierce cunning dark eyes, long flowing black tail feathers dragging elegantly, unique triple spur formation three spurs per leg, dark slate-black legs and feet, tight sleek aerodynamic feathering, low crouching predatory stalking stance ready to strike, mysterious deadly appearance, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

### 1B. Hens — Dişi Tavuklar (3 models, Wave 1)

Breeding mekaniği için dişi tavuk modelleri. Horozlardan küçük (35cm), ibik ve mahmuz yok, daha yuvarlak vücut.

#### 1B.1 Aseel Tavuk — Aseel Hen

```
Highly detailed realistic 3D model of a female Aseel hen, medium compact body smaller than male, dark brown-black plumage with subtle iridescent sheen, very small pea comb, no wattles, alert but calm dark eyes, shorter neck than male with more feathering, no spurs on strong yellow legs, rounded body shape with tight feathering, upright but less aggressive stance than rooster, proportioned 35cm height slightly smaller than 40cm male, full body three-quarter view, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1B.2 Betong Tavuk — Betong Hen

```
Highly detailed realistic 3D model of a female Betong Thai hen, medium compact rounded body, warm brown plumage with lighter golden-buff breast feathers, small single comb paler red than male, no wattles, gentle alert brown eyes, shorter neck with dense feathering, no spurs on medium yellow-green legs, rounded feminine body shape, calm confident standing pose, proportioned 35cm height slightly smaller than 40cm male, full body three-quarter view, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

#### 1B.3 Silkie Tavuk — Silkie Hen

```
Highly detailed realistic 3D model of a female Silkie hen, small compact fluffy body covered in soft white silk-like feathering, dark mulberry skin visible on face, small walnut comb dark purple, gentle dark eyes, five toes on each feathered foot, very round puffy body shape with abundant soft plumage, no spurs, calm docile motherly stance, ideal breeding hen appearance, proportioned 30cm height smaller than 40cm male, full body three-quarter view, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background
```

> **Note:** Other breed hens can be generated in Wave 2/3 as needed. These 3 cover the most common breeding pairs.

### 2. Village Arena (Wave 1)

```
Highly detailed realistic 3D model of a traditional village cockfighting arena, circular dirt ground fighting pit, rustic weathered wooden fence posts with rope barriers, straw scattered on packed earth floor, simple wooden spectator benches in semicircle, thatched bamboo roof canopy, hanging oil lanterns warm lighting, tropical village background with palm trees, dusty golden hour atmosphere, water bucket and towel station in corner, worn leather scoring board, authentic rural fighting pit, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, neutral camera showing full arena
```

### 3. Small Coop (Wave 1)

```
Highly detailed realistic 3D model of a small rustic backyard chicken coop and yard, simple wooden coop with corrugated tin roof, fenced dirt yard with scattered straw and grain, single wooden feeding trough, clay water bowl, wooden perch inside coop, straw nest box with hay, hand-built wooden fence with wire mesh, potted herbs around base, rural countryside warm morning sunlight, wash basin nearby for grooming, cozy humble starter farm, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, three-quarter overhead view
```

### 4. Basic Equipment (Wave 1, 3 items)

#### 4.1 Ahşap Mahmuz — Wooden Spur (Common, Attack)
```
Highly detailed realistic 3D model of a small carved wooden rooster spur weapon, hand-carved hardwood blade curved like a talon attached to leather ankle strap, rustic handmade appearance with visible wood grain texture, simple but effective sharp point, proportioned to fit fighting rooster leg approximately 5cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background
```

#### 4.2 Deri Sargı — Leather Wrap (Common, Defense)
```
Highly detailed realistic 3D model of leather leg wrap protector for fighting rooster, strips of tanned brown leather wrapped tightly around rooster shin and ankle area, simple brass buckle fastener, hand-stitched edges with visible thread, worn but sturdy protective covering, covers natural spur area for defense, proportioned to fit fighting rooster leg wrapping around 4cm diameter shin, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background
```

#### 4.3 Bambu Kask — Bamboo Helmet (Common, Head)
```
Highly detailed realistic 3D model of bamboo helmet for fighting rooster, woven bamboo strips forming lightweight protective head cage, open face design allowing beak and eyes full visibility, tied with hemp cord chin strap under beak, natural bamboo color with slight weathering, simple rustic handmade village craftwork appearance, protects crown and comb from strikes, proportioned to fit rooster head approximately 8cm height covering top of skull, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head model, solid neutral background
```

### 5. Basic Props (Wave 1, 3 items)

#### 5.1 Yem Kabı — Feed Bowl
```
Highly detailed realistic 3D model of a rustic wooden feeding bowl for roosters, round carved wooden bowl filled with scattered grain seeds and corn kernels, simple handmade appearance with visible chisel marks on exterior, shallow wide design allowing rooster to peck comfortably, some grain spilled around base on ground, warm natural wood color, proportioned approximately 6cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 5.2 Ahşap Çit — Wooden Fence
```
Highly detailed realistic 3D model of a rustic wooden fence section, three vertical weathered wooden posts connected by two horizontal rails, rough hewn timber with visible wood grain knots and nail heads, slightly leaning with age showing character, farm boundary and zone divider element, modular design for repeating placement, proportioned approximately 30cm tall relative to 40cm rooster scale at rooster chest height, single section on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 5.3 Saman Balyası — Hay Bale
```
Highly detailed realistic 3D model of a rectangular straw hay bale, compressed golden yellow straw bound with two rough twine strings, loose straw wisps sticking out from edges and corners, dry farm harvest texture, arena and farm decoration element, proportioned approximately 15cm tall relative to 40cm rooster scale at half rooster height, single bale on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background
```

---

## WAVE 2 — EXPANSION ASSETS

### 6. Arenas (2 more)

#### 6.1 Profesyonel Stadyum (Level 11-25)
```
Highly detailed realistic 3D model of a professional indoor cockfighting stadium, octagonal elevated fighting ring with red canvas floor and metal corner posts, steel mesh cage surrounding ring, tiered concrete spectator seating three levels high, bright overhead LED spotlights dramatic illumination, large digital scoreboard on back wall, VIP section with leather seats behind glass, red and gold banners hanging from ceiling, modern sports facility architecture, medical station ringside, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, dramatic lighting angle
```

#### 6.2 Antik Colosseum (Level 25+)
```
Highly detailed realistic 3D model of an ancient Roman colosseum arena for rooster combat, massive circular stone fighting pit with sand floor, towering weathered marble tiered seating with carved relief sculptures of roosters, tall stone columns with Corinthian capitals, burning braziers and flaming torches on iron brackets, grand emperor throne platform with crimson drapes, underground tunnel gate entrances on opposite sides, dramatic sunset sky through open roof, ancient mosaic floor patterns, epic monumental scale, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, cinematic wide angle
```

### 7. Farms (2 more)

#### 7.1 Orta Çiftlik (Level 11-25)
```
Highly detailed realistic 3D model of a medium professional rooster training farm, wooden barn with stall partitions for individual roosters, covered training yard with sand floor and sparring posts, feeding station with metal troughs and grain storage, grooming washing station with raised platform and brushes, medicine cabinet with bottles and supplies, hay storage with stacked bales, proper wooden fencing with gate, exercise wheel and running track alongside barn, organized professional atmosphere midday sunlight, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, elevated three-quarter view
```

#### 7.2 Büyük Tesis (Level 25+)
```
Highly detailed realistic 3D model of an elite rooster championship training facility, modern barn complex with climate-controlled stall buildings, professional indoor training arena with padded floor, hydrotherapy pool and spa bath for recovery, nutrition lab with supplement shelves, veterinary clinic with examination table, trophy room with glass cases and golden cups, luxury grooming salon with barber chair mirrors and styling tools, breeding lab with incubation chambers, private exercise yards with agility obstacles, gated entrance with stone pillars, premium elite facility dramatic lighting, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, aerial view
```

### 8. NPC Roosters (6 models)

All NPCs are rooster characters matching player rooster scale (40cm). Each has profession-specific accessories.

#### 8.1 Antrenör (Trainer)
```
Highly detailed realistic 3D model of an old muscular scarred veteran rooster NPC trainer character, large weathered Aseel breed rooster with battle scars on chest and face, missing feathers on neck showing tough skin, small worn red comb, intense experienced wise eyes, wearing a tiny leather bandolier strap across chest with small whistle hanging, worn leather wrist wraps on both legs, confident commanding authoritative standing pose, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background
```

#### 8.2 Tüccar (Merchant)
```
Highly detailed realistic 3D model of a plump friendly merchant rooster NPC character, large round-bodied Cochin breed rooster with abundant golden feathers, cheerful bright eyes and large red comb, wearing a tiny colorful fabric vest with small pockets, miniature wooden abacus hanging from neck on leather cord, standing behind implied counter pose with one wing slightly raised in welcoming gesture, well-fed prosperous appearance with glossy clean plumage, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background
```

#### 8.3 Şifacı (Healer)
```
Highly detailed realistic 3D model of a wise elderly healer rooster NPC character, thin aged Silkie breed rooster with soft white flowing feathers, calm gentle knowing eyes, long thin grey-white beard-like throat feathers, wearing tiny herb pouch satchel strapped across body, small dried flower garland around neck, serene peaceful meditative standing pose, slightly hunched with age but dignified posture, surrounded by faint aura of wisdom and care, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background
```

#### 8.4 Kuaför (Groomer/Barber)
```
Highly detailed realistic 3D model of a stylish flamboyant barber rooster NPC character, medium elegant Onagadori breed rooster with perfectly groomed long flowing colorful tail feathers, bright confident fashionable eyes, immaculately clean vibrant plumage with styled crest feathers swept back, wearing tiny leather tool belt around waist with miniature scissors and comb visible, small red bandana tied around neck, proud artistic pose showing off perfectly maintained feathers, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background
```

#### 8.5 Görev Veren (Quest Giver)
```
Highly detailed realistic 3D model of a mysterious elder quest giver rooster NPC character, tall dignified old Malay breed rooster with faded dark plumage showing age, deep wise ancient eyes with knowing gaze, long curved beak slightly worn, wearing tiny tattered cloth cloak draped over back and wings, small scroll tube attached to leg with leather strap, weathered traveler appearance with dust on feathers, mysterious enigmatic standing pose slightly leaning forward, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background
```

#### 8.6 Hakem (Referee)
```
Highly detailed realistic 3D model of a strict authoritative referee rooster NPC character, medium athletic clean Betong breed rooster with neat golden-brown plumage, sharp alert watchful eyes missing nothing, perfectly upright formal posture, wearing tiny black and white striped fabric vest like a sports referee, small silver whistle on cord around neck, one leg slightly raised in commanding stop gesture, clean well-groomed professional appearance, stern serious facial expression, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background
```

### 9. Equipment — Wave 2 (10 items)

#### 9.1 Çelik Bıçak — Steel Blade (Uncommon, Attack)
```
Highly detailed realistic 3D model of a steel blade rooster spur weapon, polished sharp curved steel blade with leather-wrapped tang and bronze rivets securing to ankle mount strap, professional craftsmanship with visible hammer marks on forged metal, gleaming sharp cutting edge, slightly longer and deadlier than wooden variant, proportioned to fit fighting rooster leg approximately 6cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background
```

#### 9.2 Altın Mahmuz — Gold Spur (Rare, Attack)
```
Highly detailed realistic 3D model of an ornate gold rooster spur weapon, curved golden blade with intricate engraved dragon pattern along spine, red silk wrapping on handle portion, ruby gemstone inlaid at base where blade meets ankle mount, polished gleaming gold surface reflecting light, luxurious and deadly elegant appearance, ornamental leather strap with gold buckle, proportioned to fit fighting rooster leg approximately 6cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background
```

#### 9.3 Elmas Pençe — Diamond Talon (Legendary, Attack)
```
Highly detailed realistic 3D model of a legendary diamond talon rooster spur weapon, crystalline diamond blade glowing with faint inner blue-white light, faceted transparent gem surface refracting rainbow light, platinum mounting bracket with arcane rune engravings, ethereal magical energy wisps surrounding blade edges, ultimate weapon of unmatched sharpness and beauty, titanium ankle mount with velvet padding, proportioned to fit fighting rooster leg approximately 7cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background
```

#### 9.4 Çelik Zırh — Steel Leg Guard (Rare, Defense)
```
Highly detailed realistic 3D model of steel leg armor guard for fighting rooster, segmented polished steel plates riveted together allowing leg movement, chain mail mesh connecting plates at joints, padded leather interior lining visible at edges, professional blacksmith craftsmanship with maker mark stamped on shin plate, covers full lower leg from knee to ankle, proportioned to fit fighting rooster leg wrapping around 4cm diameter shin, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background
```

#### 9.5 Titanyum Zırh — Titanium Armor (Epic, Defense)
```
Highly detailed realistic 3D model of titanium leg armor for fighting rooster, sleek modern matte grey titanium plates with carbon fiber joint connectors, aerodynamic curved design minimizing weight while maximizing protection, subtle blue titanium anodized edges, shock-absorbing gel padding visible at open seams, military-grade advanced protective equipment appearance, covers full lower leg with articulated knee guard, proportioned to fit fighting rooster leg wrapping around 4cm diameter shin, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background
```

#### 9.6 Kanat Bıçağı — Wing Blade (Uncommon)
```
Highly detailed realistic 3D model of a wing blade attachment for fighting rooster, small curved steel blade mounted on leather harness that straps to wing joint, blade extends along wing edge adding slashing capability, simple functional design with riveted steel and leather construction, proportioned to fit rooster wing approximately 10cm wingspan attachment, blade length 4cm extending from wing tip area, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background
```

#### 9.7 Tüy Jilet — Feather Razor (Rare)
```
Highly detailed realistic 3D model of razor-edged feather wing attachment for fighting rooster, multiple thin razor blades disguised as metal feathers woven into wing harness, silver metallic feather-shaped blades with impossibly sharp edges, intricate overlapping scale-like arrangement, silk-lined leather mounting harness for comfort, deadly beautiful combination of art and weapon, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background
```

#### 9.8 Çelik Miğfer — Steel Helmet (Uncommon)
```
Highly detailed realistic 3D model of steel helmet for fighting rooster, polished steel half-helm covering crown and back of head, open face visor slot for eyes, riveted construction with nose guard extending down beak bridge, leather chin strap with brass buckle, comb slot on top allowing natural comb to show through, medieval knight-inspired design scaled for rooster, proportioned to fit rooster head approximately 8cm height, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head model, solid neutral background
```

#### 9.9 İbik Zırhı — Comb Armor (Rare)
```
Highly detailed realistic 3D model of metal comb armor protector for fighting rooster, custom-fitted articulated gold-plated metal guard covering and protecting the rooster red comb on top of head, segmented plates following natural comb ridge shape, decorative scale pattern engraving, extends down to protect wattles with chain mail drape, small ruby accent stone at front peak, padded silk interior to prevent chafing, proportioned to fit rooster comb approximately 6cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head, solid neutral background
```

#### 9.10 Deri Kanat Zırhı — Leather Wing Armor (Common)
```
Highly detailed realistic 3D model of leather wing armor for fighting rooster, reinforced hardened leather panels stitched together covering wing surface for protection, brass studs along edges for reinforcement, adjustable leather straps with buckles for secure wing mounting, flexible enough to allow wing movement while blocking strikes, simple rugged protective gear, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background
```

### 9B. Body Equipment — Vücut Zırhı (3 items, Wave 2)

#### 9B.1 Saman Yelek — Straw Vest (Common, Body)

```
Highly detailed realistic 3D model of a woven straw protective vest for fighting rooster, lightweight straw and reed woven chest covering tied with hemp cord at sides, simple rustic handmade body armor covering breast and back, natural golden straw color, allows wing movement through open side gaps, basic protection for beginner fighters, proportioned to fit rooster torso approximately 12cm wide on 40cm rooster, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster body, solid neutral background
```

#### 9B.2 İpek Pelerin — Silk Cape (Rare, Body)

```
Highly detailed realistic 3D model of an elegant silk cape for fighting rooster, flowing crimson red silk fabric draped over back and shoulders, gold thread embroidery along edges with rooster motif pattern, secured at neck with ornate jade brooch clasp, fabric billows slightly suggesting movement, luxurious prestigious appearance befitting champion fighter, proportioned to fit rooster torso draping 15cm down back on 40cm rooster, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster body, solid neutral background
```

#### 9B.3 Demir Zırh — Iron Armor (Epic, Body)

```
Highly detailed realistic 3D model of iron plate body armor for fighting rooster, segmented dark iron chest plate with riveted construction covering breast and sides, chain mail underlay visible at joints allowing movement, engraved battle crest on chest plate center, leather shoulder straps with brass buckle fasteners, battle-worn surface with honorable dents and scratches, heavy duty elite combat protection, proportioned to fit rooster torso approximately 12cm wide on 40cm rooster, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster body, solid neutral background
```

### 10. Food Items (6 models)

#### 10.1 Tahıl Torbası — Grain Sack (Basic Feed)
```
Highly detailed realistic 3D model of a small burlap grain sack for rooster feeding, open-top woven jute sack filled with mixed grain seeds visible at top, golden wheat barley and corn kernels overflowing slightly, tied with rough hemp rope at middle, rustic farm feed bag appearance, proportioned as small item approximately 8cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 10.2 Premium Yem Kasesi — Premium Feed Bowl
```
Highly detailed realistic 3D model of a premium ceramic feeding bowl filled with high quality rooster feed, glazed dark blue ceramic bowl with gold rim decoration, filled with colorful nutrient-rich pellets mixed with dried insects and seeds, small steam wisps suggesting freshly prepared meal, polished professional feeding equipment, proportioned approximately 6cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 10.3 Vitamin Şişesi — Vitamin Bottle
```
Highly detailed realistic 3D model of a small glass vitamin supplement bottle for fighting rooster, amber glass bottle with cork stopper, liquid supplement visible inside with golden color, tiny handwritten parchment label with rooster icon, wax seal on cork, apothecary style medicinal appearance, used by healer NPC for stat boosts, proportioned approximately 5cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 10.4 Enerji İksiri — Energy Potion
```
Highly detailed realistic 3D model of a glowing energy potion bottle for fighting rooster, small round flask with bright green luminous liquid inside, glass bottle with leather strap handle, bubbles rising inside liquid suggesting magical potency, faint green glow emanating from bottle, bronze cap with small rooster emblem stamp, combat preparation consumable item, proportioned approximately 5cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 10.5 Böcek Kutusu — Insect Box (Protein)
```
Highly detailed realistic 3D model of a wooden insect box protein snack for fighting rooster, small open wooden box with sliding lid revealing dried crickets mealworms and grubs inside, carved rooster logo on box lid, natural protein-rich training food appearance, some insects spilling over edge, rustic handcrafted wooden container, proportioned approximately 5cm wide relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 10.6 Altın Elma — Golden Apple (Legendary Feed)
```
Highly detailed realistic 3D model of a legendary golden apple fruit for fighting rooster, single perfect apple made of solid gleaming gold with crystalline sparkle, faint magical golden aura glow surrounding fruit, tiny emerald leaf on golden stem, ultimate rare consumable granting maximum stat boost, mythical precious treasure food item, proportioned approximately 4cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive map for glow, clean UV unwrap, optimized low-poly, solid neutral background
```

### 11. Eggs (3 models)

#### 11.1 Normal Yumurta — Regular Egg
```
Highly detailed realistic 3D model of a regular rooster breeding egg in straw nest, single cream-colored chicken egg resting in small circular straw nest, warm natural eggshell texture with subtle speckles, soft hay bedding underneath, simple common breeding result, warm ambient lighting suggesting incubation warmth, proportioned approximately 5cm tall egg in 8cm nest relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 11.2 Nadir Yumurta — Rare Egg
```
Highly detailed realistic 3D model of a rare glowing blue breeding egg in ornate nest, single large egg with deep sapphire blue shell and faint pulsing inner light, subtle vein-like patterns glowing across surface, resting in woven silver wire nest with blue silk padding, rare genetics indicator appearance, cool blue ambient glow emanating from egg, proportioned approximately 6cm tall egg in 9cm nest relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive map for glow, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 11.3 Efsanevi Yumurta — Legendary Egg
```
Highly detailed realistic 3D model of a legendary dragon-fire breeding egg in golden nest, single large egg with crimson red shell covered in golden crack patterns like molten lava veins, intense warm orange glow pulsing from cracks, resting in ornate golden nest with ruby gemstones embedded in rim, fire ember particles floating above egg, legendary ultimate breeding result, proportioned approximately 7cm tall egg in 10cm nest relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive map for lava glow, clean UV unwrap, optimized low-poly, solid dark background
```

---

## WAVE 3 — DETAIL ASSETS

### 12. Equipment — Wave 3 (7 items)

#### 12.1 Savaş Maskesi — Battle Mask (Epic, Head)
```
Highly detailed realistic 3D model of ornate battle mask for fighting rooster, full face fearsome mask covering entire head with fierce dragon face design, glowing red eye lenses, articulated beak guard allowing mouth movement, dark burnished bronze metal with gold inlay patterns, intimidating war mask with curved horns on sides, breathing holes along beak guard, padded leather interior harness, transforms rooster into terrifying warrior, proportioned to fit rooster head approximately 8cm height, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head, solid neutral background
```

#### 12.2 Rüzgar Kesici — Wind Cutter (Legendary, Wing)
```
Highly detailed realistic 3D model of glowing wind cutter legendary wing blade for fighting rooster, ethereal translucent blade made of compressed wind energy with visible air current swirls inside, faint cyan-white glow along razor edges, lightweight impossible sharpness cutting through air itself, platinum and crystal mounting harness with antigravity float effect, legendary ultimate wing weapon, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K with emissive map for glow, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing, solid neutral background
```

#### 12.3 Çelik Kanat Kalkanı — Steel Wing Shield (Epic, Wing)
```
Highly detailed realistic 3D model of steel wing shield for fighting rooster, articulated polished steel plates forming protective wing cover, hinged segments allowing natural wing folding motion, engraved battle scene decoration on outer surface, padded velvet interior lining, gold trim along edges with small shield boss in center, heavy-duty protection turning wings into shields, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background
```

#### 12.4 Boyun Bandanası — Neck Bandana (Common, Cosmetic)
```
Highly detailed realistic 3D model of fabric neck bandana accessory for fighting rooster, triangular folded red cotton bandana tied around rooster neck, visible knot at back, slight fabric drape and wrinkle details, classic cowboy-style neck scarf scaled for rooster, adds personality without combat stats, purely cosmetic decorative item, proportioned to fit rooster neck approximately 5cm diameter, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster neck area, solid neutral background
```

#### 12.5 Şampiyon Madalyası — Champion Medal (Rare, Cosmetic)
```
Highly detailed realistic 3D model of champion medal necklace for fighting rooster, large circular gold medal with embossed rooster head profile and laurel wreath border, hanging from red silk ribbon around neck, polished gleaming gold surface catching light, inscription text on back barely visible, prestigious award appearance showing championship status, medal rests on chest area, proportioned to fit rooster neck hanging approximately 4cm diameter medal, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster neck area, solid neutral background
```

#### 12.6 Alev Aurası — Flame Aura (Legendary, Special)
```
Highly detailed realistic 3D model of flame aura special effect equipment for fighting rooster, mystical burning fire energy emanating from rooster body, orange and red flames flickering upward from shoulders wings and tail, ember particles floating in air around the character, magical enchantment visual effect creating intimidating fiery presence, translucent flame geometry with inner glow, legendary ultimate cosmetic power display, designed as particle effect attachment surrounding rooster silhouette, single effect item displayed around rooster silhouette outline, matching realistic art style consistent with rooster fighting game world, game-ready VFX asset, PBR textures with emissive maps for glow effects, clean UV unwrap, optimized low-poly, solid dark background
```

#### 12.7 Şimşek Pençeleri — Lightning Talons (Legendary, Special)
```
Highly detailed realistic 3D model of lightning talon special effect equipment for fighting rooster, electric blue-white lightning energy crackling around both feet and spur weapons, arcing electricity bolts jumping between toes and spurs, glowing plasma energy coating on talons, ground beneath feet showing scorch marks from electric discharge, legendary ultimate combat enchantment visual, designed as particle effect attachment on rooster feet area, electrical energy VFX with bright core and outer glow, single effect item displayed around rooster feet outline, matching realistic art style consistent with rooster fighting game world, game-ready VFX asset, PBR textures with emissive maps for lightning glow, clean UV unwrap, optimized low-poly, solid dark background
```

### 13. Rewards & Economy (3 models)

#### 13.1 u2Coin — Game Currency
```
Highly detailed realistic 3D model of a gold game currency coin, single thick gold coin with embossed fighting rooster head profile on front face, laurel wreath border around edge, text U2 engraved on reverse side, polished reflective gold surface with subtle wear marks, beveled rim with fine ridged milling pattern, standard game currency for purchases and betting, proportioned approximately 3cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready UI prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 13.2 Şampiyon Kupası — Champion Trophy
```
Highly detailed realistic 3D model of a champion trophy cup for rooster arena winner, ornate golden trophy with two curved handles, wide cup bowl on decorated pedestal base, engraved fighting rooster figure on top as finial, red velvet ribbon draped around one handle, polished gleaming gold with silver nameplate on base, arena championship grand prize appearance, proportioned approximately 12cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 13.3 Hazine Sandığı — Treasure Chest
```
Highly detailed realistic 3D model of a wooden treasure chest reward box, dark oak wood chest with iron corner brackets and lock plate, lid slightly open revealing golden coins and gemstones glowing inside, iron hinges and clasp with keyhole, worn leather straps around body, treasure spilling over edge with gold coins and small jewels, quest reward and loot container, proportioned approximately 10cm wide relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive for inner glow, clean UV unwrap, optimized low-poly, solid neutral background
```

### 14. World Elements (5 models)

#### 14.1 Sakura Ağacı — Cherry Blossom Tree
```
Highly detailed realistic 3D model of a Japanese cherry blossom sakura tree, mature tree with curved dark brown trunk and spreading branches, abundant pink cherry blossom flower clusters covering canopy, some petals gently falling, lush green leaves mixed with pink blossoms, natural organic branch structure, serves as world landmark and shade in game zones, proportioned approximately 80cm tall relative to 40cm rooster scale making tree twice rooster height, single item on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 14.2 Bambu Kümesi — Bamboo Cluster
```
Highly detailed realistic 3D model of a bamboo cluster group, five to seven tall green bamboo stalks growing together from base, varying heights with natural slight curve, detailed bamboo node segments and thin leaves at top, dense tropical vegetation appearance, game world zone decoration for bamboo forest area, proportioned approximately 100cm tall relative to 40cm rooster scale, single cluster on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 14.3 Kaya Formasyonu — Rock Formation
```
Highly detailed realistic 3D model of a mossy rock formation, cluster of three large grey stones with green moss patches and small ferns growing in crevices, weathered rough granite texture with natural cracks, organic natural landscape element, game world terrain decoration, proportioned approximately 30cm tall relative to 40cm rooster scale, single formation on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 14.4 Torii Kapısı — Torii Gate
```
Highly detailed realistic 3D model of a traditional Japanese torii gate, classic red-painted wooden gate with two vertical pillars and two horizontal crossbars, curved top beam kasagi extending beyond pillars, black painted base stones, weathered vermillion red paint showing wood grain beneath, sacred entrance marker for temple zone, proportioned approximately 90cm tall relative to 40cm rooster scale allowing rooster to walk beneath, single structure on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 14.5 Taş Fener — Stone Lantern
```
Highly detailed realistic 3D model of a Japanese stone lantern ishidoro, traditional stacked stone lantern with square fire chamber, carved window openings showing warm orange glow inside, weathered grey granite surface with lichen patches, tiered pagoda-style cap on top, sturdy stone base, garden lighting element for night scenes, proportioned approximately 25cm tall relative to 40cm rooster scale, single item on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K with emissive for inner glow, clean UV unwrap, optimized low-poly, solid neutral background
```

#### 14.6 Ahşap Köprü — Wooden Bridge

```
Highly detailed realistic 3D model of a small wooden garden bridge, arched wooden bridge with plank walking surface and simple railing on both sides, dark stained timber construction with visible joinery, mossy patches on lower supports near water line, zen garden river crossing element connecting game zones, proportioned approximately 60cm long 20cm wide relative to 40cm rooster scale allowing rooster to cross, single structure on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background
```

### 15. Savaş Boyası — War Paint (Uncommon, Cosmetic)

This is a texture overlay, not a 3D model. Applied as a secondary UV layer on rooster face.

```
Highly detailed realistic 3D model of war paint face marking cosmetic for fighting rooster, fierce tribal war paint pattern applied to rooster face and head area, bold red and black geometric stripes across cheeks and around eyes, intimidating warrior facial markings inspired by Maori and tribal traditions, paint texture overlaid on natural feather and skin, creates fearsome battle-ready appearance, displayed as paint palette item with brush showing the pattern, proportioned as face cosmetic overlay, single item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background
```

---

## File Structure

```
frontend/public/models/rooster-world/
├── roosters/              # 9 breed GLBs (rigged)
│   ├── aseel.glb
│   ├── shamo.glb
│   ├── silkie.glb
│   ├── ogye.glb
│   ├── betong.glb
│   ├── onagadori.glb
│   ├── malay.glb
│   ├── cochin.glb
│   └── sumatra.glb
├── hens/                  # 3 female hen GLBs (rigged)
│   ├── aseel-hen.glb
│   ├── betong-hen.glb
│   └── silkie-hen.glb
├── arenas/                # 3 arena environments
│   ├── village-arena.glb
│   ├── stadium.glb
│   └── colosseum.glb
├── farms/                 # 3 farm environments
│   ├── small-coop.glb
│   ├── medium-farm.glb
│   └── elite-facility.glb
├── npcs/                  # 6 NPC rooster characters
│   ├── trainer.glb
│   ├── merchant.glb
│   ├── healer.glb
│   ├── groomer.glb
│   ├── quest-giver.glb
│   └── referee.glb
├── equipment/
│   ├── spurs/             # Attack weapons
│   │   ├── wooden-spur.glb
│   │   ├── steel-blade.glb
│   │   ├── gold-spur.glb
│   │   └── diamond-talon.glb
│   ├── defense/           # Leg armor
│   │   ├── leather-wrap.glb
│   │   ├── steel-guard.glb
│   │   └── titanium-armor.glb
│   ├── body/              # Body armor
│   │   ├── straw-vest.glb
│   │   ├── silk-cape.glb
│   │   └── iron-armor.glb
│   ├── wings/             # Wing equipment
│   │   ├── wing-blade.glb
│   │   ├── feather-razor.glb
│   │   ├── wind-cutter.glb
│   │   ├── leather-wing-armor.glb
│   │   └── steel-wing-shield.glb
│   ├── head/              # Head equipment
│   │   ├── bamboo-helmet.glb
│   │   ├── steel-helmet.glb
│   │   ├── comb-armor.glb
│   │   └── battle-mask.glb
│   ├── cosmetic/          # Cosmetic items
│   │   ├── neck-bandana.glb
│   │   ├── champion-medal.glb
│   │   └── war-paint.glb
│   └── special/           # Special effects
│       ├── flame-aura.glb
│       └── lightning-talons.glb
├── props/                 # Basic scene props
│   ├── feed-bowl.glb
│   ├── wooden-fence.glb
│   └── hay-bale.glb
├── food/                  # Consumable items
│   ├── grain-sack.glb
│   ├── premium-feed.glb
│   ├── vitamin-bottle.glb
│   ├── energy-potion.glb
│   ├── insect-box.glb
│   └── golden-apple.glb
├── eggs/                  # Breeding eggs
│   ├── regular-egg.glb
│   ├── rare-egg.glb
│   └── legendary-egg.glb
├── rewards/               # Economy & rewards
│   ├── u2coin.glb
│   ├── champion-trophy.glb
│   └── treasure-chest.glb
└── world/                 # Environment elements
    ├── sakura-tree.glb
    ├── bamboo-cluster.glb
    ├── rock-formation.glb
    ├── torii-gate.glb
    ├── stone-lantern.glb
    └── wooden-bridge.glb
```

## Post-Processing Pipeline

All downloaded GLB files go through:
1. **Draco compression** — 60-80% file size reduction
2. **Texture resize** — Max 512x512 for mobile performance
3. **Bone injection** — Add attachment points for roosters (if not generated by Meshy Rig API)

Target file sizes:
- Roosters: 500KB-1MB each
- Arenas/Farms: 1-2MB each
- Equipment: 50-100KB each
- Props/Food/Eggs: 50-200KB each
- World elements: 100-300KB each

## Database Alignment

**Required migrations** (new migration `058_rooster_world_v2.sql`):

- `rv_character.breed` → Add 'aseel' breed to enum (9 total)
- `rv_character.gender` → Already supports 'male'/'female' — hen models cover female visuals
- `rv_accessory_catalog` → **Rewrite seed data** to match spec's 23 equipment items (replaces current 15 DB items: bamboo_headband, samurai_helmet, phoenix_crown, prayer_beads, jade_pendant, dragon_collar, straw_vest, silk_cape, iron_armor, bamboo_wraps, steel_talons, feather_guards, golden_wings, war_paint, aura_flame)
- `rv_accessory_catalog.item_type` → Add 'body' slot type for vest/cape/armor
- `rv_food_item` → Current 12 DB items map to 6 visual models (grain_sack → rice_ball/bamboo_shoot/golden_rice; premium_feed → sakura_mochi/emperors_feast; vitamin_bottle → temple_incense_tea; energy_potion → arena_power_drink; insect_box → river_fish/night_market_skewer; golden_apple → dragon_fruit/phoenix_feather_soup)
- `rv_food_item.model_key` → New column mapping food items to GLB model filenames
- `rv_egg.rarity` → 3 tiers (common, rare, legendary)
- `rv_npc` → Add 'groomer' and 'referee' NPC types (8 total, multiple NPCs share same model per type)
- Arenas → zone-based unlocking via player level
- Farms → progression-based unlocking via player level

## Animation Requirements

Each rooster (male + female) model needs Meshy Animate API animations:

- **idle** — standing, slight head movement
- **walk** — casual walking cycle
- **run** — fast running cycle
- **peck** — pecking at ground (feeding)
- **attack** — forward lunge with spurs (males only)

NPC roosters need: idle, walk, peck only.
