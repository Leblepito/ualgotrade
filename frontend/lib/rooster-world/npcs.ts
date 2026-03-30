// ============================================================
// NPC Registry — Full NPC data with dialog trees, schedules,
// shop inventories, and relation level progression
// ============================================================

export interface DialogChoice {
  text: string;
  nextNodeId: string | null;
  action?: "shop" | "train" | "heal" | "arena" | "close";
}

export interface DialogNode {
  id: string;
  speaker: string;
  text: string;
  choices: DialogChoice[];
}

export interface ShopItem {
  itemId: string;
  stock: number; // -1 for unlimited
}

export interface NPCScheduleEntry {
  hour: number;
  action: string;
  position: [number, number, number];
}

export interface RelationLevel {
  level: number;
  name: string;
  discount: number;
  unlocks: string[];
}

export interface NPCDef {
  id: string;
  name: string;
  title: string;
  zone: string;
  position: [number, number, number];
  rotation: number;
  personality: string;
  greeting: string;
  bodyColor: string;
  accentColor: string;
  accessory: string;
  shopType: "training" | "accessory" | "spur" | "healing" | "food" | "skill" | "arena" | null;
  inventory: ShopItem[];
  dialogTree: DialogNode[];
  schedule: NPCScheduleEntry[];
  relationLevels: RelationLevel[];
}

export const NPCS: NPCDef[] = [
  {
    id: "sensei_tanaka",
    name: "Sensei Tanaka",
    title: "Master of the Sakura Dojo",
    zone: "niwatori_village",
    position: [2, 0, 8],
    rotation: 3.14,
    personality:
      "Calm, wise, speaks in short proverbs. Expects patience and discipline from students.",
    greeting:
      "Ahh... a new spirit arrives beneath the cherry blossoms. The sakura falls for all — but only the worthy rise.",
    bodyColor: "#2F4F4F",
    accentColor: "#FFB7C5",
    accessory: "bamboo_staff",
    shopType: "training",
    inventory: [
      { itemId: "training_dummy", stock: -1 },
      { itemId: "basic_footwork_scroll", stock: -1 },
      { itemId: "strength_drill", stock: 5 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Sensei Tanaka",
        text: "Welcome, young one. The dojo is open to those who seek mastery. What brings you to my village?",
        choices: [
          { text: "I want to train my rooster.", nextNodeId: "training", action: "train" },
          { text: "Do you sell supplies?", nextNodeId: "shop", action: "shop" },
          { text: "Tell me about this village.", nextNodeId: "lore" },
          { text: "Farewell, Sensei.", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "training",
        speaker: "Sensei Tanaka",
        text: "Discipline is the first weapon. Strength follows. I can train your rooster in the ancient forms — but it requires patience and coin.",
        choices: [
          { text: "Begin training.", nextNodeId: null, action: "train" },
          { text: "Not today.", nextNodeId: "root" },
        ],
      },
      {
        id: "shop",
        speaker: "Sensei Tanaka",
        text: "I keep only what a true warrior needs. No trinkets. No shortcuts. Browse and choose wisely.",
        choices: [
          { text: "Browse wares.", nextNodeId: null, action: "shop" },
          { text: "Back.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore",
        speaker: "Sensei Tanaka",
        text: "Niwatori Village was built by the first roosters who chose peace over conquest. The sakura trees remember every duel fought beneath them. Some say their petals hold the souls of champions past.",
        choices: [{ text: "Remarkable. Thank you.", nextNodeId: "root" }],
      },
    ],
    schedule: [
      { hour: 6, action: "morning_meditation", position: [0, 0, 10] },
      { hour: 9, action: "teaching", position: [2, 0, 8] },
      { hour: 12, action: "lunch_break", position: [-2, 0, 6] },
      { hour: 15, action: "teaching", position: [2, 0, 8] },
      { hour: 19, action: "evening_walk", position: [5, 0, 5] },
      { hour: 21, action: "retire", position: [8, 0, 4] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Friendly", discount: 5, unlocks: ["basic_footwork_scroll"] },
      { level: 2, name: "Trusted", discount: 15, unlocks: ["secret_technique_scroll", "tanaka_badge"] },
    ],
  },
  {
    id: "madame_mei",
    name: "Madame Mei",
    title: "Keeper of the Dragon Market",
    zone: "dragon_market",
    position: [-35, 0, 20],
    rotation: 0,
    personality:
      "Sharp-tongued merchant with a hidden generous streak. Drives hard bargains but respects those who don't flinch.",
    greeting:
      "Aiyah! You look like you need something — or maybe everything! Come, come, Madame Mei has the finest goods in all the Dragon Market.",
    bodyColor: "#C0392B",
    accentColor: "#FFD700",
    accessory: "silk_fan",
    shopType: "accessory",
    inventory: [
      { itemId: "red_silk_wrap", stock: -1 },
      { itemId: "jade_pendant", stock: 3 },
      { itemId: "festival_hat", stock: -1 },
      { itemId: "market_food_bundle", stock: 10 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Madame Mei",
        text: "You have good eyes, I can tell! Only smart ones find my stall. What are you looking for today, eh?",
        choices: [
          { text: "I'd like to see your accessories.", nextNodeId: "shop", action: "shop" },
          { text: "What can you tell me about this market?", nextNodeId: "lore" },
          { text: "Do you know any gossip?", nextNodeId: "gossip" },
          { text: "Maybe another time.", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "shop",
        speaker: "Madame Mei",
        text: "Ah, a rooster with taste! My accessories are not cheap — quality never is. But you will not find better anywhere in this world.",
        choices: [
          { text: "Let me browse.", nextNodeId: null, action: "shop" },
          { text: "Actually, never mind.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore",
        speaker: "Madame Mei",
        text: "This market has been burning bright for three hundred years! My grandmother's grandmother sold spurs here. The red lanterns? We light them to keep the hungry ghosts away from the coin bags. Hah!",
        choices: [{ text: "Interesting. Thanks.", nextNodeId: "root" }],
      },
      {
        id: "gossip",
        speaker: "Madame Mei",
        text: "Hmm... I hear Master Kang at the forge has been working on something special. Very secret. And that shadow temple to the east? Someone — or something — has been moving inside. I don't go near there after dark.",
        choices: [{ text: "I'll be careful.", nextNodeId: "root" }],
      },
    ],
    schedule: [
      { hour: 7, action: "setup_stall", position: [-37, 0, 18] },
      { hour: 8, action: "selling", position: [-35, 0, 20] },
      { hour: 13, action: "counting_coins", position: [-33, 0, 19] },
      { hour: 15, action: "selling", position: [-35, 0, 20] },
      { hour: 20, action: "pack_up", position: [-37, 0, 18] },
      { hour: 22, action: "retire", position: [-40, 0, 15] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Friendly", discount: 5, unlocks: ["market_food_bundle"] },
      { level: 2, name: "Trusted", discount: 15, unlocks: ["jade_pendant_rare", "mei_fan_replica"] },
    ],
  },
  {
    id: "master_kang",
    name: "Master Kang",
    title: "Iron-Hand Smith of the Bamboo Forge",
    zone: "bamboo_forge",
    position: [30, 0, 24],
    rotation: 1.57,
    personality:
      "Gruff, few words, lets his craft speak. Deeply proud of his work. Respects those who appreciate quality steel.",
    greeting:
      "Don't touch the anvil. You want spurs? Show me your rooster first. I don't waste iron on weaklings.",
    bodyColor: "#4A4A2A",
    accentColor: "#FF8800",
    accessory: "leather_apron",
    shopType: "spur",
    inventory: [
      { itemId: "iron_spur_basic", stock: -1 },
      { itemId: "tempered_steel_spur", stock: 5 },
      { itemId: "bamboo_reinforced_spur", stock: 3 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Master Kang",
        text: "Forge is hot. I'm busy. Say what you need.",
        choices: [
          { text: "I need spurs crafted.", nextNodeId: "shop", action: "shop" },
          { text: "Can you teach me about spur-craft?", nextNodeId: "lore" },
          { text: "I heard you're working on something secret.", nextNodeId: "secret" },
          { text: "I'll come back later.", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "shop",
        speaker: "Master Kang",
        text: "Good. Finally someone with purpose. My spurs don't break. My prices are fair. Cheap spurs cost you more in the arena.",
        choices: [
          { text: "Show me what you have.", nextNodeId: null, action: "shop" },
          { text: "Actually I'm not ready.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore",
        speaker: "Master Kang",
        text: "Spur-craft is not decoration. Each spur must match the rooster's weight, stride, fighting style. I forge them to a rooster's soul, not just its feet. Three days minimum for a proper fit.",
        choices: [{ text: "I understand now. Thank you.", nextNodeId: "root" }],
      },
      {
        id: "secret",
        speaker: "Master Kang",
        text: "...Hmph. Dragon's Fang. Ancient spur design from the first era. Found an old scroll in the temple ruins. Almost finished. Not for sale — for the one who earns it.",
        choices: [
          { text: "How does one earn it?", nextNodeId: "secret_earn" },
          { text: "I'll leave you to it.", nextNodeId: "root" },
        ],
      },
      {
        id: "secret_earn",
        speaker: "Master Kang",
        text: "Win the Phoenix Arena three times. Bring me a dragon scale from the Peak. Then we talk.",
        choices: [{ text: "Challenge accepted.", nextNodeId: null, action: "close" }],
      },
    ],
    schedule: [
      { hour: 5, action: "light_forge", position: [30, 0, 22] },
      { hour: 6, action: "forging", position: [32, 0, 23] },
      { hour: 10, action: "selling", position: [30, 0, 24] },
      { hour: 14, action: "forging", position: [32, 0, 23] },
      { hour: 18, action: "cooling_down", position: [34, 0, 22] },
      { hour: 20, action: "retire", position: [28, 0, 20] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Friendly", discount: 5, unlocks: ["tempered_steel_spur"] },
      { level: 2, name: "Trusted", discount: 15, unlocks: ["dragons_fang_spur", "kang_apprentice_hammer"] },
    ],
  },
  {
    id: "nurse_hana",
    name: "Nurse Hana",
    title: "Healer of the Lotus Springs",
    zone: "lotus_springs",
    position: [0, 0, 45],
    rotation: 3.14,
    personality:
      "Warm, nurturing, quietly wise. Speaks softly and never rushes anyone. Believes rest is as important as fighting.",
    greeting:
      "Oh my, you look tired. Please, sit by the spring. The water heals more than wounds — it heals the spirit too.",
    bodyColor: "#FFB7C5",
    accentColor: "#88CCFF",
    accessory: "lotus_hair_pin",
    shopType: "healing",
    inventory: [
      { itemId: "lotus_potion_small", stock: -1 },
      { itemId: "lotus_potion_large", stock: 10 },
      { itemId: "spring_tonic", stock: -1 },
      { itemId: "calming_incense", stock: -1 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Nurse Hana",
        text: "Welcome to Lotus Springs. Your rooster can rest and recover here. Would you like healing, or perhaps something from my remedies?",
        choices: [
          { text: "Please heal my rooster.", nextNodeId: null, action: "heal" },
          { text: "I'd like to buy remedies.", nextNodeId: "shop", action: "shop" },
          { text: "Tell me about the springs.", nextNodeId: "lore" },
          { text: "We're fine, thank you.", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "shop",
        speaker: "Nurse Hana",
        text: "I prepare every remedy by hand using plants from the spring's edge. They are gentle but effective. Please take only what you need.",
        choices: [
          { text: "Show me your remedies.", nextNodeId: null, action: "shop" },
          { text: "Thank you, not now.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore",
        speaker: "Nurse Hana",
        text: "The springs are ancient — older than any village or temple in this world. They say a celestial dragon rested here after a great battle, and her warmth turned the water sacred. The lotus flowers only bloom at midnight, if you are patient enough to watch.",
        choices: [{ text: "That is beautiful. Thank you.", nextNodeId: "root" }],
      },
    ],
    schedule: [
      { hour: 6, action: "gather_herbs", position: [-3, 0, 42] },
      { hour: 8, action: "prepare_remedies", position: [2, 0, 44] },
      { hour: 10, action: "healing", position: [0, 0, 45] },
      { hour: 14, action: "meditation", position: [0, 0, 48] },
      { hour: 16, action: "healing", position: [0, 0, 45] },
      { hour: 20, action: "evening_prayer", position: [-2, 0, 46] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Friendly", discount: 5, unlocks: ["spring_tonic"] },
      { level: 2, name: "Trusted", discount: 15, unlocks: ["celestial_lotus_potion", "hana_letter_of_blessing"] },
    ],
  },
  {
    id: "farmer_park",
    name: "Farmer Park",
    title: "Elder of Rice Valley",
    zone: "rice_valley",
    position: [-26, 0, -20],
    rotation: 0.5,
    personality:
      "Cheerful country elder who has seen everything. Full of practical wisdom. Loves to feed people.",
    greeting:
      "Yah! Visitor! Come in, come in! You look hungry. Sit and eat first, talk second — that is the way of Rice Valley.",
    bodyColor: "#8B6914",
    accentColor: "#88FF88",
    accessory: "straw_hat",
    shopType: "food",
    inventory: [
      { itemId: "rice_cake", stock: -1 },
      { itemId: "sesame_grain_mix", stock: -1 },
      { itemId: "valley_feast_box", stock: 5 },
      { itemId: "stamina_seed_pouch", stock: 10 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Farmer Park",
        text: "My rice is the best in the whole world! You think I'm joking? Ask anyone. Your rooster needs good food to grow strong — I have plenty. What'll it be?",
        choices: [
          { text: "I'd like to buy food.", nextNodeId: "shop", action: "shop" },
          { text: "What's so special about this valley?", nextNodeId: "lore" },
          { text: "Any trouble around here lately?", nextNodeId: "trouble" },
          { text: "Just passing through.", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "shop",
        speaker: "Farmer Park",
        text: "Haha, good choice! My grain is harvested this morning — still warm! Feed your rooster well and it will fight twice as strong.",
        choices: [
          { text: "Let me see everything.", nextNodeId: null, action: "shop" },
          { text: "Maybe later.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore",
        speaker: "Farmer Park",
        text: "This valley has been farmed for a thousand years. The river gives us life. Every grain of rice here is touched by the water from Dragon Peak — the mountain's blessing flows down to us. We are simple people, but we are never hungry.",
        choices: [{ text: "What a wonderful place.", nextNodeId: "root" }],
      },
      {
        id: "trouble",
        speaker: "Farmer Park",
        text: "Mmm... there have been strange noises from the Shadow Temple lately. Two of my rice workers refuse to go to the eastern fields anymore. And my old scarecrow near the bridge disappeared overnight. Something is awake over there, I think.",
        choices: [
          { text: "I'll investigate.", nextNodeId: null, action: "close" },
          { text: "Stay safe, Farmer Park.", nextNodeId: "root" },
        ],
      },
    ],
    schedule: [
      { hour: 5, action: "morning_farm", position: [-34, -0.3, -22] },
      { hour: 9, action: "selling", position: [-26, 0, -20] },
      { hour: 12, action: "rest_shade", position: [-28, 0, -18] },
      { hour: 14, action: "selling", position: [-26, 0, -20] },
      { hour: 17, action: "harvest", position: [-34, -0.3, -22] },
      { hour: 20, action: "retire", position: [-26, 0, -20] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Friendly", discount: 5, unlocks: ["sesame_grain_mix"] },
      { level: 2, name: "Trusted", discount: 15, unlocks: ["valley_feast_box", "park_family_recipe_scroll"] },
    ],
  },
  {
    id: "sage_ryuu",
    name: "Sage Ryuu",
    title: "Warden of the Shadow Temple",
    zone: "shadow_temple",
    position: [35, 0, -27],
    rotation: 3.14,
    personality:
      "Ancient and unsettling. Speaks in riddles. Tests visitors before offering wisdom. Not evil — but not safe either.",
    greeting:
      "You walk into shadow willingly... curious. Most flee. Tell me — what do you seek here, in the place where the light forgot to come?",
    bodyColor: "#2D1B4E",
    accentColor: "#CC44FF",
    accessory: "skull_staff",
    shopType: "skill",
    inventory: [
      { itemId: "shadow_technique_scroll", stock: 3 },
      { itemId: "dark_focus_crystal", stock: 5 },
      { itemId: "counter_curse_scroll", stock: 2 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Sage Ryuu",
        text: "Few reach this place. Fewer still are worthy. I can teach you the shadow arts — techniques your enemy will not see coming. But knowledge has a price beyond coin.",
        choices: [
          { text: "I want to learn the shadow techniques.", nextNodeId: "training", action: "train" },
          { text: "What do you sell?", nextNodeId: "shop", action: "shop" },
          { text: "What is this temple?", nextNodeId: "lore" },
          { text: "I think I'll leave.", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "training",
        speaker: "Sage Ryuu",
        text: "First a question. A rooster who wins by breaking its opponent's spirit — is it stronger, or weaker, than one who wins by breaking their body? Your answer decides what I teach you.",
        choices: [
          { text: "Stronger — the mind is the true battlefield.", nextNodeId: null, action: "train" },
          { text: "Weaker — only physical power is real.", nextNodeId: "training_reject" },
        ],
      },
      {
        id: "training_reject",
        speaker: "Sage Ryuu",
        text: "Then you are not ready. Return when your thinking has... evolved.",
        choices: [{ text: "I understand. I will return.", nextNodeId: null, action: "close" }],
      },
      {
        id: "shop",
        speaker: "Sage Ryuu",
        text: "These are not toys. These scrolls and crystals carry genuine power. Misuse them and they turn on the holder. You have been warned.",
        choices: [
          { text: "I understand the risk.", nextNodeId: null, action: "shop" },
          { text: "Perhaps not today.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore",
        speaker: "Sage Ryuu",
        text: "This temple was built to contain something. The dragon who once terrorized these lands was not slain — it was trapped here, bound by ancient seals. I am its warden. The purple light you see? Those are the seals, still holding. Still... just holding.",
        choices: [{ text: "What happens if the seals break?", nextNodeId: "lore_break" }],
      },
      {
        id: "lore_break",
        speaker: "Sage Ryuu",
        text: "Then we find out if roosters can fight dragons. Good night.",
        choices: [{ text: "...Good night.", nextNodeId: null, action: "close" }],
      },
    ],
    schedule: [
      { hour: 0, action: "seal_maintenance", position: [35, 0, -33] },
      { hour: 8, action: "meditation", position: [35, 0, -30] },
      { hour: 12, action: "teaching", position: [35, 0, -27] },
      { hour: 18, action: "seal_maintenance", position: [35, 0, -33] },
      { hour: 22, action: "vigil", position: [35, 0, -30] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Friendly", discount: 5, unlocks: ["shadow_technique_scroll"] },
      { level: 2, name: "Trusted", discount: 15, unlocks: ["ryuu_seal_technique", "dragon_warden_insignia"] },
    ],
  },
  {
    id: "arena_suriya",
    name: "Suriya",
    title: "Champion of the Phoenix Arena",
    zone: "phoenix_arena",
    position: [0, 0, -36],
    rotation: 3.14,
    personality:
      "Loud, enthusiastic, deeply competitive. Loves spectacle and drama. Respects strength and sportsmanship equally.",
    greeting:
      "YAAAH! A challenger enters the Phoenix Arena! The crowd goes wild! Let me look at you — yes, yes, I see fire in your eyes. GOOD. We need fire here.",
    bodyColor: "#C8A050",
    accentColor: "#FFAA00",
    accessory: "champion_belt",
    shopType: "arena",
    inventory: [
      { itemId: "arena_entry_token", stock: -1 },
      { itemId: "champion_banner", stock: 10 },
      { itemId: "victory_potion", stock: -1 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Suriya",
        text: "Welcome to the PHOENIX ARENA — where legends are forged and cowards go home crying! What brings you to my beautiful colosseum today?",
        choices: [
          { text: "I want to enter a match.", nextNodeId: null, action: "arena" },
          { text: "What can I buy here?", nextNodeId: "shop", action: "shop" },
          { text: "Tell me about the arena.", nextNodeId: "lore" },
          { text: "Just browsing, thanks.", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "shop",
        speaker: "Suriya",
        text: "Arena merchandise! Buy a banner and fly your colors! Or grab a victory potion — not that I'm saying you'll need it. But... maybe bring two.",
        choices: [
          { text: "Let me see.", nextNodeId: null, action: "shop" },
          { text: "Never mind.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore",
        speaker: "Suriya",
        text: "The Phoenix Arena has stood for five hundred years. Every champion's name is carved into the stone — look at that wall. I hold the record: thirty-two consecutive wins. Nobody has come close. NOBODY. Yet.",
        choices: [
          { text: "Challenge accepted.", nextNodeId: "lore_challenge" },
          { text: "Impressive record.", nextNodeId: "root" },
        ],
      },
      {
        id: "lore_challenge",
        speaker: "Suriya",
        text: "Hahahaha! I like you already! Come back when your rooster reaches rank S. Then we talk about the REAL arena. The underground one.",
        choices: [{ text: "There's an underground arena?", nextNodeId: null, action: "close" }],
      },
    ],
    schedule: [
      { hour: 8, action: "arena_prep", position: [0, 0, -50] },
      { hour: 10, action: "matches", position: [0, 0, -40] },
      { hour: 13, action: "champion_training", position: [4, 0, -38] },
      { hour: 16, action: "matches", position: [0, 0, -40] },
      { hour: 20, action: "evening_announcement", position: [0, 0, -36] },
      { hour: 22, action: "retire", position: [6, 0, -45] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Friendly", discount: 5, unlocks: ["champion_banner"] },
      { level: 2, name: "Trusted", discount: 15, unlocks: ["suriya_champion_belt_replica", "underground_arena_pass"] },
    ],
  },
  // -------------------------------------------------------
  // NPC 8: Shadow Monk — Shadow Temple dark trainer
  // -------------------------------------------------------
  {
    id: "shadow_monk",
    name: "Shadow Monk",
    title: "Keeper of Forbidden Techniques",
    zone: "shadow_temple",
    position: [0, 0, -30],
    rotation: 0,
    personality: "Cryptic, dangerous, speaks in riddles. Knows forbidden techniques. Tests warriors who dare enter the darkness.",
    greeting: "So... you've come to the dark place. Few enter. Fewer leave... unchanged.",
    bodyColor: "#1a1a1a",
    accentColor: "#330033",
    accessory: "shadow_hood",
    shopType: "training",
    inventory: [
      { itemId: "shadow_cloak", stock: 1 },
      { itemId: "venom_spur", stock: 3 },
      { itemId: "dark_feather", stock: 5 },
    ],
    dialogTree: [
      {
        id: "root",
        speaker: "Shadow Monk",
        text: "The shadows speak of you... a wanderer seeking power. Are you willing to pay the price?",
        choices: [
          { text: "Teach me the dark arts", nextNodeId: "train", action: "train" },
          { text: "What do you sell?", nextNodeId: "shop", action: "shop" },
          { text: "Tell me about this place", nextNodeId: "lore" },
          { text: "I should go...", nextNodeId: null, action: "close" },
        ],
      },
      {
        id: "train",
        speaker: "Shadow Monk",
        text: "Darkness is not evil — it is the unknown. In trading, the unknown is where profit hides. Embrace risk, but measure it. HIGH REWARD = HIGH RISK.",
        choices: [{ text: "I understand", nextNodeId: null, action: "close" }],
      },
      {
        id: "shop",
        speaker: "Shadow Monk",
        text: "These items are... not for the faint of heart. Each one carries a blessing AND a curse. Choose wisely.",
        choices: [{ text: "Show me", nextNodeId: null, action: "shop" }],
      },
      {
        id: "lore",
        speaker: "Shadow Monk",
        text: "This temple was once the seat of the Dragon Emperor's Shadow Guard. When the empire fell, its secrets remained. The walls remember...",
        choices: [{ text: "Fascinating...", nextNodeId: null, action: "close" }],
      },
    ],
    schedule: [
      { hour: 0, action: "meditating", position: [0, 0, -30] },
      { hour: 6, action: "shadow_training", position: [-5, 0, -35] },
      { hour: 12, action: "resting", position: [3, 0, -32] },
      { hour: 18, action: "guarding_entrance", position: [0, 0, -25] },
      { hour: 22, action: "ritual", position: [-2, 0, -38] },
    ],
    relationLevels: [
      { level: 0, name: "Stranger", discount: 0, unlocks: [] },
      { level: 1, name: "Initiate", discount: 10, unlocks: ["shadow_training_scroll"] },
      { level: 2, name: "Shadow Disciple", discount: 25, unlocks: ["forbidden_technique_manual", "shadow_monk_armor"] },
    ],
  },
];

// -------------------------------------------------------
// Lookup helpers — backwards compatible with existing callers
// -------------------------------------------------------

export function getNPCById(id: string): NPCDef | undefined {
  return NPCS.find((n) => n.id === id);
}

export function getNPCsByZone(zone: string): NPCDef[] {
  return NPCS.filter((n) => n.zone === zone);
}

export function getAllNPCs(): NPCDef[] {
  return NPCS;
}
