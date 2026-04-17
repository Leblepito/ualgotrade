/**
 * Meshy.ai Bulk 3D Model Generator for RoosterVerse
 *
 * Usage:
 *   npx tsx scripts/meshy-generate.ts                  # Generate all Wave 1 assets
 *   npx tsx scripts/meshy-generate.ts --wave 2         # Generate Wave 2 assets
 *   npx tsx scripts/meshy-generate.ts --wave 3         # Generate Wave 3 assets
 *   npx tsx scripts/meshy-generate.ts --single aseel   # Generate single model by key
 *   npx tsx scripts/meshy-generate.ts --status         # Check status of pending tasks
 *   npx tsx scripts/meshy-generate.ts --download       # Download completed models
 *
 * Requires: MESHY_API_KEY in .env
 */

import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const MESHY_API_KEY = process.env.MESHY_API_KEY;
if (!MESHY_API_KEY) {
  console.error("ERROR: MESHY_API_KEY not found in .env");
  process.exit(1);
}

const BASE_URL = "https://api.meshy.ai/openapi/v2";
const MODELS_DIR = path.resolve(__dirname, "../frontend/public/models/rooster-world");
const STATE_FILE = path.resolve(__dirname, "../scripts/.meshy-state.json");

// Rate limiting: Meshy API has limits
const DELAY_BETWEEN_REQUESTS_MS = 3000;

// ============================================================================
// ASSET MANIFEST
// ============================================================================

interface Asset {
  key: string;
  name: string;
  prompt: string;
  outputDir: string;
  filename: string;
  wave: 1 | 2 | 3;
  category: string;
}

const ASSETS: Asset[] = [
  // ==================== WAVE 1 — MVP ====================

  // --- Roosters (9) ---
  {
    key: "aseel",
    name: "Aseel Rooster",
    prompt: "Highly detailed realistic 3D model of an Aseel Indian game rooster, tall upright aggressive fighting stance, muscular compact athletic body, long bare neck with minimal feathering, small red pea comb, bright red wattles, fierce dark piercing eyes, dark iridescent black-blue glossy plumage with green sheen on wings, short drooping tail feathers, strong thick yellow legs with sharp prominent natural spurs, detailed scaly skin texture on legs and four-toed feet with sharp claws, battle-ready combat pose, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "aseel.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "shamo",
    name: "Shamo Rooster",
    prompt: "Highly detailed realistic 3D model of a Shamo Japanese fighting rooster, extremely tall upright warrior stance, heavily muscular broad-chested body, very long thick bare neck, small walnut-shaped pea comb, minimal wattles, intense fierce predatory eyes, dark brown plumage with reddish-black highlights on hackle and saddle feathers, short tight tail held low, massive powerful yellow legs with long sharp spurs, prominent thick scaly shanks, broad shoulders and narrow hips, battle-hardened combat posture, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "shamo.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "silkie",
    name: "Silkie Rooster",
    prompt: "Highly detailed realistic 3D model of a fighting Silkie rooster, compact muscular body with dense tight white silk-like feathering, dark mulberry-black skin visible on face and comb, walnut comb dark purple, fierce small dark eyes contrasting white plumage, five toes on each foot with feathered shanks, short strong legs with hidden spurs beneath feathered feet, compact upright fighting stance with puffed chest, short rounded tail with flowing silk feathers, mysterious warrior appearance, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "silkie.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "ogye",
    name: "Ogye Rooster",
    prompt: "Highly detailed realistic 3D model of an Ogye Korean black fighting rooster, medium athletic build, completely jet-black appearance including skin beak comb and legs, iridescent dark feathers with deep purple-green metallic sheen, single upright black comb, fierce dark eyes, sleek tight plumage close to body, muscular thighs with black scaly legs and sharp dark spurs, mystical shadowy warrior aura, upright proud aggressive fighting stance, medium-length black tail with curved sickle feathers, full body front three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character model, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "ogye.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "betong",
    name: "Betong Rooster",
    prompt: "Highly detailed realistic 3D model of a Betong Thai fighting rooster, medium balanced athletic build, golden-brown body plumage with rich amber hackle feathers, bright red single upright comb, alert fierce orange-red eyes, iridescent dark green-black tail and wing tips, well-proportioned muscular body, strong yellow-green legs with sharp curved spurs, smooth tight feathering, confident balanced fighting stance weight centered, medium curved tail sickle feathers, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "betong.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "onagadori",
    name: "Onagadori Rooster",
    prompt: "Highly detailed realistic 3D model of an Onagadori Japanese fighting rooster, medium agile athletic build, vibrant deep red body plumage with golden-orange hackle, bright red single comb, fierce sharp eyes, dramatically long flowing tail feathers with iridescent dark green-black coloring, sleek aerodynamic body built for speed, strong yellow legs with razor-sharp spurs, tight feathering with long saddle hackle feathers, agile nimble fighting stance slight forward lean, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "onagadori.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "malay",
    name: "Malay Rooster",
    prompt: "Highly detailed realistic 3D model of a Malay fighting rooster, tallest breed extremely tall imposing stance, massive muscular body with broad powerful chest, very long thick neck held high, small strawberry comb, fierce downward-gazing predatory eyes, wheaten-brown plumage with dark red-black wing and tail feathers, extremely long thick yellow legs with large deadly spurs, heavy bone structure, minimal tight feathering showing muscular definition, towering gladiator posture, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "malay.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "cochin",
    name: "Cochin Rooster",
    prompt: "Highly detailed realistic 3D model of a Cochin fighting rooster, large heavy powerful build with massive round body, abundant golden-spangled plumage with black lacing, bright red single comb and large wattles, calm but deadly fierce eyes, extremely fluffy dense feathering covering body including feathered legs and feet, short strong legs hidden beneath feather armor, broad chest and wide stance, short fan-shaped tail with curved feathers, tank-like fighting presence, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "cochin.glb",
    wave: 1,
    category: "rooster",
  },
  {
    key: "sumatra",
    name: "Sumatra Rooster",
    prompt: "Highly detailed realistic 3D model of a Sumatra Indonesian fighting rooster, sleek slim athletic assassin build, glossy jet-black plumage with intense beetle-green iridescent sheen, small pea comb dark red, fierce cunning dark eyes, long flowing black tail feathers dragging elegantly, unique triple spur formation three spurs per leg, dark slate-black legs and feet, tight sleek aerodynamic feathering, low crouching predatory stalking stance ready to strike, mysterious deadly appearance, full body three-quarter view, five bone attachment points on head legs and wings, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "roosters",
    filename: "sumatra.glb",
    wave: 1,
    category: "rooster",
  },

  // --- Hens (3) ---
  {
    key: "aseel-hen",
    name: "Aseel Hen",
    prompt: "Highly detailed realistic 3D model of a female Aseel hen, medium compact body smaller than male, dark brown-black plumage with subtle iridescent sheen, very small pea comb, no wattles, alert but calm dark eyes, shorter neck than male with more feathering, no spurs on strong yellow legs, rounded body shape with tight feathering, upright but less aggressive stance than rooster, proportioned 35cm height slightly smaller than 40cm male, full body three-quarter view, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "hens",
    filename: "aseel-hen.glb",
    wave: 1,
    category: "hen",
  },
  {
    key: "betong-hen",
    name: "Betong Hen",
    prompt: "Highly detailed realistic 3D model of a female Betong Thai hen, medium compact rounded body, warm brown plumage with lighter golden-buff breast feathers, small single comb paler red than male, no wattles, gentle alert brown eyes, shorter neck with dense feathering, no spurs on medium yellow-green legs, rounded feminine body shape, calm confident standing pose, proportioned 35cm height slightly smaller than 40cm male, full body three-quarter view, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "hens",
    filename: "betong-hen.glb",
    wave: 1,
    category: "hen",
  },
  {
    key: "silkie-hen",
    name: "Silkie Hen",
    prompt: "Highly detailed realistic 3D model of a female Silkie hen, small compact fluffy body covered in soft white silk-like feathering, dark mulberry skin visible on face, small walnut comb dark purple, gentle dark eyes, five toes on each feathered foot, very round puffy body shape with abundant soft plumage, no spurs, calm docile motherly stance, ideal breeding hen appearance, proportioned 30cm height smaller than 40cm male, full body three-quarter view, clean topology low-poly optimized, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, mobile game asset, neutral studio lighting, solid background",
    outputDir: "hens",
    filename: "silkie-hen.glb",
    wave: 1,
    category: "hen",
  },

  // --- Village Arena ---
  {
    key: "village-arena",
    name: "Village Arena",
    prompt: "Highly detailed realistic 3D model of a traditional village cockfighting arena, circular dirt ground fighting pit, rustic weathered wooden fence posts with rope barriers, straw scattered on packed earth floor, simple wooden spectator benches in semicircle, thatched bamboo roof canopy, hanging oil lanterns warm lighting, tropical village background with palm trees, dusty golden hour atmosphere, water bucket and towel station in corner, worn leather scoring board, authentic rural fighting pit, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, neutral camera showing full arena",
    outputDir: "arenas",
    filename: "village-arena.glb",
    wave: 1,
    category: "arena",
  },

  // --- Small Coop ---
  {
    key: "small-coop",
    name: "Small Coop",
    prompt: "Highly detailed realistic 3D model of a small rustic backyard chicken coop and yard, simple wooden coop with corrugated tin roof, fenced dirt yard with scattered straw and grain, single wooden feeding trough, clay water bowl, wooden perch inside coop, straw nest box with hay, hand-built wooden fence with wire mesh, potted herbs around base, rural countryside warm morning sunlight, wash basin nearby for grooming, cozy humble starter farm, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, three-quarter overhead view",
    outputDir: "farms",
    filename: "small-coop.glb",
    wave: 1,
    category: "farm",
  },

  // --- Basic Equipment (3) ---
  {
    key: "wooden-spur",
    name: "Wooden Spur",
    prompt: "Highly detailed realistic 3D model of a small carved wooden rooster spur weapon, hand-carved hardwood blade curved like a talon attached to leather ankle strap, rustic handmade appearance with visible wood grain texture, simple but effective sharp point, proportioned to fit fighting rooster leg approximately 5cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background",
    outputDir: "equipment/spurs",
    filename: "wooden-spur.glb",
    wave: 1,
    category: "equipment",
  },
  {
    key: "leather-wrap",
    name: "Leather Wrap",
    prompt: "Highly detailed realistic 3D model of leather leg wrap protector for fighting rooster, strips of tanned brown leather wrapped tightly around rooster shin and ankle area, simple brass buckle fastener, hand-stitched edges with visible thread, worn but sturdy protective covering, covers natural spur area for defense, proportioned to fit fighting rooster leg wrapping around 4cm diameter shin, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background",
    outputDir: "equipment/defense",
    filename: "leather-wrap.glb",
    wave: 1,
    category: "equipment",
  },
  {
    key: "bamboo-helmet",
    name: "Bamboo Helmet",
    prompt: "Highly detailed realistic 3D model of bamboo helmet for fighting rooster, woven bamboo strips forming lightweight protective head cage, open face design allowing beak and eyes full visibility, tied with hemp cord chin strap under beak, natural bamboo color with slight weathering, simple rustic handmade village craftwork appearance, protects crown and comb from strikes, proportioned to fit rooster head approximately 8cm height covering top of skull, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head model, solid neutral background",
    outputDir: "equipment/head",
    filename: "bamboo-helmet.glb",
    wave: 1,
    category: "equipment",
  },

  // --- Basic Props (3) ---
  {
    key: "feed-bowl",
    name: "Feed Bowl",
    prompt: "Highly detailed realistic 3D model of a rustic wooden feeding bowl for roosters, round carved wooden bowl filled with scattered grain seeds and corn kernels, simple handmade appearance with visible chisel marks on exterior, shallow wide design allowing rooster to peck comfortably, some grain spilled around base on ground, warm natural wood color, proportioned approximately 6cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
    outputDir: "props",
    filename: "feed-bowl.glb",
    wave: 1,
    category: "prop",
  },
  {
    key: "wooden-fence",
    name: "Wooden Fence",
    prompt: "Highly detailed realistic 3D model of a rustic wooden fence section, three vertical weathered wooden posts connected by two horizontal rails, rough hewn timber with visible wood grain knots and nail heads, slightly leaning with age showing character, farm boundary and zone divider element, modular design for repeating placement, proportioned approximately 30cm tall relative to 40cm rooster scale at rooster chest height, single section on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background",
    outputDir: "props",
    filename: "wooden-fence.glb",
    wave: 1,
    category: "prop",
  },
  {
    key: "hay-bale",
    name: "Hay Bale",
    prompt: "Highly detailed realistic 3D model of a rectangular straw hay bale, compressed golden yellow straw bound with two rough twine strings, loose straw wisps sticking out from edges and corners, dry farm harvest texture, arena and farm decoration element, proportioned approximately 15cm tall relative to 40cm rooster scale at half rooster height, single bale on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background",
    outputDir: "props",
    filename: "hay-bale.glb",
    wave: 1,
    category: "prop",
  },

  // ==================== WAVE 2 — EXPANSION ====================

  // --- Arenas (2) ---
  {
    key: "stadium",
    name: "Professional Stadium",
    prompt: "Highly detailed realistic 3D model of a professional indoor cockfighting stadium, octagonal elevated fighting ring with red canvas floor and metal corner posts, steel mesh cage surrounding ring, tiered concrete spectator seating three levels high, bright overhead LED spotlights dramatic illumination, large digital scoreboard on back wall, VIP section with leather seats behind glass, red and gold banners hanging from ceiling, modern sports facility architecture, medical station ringside, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, dramatic lighting angle",
    outputDir: "arenas",
    filename: "stadium.glb",
    wave: 2,
    category: "arena",
  },
  {
    key: "colosseum",
    name: "Ancient Colosseum",
    prompt: "Highly detailed realistic 3D model of an ancient Roman colosseum arena for rooster combat, massive circular stone fighting pit with sand floor, towering weathered marble tiered seating with carved relief sculptures of roosters, tall stone columns with Corinthian capitals, burning braziers and flaming torches on iron brackets, grand emperor throne platform with crimson drapes, underground tunnel gate entrances on opposite sides, dramatic sunset sky through open roof, ancient mosaic floor patterns, epic monumental scale, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, cinematic wide angle",
    outputDir: "arenas",
    filename: "colosseum.glb",
    wave: 2,
    category: "arena",
  },

  // --- Farms (2) ---
  {
    key: "medium-farm",
    name: "Medium Farm",
    prompt: "Highly detailed realistic 3D model of a medium professional rooster training farm, wooden barn with stall partitions for individual roosters, covered training yard with sand floor and sparring posts, feeding station with metal troughs and grain storage, grooming washing station with raised platform and brushes, medicine cabinet with bottles and supplies, hay storage with stacked bales, proper wooden fencing with gate, exercise wheel and running track alongside barn, organized professional atmosphere midday sunlight, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, elevated three-quarter view",
    outputDir: "farms",
    filename: "medium-farm.glb",
    wave: 2,
    category: "farm",
  },
  {
    key: "elite-facility",
    name: "Elite Facility",
    prompt: "Highly detailed realistic 3D model of an elite rooster championship training facility, modern barn complex with climate-controlled stall buildings, professional indoor training arena with padded floor, hydrotherapy pool and spa bath for recovery, nutrition lab with supplement shelves, veterinary clinic with examination table, trophy room with glass cases and golden cups, luxury grooming salon with barber chair mirrors and styling tools, breeding lab with incubation chambers, private exercise yards with agility obstacles, gated entrance with stone pillars, premium elite facility dramatic lighting, full environment scene, game-ready 3D asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized geometry, aerial view",
    outputDir: "farms",
    filename: "elite-facility.glb",
    wave: 2,
    category: "farm",
  },

  // --- NPCs (6) ---
  {
    key: "trainer-npc",
    name: "Trainer NPC",
    prompt: "Highly detailed realistic 3D model of an old muscular scarred veteran rooster NPC trainer character, large weathered Aseel breed rooster with battle scars on chest and face, missing feathers on neck showing tough skin, small worn red comb, intense experienced wise eyes, wearing a tiny leather bandolier strap across chest with small whistle hanging, worn leather wrist wraps on both legs, confident commanding authoritative standing pose, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background",
    outputDir: "npcs",
    filename: "trainer.glb",
    wave: 2,
    category: "npc",
  },
  {
    key: "merchant-npc",
    name: "Merchant NPC",
    prompt: "Highly detailed realistic 3D model of a plump friendly merchant rooster NPC character, large round-bodied Cochin breed rooster with abundant golden feathers, cheerful bright eyes and large red comb, wearing a tiny colorful fabric vest with small pockets, miniature wooden abacus hanging from neck on leather cord, standing behind implied counter pose with one wing slightly raised in welcoming gesture, well-fed prosperous appearance with glossy clean plumage, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background",
    outputDir: "npcs",
    filename: "merchant.glb",
    wave: 2,
    category: "npc",
  },
  {
    key: "healer-npc",
    name: "Healer NPC",
    prompt: "Highly detailed realistic 3D model of a wise elderly healer rooster NPC character, thin aged Silkie breed rooster with soft white flowing feathers, calm gentle knowing eyes, long thin grey-white beard-like throat feathers, wearing tiny herb pouch satchel strapped across body, small dried flower garland around neck, serene peaceful meditative standing pose, slightly hunched with age but dignified posture, surrounded by faint aura of wisdom and care, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background",
    outputDir: "npcs",
    filename: "healer.glb",
    wave: 2,
    category: "npc",
  },
  {
    key: "groomer-npc",
    name: "Groomer NPC",
    prompt: "Highly detailed realistic 3D model of a stylish flamboyant barber rooster NPC character, medium elegant Onagadori breed rooster with perfectly groomed long flowing colorful tail feathers, bright confident fashionable eyes, immaculately clean vibrant plumage with styled crest feathers swept back, wearing tiny leather tool belt around waist with miniature scissors and comb visible, small red bandana tied around neck, proud artistic pose showing off perfectly maintained feathers, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background",
    outputDir: "npcs",
    filename: "groomer.glb",
    wave: 2,
    category: "npc",
  },
  {
    key: "quest-giver-npc",
    name: "Quest Giver NPC",
    prompt: "Highly detailed realistic 3D model of a mysterious elder quest giver rooster NPC character, tall dignified old Malay breed rooster with faded dark plumage showing age, deep wise ancient eyes with knowing gaze, long curved beak slightly worn, wearing tiny tattered cloth cloak draped over back and wings, small scroll tube attached to leg with leather strap, weathered traveler appearance with dust on feathers, mysterious enigmatic standing pose slightly leaning forward, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background",
    outputDir: "npcs",
    filename: "quest-giver.glb",
    wave: 2,
    category: "npc",
  },
  {
    key: "referee-npc",
    name: "Referee NPC",
    prompt: "Highly detailed realistic 3D model of a strict authoritative referee rooster NPC character, medium athletic clean Betong breed rooster with neat golden-brown plumage, sharp alert watchful eyes missing nothing, perfectly upright formal posture, wearing tiny black and white striped fabric vest like a sports referee, small silver whistle on cord around neck, one leg slightly raised in commanding stop gesture, clean well-groomed professional appearance, stern serious facial expression, same scale as player rooster 40cm height reference, matching realistic art style consistent with game world, full body front three-quarter view, game-ready character, PBR textures 4K diffuse normal roughness, clean UV unwrap, rigged skeleton, solid background",
    outputDir: "npcs",
    filename: "referee.glb",
    wave: 2,
    category: "npc",
  },

  // --- Wave 2 Equipment (10) ---
  {
    key: "steel-blade",
    name: "Steel Blade",
    prompt: "Highly detailed realistic 3D model of a steel blade rooster spur weapon, polished sharp curved steel blade with leather-wrapped tang and bronze rivets securing to ankle mount strap, professional craftsmanship with visible hammer marks on forged metal, gleaming sharp cutting edge, slightly longer and deadlier than wooden variant, proportioned to fit fighting rooster leg approximately 6cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background",
    outputDir: "equipment/spurs",
    filename: "steel-blade.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "gold-spur",
    name: "Gold Spur",
    prompt: "Highly detailed realistic 3D model of an ornate gold rooster spur weapon, curved golden blade with intricate engraved dragon pattern along spine, red silk wrapping on handle portion, ruby gemstone inlaid at base where blade meets ankle mount, polished gleaming gold surface reflecting light, luxurious and deadly elegant appearance, ornamental leather strap with gold buckle, proportioned to fit fighting rooster leg approximately 6cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background",
    outputDir: "equipment/spurs",
    filename: "gold-spur.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "diamond-talon",
    name: "Diamond Talon",
    prompt: "Highly detailed realistic 3D model of a legendary diamond talon rooster spur weapon, crystalline diamond blade glowing with faint inner blue-white light, faceted transparent gem surface refracting rainbow light, platinum mounting bracket with arcane rune engravings, ethereal magical energy wisps surrounding blade edges, ultimate weapon of unmatched sharpness and beauty, titanium ankle mount with velvet padding, proportioned to fit fighting rooster leg approximately 7cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background",
    outputDir: "equipment/spurs",
    filename: "diamond-talon.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "steel-guard",
    name: "Steel Leg Guard",
    prompt: "Highly detailed realistic 3D model of steel leg armor guard for fighting rooster, segmented polished steel plates riveted together allowing leg movement, chain mail mesh connecting plates at joints, padded leather interior lining visible at edges, professional blacksmith craftsmanship with maker mark stamped on shin plate, covers full lower leg from knee to ankle, proportioned to fit fighting rooster leg wrapping around 4cm diameter shin, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background",
    outputDir: "equipment/defense",
    filename: "steel-guard.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "titanium-armor",
    name: "Titanium Armor",
    prompt: "Highly detailed realistic 3D model of titanium leg armor for fighting rooster, sleek modern matte grey titanium plates with carbon fiber joint connectors, aerodynamic curved design minimizing weight while maximizing protection, subtle blue titanium anodized edges, shock-absorbing gel padding visible at open seams, military-grade advanced protective equipment appearance, covers full lower leg with articulated knee guard, proportioned to fit fighting rooster leg wrapping around 4cm diameter shin, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster leg model, solid neutral background",
    outputDir: "equipment/defense",
    filename: "titanium-armor.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "wing-blade",
    name: "Wing Blade",
    prompt: "Highly detailed realistic 3D model of a wing blade attachment for fighting rooster, small curved steel blade mounted on leather harness that straps to wing joint, blade extends along wing edge adding slashing capability, simple functional design with riveted steel and leather construction, proportioned to fit rooster wing approximately 10cm wingspan attachment, blade length 4cm extending from wing tip area, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background",
    outputDir: "equipment/wings",
    filename: "wing-blade.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "feather-razor",
    name: "Feather Razor",
    prompt: "Highly detailed realistic 3D model of razor-edged feather wing attachment for fighting rooster, multiple thin razor blades disguised as metal feathers woven into wing harness, silver metallic feather-shaped blades with impossibly sharp edges, intricate overlapping scale-like arrangement, silk-lined leather mounting harness for comfort, deadly beautiful combination of art and weapon, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background",
    outputDir: "equipment/wings",
    filename: "feather-razor.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "steel-helmet",
    name: "Steel Helmet",
    prompt: "Highly detailed realistic 3D model of steel helmet for fighting rooster, polished steel half-helm covering crown and back of head, open face visor slot for eyes, riveted construction with nose guard extending down beak bridge, leather chin strap with brass buckle, comb slot on top allowing natural comb to show through, medieval knight-inspired design scaled for rooster, proportioned to fit rooster head approximately 8cm height, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head model, solid neutral background",
    outputDir: "equipment/head",
    filename: "steel-helmet.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "comb-armor",
    name: "Comb Armor",
    prompt: "Highly detailed realistic 3D model of metal comb armor protector for fighting rooster, custom-fitted articulated gold-plated metal guard covering and protecting the rooster red comb on top of head, segmented plates following natural comb ridge shape, decorative scale pattern engraving, extends down to protect wattles with chain mail drape, small ruby accent stone at front peak, padded silk interior to prevent chafing, proportioned to fit rooster comb approximately 6cm length, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head, solid neutral background",
    outputDir: "equipment/head",
    filename: "comb-armor.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "leather-wing-armor",
    name: "Leather Wing Armor",
    prompt: "Highly detailed realistic 3D model of leather wing armor for fighting rooster, reinforced hardened leather panels stitched together covering wing surface for protection, brass studs along edges for reinforcement, adjustable leather straps with buckles for secure wing mounting, flexible enough to allow wing movement while blocking strikes, simple rugged protective gear, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background",
    outputDir: "equipment/wings",
    filename: "leather-wing-armor.glb",
    wave: 2,
    category: "equipment",
  },

  // --- Body Equipment (3) ---
  {
    key: "straw-vest",
    name: "Straw Vest",
    prompt: "Highly detailed realistic 3D model of a woven straw protective vest for fighting rooster, lightweight straw and reed woven chest covering tied with hemp cord at sides, simple rustic handmade body armor covering breast and back, natural golden straw color, allows wing movement through open side gaps, basic protection for beginner fighters, proportioned to fit rooster torso approximately 12cm wide on 40cm rooster, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster body, solid neutral background",
    outputDir: "equipment/body",
    filename: "straw-vest.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "silk-cape",
    name: "Silk Cape",
    prompt: "Highly detailed realistic 3D model of an elegant silk cape for fighting rooster, flowing crimson red silk fabric draped over back and shoulders, gold thread embroidery along edges with rooster motif pattern, secured at neck with ornate jade brooch clasp, fabric billows slightly suggesting movement, luxurious prestigious appearance befitting champion fighter, proportioned to fit rooster torso draping 15cm down back on 40cm rooster, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster body, solid neutral background",
    outputDir: "equipment/body",
    filename: "silk-cape.glb",
    wave: 2,
    category: "equipment",
  },
  {
    key: "iron-armor",
    name: "Iron Armor",
    prompt: "Highly detailed realistic 3D model of iron plate body armor for fighting rooster, segmented dark iron chest plate with riveted construction covering breast and sides, chain mail underlay visible at joints allowing movement, engraved battle crest on chest plate center, leather shoulder straps with brass buckle fasteners, battle-worn surface with honorable dents and scratches, heavy duty elite combat protection, proportioned to fit rooster torso approximately 12cm wide on 40cm rooster, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster body, solid neutral background",
    outputDir: "equipment/body",
    filename: "iron-armor.glb",
    wave: 2,
    category: "equipment",
  },

  // --- Food (6) ---
  {
    key: "grain-sack", name: "Grain Sack", wave: 2, category: "food", outputDir: "food", filename: "grain-sack.glb",
    prompt: "Highly detailed realistic 3D model of a small burlap grain sack for rooster feeding, open-top woven jute sack filled with mixed grain seeds visible at top, golden wheat barley and corn kernels overflowing slightly, tied with rough hemp rope at middle, rustic farm feed bag appearance, proportioned as small item approximately 8cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "premium-feed", name: "Premium Feed", wave: 2, category: "food", outputDir: "food", filename: "premium-feed.glb",
    prompt: "Highly detailed realistic 3D model of a premium ceramic feeding bowl filled with high quality rooster feed, glazed dark blue ceramic bowl with gold rim decoration, filled with colorful nutrient-rich pellets mixed with dried insects and seeds, small steam wisps suggesting freshly prepared meal, polished professional feeding equipment, proportioned approximately 6cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "vitamin-bottle", name: "Vitamin Bottle", wave: 2, category: "food", outputDir: "food", filename: "vitamin-bottle.glb",
    prompt: "Highly detailed realistic 3D model of a small glass vitamin supplement bottle for fighting rooster, amber glass bottle with cork stopper, liquid supplement visible inside with golden color, tiny handwritten parchment label with rooster icon, wax seal on cork, apothecary style medicinal appearance, used by healer NPC for stat boosts, proportioned approximately 5cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "energy-potion", name: "Energy Potion", wave: 2, category: "food", outputDir: "food", filename: "energy-potion.glb",
    prompt: "Highly detailed realistic 3D model of a glowing energy potion bottle for fighting rooster, small round flask with bright green luminous liquid inside, glass bottle with leather strap handle, bubbles rising inside liquid suggesting magical potency, faint green glow emanating from bottle, bronze cap with small rooster emblem stamp, combat preparation consumable item, proportioned approximately 5cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "insect-box", name: "Insect Box", wave: 2, category: "food", outputDir: "food", filename: "insect-box.glb",
    prompt: "Highly detailed realistic 3D model of a wooden insect box protein snack for fighting rooster, small open wooden box with sliding lid revealing dried crickets mealworms and grubs inside, carved rooster logo on box lid, natural protein-rich training food appearance, some insects spilling over edge, rustic handcrafted wooden container, proportioned approximately 5cm wide relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "golden-apple", name: "Golden Apple", wave: 2, category: "food", outputDir: "food", filename: "golden-apple.glb",
    prompt: "Highly detailed realistic 3D model of a legendary golden apple fruit for fighting rooster, single perfect apple made of solid gleaming gold with crystalline sparkle, faint magical golden aura glow surrounding fruit, tiny emerald leaf on golden stem, ultimate rare consumable granting maximum stat boost, mythical precious treasure food item, proportioned approximately 4cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive map for glow, clean UV unwrap, optimized low-poly, solid neutral background",
  },

  // --- Eggs (3) ---
  {
    key: "regular-egg", name: "Regular Egg", wave: 2, category: "egg", outputDir: "eggs", filename: "regular-egg.glb",
    prompt: "Highly detailed realistic 3D model of a regular rooster breeding egg in straw nest, single cream-colored chicken egg resting in small circular straw nest, warm natural eggshell texture with subtle speckles, soft hay bedding underneath, simple common breeding result, warm ambient lighting suggesting incubation warmth, proportioned approximately 5cm tall egg in 8cm nest relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "rare-egg", name: "Rare Egg", wave: 2, category: "egg", outputDir: "eggs", filename: "rare-egg.glb",
    prompt: "Highly detailed realistic 3D model of a rare glowing blue breeding egg in ornate nest, single large egg with deep sapphire blue shell and faint pulsing inner light, subtle vein-like patterns glowing across surface, resting in woven silver wire nest with blue silk padding, rare genetics indicator appearance, cool blue ambient glow emanating from egg, proportioned approximately 6cm tall egg in 9cm nest relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive map for glow, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "legendary-egg", name: "Legendary Egg", wave: 2, category: "egg", outputDir: "eggs", filename: "legendary-egg.glb",
    prompt: "Highly detailed realistic 3D model of a legendary dragon-fire breeding egg in golden nest, single large egg with crimson red shell covered in golden crack patterns like molten lava veins, intense warm orange glow pulsing from cracks, resting in ornate golden nest with ruby gemstones embedded in rim, fire ember particles floating above egg, legendary ultimate breeding result, proportioned approximately 7cm tall egg in 10cm nest relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive map for lava glow, clean UV unwrap, optimized low-poly, solid dark background",
  },

  // ==================== WAVE 3 — DETAIL ====================

  // --- Equipment Wave 3 (7) ---
  {
    key: "battle-mask", name: "Battle Mask", wave: 3, category: "equipment", outputDir: "equipment/head", filename: "battle-mask.glb",
    prompt: "Highly detailed realistic 3D model of ornate battle mask for fighting rooster, full face fearsome mask covering entire head with fierce dragon face design, glowing red eye lenses, articulated beak guard allowing mouth movement, dark burnished bronze metal with gold inlay patterns, intimidating war mask with curved horns on sides, breathing holes along beak guard, padded leather interior harness, transforms rooster into terrifying warrior, proportioned to fit rooster head approximately 8cm height, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster head, solid neutral background",
  },
  {
    key: "wind-cutter", name: "Wind Cutter", wave: 3, category: "equipment", outputDir: "equipment/wings", filename: "wind-cutter.glb",
    prompt: "Highly detailed realistic 3D model of glowing wind cutter legendary wing blade for fighting rooster, ethereal translucent blade made of compressed wind energy with visible air current swirls inside, faint cyan-white glow along razor edges, lightweight impossible sharpness cutting through air itself, platinum and crystal mounting harness with antigravity float effect, legendary ultimate wing weapon, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K with emissive map for glow, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing, solid neutral background",
  },
  {
    key: "steel-wing-shield", name: "Steel Wing Shield", wave: 3, category: "equipment", outputDir: "equipment/wings", filename: "steel-wing-shield.glb",
    prompt: "Highly detailed realistic 3D model of steel wing shield for fighting rooster, articulated polished steel plates forming protective wing cover, hinged segments allowing natural wing folding motion, engraved battle scene decoration on outer surface, padded velvet interior lining, gold trim along edges with small shield boss in center, heavy-duty protection turning wings into shields, proportioned to fit rooster wing approximately 10cm wingspan attachment, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster wing model, solid neutral background",
  },
  {
    key: "neck-bandana", name: "Neck Bandana", wave: 3, category: "equipment", outputDir: "equipment/cosmetic", filename: "neck-bandana.glb",
    prompt: "Highly detailed realistic 3D model of fabric neck bandana accessory for fighting rooster, triangular folded red cotton bandana tied around rooster neck, visible knot at back, slight fabric drape and wrinkle details, classic cowboy-style neck scarf scaled for rooster, adds personality without combat stats, purely cosmetic decorative item, proportioned to fit rooster neck approximately 5cm diameter, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster neck area, solid neutral background",
  },
  {
    key: "champion-medal", name: "Champion Medal", wave: 3, category: "equipment", outputDir: "equipment/cosmetic", filename: "champion-medal.glb",
    prompt: "Highly detailed realistic 3D model of champion medal necklace for fighting rooster, large circular gold medal with embossed rooster head profile and laurel wreath border, hanging from red silk ribbon around neck, polished gleaming gold surface catching light, inscription text on back barely visible, prestigious award appearance showing championship status, medal rests on chest area, proportioned to fit rooster neck hanging approximately 4cm diameter medal, single equipment item on plain surface, matching realistic art style consistent with rooster fighting game world, game-ready item asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, designed for bone attachment to rooster neck area, solid neutral background",
  },
  {
    key: "flame-aura", name: "Flame Aura", wave: 3, category: "equipment", outputDir: "equipment/special", filename: "flame-aura.glb",
    prompt: "Highly detailed realistic 3D model of flame aura special effect equipment for fighting rooster, mystical burning fire energy emanating from rooster body, orange and red flames flickering upward from shoulders wings and tail, ember particles floating in air around the character, magical enchantment visual effect creating intimidating fiery presence, translucent flame geometry with inner glow, legendary ultimate cosmetic power display, designed as particle effect attachment surrounding rooster silhouette, single effect item displayed around rooster silhouette outline, matching realistic art style consistent with rooster fighting game world, game-ready VFX asset, PBR textures with emissive maps for glow effects, clean UV unwrap, optimized low-poly, solid dark background",
  },
  {
    key: "lightning-talons", name: "Lightning Talons", wave: 3, category: "equipment", outputDir: "equipment/special", filename: "lightning-talons.glb",
    prompt: "Highly detailed realistic 3D model of lightning talon special effect equipment for fighting rooster, electric blue-white lightning energy crackling around both feet and spur weapons, arcing electricity bolts jumping between toes and spurs, glowing plasma energy coating on talons, ground beneath feet showing scorch marks from electric discharge, legendary ultimate combat enchantment visual, designed as particle effect attachment on rooster feet area, electrical energy VFX with bright core and outer glow, single effect item displayed around rooster feet outline, matching realistic art style consistent with rooster fighting game world, game-ready VFX asset, PBR textures with emissive maps for lightning glow, clean UV unwrap, optimized low-poly, solid dark background",
  },

  // --- Rewards (3) ---
  {
    key: "u2coin", name: "u2Coin", wave: 3, category: "reward", outputDir: "rewards", filename: "u2coin.glb",
    prompt: "Highly detailed realistic 3D model of a gold game currency coin, single thick gold coin with embossed fighting rooster head profile on front face, laurel wreath border around edge, text U2 engraved on reverse side, polished reflective gold surface with subtle wear marks, beveled rim with fine ridged milling pattern, standard game currency for purchases and betting, proportioned approximately 3cm diameter relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready UI prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "champion-trophy", name: "Champion Trophy", wave: 3, category: "reward", outputDir: "rewards", filename: "champion-trophy.glb",
    prompt: "Highly detailed realistic 3D model of a champion trophy cup for rooster arena winner, ornate golden trophy with two curved handles, wide cup bowl on decorated pedestal base, engraved fighting rooster figure on top as finial, red velvet ribbon draped around one handle, polished gleaming gold with silver nameplate on base, arena championship grand prize appearance, proportioned approximately 12cm tall relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K diffuse normal roughness maps, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "treasure-chest", name: "Treasure Chest", wave: 3, category: "reward", outputDir: "rewards", filename: "treasure-chest.glb",
    prompt: "Highly detailed realistic 3D model of a wooden treasure chest reward box, dark oak wood chest with iron corner brackets and lock plate, lid slightly open revealing golden coins and gemstones glowing inside, iron hinges and clasp with keyhole, worn leather straps around body, treasure spilling over edge with gold coins and small jewels, quest reward and loot container, proportioned approximately 10cm wide relative to 40cm rooster scale, single item on plain surface, matching realistic art style consistent with rooster fighting game, game-ready prop asset, PBR textures 4K with emissive for inner glow, clean UV unwrap, optimized low-poly, solid neutral background",
  },

  // --- World Elements (6) ---
  {
    key: "sakura-tree", name: "Sakura Tree", wave: 3, category: "world", outputDir: "world", filename: "sakura-tree.glb",
    prompt: "Highly detailed realistic 3D model of a Japanese cherry blossom sakura tree, mature tree with curved dark brown trunk and spreading branches, abundant pink cherry blossom flower clusters covering canopy, some petals gently falling, lush green leaves mixed with pink blossoms, natural organic branch structure, serves as world landmark and shade in game zones, proportioned approximately 80cm tall relative to 40cm rooster scale making tree twice rooster height, single item on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "bamboo-cluster", name: "Bamboo Cluster", wave: 3, category: "world", outputDir: "world", filename: "bamboo-cluster.glb",
    prompt: "Highly detailed realistic 3D model of a bamboo cluster group, five to seven tall green bamboo stalks growing together from base, varying heights with natural slight curve, detailed bamboo node segments and thin leaves at top, dense tropical vegetation appearance, game world zone decoration for bamboo forest area, proportioned approximately 100cm tall relative to 40cm rooster scale, single cluster on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "rock-formation", name: "Rock Formation", wave: 3, category: "world", outputDir: "world", filename: "rock-formation.glb",
    prompt: "Highly detailed realistic 3D model of a mossy rock formation, cluster of three large grey stones with green moss patches and small ferns growing in crevices, weathered rough granite texture with natural cracks, organic natural landscape element, game world terrain decoration, proportioned approximately 30cm tall relative to 40cm rooster scale, single formation on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "torii-gate", name: "Torii Gate", wave: 3, category: "world", outputDir: "world", filename: "torii-gate.glb",
    prompt: "Highly detailed realistic 3D model of a traditional Japanese torii gate, classic red-painted wooden gate with two vertical pillars and two horizontal crossbars, curved top beam kasagi extending beyond pillars, black painted base stones, weathered vermillion red paint showing wood grain beneath, sacred entrance marker for temple zone, proportioned approximately 90cm tall relative to 40cm rooster scale allowing rooster to walk beneath, single structure on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "stone-lantern", name: "Stone Lantern", wave: 3, category: "world", outputDir: "world", filename: "stone-lantern.glb",
    prompt: "Highly detailed realistic 3D model of a Japanese stone lantern ishidoro, traditional stacked stone lantern with square fire chamber, carved window openings showing warm orange glow inside, weathered grey granite surface with lichen patches, tiered pagoda-style cap on top, sturdy stone base, garden lighting element for night scenes, proportioned approximately 25cm tall relative to 40cm rooster scale, single item on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K with emissive for inner glow, clean UV unwrap, optimized low-poly, solid neutral background",
  },
  {
    key: "wooden-bridge", name: "Wooden Bridge", wave: 3, category: "world", outputDir: "world", filename: "wooden-bridge.glb",
    prompt: "Highly detailed realistic 3D model of a small wooden garden bridge, arched wooden bridge with plank walking surface and simple railing on both sides, dark stained timber construction with visible joinery, mossy patches on lower supports near water line, zen garden river crossing element connecting game zones, proportioned approximately 60cm long 20cm wide relative to 40cm rooster scale allowing rooster to cross, single structure on plain ground, matching realistic art style consistent with rooster fighting game world, game-ready environment asset, PBR textures 4K diffuse normal roughness, clean UV unwrap, optimized low-poly, solid neutral background",
  },
];

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

interface TaskState {
  key: string;
  taskId: string;
  status: "pending" | "in_progress" | "succeeded" | "failed";
  createdAt: string;
  completedAt?: string;
  modelUrl?: string;
  downloaded: boolean;
  error?: string;
}

interface GenerationState {
  tasks: Record<string, TaskState>;
  lastUpdated: string;
}

function loadState(): GenerationState {
  if (fs.existsSync(STATE_FILE)) {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
  }
  return { tasks: {}, lastUpdated: new Date().toISOString() };
}

function saveState(state: GenerationState): void {
  state.lastUpdated = new Date().toISOString();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

// ============================================================================
// MESHY API CLIENT
// ============================================================================

async function meshyRequest(method: string, endpoint: string, body?: object): Promise<any> {
  const url = `${BASE_URL}${endpoint}`;
  const options: RequestInit = {
    method,
    headers: {
      Authorization: `Bearer ${MESHY_API_KEY}`,
      "Content-Type": "application/json",
    },
  };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(url, options);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Meshy API ${response.status}: ${text}`);
  }
  return response.json();
}

async function createTextTo3D(prompt: string, name: string): Promise<string> {
  const result = await meshyRequest("POST", "/text-to-3d", {
    mode: "preview",
    prompt,
    art_style: "realistic",
    should_remesh: true,
    topology: "triangle",
    target_polycount: 30000,
  });
  console.log(`  -> Task created: ${result.result}`);
  return result.result; // task ID
}

async function getTaskStatus(taskId: string): Promise<any> {
  return meshyRequest("GET", `/text-to-3d/${taskId}`);
}

async function downloadModel(url: string, outputPath: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  const buffer = await response.arrayBuffer();
  fs.writeFileSync(outputPath, Buffer.from(buffer));
  const sizeMB = (buffer.byteLength / 1024 / 1024).toFixed(2);
  console.log(`  -> Downloaded: ${outputPath} (${sizeMB} MB)`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================================
// COMMANDS
// ============================================================================

async function generateWave(waveNum: 1 | 2 | 3): Promise<void> {
  const state = loadState();
  const waveAssets = ASSETS.filter((a) => a.wave === waveNum);
  const pending = waveAssets.filter((a) => !state.tasks[a.key] || state.tasks[a.key].status === "failed");

  console.log(`\n=== WAVE ${waveNum} ===`);
  console.log(`Total assets: ${waveAssets.length}`);
  console.log(`Already submitted: ${waveAssets.length - pending.length}`);
  console.log(`To generate: ${pending.length}\n`);

  for (const asset of pending) {
    try {
      console.log(`[${asset.key}] Creating: ${asset.name}...`);
      const taskId = await createTextTo3D(asset.prompt, asset.name);
      state.tasks[asset.key] = {
        key: asset.key,
        taskId,
        status: "in_progress",
        createdAt: new Date().toISOString(),
        downloaded: false,
      };
      saveState(state);
      await sleep(DELAY_BETWEEN_REQUESTS_MS);
    } catch (error: any) {
      console.error(`[${asset.key}] FAILED: ${error.message}`);
      state.tasks[asset.key] = {
        key: asset.key,
        taskId: "",
        status: "failed",
        createdAt: new Date().toISOString(),
        downloaded: false,
        error: error.message,
      };
      saveState(state);
    }
  }

  console.log(`\nWave ${waveNum} submission complete. Run --status to check progress.`);
}

async function generateSingle(key: string): Promise<void> {
  const asset = ASSETS.find((a) => a.key === key);
  if (!asset) {
    console.error(`Asset not found: ${key}`);
    console.log("Available keys:", ASSETS.map((a) => a.key).join(", "));
    process.exit(1);
  }

  const state = loadState();
  console.log(`Generating: ${asset.name}...`);
  try {
    const taskId = await createTextTo3D(asset.prompt, asset.name);
    state.tasks[asset.key] = {
      key: asset.key,
      taskId,
      status: "in_progress",
      createdAt: new Date().toISOString(),
      downloaded: false,
    };
    saveState(state);
    console.log(`Task submitted. Run --status to check progress.`);
  } catch (error: any) {
    console.error(`FAILED: ${error.message}`);
  }
}

async function checkStatus(): Promise<void> {
  const state = loadState();
  const inProgress = Object.values(state.tasks).filter((t) => t.status === "in_progress");

  if (inProgress.length === 0) {
    console.log("No tasks in progress.");
    printSummary(state);
    return;
  }

  console.log(`Checking ${inProgress.length} in-progress tasks...\n`);

  for (const task of inProgress) {
    try {
      const result = await getTaskStatus(task.taskId);
      const newStatus = result.status.toLowerCase();

      if (newStatus === "succeeded") {
        task.status = "succeeded";
        task.completedAt = new Date().toISOString();
        task.modelUrl = result.model_urls?.glb || result.model_urls?.obj;
        console.log(`  ✓ ${task.key}: SUCCEEDED`);
      } else if (newStatus === "failed") {
        task.status = "failed";
        task.error = result.message || "Unknown error";
        console.log(`  ✗ ${task.key}: FAILED — ${task.error}`);
      } else {
        console.log(`  ◷ ${task.key}: ${newStatus} (${result.progress || 0}%)`);
      }

      await sleep(500);
    } catch (error: any) {
      console.error(`  ? ${task.key}: Error checking — ${error.message}`);
    }
  }

  saveState(state);
  printSummary(state);
}

async function downloadCompleted(): Promise<void> {
  const state = loadState();
  const toDownload = Object.values(state.tasks).filter(
    (t) => t.status === "succeeded" && !t.downloaded && t.modelUrl
  );

  if (toDownload.length === 0) {
    console.log("No models to download.");
    return;
  }

  console.log(`Downloading ${toDownload.length} completed models...\n`);

  for (const task of toDownload) {
    const asset = ASSETS.find((a) => a.key === task.key);
    if (!asset) continue;

    const outputPath = path.join(MODELS_DIR, asset.outputDir, asset.filename);
    try {
      console.log(`[${task.key}] Downloading...`);
      await downloadModel(task.modelUrl!, outputPath);
      task.downloaded = true;
      saveState(state);
    } catch (error: any) {
      console.error(`[${task.key}] Download failed: ${error.message}`);
    }
  }

  printSummary(state);
}

function printSummary(state: GenerationState): void {
  const all = Object.values(state.tasks);
  const succeeded = all.filter((t) => t.status === "succeeded").length;
  const failed = all.filter((t) => t.status === "failed").length;
  const inProgress = all.filter((t) => t.status === "in_progress").length;
  const downloaded = all.filter((t) => t.downloaded).length;

  console.log(`\n--- Summary ---`);
  console.log(`Total tasks: ${all.length} / ${ASSETS.length}`);
  console.log(`Succeeded:   ${succeeded}`);
  console.log(`In progress: ${inProgress}`);
  console.log(`Failed:      ${failed}`);
  console.log(`Downloaded:  ${downloaded}`);
}

// ============================================================================
// CLI
// ============================================================================

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes("--status")) {
    await checkStatus();
  } else if (args.includes("--download")) {
    await downloadCompleted();
  } else if (args.includes("--single")) {
    const key = args[args.indexOf("--single") + 1];
    if (!key) {
      console.error("Usage: --single <asset-key>");
      process.exit(1);
    }
    await generateSingle(key);
  } else {
    const waveIdx = args.indexOf("--wave");
    const waveNum = waveIdx >= 0 ? parseInt(args[waveIdx + 1]) : 1;
    if (![1, 2, 3].includes(waveNum)) {
      console.error("Wave must be 1, 2, or 3");
      process.exit(1);
    }
    await generateWave(waveNum as 1 | 2 | 3);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
