import { useState, useEffect, useRef } from "react";
import { NexusMediaPicker } from "../components/NexusMediaPicker";
import { EXTRA_CATEGORIES, EXTRA_LABELS, OUTFIT_PHRASES } from "../content/dressingRoomExtras";
import { SendToLibrary } from "../components/SendToLibrary";
import { ReferenceControls, ReferencesUsed, REFERENCE_CATEGORIES } from "../components/ReferenceControls";
import { StyleMe, SelfieCamera } from "../components/StyleMe";
import { DeviantArtPostForm } from "../components/DeviantArtPostForm";
import { useDressingRoomSeo, DressingRoomIntro, DressingRoomGuide } from "../components/DressingRoomSeo";
import { useNavigate, useParams } from "react-router-dom";
import { TSV_CHARACTERS } from "../content/tsvContent.js";

const YOU_TILE = {
  id: "you", name: "YOU!", subtitle: "Upload a photo of yourself and try on any look",
  accent: "#FF3DF2", glow: "#00E5FF", portrait: null, requiresUpload: true, isYou: true,
  uploadTitle: "UPLOAD A PHOTO OF YOURSELF", uploadButton: "📸 Upload Your Photo", uploadEmpty: "Upload Your Photo",
  uploadEmptyHint: "You will appear here after upload",
  uploadHint: "📸 Upload a clear photo of yourself (face and outfit visible works best). It is used only in this session and is never saved on our servers.",
};
// The Dressing Room shows a YOU! tile in place of the second Victoria Black tile
const DR_CHARACTERS = TSV_CHARACTERS.flatMap(c => (c.id === "victoria_black_goddess" ? [YOU_TILE] : [c]));
const DR_LOOKUP = [...DR_CHARACTERS, ...TSV_CHARACTERS.filter(c => c.id === "victoria_black_goddess")];
import { addLike, getLikes, getCharacterRank } from "../utils/engagement.js";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";

async function apiError(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (typeof data.detail === "string") return data.detail;
  if (response.status === 405) return `${fallback}: the server rejected this request method (405). Check the Terminal backend URL.`;
  return `${fallback} (HTTP ${response.status})`;
}

function getDaSession() {
  let sid = localStorage.getItem("tsv_da_session");
  if (!sid) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    sid = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("tsv_da_session", sid);
  }
  return sid;
}
const DA_HEADERS = { "X-DA-Session": getDaSession() };

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onloadend = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

const FALLBACK_CATEGORIES = {
  tops: [
    "Crop Top", "T-Shirt", "Tank Top", "Blouse", "Jacket", "Hoodie", "Sweater", "Button-Up",
    "Halter Top", "Tube Top", "Off-Shoulder", "Turtleneck", "V-Neck", "Cardigan", "Blazer", "Vest",
    "Camisole", "Bodysuit", "Corset", "Kimono", "Wrap Top", "Peasant Top", "Peplum Top", "Bell Sleeve",
    "Cold Shoulder", "Polo Shirt", "Henley", "Sports Bra", "Leather Jacket", "Denim Jacket", "Bomber Jacket",
    "Trench Coat", "Peacoat", "Windbreaker", "Puffer Jacket", "Flannel", "Mesh Top", "Lace Top",
    "Crop Hoodie", "Longline T-Shirt", "Asymmetric Top", "Sequin Top", "Silk Blouse", "Cashmere Sweater",
    // Sexy Tops
    "Sheer Mesh Top", "Fishnet Top", "Latex Top", "PVC Bodysuit", "Leather Bustier", "Strappy Bra Top", 
    "Chain Mail Top", "Deep V Crop", "Side Boob Top", "Underboob Crop", "Body Harness", "Cupless Corset", 
    "Wet Look Top", "Snakeskin Top", "Feather Top", "Jeweled Bra Top", "Crystal Chainmail", "Barely There Halter", 
    "String Bikini Top", "Micro Crop", "Navel Tie Top", "Open Back Bodysuit", "Caged Bralette", "Shredded Top", 
    "Net Sleeve Top", "Transparent Blouse", "Liquid Metal Top", "Holographic Crop", "Satin Slip Top", "Velvet Bustier",
    // Sensual Tops Extended (60 new)
    "Lace Bralette Top", "Silk Camisole", "Satin Tie-Front Blouse", "Velvet Choker Crop", "Silk Wrap Blouse",
    "Ruched Side Crop", "Deep Plunge Bodysuit", "Backless Halter Top", "Lace-Up Bustier", "Leather Corset Crop",
    "Vinyl Halter Top", "Latex Tube Top", "Sheer Lace Blouse", "Chiffon Peek-a-Boo Top", "Ruffle Off-Shoulder Top",
    "Cold Shoulder Wrap", "One-Shoulder Satin Top", "Asymmetric Cutout Top", "Side-Tie Crop Top", "Knot-Front Crop",
    "Twisted Bandeau", "Strapless Sweetheart Top", "Corseted Puff Sleeve Top", "Ribboned Cami", "Pearl Strap Bralette",
    "Rhinestone Mesh Top", "Crystal Fringe Crop", "Beaded Sheer Blouse", "Sequin Halter Top", "Metallic Draped Top",
    "Rose Gold Sequin Crop", "Gold Chain Halter", "Silver Chainmail Top", "Snake Chain Crop", "Fishnet Long Sleeve",
    "Mesh Turtleneck Crop", "Lace Bodysuit Top", "Deep V Wrap Top", "Keyhole Cutout Blouse", "Hollow-Back Top",
    "Lattice Cutout Crop", "Lace-Up Back Top", "Tie-Back Halter", "Crisscross Strap Top", "Cage Strap Bralette",
    "Satin Ribbon Top", "Butterfly Sleeve Top", "Bell Sleeve Crop", "Flutter Sleeve Blouse", "Puff Sleeve Bustier",
    "Balloon Sleeve Crop", "Velvet Spaghetti Strap Cami", "Lace Trim Camisole", "Embroidered Peasant Top", "Boho Crochet Top",
    "Tie-Dye Crop", "Floral Lace Top", "Watercolor Satin Blouse", "Ombre Metallic Crop", "Holographic Mesh Top"
  ],
  bottoms: [
    "Jeans", "Shorts", "Skirt", "Leggings", "Dress Pants", "Cargo Pants", "Mini Skirt",
    "Maxi Skirt", "Midi Skirt", "Pencil Skirt", "A-Line Skirt", "Pleated Skirt", "Jean Shorts", "Bike Shorts",
    "High-Waisted Pants", "Low-Rise Jeans", "Wide Leg Pants", "Capri Pants", "Joggers", "Sweatpants", "Leather Pants",
    "Palazzo Pants", "Culottes", "Flare Jeans", "Bootcut Jeans", "Skinny Jeans", "Mom Jeans", "Boyfriend Jeans",
    // Sexy Bottoms
    "Micro Mini Skirt", "High Slit Skirt", "Sheer Skirt", "Latex Skirt", "PVC Skirt", "Chain Skirt", 
    "Barely There Skirt", "Thong Skirt", "Cutout Skirt", "Strappy Skirt", "Fishnet Skirt", "See-Through Pants", 
    "Leather Hot Pants", "Latex Leggings", "Wet Look Leggings", "Garter Belt Bottom", "Suspender Shorts", 
    "Booty Shorts", "Cheeky Shorts", "Brazilian Cut Shorts", "Hip Hugger Jeans", "Painted-On Jeans", 
    "Liquid Latex Pants", "Body Paint Pants", "Holographic Shorts", "Satin Mini Skirt", "Velvet Hot Pants",
    "Lace Pencil Skirt", "Mesh Leggings", "Bodycon Skirt",
    // Short Skirts (60 new)
    "Mini Pleated Tartan Skirt", "Denim Micro Mini", "Leather Mini Skirt", "Suede A-Line Mini", "Lace-Trim Mini Skirt",
    "Sequin Party Mini", "Satin Slip Mini", "Velvet Wrap Mini", "Metallic Pleated Mini", "Faux Fur Mini Skirt",
    "Buckle-Front Mini", "Button-Down Denim Mini", "Houndstooth Mini Skirt", "Plaid Schoolgirl Mini", "Tennis Pleated Mini",
    "Cheerleader Pleated Mini", "Ruffle-Hem Mini Skirt", "Tiered Ruffle Mini", "Asymmetric Hem Mini", "Wrap Tie Mini Skirt",
    "Zipper-Front Mini", "Cargo Pocket Mini", "Utility Mini Skirt", "Corset-Waist Mini", "Belted Mini Skirt",
    "Denim Frayed Hem Mini", "Acid Wash Mini", "Rip-Detail Denim Mini", "Vinyl Mini Skirt", "Wet-Look Mini",
    "Chainmail Mini Skirt", "Beaded Fringe Mini", "Rhinestone Mini Skirt", "Metallic Foil Mini", "Holographic Mini Skirt",
    "Neon Mesh Mini", "Tulle Layered Mini", "Taffeta Puff Mini", "Bubble Hem Mini", "Rose-Embroidered Mini",
    "Floral Print Mini", "Polka Dot Mini Skirt", "Striped Mini Skirt", "Snake Print Mini", "Leopard Print Mini",
    "Zebra Print Mini", "Camouflage Mini Skirt", "Checkerboard Mini", "Rainbow Pride Mini", "Pastel Pink Mini",
    "Hot Pink Bodycon Mini", "Red Satin Mini Skirt", "Black Lace Overlay Mini", "White Linen Mini", "Khaki Safari Mini",
    "Burgundy Suede Mini", "Emerald Velvet Mini", "Sapphire Satin Mini", "Champagne Sequin Mini", "Rose Gold Pleated Mini",
    "Short Mermaid Skirt", "Mermaid Midi Skirt", "Sequin Mermaid Mini Skirt", "Fishtail Hem Skirt"
  ],
  dresses: [
    // Form-Fitting Dresses & Gowns (60)
    "Bodycon Midi Dress", "Bodycon Mini Dress", "Bodycon Maxi Dress", "Mermaid Gown", "Trumpet Gown",
    "Fit-and-Flare Gown", "Sheath Cocktail Dress", "Column Evening Gown", "Hourglass Bodycon", "Corset Bodice Gown",
    "Backless Bodycon Dress", "Open-Back Mermaid Gown", "Deep V Bodycon Dress", "Plunging Neckline Gown", "Halter Bodycon Dress",
    "One-Shoulder Bodycon", "Off-Shoulder Mermaid Gown", "Strapless Bodycon Mini", "Strapless Sweetheart Gown", "Spaghetti Strap Slip Dress",
    "Silk Slip Dress", "Satin Bias-Cut Gown", "Sequin Bodycon Mini", "Sequin Mermaid Gown", "Beaded Illusion Gown",
    "Crystal-Embellished Bodycon", "Rhinestone Mesh Gown", "Lace Bodycon Dress", "Floral Lace Gown", "Nude Illusion Gown",
    "Sheer Panel Bodycon", "Cutout Bodycon Dress", "Side-Cutout Mermaid", "Thigh-Slit Bodycon Dress", "Thigh-High Slit Gown",
    "Wrap Bodycon Dress", "Draped Bodycon Gown", "Grecian Column Gown", "Ruched Side Bodycon", "Pleated Bodycon Midi",
    "Metallic Foil Bodycon", "Metallic Lamé Gown", "Liquid Metal Mermaid", "Velvet Bodycon Mini", "Velvet Trumpet Gown",
    "Leather Bodycon Dress", "Latex Bodycon Mini", "Latex Mermaid Gown", "Vinyl Bodycon Dress", "Mesh Illusion Bodycon",
    "Fishnet Overlay Gown", "Chainmail Metal Mesh Gown", "Feather-Trim Gown", "Fringed Flapper Gown", "Ombre Gradient Gown",
    "Watercolor Print Bodycon", "Snake Print Bodycon", "Leopard Print Gown", "Red Carpet Gown", "Vintage Hollywood Gown"
  ],
  dragonball: [
    // Dragonball Outfits (80)
    "Goku Base Form Gi", "Goku Orange Battle Gi with Blue Weight Belt", "Goku Kaio-Ken Red Aura Gi", "Goku Super Saiyan Gi",
    "Goku Super Saiyan 2 Gi", "Goku Super Saiyan 3 Gi", "Goku Super Saiyan God Red Gi", "Goku Super Saiyan Blue Gi",
    "Goku Ultra Instinct Gi", "Goku Mastered Ultra Instinct Gi", "Vegeta Saiyan Royal Armor", "Vegeta Namek Saga Armor",
    "Vegeta Majin Saga Outfit", "Vegeta Battle Armor Blue and Yellow", "Vegeta Super Saiyan Blue Armor", "Vegeta Beyond Blue Evolution Armor",
    "Vegeta Ultra Ego Armor", "Future Trunks Capsule Corp Jacket", "Future Trunks Sword and Jacket", "Trunks Battle Jacket Blue",
    "Teen Trunks Tournament Uniform", "Goten Orange Gi Mini", "Gohan Teen Battle Gi", "Gohan Mystic Purple Gi",
    "Gohan Ultimate Form Gi", "Great Saiyaman Suit", "Great Saiyaman 2 Videl Costume", "Piccolo Namekian Turban and Cape",
    "Piccolo Weighted Purple Gi", "Piccolo Orange Namekian Fusion", "Krillin Monk Orange Gi", "Yamcha Desert Bandit Outfit",
    "Yamcha Baseball Uniform", "Tien Three-Eyed Gi", "Chiaotzu Hat and Robe", "Master Roshi Turtle Gi",
    "Master Roshi Hawaiian Shirt", "Bulma Capsule Corp Jumpsuit", "Bulma Namek Saga Pink Outfit", "Bulma Red Dress Dragonball Era",
    "Chi-Chi Princess Dress", "Chi-Chi Housewife Outfit", "Chi-Chi Fighter Armor", "Videl White Gi Shirt",
    "Videl Pigtails Shorts Fighter", "Pan Teen Gi", "Pan GT Red Bandana Outfit", "Caulifla Saiyan Gi Red",
    "Kale Berserker Transformation", "Kefla Fusion Gi Blue and Red", "Android 18 Denim Vest Jeans", "Android 18 Black Shirt Jeans",
    "Android 17 Green Scarf Outfit", "Android 17 Park Ranger Uniform", "Frieza Final Form White Purple", "Frieza Golden Form Armor",
    "Cell Perfect Form Green Black", "Cell Semi-Perfect Form", "Majin Buu Pink Gi Pants Cape", "Kid Buu Loincloth",
    "Goku Black Gray Gi with Earring", "Zamasu Fused Purple Robe", "Beerus Purple God of Destruction Robe", "Whis Angel Attendant Robe",
    "Jiren Red Pride Trooper Suit", "Hit Blue Assassin Outfit", "Toppo Pride Trooper Uniform", "Broly Legendary Super Saiyan Fur Boots",
    "Broly DBS Green Wild Hair Loincloth", "Paragus Saiyan Captain Armor", "Bardock Red Headband Scouter", "King Vegeta Royal Cape",
    "Nappa Shoulder Pads Armor", "Raditz Scouter Fur Pauldrons", "Pilaf Mao Suit", "Captain Ginyu Force Pose Armor",
    "Recoome Orange Ginyu Armor", "Burter Blue Speedster Armor", "Jeice Red Mullet Armor", "Zarbon Lord Frieza Outfit",
    "Dodoria Pink Frieza Soldier Armor", "Cooler Final Form Purple Armor"
  ],
  villainessPoses: [
    // Sexy Villainess Poses (30)
    "Throne Pose with Crossed Legs", "Crown Adjustment Smirking", "Stroking Weapon Affectionately", "Finger Under Victim's Chin",
    "Crystal Ball Gazing with Smirk", "Whip Coiled in Hand", "Blade Across Lips", "Poison Apple Offered",
    "Dark Magic Swirling in Palms", "Arms Spread with Cape Billowing", "Goblet of Wine Raised in Toast", "Mirror Pose Hand on Reflection",
    "Standing Over Defeated Enemy", "Hand on Hip Pointing Commandingly", "Reclining Throne One Leg Up", "Peering Through Fingers Playfully",
    "Beckoning Finger Come Hither", "Hair Toss with Villain Cackle", "Lightning in Palm Raised High", "Whispering Curse to the Air",
    "Serpent Draped Around Shoulders", "Mask Being Lowered Seductively", "Veil Covering Half the Face", "Smoke Curling Around Body",
    "Dagger Spinning on Fingertip", "Ice Forming Between Fingertips", "Fire Dancing Above Open Palm", "Chain-Weapon Dragging Behind",
    "Mind-Control Gesture at Temple", "Spellbook Open Balanced on Hip"
  ],
  shoes: [
    "Sneakers", "Heels", "Boots", "Sandals", "Wedges", "Flats", "Combat Boots",
    "Stiletto Heels", "Platform Heels", "Ankle Boots", "Knee-High Boots", "Thigh-High Boots", "Chelsea Boots",
    "Cowboy Boots", "Loafers", "Oxfords", "Mary Janes", "Mules", "Slides", "Espadrilles",
    "Ballet Flats", "Pointed Flats", "Gladiator Sandals", "Strappy Heels", "Slingback Heels", "Kitten Heels",
    // Sexy Homely Shoes
    "Fuzzy Slippers", "Silk House Slippers", "Feather Mules", "Satin Slides", "Velvet Loafers", "Marabou Heels",
    "Bedroom Heels", "Peep-Toe Slippers", "Lace Flats", "Cozy UGG Boots", "Fluffy Platform Slippers", 
    "Satin Ballet Slippers", "Sheer Stockings Barefoot", "Anklet Barefoot", "Toe Ring Barefoot", "Silk Socks",
    "Fishnet Ankle Socks", "Lace Socks with Heels", "Barefoot with Anklets", "House Wedges", "Indoor Stilettos",
    "Chenille Slippers", "Memory Foam Slides", "Cashmere Socks", "Silk Bed Socks", "Boudoir Heels",
    "Ribbon Tie Flats", "Faux Fur Slides", "Satin Kitten Heels", "Pearl Strap Sandals",
    // Sensual & Modern Heels (60 new)
    "Clear PVC Pumps", "Mirror Chrome Stilettos", "Red Bottom Pumps", "Ankle Wrap Stilettos", "Crystal-Embellished Heels",
    "Rhinestone Platform Pumps", "Snakeskin Pointed Pumps", "Patent Leather Stilettos", "Thigh-High Stiletto Boots", "Over-the-Knee Stiletto Boots",
    "Pointed Toe Mules with Heel", "Barely-There Strappy Sandals", "Ankle-Cuff Stilettos", "Caged Stiletto Heels", "Lace-Up Gladiator Heels",
    "Transparent Heel Pumps", "Metallic Gold Stilettos", "Metallic Silver Pumps", "Rose Gold Platform Heels", "Hologram Stiletto Pumps",
    "Studded Stiletto Pumps", "Spiked Platform Heels", "Chain Ankle Heels", "Pearl Wrap Stilettos", "Diamond Encrusted Heels",
    "Sequin Platform Pumps", "Velvet Point Stilettos", "Suede Pointed Pumps", "Croc-Embossed Stilettos", "Python Print Stilettos",
    "Leopard Print Pumps", "Zebra Print Stilettos", "Illusion Heel Pumps", "Sculptural Art Heels", "Architectural Stilettos",
    "Ribbon-Tie Heels", "Satin Bow Stilettos", "Feather-Trim Heels", "Fringe Stilettos", "Floral Appliqué Heels",
    "Butterfly Strap Heels", "Mesh Panel Stilettos", "Cutout Ankle Heels", "Peep-Toe Stiletto Sandals", "Square-Toe Stiletto Mules",
    "Pointed-Toe Slingbacks", "Ankle Tie Platform Heels", "Lucite Block Heel Mules", "Perspex Pumps", "Mirrored Platform Stilettos",
    "Rhinestone T-Strap Heels", "Crystal Ankle Strap Sandals", "Bejeweled Slingbacks", "Glass Slipper Transparent Heels", "Neon Clear PVC Pumps",
    "Embroidered Mesh Stilettos", "Scalloped Edge Pumps", "Twisted Strap Heels", "Double-Buckle Ankle Stilettos", "Signature Red-Sole Pumps"
  ],
  hairstyles: [
    "Long", "Short", "Ponytail", "Bun", "Braided", "Wavy", "Straight", "Curly",
    "Bob", "Pixie Cut", "Shaggy", "Layered", "Bangs", "Side Swept", "Updo", "Half-Up Half-Down",
    "Messy Bun", "Top Knot", "French Braid", "Fishtail Braid", "Dutch Braid", "Crown Braid", "Space Buns", "Pigtails",
    "Beach Waves", "Loose Curls", "Tight Curls", "Afro", "Locs", "Twists", "Cornrows", "High Ponytail",
    "Bombshell Waves", "Pin-Up Curls", "Sultry Side Sweep", "Tousled Bedroom Hair", "Windswept Waves",
    "Messy Sex Hair", "Wet Look Waves", "Glossy Straight", "Siren Curls", "Vixen Waves", "Goddess Braids",
    "Mermaid Waves", "Long Flowing Hair", "Cascading Curls", "Voluminous Blowout", "Big Hair Energy"
  ],
  accessories: [
    "Belt", "Necklace", "Earrings", "Watch", "Bracelet", "Hat", "Sunglasses", "Bag",
    "Choker", "Pendant", "Chain Necklace", "Hoop Earrings", "Stud Earrings", "Drop Earrings", "Cuff Bracelet",
    "Anklet", "Ring", "Hair Clip", "Headband", "Scrunchie", "Bow", "Body Chain", "Layered Necklaces",
    "Pearl Necklace", "Statement Necklace", "Tassel Earrings", "Chandelier Earrings", "Ear Cuff"
  ],
  positions: [
    "Standing", "Sitting", "Laying on Stomach", "Laying on Back", "Kneeling", "Squatting", "Leaning Forward", "Leaning Back",
    "Arms Crossed", "Hands on Hips", "One Hand on Hip", "Peace Sign", "Waving", "Pointing", "Thumbs Up", "Heart Hands",
    "Looking Over Shoulder", "Side Profile", "Three-Quarter View", "Full Frontal",
    // 30 More Positions
    "Sprawled Out", "Curled Up", "Stretching", "Arching Back", "On All Fours", "Crawling", "Crouching",
    "Legs Spread", "Legs Crossed", "One Leg Up", "Hands Behind Head", "Hands on Knees", "Hands on Face",
    "Touching Hair", "Blowing Kiss", "Finger on Lips", "Hand on Chest", "Hand on Hip Turned", "Dancing Pose",
    "Jumping", "Floating", "Hovering", "Flying Pose", "Action Stance", "Fighting Stance", "Yoga Pose",
    "Meditation Pose", "Sleeping Position", "Sensual Recline", "Pin-Up Pose",
    // Sensual Poses (30 new)
    "Lying on Silk Sheets Looking Back", "Stretching Catlike Arched Back", "Kneeling on Bed Hands on Thighs",
    "Sitting on Floor Legs Crossed Hair Tossed", "Leaning Against Wall Hand on Hip", "Hair Flip Mid-Twirl",
    "Running Hands Through Hair Eyes Closed", "Biting Lip Over Shoulder", "Looking Up Through Lashes",
    "Head Tilted Finger on Lips", "Reclining on Velvet Chaise", "Sitting on Dresser Legs Dangling",
    "Perched on Windowsill Silhouette", "Pulling at Strap of Top", "Adjusting Stocking Seam",
    "Tying Hair Up Arms Raised", "Draping Silk Robe Off Shoulder", "Sliding on Long Gloves",
    "Clasping Necklace While Gazing", "Applying Perfume to Collarbone", "Running Finger Along Collarbone",
    "Tracing Jawline Thoughtfully", "Hair Caught by Wind Close-Up", "Straddling Chair Backwards",
    "Draped Across Grand Piano", "Lounging in Bubble Bath", "Towel-Drying Hair Laughing",
    "Peeking Through Curtain of Hair", "Looking Into Mirror From Behind", "Backlit Silhouette in Doorway"
  ],
  presetCostumes: [
    "School Uniform", "Gothic Lolita", "Maid Outfit", "Nurse Uniform", "Police Officer", "Military Uniform",
    "Pirate Captain", "Witch Costume", "Vampire Gothic", "Angel Wings", "Devil Costume", "Cat Girl",
    "Bunny Suit", "Cheerleader", "Rockstar Outfit", "Cyberpunk Street", "Steampunk Victorian", "Medieval Knight",
    "Samurai Warrior", "Ninja Assassin", "Cowgirl Western", "1950s Pin-Up", "1920s Flapper", "1980s Retro",
    "Beach Summer", "Winter Wonderland", "Formal Evening Gown", "Casual Street Style", "Business Professional", "Athleisure Sports",
    // Power Rangers
    "Mighty Morphin Red Ranger", "Mighty Morphin Pink Ranger", "Mighty Morphin Blue Ranger", "Mighty Morphin Yellow Ranger",
    // Marvel & DC
    "Iron Man Suit", "Captain America", "Black Widow Spy", "Scarlet Witch", "Wonder Woman Amazonian", "Harley Quinn",
    // 40 Popular Presets
    "Catwoman Suit", "Princess Leia", "Sailor Moon", "Lara Croft", "Kim Possible", "Elastigirl", "Jessica Rabbit",
    "Bayonetta", "2B NieR", "Tifa Lockhart", "Chun-Li", "Cammy White", "Mai Shiranui", "D.Va Overwatch",
    "Widowmaker", "Loba Apex", "Ahri League", "Jinx Arcane", "Raven Teen Titans", "Starfire", "Poison Ivy",
    "Catwoman Classic", "Storm X-Men", "Jean Grey Phoenix", "Black Cat Marvel", "Elektra", "Psylocke",
    "Emma Frost", "Mystique", "She-Hulk", "Gamora", "Nebula", "Mantis", "Wanda Vision", "Agatha Harkness",
    "Daenerys Targaryen", "Cersei Lannister", "Yennefer Witcher", "Triss Merigold", "Ciri Witcher", "Geralt Armor"
  ],
  artStyles: [
    "Anime Style", "Manga Style", "Semi-Realistic Anime", "Chibi Style", "Kawaii Style", "Western Animation",
    "Disney Style", "Pixar 3D", "Studio Ghibli", "Makoto Shinkai", "Comic Book Style", "Marvel Comics",
    "DC Comics Style", "Graphic Novel", "Noir Style", "Cel Shaded", "Watercolor Painting", "Oil Painting",
    "Digital Art", "Concept Art", "Fantasy Art", "Sci-Fi Art", "Cyberpunk Aesthetic", "Vaporwave",
    "Retro 80s", "Retro 90s", "Art Nouveau", "Art Deco", "Pop Art", "Minimalist",
    // Realistic & Photorealistic Styles
    "8K Ultra Realistic", "8K Photorealistic Portrait", "8K Cinematic", "8K Fashion Photography",
    "Hyperrealistic", "Photorealistic", "Ultra Realistic 4K", "Cinema Quality 8K", "DSLR Photography",
    "Studio Portrait Photography", "Fashion Magazine Editorial", "Vogue Cover Style", "High Fashion Photoshoot",
    "Glamour Photography", "Beauty Photography", "Professional Headshot", "Red Carpet Photography",
    "Cinematic Film Still", "Movie Poster Realistic", "HDR Photography", "RAW Photo Style",
    "Natural Light Portrait", "Golden Hour Photography", "Dramatic Studio Lighting", "Rembrandt Lighting",
    "High Key Photography", "Low Key Photography", "Fine Art Photography", "Editorial Beauty",
    "Realistic Digital Painting", "Hyper Detailed Realistic"
  ],
  backgrounds: [
    // 30 Backgrounds
    "Bedroom", "Living Room", "Kitchen", "Bathroom", "Luxury Penthouse", "Cozy Cabin", "Beach House",
    "Rooftop Terrace", "Garden Patio", "Swimming Pool", "Hot Tub", "Sauna", "Gym", "Dance Studio",
    "Photography Studio", "Red Carpet", "Nightclub", "Bar Lounge", "Restaurant", "Hotel Suite",
    "Spa Room", "Massage Table", "Yoga Studio", "Boxing Ring", "Racing Track", "Concert Stage",
    "Forest Clearing", "Mountain Peak", "Desert Sunset", "Underwater Fantasy",
    // Realistic Backgrounds (40 new)
    "New York City Rooftop Skyline", "Parisian Café Terrace", "Tokyo Neon Alley", "Dubai Luxury Hotel Lobby",
    "Los Angeles Hollywood Hills Mansion", "Miami South Beach Sunset", "Las Vegas Strip at Night",
    "London Bridge Rainy Evening", "Venetian Gondola Canal", "Santorini White Village Sunset",
    "Maldives Overwater Bungalow", "Bali Infinity Pool Villa", "Swiss Alps Snowy Chalet",
    "Scottish Highland Castle", "Moroccan Riad Courtyard", "Kyoto Bamboo Forest Path",
    "African Savanna Sunrise", "Caribbean White Sand Beach", "Icelandic Northern Lights",
    "Arizona Red Rock Canyon", "Rainy Downtown Sidewalk at Night", "Snowy Central Park Winter",
    "Golden Autumn Forest Trail", "Cherry Blossom Avenue Spring", "Lavender Field Provence",
    "Sunflower Field Tuscany", "Cobblestone European Alley", "Vintage Library Oak Shelves",
    "Luxury Private Jet Cabin", "Classic Yacht Deck at Sea", "Underground Subway Platform",
    "Industrial Warehouse Loft", "Modern Art Gallery White Walls", "Marble Museum Hallway",
    "Black-Tie Gala Ballroom", "Opera House Grand Staircase", "Backstage Mirrored Dressing Room",
    "Film Noir Smoky Jazz Club", "Rooftop Helipad at Dusk", "Desert Dunes Camel Caravan"
  ],
  gestures: [
    // 30 Gestures
    "Winking", "Blowing a Kiss", "Licking Lips", "Biting Lip", "Smiling Seductively", "Smirking", "Pouting",
    "Sticking Tongue Out", "Finger on Chin", "Hand Under Chin", "Playing with Hair", "Twirling Hair",
    "Brushing Hair Back", "Covering Mouth", "Whispering", "Shushing", "Come Hither Finger", "Beckoning",
    "Waving Goodbye", "Throwing Kiss", "Making Heart with Hands", "Peace Sign Near Face", "Flexing",
    "Showing Off Nails", "Applying Lipstick", "Looking in Mirror", "Taking Selfie", "Blowing Smoke",
    "Sipping Drink", "Eating Seductively"
  ],
  pairsMature: [
    // 40 Mature Pair Activities
    "Passionate Embrace", "Slow Dancing Together", "Gazing Into Eyes", "Whispering Secrets", "Feeding Each Other",
    "Sharing Wine", "Candlelit Dinner", "Bubble Bath Together", "Massage Exchange", "Cuddling on Couch",
    "Spooning in Bed", "Forehead Kiss", "Neck Kiss", "Hand Holding Walk", "Piggyback Ride",
    "Carrying Bridal Style", "Sitting on Lap", "Straddling", "Back Hug", "Front Embrace",
    "Nose to Nose", "Eskimo Kiss", "Butterfly Kisses", "Tangled Legs", "Intertwined Fingers",
    "Playing Footsie", "Pillow Fight", "Tickle Fight", "Wrestling Playfully", "Pinning Down",
    "Being Pinned", "Tied Up", "Blindfolded", "Handcuffed", "Collar and Leash",
    "Dominating Pose", "Submissive Pose", "Power Exchange", "Mirror Pose", "Symmetrical Pose"
  ],
  pairsFun: [
    // 40 Fun Pair Activities
    "High Five", "Fist Bump", "Victory Pose Together", "Jumping Together", "Running Together",
    "Racing Each Other", "Playing Video Games", "Board Game Battle", "Cooking Together", "Baking Together",
    "Making Pizza", "Food Fight", "Snowball Fight", "Water Balloon Fight", "Paintball Battle",
    "Nerf Gun War", "Hide and Seek", "Tag You're It", "Thumb Wrestling", "Arm Wrestling",
    "Dance Battle", "Karaoke Duet", "Singing Together", "Playing Instruments", "Jamming Session",
    "Yoga Partner Pose", "Acro Yoga", "Trust Fall", "Lift and Spin", "Dip Dance Move",
    "Tango Pose", "Salsa Move", "Breakdance Battle", "TikTok Dance", "Photobooth Poses",
    "Silly Faces", "Matching Outfits", "Cosplay Together", "Halloween Costumes", "Best Friends Pose"
  ],
  ...EXTRA_CATEGORIES
};

export default function DressingRoom() {
  // The Terminal shares these seven source lists, grouped into four pickers.
  // Retain the existing site options when the catalog service is unreachable.
  const [CLOTHING_CATEGORIES, setCategories] = useState(FALLBACK_CATEGORIES);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BACKEND_URL}/api/dressing-room/core`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        const keys = ["tops", "bottoms", "shoes", "sneakers", "sensualShoes", "hairstyles", "iconicHair"];
        if (controller.signal.aborted || !keys.every(k => Array.isArray(data?.[k]) &&
            data[k].length && data[k].every(item => typeof item === "string"))) return;
        setCategories({ ...FALLBACK_CATEGORIES, ...Object.fromEntries(keys.map(k => [k, data[k]])) });
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  const { id } = useParams();
  const nav = useNavigate();
  
  const [selectedCharacter, setSelectedCharacter] = useState(null);
  useDressingRoomSeo(id ? selectedCharacter?.name || null : null);
  const [baseImage, setBaseImage] = useState(null);
  const [baseImageSource, setBaseImageSource] = useState("nexus"); // nexus, library, portrait, stored, placeholder, upload
  const [nexusAsset, setNexusAsset] = useState(null);
  const [baseNotice, setBaseNotice] = useState(null);
  const [saveNotice, setSaveNotice] = useState(null);
  const [lastDetails, setLastDetails] = useState(null);
  const [refOpts, setRefOpts] = useState({ enabled: false, engine: "nano-banana-pro", extra: "" });
  const [refsUsed, setRefsUsed] = useState([]);
  const uploadInputRef = useRef(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [selectedItems, setSelectedItems] = useState({
    tops: "",
    bottoms: "",
    shoes: "",
    hairstyles: "",
    accessories: "",
    positions: "",
    presetCostumes: "",
    artStyles: "",
    backgrounds: "",
    gestures: "",
    pairsMature: "",
    pairsFun: "",
    dresses: "",
    dragonball: "",
    villainessPoses: ""
  });
  // "Keep Untouched" preservation toggles — default: preserve identity (face, hair, skin tone)
  const [preserveFlags, setPreserveFlags] = useState({
    face: true,
    hair: true,
    skinTone: true,
    body: false,
    pose: false,
    background: false
  });
  const [generatedImage, setGeneratedImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  
  // Second image for pairs
  const [secondImage, setSecondImage] = useState(null);
  const [secondImageSource, setSecondImageSource] = useState("none"); // none, upload, character
  const [secondCharacter, setSecondCharacter] = useState(null);
  const [showPairsMode, setShowPairsMode] = useState(false);
  
  // TryOn mode state
  const [isTryOnMode, setIsTryOnMode] = useState(false);
  const [isHeadshotMode, setIsHeadshotMode] = useState(false);
  const [isFootToHeadMode, setIsFootToHeadMode] = useState(false);
  const [garmentImages, setGarmentImages] = useState([]); // Legacy - keeping for compatibility
  const [tryOnResults, setTryOnResults] = useState([]); // Multiple results from TryOn
  const [generatedResults, setGeneratedResults] = useState([]); // Multiple results from standard generation
  const [headshotBackground, setHeadshotBackground] = useState("neutral");
  const [headshotExpression, setHeadshotExpression] = useState("neutral");
  const [footToHeadResults, setFootToHeadResults] = useState([]); // 5 progression shots
  
  // TryOn garment categories
  const [tryOnGarments, setTryOnGarments] = useState({
    dress: null,      // Full outfit/dress
    top: null,        // Shirt, blouse, etc.
    bottom: null,     // Pants, skirt, etc.
    shoes: null,      // Footwear
    accessory: null   // Accessories
  });
  
  // DeviantArt state
  const [daAuthenticated, setDaAuthenticated] = useState(false);
  const [daPosting] = useState(false);
  const [daPostResult, setDaPostResult] = useState(null);
  const [daError, setDaError] = useState(null);
  const [daUsername, setDaUsername] = useState(null);
  const [daFormOpen, setDaFormOpen] = useState(false);
  const [daConnecting, setDaConnecting] = useState(false);
  const daWantsForm = useRef(false);

  // Use ref to track if initial setup is done
  const initializedRef = useRef(false);
  const currentCharIdRef = useRef(null);

  useEffect(() => {
    if (!id) return;
    
    const char = DR_LOOKUP.find(c => c.id === id);
    if (!char || char.isSpecial) return;
    
    // Only run initialization once per character
    if (currentCharIdRef.current === id && initializedRef.current) {
      return;
    }
    
    currentCharIdRef.current = id;
    initializedRef.current = true;
    
    setSelectedCharacter(char);
    setLikeCount(getLikes(char.id));
    setNexusAsset(null);
    setLastDetails(null);
    setBaseNotice(null);
    
    // For Community OC, start with blank slate
    if (char.requiresUpload) {
      setBaseImage(null);
      setBaseImageSource(null);
    } else {
      // For regular characters, load base image
      checkAndLoadBaseImage(char.id);
    }
    
    // Check DeviantArt auth (only once)
    checkDeviantArtAuth();
  }, [id]);
  
  // Separate effect for DeviantArt message listener
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.type === 'deviantart_auth_success') {
        setDaConnecting(false);
        setDaError(null);
        checkDeviantArtAuth().then((ok) => {
          if (ok && daWantsForm.current) setDaFormOpen(true);
          daWantsForm.current = false;
        });
      } else if (event.data?.type === 'deviantart_auth_error') {
        setDaConnecting(false);
        setDaError(event.data.message || "DeviantArt connection failed");
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);
  
  // Community OC requires manual upload - no auto-loading
  
  const checkDeviantArtAuth = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/deviantart/auth-status`, { headers: DA_HEADERS });
      const data = await response.json();
      setDaAuthenticated(!!data.authenticated);
      setDaUsername(data.username || null);
      return !!data.authenticated;
    } catch (err) {
      return false;
    }
  };
  
  const handleDeviantArtAuth = async () => {
    setDaError(null);
    daWantsForm.current = !!generatedImage;
    // Open the popup synchronously so browsers don't block it, then point it at DeviantArt
    const popup = window.open("", "deviantart_auth", "width=600,height=760,scrollbars=yes");
    if (!popup) {
      setDaError("Popup blocked! Please allow popups for this site, then press Connect again.");
      return;
    }
    popup.document.write('<body style="background:#05060f;color:#05cc47;font-family:monospace;padding:40px">Opening DeviantArt…</body>');
    setDaConnecting(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/deviantart/auth-url`, { headers: DA_HEADERS });
      if (!response.ok) throw new Error(await apiError(response, "Could not start DeviantArt sign-in"));
      const data = await response.json();
      popup.location.href = data.auth_url;
      const timer = setInterval(() => {
        if (popup.closed) { clearInterval(timer); setDaConnecting(false); checkDeviantArtAuth(); }
      }, 800);
    } catch (err) {
      popup.close();
      setDaConnecting(false);
      setDaError(err.message || "Failed to start DeviantArt authorization");
    }
  };

  const handleDeviantArtDisconnect = async () => {
    await fetch(`${BACKEND_URL}/api/deviantart/disconnect`, { method: "POST", headers: DA_HEADERS }).catch(() => {});
    setDaAuthenticated(false);
    setDaUsername(null);
    setDaFormOpen(false);
  };

  const handlePostToDeviantArt = () => {
    if (!generatedImage || !selectedCharacter) return;
    setDaError(null);
    setDaPostResult(null);
    setDaFormOpen(true);
  };

  const daDefaults = () => {
    const outfit = (lastDetails?.outfit || generateOutfitPrompt() || "").trim();
    const room = 50 - selectedCharacter.name.length - 3;
    const flat = outfit.replace(/\s+/g, " ");
    const short = flat.length <= room ? flat : flat.slice(0, room + 1).replace(/\s+\S*$/, "").replace(/[,;:.\s]+$/, "");
    const items = Object.values(lastDetails?.items || {}).filter(Boolean);
    const tags = [selectedCharacter.name, "TSV Terminal", "The Saiyan Victoria", "AI Art", "Digital Art", "Character Outfit", ...items].map(t => t.replace(/[^A-Za-z0-9 ]/g, "").trim()).filter(Boolean);
    return {
      title: short ? `${selectedCharacter.name} - ${short}`.slice(0, 50) : `${selectedCharacter.name} Outfit`,
      description: `${selectedCharacter.name} in a new look from the TSV Terminal Dressing Room.\n\nOutfit: ${outfit || "custom"}${items.length ? `\nSelections: ${items.join(", ")}` : ""}`,
      tags: [...new Set(tags)].slice(0, 30).join(", "),
    };
  };
  
  const handleViewOnDeviantArt = async () => {
    if (!selectedCharacter) return;
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/deviantart/view-url/${encodeURIComponent(selectedCharacter.name)}`, { headers: DA_HEADERS });
      const data = await response.json();
      
      if (data.gallery_url) {
        window.open(data.gallery_url, '_blank');
      }
    } catch (err) {
      // Fallback to generic profile
      window.open('https://www.deviantart.com/thesaiyanvictoria', '_blank');
    }
  };

  const handleLike = () => {
    if (selectedCharacter && !liked) {
      const newCount = addLike(selectedCharacter.id);
      setLikeCount(newCount);
      setLiked(true);
      
      // Reset liked state after animation
      setTimeout(() => setLiked(false), 2000);
    }
  };

  const checkAndLoadBaseImage = async (charId) => {
    // Skip for Community OC - they must upload
    const char = DR_LOOKUP.find(c => c.id === charId);
    if (char?.requiresUpload) return;
    
    // Priority 1: Try Nexus
    try {
      const response = await fetch(`${BACKEND_URL}/api/nexus/api/characters`);
      const characters = await response.json();
      const nexusChar = characters.find(c => 
        c.displayName?.toLowerCase() === charId.replace(/_/g, " ").toLowerCase()
      );
      if (nexusChar && nexusChar.avatar_image) {
        setBaseImage(nexusChar.avatar_image);
        setBaseImageSource("nexus");
        return; // Found Nexus image, done
      }
    } catch (err) {
      console.error("Failed to fetch Nexus image:", err);
    }
    
    // Priority 2: Try local portrait
    if (char && char.portrait) {
      setBaseImage(char.portrait);
      setBaseImageSource("portrait");
      return;
    }
    
    // Priority 3: Check for stored base image
    try {
      const response = await fetch(`${BACKEND_URL}/api/dressing-room/has-base/${charId}`);
      const data = await response.json();
      
      if (data.has_base_image) {
        const imgResponse = await fetch(`${BACKEND_URL}/api/dressing-room/get-base/${charId}`);
        if (imgResponse.ok) {
          const imgData = await imgResponse.json();
          setBaseImage(`data:image/png;base64,${imgData.image_base64}`);
          setBaseImageSource("stored");
          return;
        }
      }
    } catch (err) {
      console.error("Failed to check stored base image:", err);
    }
    
    // No image found
    setBaseImageSource("placeholder");
  };

  // Separate function for "Try Nexus" button
  const fetchNexusImage = async (charId) => {
    setBaseNotice({ type: "info", text: "Checking Nexus for a character avatar..." });
    try {
      const response = await fetch(`${BACKEND_URL}/api/nexus/api/characters`);
      if (!response.ok) throw new Error(await apiError(response, "Nexus is unavailable"));
      const characters = await response.json();
      const nexusChar = Array.isArray(characters) && characters.find(c => 
        c.displayName?.toLowerCase() === charId.replace(/_/g, " ").toLowerCase()
      );
      if (nexusChar && nexusChar.avatar_image) {
        setBaseImage(nexusChar.avatar_image);
        setBaseImageSource("nexus");
        setNexusAsset(null);
        setBaseNotice({ type: "ok", text: "Loaded the Nexus avatar." });
      } else {
        setBaseNotice({ type: "warn", text: "Nexus has no avatar for this character yet. Try the Nexus Media Library or upload an image." });
      }
    } catch (err) {
      setBaseNotice({ type: "error", text: `Could not load from Nexus: ${err.message}` });
    }
  };

  const snapshotDetails = (mode, outfit) => setLastDetails({
    character_id: selectedCharacter.id,
    character_name: selectedCharacter.name,
    mode,
    outfit: outfit || customPrompt,
    items: Object.fromEntries(Object.entries(selectedItems).filter(([, v]) => v)),
    source_asset_id: baseImageSource === "library" ? nexusAsset?.id : null,
  });

  const handleSelfie = (dataUrl) => {
    setBaseImage(dataUrl);
    setBaseImageSource("upload");
    setNexusAsset(null);
    setBaseNotice({ type: "ok", text: "Using your selfie." });
    setError(null);
  };

  const applyStyleSuggestion = (items) => {
    setSelectedItems(prev => ({ ...Object.fromEntries(Object.keys(prev).map(k => [k, ""])), ...items }));
    setCustomPrompt("");
    setBaseNotice({ type: "ok", text: "Style Me outfit applied. Press Generate to try it on." });
  };

  const handleLibrarySelect = (asset) => {
    setNexusAsset(asset);
    setBaseImage(`${BACKEND_URL}${asset.preview_url}`);
    setBaseImageSource("library");
    setBaseNotice({ type: "ok", text: `Using "${asset.title}" from the Nexus Media Library.` });
    setError(null);
  };

  const resolveBaseImage = async () => {
    if (baseImageSource === "library" && nexusAsset) return { assetId: nexusAsset.id, url: null, base64: null };
    if (!baseImage) return { assetId: null, url: null, base64: null };
    if (baseImage.startsWith("data:")) return { assetId: null, url: null, base64: baseImage.split(",").pop() };
    if (baseImage.startsWith("http")) return { assetId: null, url: baseImage, base64: null };
    const res = await fetch(baseImage);
    if (!res.ok) throw new Error("Could not load the base image");
    const dataUrl = await blobToDataUrl(await res.blob());
    return { assetId: null, url: null, base64: dataUrl.split(",").pop() };
  };

  const handleItemToggle = (category, item) => {
    setSelectedItems(prev => ({
      ...prev,
      [category]: prev[category] === item ? "" : item
    }));
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setBaseImage(reader.result);
        setBaseImageSource("upload");
        setNexusAsset(null);
        setBaseNotice({ type: "ok", text: `Using uploaded image "${file.name}".` });
      };
      reader.readAsDataURL(file);
    }
  };

  const referenceNames = () => [...new Set([
    ...REFERENCE_CATEGORIES.map(c => selectedItems[c]).filter(Boolean),
    ...refOpts.extra.split(",").map(t => t.trim()).filter(Boolean),
  ])].slice(0, 3);

  const buildOutfitItems = () => {
    const primary = [
      ["presetCostumes", (v) => v],
      ["dragonball", (v) => `${v} costume`],
      ...Object.entries(OUTFIT_PHRASES),
      ["dresses", (v) => v],
    ].find(([cat]) => selectedItems[cat]);
    const outfit = [customPrompt.trim(), primary ? primary[1](selectedItems[primary[0]]) : ""].filter(Boolean).join("; ");
    return {
      outfit,
      top: selectedItems.tops || "",
      bottom: selectedItems.bottoms || "",
      footwear: selectedItems.sensualShoes || selectedItems.sneakers || selectedItems.shoes || "",
      hair: selectedItems.iconicHair ? `${selectedItems.iconicHair} hairstyle (cosplay-accurate styling of her own hair)` : selectedItems.hairstyles ? `${selectedItems.hairstyles} hair` : "",
      accessory: selectedItems.accessories || "",
      prop: selectedItems.gamingAccessories ? `a replica ${selectedItems.gamingAccessories} cosplay prop` : "",
      position: selectedItems.positions || "",
      villainess_pose: selectedItems.villainessPoses || "",
      gesture: selectedItems.gestures || "",
      background: selectedItems.backgrounds || "",
      art_style: selectedItems.artStyles || "",
    };
  };

  const generateOutfitPrompt = () => {
    // Custom text no longer drops the selections: both are combined
    if (customPrompt.trim() && !Object.values(selectedItems).some(Boolean)) return customPrompt.trim();

    console.log("[DEBUG] No custom prompt, using selections");
    let basePrompt = "";

    const hair = selectedItems.iconicHair
      ? `${selectedItems.iconicHair} hairstyle (cosplay-accurate styling of her own hair)`
      : selectedItems.hairstyles ? `${selectedItems.hairstyles} hair` : "";
    const footwear = selectedItems.sensualShoes || selectedItems.sneakers || selectedItems.shoes || "";
    const prop = selectedItems.gamingAccessories ? `holding a replica ${selectedItems.gamingAccessories} cosplay prop` : "";
    const extras = (withShoes) => [
      withShoes && footwear ? `wearing ${footwear}` : "",
      hair ? `with ${hair}` : "",
      selectedItems.accessories ? `and ${selectedItems.accessories}` : "",
      prop,
      selectedItems.positions ? `in ${selectedItems.positions} position` : "",
    ].filter(Boolean);

    // Primary outfit: the first selected full-look category wins
    const primary = [
      ["presetCostumes", (v) => v],
      ["dragonball", (v) => `${v} costume`],
      ...Object.entries(OUTFIT_PHRASES),
      ["dresses", (v) => v],
    ].find(([cat]) => selectedItems[cat]);

    if (primary) {
      const [cat, phrase] = primary;
      basePrompt = [phrase(selectedItems[cat]), ...extras(true)].join(" ");
    } else {
      const parts = [selectedItems.tops, selectedItems.bottoms, footwear].filter(Boolean);
      parts.push(...extras(false));
      basePrompt = parts.join(", ");
    }

    // Villainess pose can be layered onto anything
    if (selectedItems.villainessPoses) {
      basePrompt = basePrompt
        ? `${basePrompt}, ${selectedItems.villainessPoses}`
        : selectedItems.villainessPoses;
    }

    // Add background if selected
    if (selectedItems.backgrounds) {
      basePrompt = basePrompt ? `${basePrompt}, in ${selectedItems.backgrounds} background` : `in ${selectedItems.backgrounds} background`;
    }

    // Add gesture if selected
    if (selectedItems.gestures) {
      basePrompt = basePrompt ? `${basePrompt}, ${selectedItems.gestures}` : selectedItems.gestures;
    }

    // Add pairs mode - include BOTH character names explicitly
    if (showPairsMode && secondCharacter) {
      const char1Name = selectedCharacter?.name || "first character";
      const char2Name = secondCharacter?.name || "second character";
      
      // Prepend the two characters to the prompt
      const pairsPrefix = `${char1Name} and ${char2Name} together`;
      basePrompt = basePrompt ? `${pairsPrefix}, ${basePrompt}` : pairsPrefix;
      
      // Add pairs activity if selected
      if (selectedItems.pairsMature) {
        basePrompt = `${basePrompt}, ${selectedItems.pairsMature}`;
      }
      if (selectedItems.pairsFun) {
        basePrompt = `${basePrompt}, ${selectedItems.pairsFun}`;
      }
    }

    // Add art style as a suffix if selected
    if (selectedItems.artStyles && basePrompt) {
      basePrompt = `${basePrompt}, rendered in ${selectedItems.artStyles}`;
    } else if (selectedItems.artStyles && !basePrompt) {
      basePrompt = `rendered in ${selectedItems.artStyles}`;
    }

    return basePrompt;
  };

  const handleSecondImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSecondImage(reader.result);
        setSecondImageSource("upload");
        setShowPairsMode(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectSecondCharacter = (char) => {
    setSecondCharacter(char);
    // Try to load base image for second character
    const charFile = `/app/backend/base_images/${char.id}.png`;
    setSecondImage(char.portrait || null);
    setSecondImageSource("character");
    setShowPairsMode(true);
  };

  const clearSecondImage = () => {
    setSecondImage(null);
    setSecondImageSource("none");
    setSecondCharacter(null);
    setShowPairsMode(false);
    setSelectedItems(prev => ({ ...prev, pairsMature: "", pairsFun: "" }));
  };

  const handleGenerate = async () => {
    setRefsUsed([]);
    if (!selectedCharacter) {
      setError("Please select a character first");
      return;
    }

    if (!baseImage) {
      setError("Please provide a base image (from Nexus or upload your own)");
      return;
    }

    // TryOn mode - uses garment images
    if (isTryOnMode) {
      await handleTryOnGenerate();
      return;
    }

    // Headshot mode - creates close-up portrait
    if (isHeadshotMode) {
      await handleHeadshotGenerate();
      return;
    }

    // Foot to Head mode - creates 5 progression shots
    if (isFootToHeadMode) {
      await handleFootToHeadGenerate();
      return;
    }

    const outfitDesc = generateOutfitPrompt();
    if (!outfitDesc) {
      setError("Please select clothing items or enter a custom description");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Build request body
      // For uploaded images (including Community OC), always send as base64
      const isUploadedImage = baseImageSource === "upload" || selectedCharacter.requiresUpload;
      const ref = await resolveBaseImage();
      
      const requestBody = {
        character_id: selectedCharacter.id,
        character_name: selectedCharacter.name,
        character_description: selectedCharacter.subtitle || "anime character",
        outfit_description: customPrompt.trim() && Object.values(selectedItems).some(Boolean) ? `${customPrompt.trim()}. ${outfitDesc}` : outfitDesc,
        outfit_items: showPairsMode ? null : buildOutfitItems(),
        use_references: !showPairsMode && refOpts.enabled && referenceNames().length > 0,
        reference_engine: refOpts.engine,
        reference_items: referenceNames(),
        nexus_asset_id: ref.assetId,
        reference_image_url: ref.url,
        reference_image_base64: ref.base64,
        save_as_base: isUploadedImage && !selectedCharacter.isYou,
        preserve_face: preserveFlags.face,
        preserve_hair: preserveFlags.hair,
        preserve_skin_tone: preserveFlags.skinTone,
        preserve_body: preserveFlags.body,
        preserve_pose: preserveFlags.pose,
        preserve_background: preserveFlags.background
      };
      
      // Add second character info for Pairs mode
      if (showPairsMode && secondCharacter) {
        requestBody.second_character_id = secondCharacter.id;
        requestBody.second_character_name = secondCharacter.name;
        requestBody.is_pairs_mode = true;
      }
      
      const response = await fetch(`${BACKEND_URL}/api/dressing-room/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(await apiError(response, "Failed to generate image"));
      }

      const data = await response.json();
      
      // Handle multiple results (4 images)
      if (data.images && data.images.length > 0) {
        const results = data.images.map(img => `data:image/png;base64,${img.image_base64}`);
        setGeneratedResults(results);
        setGeneratedImage(results[0]); // Set first as main display
        setRefsUsed(data.references_used || []);
        snapshotDetails("outfit", generateOutfitPrompt());
      } else {
        // Fallback for single image response
        setGeneratedImage(`data:image/png;base64,${data.image_base64}`);
        snapshotDetails("outfit", generateOutfitPrompt());
        setGeneratedResults([`data:image/png;base64,${data.image_base64}`]);
      }
      
      // Track usage analytics
      trackUsage(outfitDesc, true);
      
      // Dispatch event for TerminalPolish component
      window.dispatchEvent(new Event('tsv_outfit_generated'));
    } catch (err) {
      setError(err.message);
      // Track failed generation
      trackUsage(outfitDesc, false);
    } finally {
      setLoading(false);
    }
  };

  // Handle TryOn mode generation with categorized garment images
  const handleTryOnGenerate = async () => {
    // Check if at least one garment is selected
    const hasGarment = tryOnGarments.dress || tryOnGarments.top || tryOnGarments.bottom || 
                       tryOnGarments.shoes || tryOnGarments.accessory;
    
    if (!hasGarment) {
      setError("Please upload at least one garment image (dress, top, bottom, shoes, or accessory)");
      return;
    }

    setLoading(true);
    setError(null);
    setTryOnResults([]);
    setGeneratedResults([]);

    try {
      const ref = await resolveBaseImage();
      
      // Helper to extract base64 from data URL
      const extractBase64 = (dataUrl) => {
        if (!dataUrl) return null;
        if (dataUrl.startsWith('http')) return null; // URL, not base64
        return dataUrl.split(',').pop();
      };
      
      // Helper to check if it's a URL
      const extractUrl = (dataUrl) => {
        if (!dataUrl) return null;
        if (dataUrl.startsWith('http')) return dataUrl;
        return null;
      };
      
      const requestBody = {
        nexus_asset_id: ref.assetId,
        model_image_url: ref.url,
        model_image_base64: ref.base64,
        // Dress (full outfit)
        dress_image_url: extractUrl(tryOnGarments.dress),
        dress_image_base64: extractBase64(tryOnGarments.dress),
        // Top
        top_image_url: extractUrl(tryOnGarments.top),
        top_image_base64: extractBase64(tryOnGarments.top),
        // Bottom
        bottom_image_url: extractUrl(tryOnGarments.bottom),
        bottom_image_base64: extractBase64(tryOnGarments.bottom),
        // Shoes
        shoes_image_url: extractUrl(tryOnGarments.shoes),
        shoes_image_base64: extractBase64(tryOnGarments.shoes),
        // Accessory
        accessory_image_url: extractUrl(tryOnGarments.accessory),
        accessory_image_base64: extractBase64(tryOnGarments.accessory),
        num_samples: 4
      };
      
      const response = await fetch(`${BACKEND_URL}/api/dressing-room/tryon`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(await apiError(response, "Failed to generate try-on images"));
      }

      const data = await response.json();
      
      // Set results
      const results = data.images.map(img => `data:image/png;base64,${img.image_base64}`);
      setTryOnResults(results);
      setGeneratedResults(results);
      
      // Set the first result as the main generated image
      if (results.length > 0) {
        setGeneratedImage(results[0]);
        snapshotDetails("tryon");
      }
      
      window.dispatchEvent(new Event('tsv_outfit_generated'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle garment image upload for TryOn mode by category
  const handleCategoryGarmentUpload = (category, e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setTryOnGarments(prev => ({
        ...prev,
        [category]: event.target.result
      }));
    };
    reader.readAsDataURL(file);
  };

  const removeCategoryGarment = (category) => {
    setTryOnGarments(prev => ({
      ...prev,
      [category]: null
    }));
  };

  const clearAllGarments = () => {
    setTryOnGarments({
      dress: null,
      top: null,
      bottom: null,
      shoes: null,
      accessory: null
    });
  };

  // Legacy handlers for backwards compatibility
  const handleGarmentUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setGarmentImages(prev => [...prev.slice(0, 3), event.target.result]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeGarmentImage = (index) => {
    setGarmentImages(prev => prev.filter((_, i) => i !== index));
  };

  // Handle Headshot mode generation
  const handleHeadshotGenerate = async () => {
    setLoading(true);
    setError(null);
    setGeneratedResults([]);

    try {
      const ref = await resolveBaseImage();
      
      const requestBody = {
        character_name: selectedCharacter.name,
        character_id: selectedCharacter.id,
        nexus_asset_id: ref.assetId,
        reference_image_url: ref.url,
        reference_image_base64: ref.base64,
        background: headshotBackground,
        expression: headshotExpression
      };
      
      const response = await fetch(`${BACKEND_URL}/api/dressing-room/headshot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(await apiError(response, "Failed to generate headshot"));
      }

      const data = await response.json();
      
      // Handle multiple results (4 images)
      if (data.images && data.images.length > 0) {
        const results = data.images.map(img => `data:image/png;base64,${img.image_base64}`);
        setGeneratedResults(results);
        setGeneratedImage(results[0]);
        snapshotDetails("headshot");
      } else {
        setGeneratedImage(`data:image/png;base64,${data.image_base64}`);
        snapshotDetails("headshot");
        setGeneratedResults([`data:image/png;base64,${data.image_base64}`]);
      }
      
      window.dispatchEvent(new Event('tsv_outfit_generated'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle Foot to Head mode generation - 5 progression shots
  const handleFootToHeadGenerate = async () => {
    setLoading(true);
    setError(null);
    setFootToHeadResults([]);
    setGeneratedResults([]);

    try {
      const ref = await resolveBaseImage();
      
      const requestBody = {
        character_name: selectedCharacter.name,
        character_id: selectedCharacter.id,
        nexus_asset_id: ref.assetId,
        reference_image_url: ref.url,
        reference_image_base64: ref.base64,
      };
      
      const response = await fetch(`${BACKEND_URL}/api/dressing-room/foot-to-head`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(await apiError(response, "Failed to generate foot-to-head shots"));
      }

      const data = await response.json();
      
      // Set the 5 progression shots
      if (data.images && data.images.length > 0) {
        const results = data.images.map(img => ({
          name: img.name,
          image: `data:image/png;base64,${img.image_base64}`
        }));
        setFootToHeadResults(results);
        setGeneratedResults(results.map(r => r.image));
        setGeneratedImage(results[0].image);
        snapshotDetails("foot-to-head");
      }
      
      window.dispatchEvent(new Event('tsv_outfit_generated'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Track usage for analytics
  const trackUsage = async (outfitDesc, success) => {
    try {
      // Get or create session ID
      let sessionId = sessionStorage.getItem('tsv_session_id');
      if (!sessionId) {
        sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem('tsv_session_id', sessionId);
      }

      await fetch(`${BACKEND_URL}/api/dressing-room/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          character_id: selectedCharacter.id,
          character_name: selectedCharacter.name,
          outfit_description: outfitDesc,
          selections: selectedItems,
          has_second_character: showPairsMode && !!secondImage,
          second_character_name: secondCharacter?.name || null,
          pair_activity: selectedItems.pairsMature || selectedItems.pairsFun || null,
          generated_successfully: success,
          user_agent: navigator.userAgent,
          session_id: sessionId
        })
      });
    } catch (err) {
      console.error("Failed to track usage:", err);
    }
  };

  if (!id) {
    // Character selection screen
    const characters = DR_CHARACTERS.filter(c => !c.isSpecial);
    
    return (
      <div>
        <DressingRoomIntro />
        <div className="tsv-glass tsv-glow" style={{ padding: 14, marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div>
              <div className="tsv-title" style={{ fontSize: 14 }}>DRESSING ROOM</div>
              <div style={{ fontSize: 12, opacity:.72, marginTop: 8 }}>
                Select a character to dress up with AI-generated outfits
              </div>
            </div>
            <button
              className="tsv-btn"
              onClick={() => nav("/dressing-room-analytics")}
              style={{ 
                fontSize: 10, 
                padding: "8px 12px",
                background: "linear-gradient(135deg, rgba(0,255,255,.2), rgba(0,191,255,.1))",
                borderColor: "#00bfff"
              }}
            >
              📊 Analytics
            </button>
          </div>
        </div>

        <div style={{ 
          display:"grid", 
          gridTemplateColumns:"repeat(auto-fit, minmax(280px, 1fr))", 
          gap: 14 
        }}>
          {characters.map((c) => (
            <button
              key={c.id}
              onClick={() => nav(`/dressing-room/${c.id}`)}
              className="tsv-glass tsv-glow"
              data-testid={`character-card-${c.id}`}
              style={{
                padding: 14,
                textAlign: "left",
                cursor: "pointer",
                border: c.isYou ? "2px solid rgba(255,61,242,.75)" : c.requiresUpload ? "2px dashed rgba(0,255,136,.5)" : "1px solid rgba(255,255,255,.14)",
                boxShadow: c.isYou ? "0 0 22px rgba(255,61,242,.35)" : undefined,
                background: c.isYou
                  ? "linear-gradient(135deg, rgba(255,61,242,.22), rgba(0,229,255,.14))"
                  : c.requiresUpload 
                  ? "linear-gradient(180deg, rgba(0,255,136,.12), rgba(0,204,255,.08))"
                  : "linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,.06))"
              }}
            >
              <div className="tsv-title" style={{ fontSize: c.isYou ? 22 : 14, color: c.accent, letterSpacing: c.isYou ? ".08em" : undefined }}>{c.name}</div>
              <div style={{ fontSize: 11, color: "rgba(232,246,255,.82)", marginTop: 6 }}>{c.subtitle}</div>
              {c.requiresUpload && (
                <div style={{ 
                  fontSize: 10, 
                  color: "#00FF88", 
                  marginTop: 8, 
                  padding: "4px 8px", 
                  background: "rgba(0,255,136,.15)", 
                  borderRadius: 6,
                  display: "inline-block"
                }}>
                  {c.isYou ? "📸 Use your own photo" : "📁 Upload Required"}
                </div>
              )}
            </button>
          ))}
        </div>
        <DressingRoomGuide backendUrl={BACKEND_URL} />
      </div>
    );
  }

  if (!selectedCharacter) {
    return (
      <div className="tsv-glass" style={{ padding: 16 }}>
        <div className="tsv-title">CHARACTER NOT FOUND</div>
        <button className="tsv-btn" style={{ marginTop: 12 }} onClick={() => nav("/dressing-room")}>
          Back to Selection
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))", gap: 14, alignItems: "start" }}>
      {/* Left Panel - Character & Base Image */}
      <div className="tsv-glass tsv-glow" style={{ padding: 14 }}>
        <div className="tsv-title" style={{ fontSize: 14, color: selectedCharacter.accent }}>
          {selectedCharacter.name}
        </div>
        <div style={{ fontSize: 11, opacity:.72, marginTop: 6 }}>
          {selectedCharacter.subtitle}
        </div>

        {/* Base Image Selection */}
        <div style={{ marginTop: 14 }}>
          <div className="tsv-title" style={{ fontSize: 12, opacity:.88, marginBottom: 8 }}>
            {selectedCharacter.requiresUpload ? (selectedCharacter.uploadTitle || "UPLOAD YOUR CHARACTER") : baseImage ? "BASE IMAGE" : "BASE IMAGE REQUIRED"}
          </div>
          
          {/* Community OC specific messaging */}
          {selectedCharacter.requiresUpload ? (
            <div style={{ fontSize: 10, opacity: 0.9, marginBottom: 12, color: "#00FF88", padding: "8px 12px", background: "rgba(0,255,136,.1)", borderRadius: 8, border: "1px dashed rgba(0,255,136,.3)" }}>
              {selectedCharacter.uploadHint || "📁 Upload an image of your OC to use as the base. This image will be used for all outfit generations in this session."}
            </div>
          ) : !baseImage ? (
            <div data-testid="base-image-required-warning" style={{ fontSize: 10, opacity: 0.7, marginBottom: 8, color: "#ffa500" }}>
              ⚠️ You must upload a base image of {selectedCharacter.name} to generate outfits
            </div>
          ) : null}
          {selectedCharacter.isYou && baseImage && (
            <StyleMe backendUrl={BACKEND_URL} photo={baseImage} categories={CLOTHING_CATEGORIES}
              labels={{ tops: "Top", bottoms: "Bottom", dresses: "Dress", shoes: "Shoes", hairstyles: "Hair", accessories: "Accessory", backgrounds: "Background", ...EXTRA_LABELS }}
              onTry={applyStyleSuggestion} />
          )}
          {baseNotice && (
            <div data-testid="base-image-notice" style={{ fontSize: 10, marginBottom: 8, color: { ok: "#00FF88", warn: "#ffa500", error: "#ff6b6b", info: "#8fd8ff" }[baseNotice.type] }}>
              {baseNotice.type === "ok" ? "✓ " : baseNotice.type === "info" ? "" : "⚠️ "}{baseNotice.text}
            </div>
          )}
          
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {/* Only show Nexus button for non-Community OC characters */}
            {!selectedCharacter.requiresUpload && (
              <button
                className="tsv-btn"
                data-testid="try-nexus-btn"
                style={{ 
                  fontSize: 10, 
                  padding: "6px 10px",
                  opacity: baseImageSource === "nexus" ? 1 : 0.5
                }}
                onClick={() => fetchNexusImage(selectedCharacter.id)}
              >
                Try Nexus
              </button>
            )}
            <NexusMediaPicker
              backendUrl={BACKEND_URL}
              characters={DR_CHARACTERS.filter(c => !c.isSpecial && !c.requiresUpload).map(c => c.name)}
              currentCharacter={selectedCharacter.name}
              active={baseImageSource === "library"}
              onSelect={handleLibrarySelect}
            />
            <label style={{ flex: 1, minWidth: 120 }}>
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: "none" }}
                data-testid="base-image-upload-input"
              />
              <button
                className="tsv-btn"
                data-testid="upload-image-btn"
                style={{ 
                  fontSize: 10, 
                  padding: "6px 10px",
                  width: "100%",
                  opacity: baseImageSource === "upload" || selectedCharacter.requiresUpload ? 1 : 0.5,
                  background: selectedCharacter.requiresUpload 
                    ? "linear-gradient(135deg, rgba(0,255,136,.3), rgba(0,204,255,.2))"
                    : baseImageSource === "upload" 
                      ? `linear-gradient(135deg, ${selectedCharacter.accent}40, ${selectedCharacter.glow}30)`
                      : undefined,
                  borderColor: selectedCharacter.requiresUpload ? "#00FF88" : undefined
                }}
                onClick={(e) => { e.preventDefault(); uploadInputRef.current?.click(); }}
              >
                {selectedCharacter.requiresUpload ? (selectedCharacter.uploadButton || "📁 Upload Your OC Image") : "📁 Upload Image"}
              </button>
            </label>
            {selectedCharacter.isYou && <SelfieCamera onCapture={handleSelfie} />}
          </div>

          {/* Base Image Display */}
          <div className="tsv-scanlines tsv-noise" style={{ 
            borderRadius: 16, 
            border: selectedCharacter.requiresUpload && !baseImage 
              ? "2px dashed rgba(0,255,136,.4)" 
              : "1px solid rgba(255,255,255,.10)", 
            overflow: "hidden",
            position: "relative",
            minHeight: 300,
            background: selectedCharacter.requiresUpload && !baseImage ? "rgba(0,255,136,.03)" : undefined
          }}>
            {baseImage ? (
              <img 
                src={baseImage} 
                alt={selectedCharacter.name}
                data-testid="base-image-preview"
                data-source={baseImageSource}
                style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
              />
            ) : (
              <div style={{ 
                display: "flex", 
                flexDirection: "column",
                alignItems: "center", 
                justifyContent: "center",
                minHeight: 300,
                opacity: 0.7,
                padding: 20,
                textAlign: "center"
              }}>
                {selectedCharacter.requiresUpload ? (
                  <>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>📤</div>
                    <div className="tsv-title" style={{ fontSize: 12, color: "#00FF88" }}>
                      {selectedCharacter.uploadEmpty || "Upload Your OC Image"}
                    </div>
                    <div style={{ fontSize: 10, marginTop: 8, opacity: 0.6 }}>
                      {selectedCharacter.uploadEmptyHint || "Your character will appear here after upload"}
                    </div>
                  </>
                ) : (
                  <div className="tsv-title" style={{ fontSize: 12 }}>
                    No base image available
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Second Image for Pairs (not offered for YOU! photos) */}
          {!selectedCharacter.isYou && (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "rgba(255,105,180,.08)", border: "1px solid rgba(255,105,180,.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div className="tsv-title" style={{ fontSize: 11, opacity:.85, color: "#ff69b4" }}>
                💕 SECOND CHARACTER (PAIRS MODE)
              </div>
              {secondImage && (
                <button
                  className="tsv-btn"
                  onClick={clearSecondImage}
                  style={{ fontSize: 9, padding: "4px 8px", background: "rgba(255,0,0,.2)", borderColor: "#ff4444" }}
                >
                  ✕ Remove
                </button>
              )}
            </div>
            <div style={{ fontSize: 9, opacity: 0.6, marginBottom: 10 }}>
              Add a second character to create couple/duo images with the Pairs activities below
            </div>
            
            {!secondImage ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {/* Select from existing characters */}
                <div style={{ fontSize: 10, opacity: 0.7, marginBottom: 4 }}>Select a character:</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {DR_CHARACTERS.filter(c => !c.isSpecial && c.id !== selectedCharacter?.id && !c.requiresUpload).map((char) => (
                    <button
                      key={char.id}
                      className="tsv-btn"
                      data-testid={`second-char-${char.id}`}
                      onClick={() => {
                        setSecondCharacter(char);
                        setSecondImage(char.portrait || `https://nexus-multiverse.emergent.host/characters/${char.id}`);
                        setSecondImageSource("character");
                        setShowPairsMode(true);
                      }}
                      style={{ 
                        fontSize: 9, 
                        padding: "6px 10px", 
                        background: "rgba(255,105,180,.15)", 
                        borderColor: char.accent || "#ff69b4"
                      }}
                    >
                      {char.name}
                    </button>
                  ))}
                </div>
                
                {/* Or upload custom image */}
                <div style={{ fontSize: 10, opacity: 0.7, marginTop: 8 }}>Or upload custom:</div>
                <label style={{ flex: 1 }}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSecondImageUpload}
                    style={{ display: "none" }}
                  />
                  <button
                    className="tsv-btn"
                    data-testid="upload-second-char-btn"
                    style={{ fontSize: 10, padding: "8px", width: "100%", background: "rgba(255,105,180,.15)", borderColor: "#ff69b4" }}
                    onClick={(e) => { e.preventDefault(); e.target.closest('label').querySelector('input').click(); }}
                  >
                    📁 Upload 2nd Character
                  </button>
                </label>
              </div>
            ) : (
              <div style={{ 
                borderRadius: 12, 
                border: "2px solid #ff69b4",
                overflow: "hidden",
                position: "relative",
                maxHeight: 200
              }}>
                <img 
                  src={secondImage} 
                  alt="Second character"
                  style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
                />
                {secondCharacter && (
                  <div style={{ 
                    position: "absolute", 
                    bottom: 0, 
                    left: 0, 
                    right: 0, 
                    padding: "4px 8px", 
                    background: "rgba(0,0,0,.7)",
                    fontSize: 10,
                    color: "#ff69b4"
                  }}>
                    {secondCharacter.name}
                  </div>
                )}
              </div>
            )}
          </div>
          )}
        </div>

        {/* Generated Image */}
        {generatedImage && (
          <div style={{ marginTop: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div className="tsv-title" style={{ fontSize: 12, opacity:.88 }}>
                GENERATED OUTFIT
              </div>
              <div style={{ fontSize: 10, opacity: 0.7, display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: selectedCharacter.accent }}>♥ {likeCount}</span>
                <span style={{ opacity: 0.5 }}>RANK #{getCharacterRank(selectedCharacter.id) || '?'}</span>
              </div>
            </div>
            
            {/* Results Grid - Show all 4 variations */}
            {generatedResults.length > 1 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 10, opacity: 0.6, marginBottom: 8 }}>
                  {generatedResults.length} variations generated - click to select:
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                  {generatedResults.map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt={`Variation ${idx + 1}`}
                      data-testid={`generated-variation-${idx}`}
                      onClick={() => setGeneratedImage(img)}
                      style={{
                        width: "100%",
                        aspectRatio: "3/4",
                        objectFit: "cover",
                        borderRadius: 8,
                        border: generatedImage === img 
                          ? `2px solid ${selectedCharacter?.accent || '#ffa500'}` 
                          : "1px solid rgba(255,255,255,.2)",
                        cursor: "pointer",
                        boxShadow: generatedImage === img 
                          ? `0 0 10px ${selectedCharacter?.accent || '#ffa500'}50` 
                          : "none",
                        transition: "all 0.2s ease"
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
            
            <div className="tsv-scanlines tsv-noise" style={{ 
              borderRadius: 16, 
              border: `2px solid ${selectedCharacter.accent}`,
              overflow: "hidden",
              boxShadow: `0 0 20px ${selectedCharacter.accent}40`,
              position: "relative"
            }}>
              <img 
                src={generatedImage} 
                alt="Generated outfit"
                data-testid="generated-image-main"
                style={{ width: "100%", display: "block" }}
              />
              
              {/* Like Button Overlay */}
              <button
                onClick={handleLike}
                disabled={liked}
                className="tsv-btn"
                style={{
                  position: "absolute",
                  bottom: 14,
                  right: 14,
                  padding: "8px 16px",
                  fontSize: 12,
                  background: liked ? `linear-gradient(135deg, ${selectedCharacter.accent}60, ${selectedCharacter.glow}40)` : `linear-gradient(135deg, ${selectedCharacter.accent}40, ${selectedCharacter.glow}20)`,
                  border: `2px solid ${selectedCharacter.accent}`,
                  boxShadow: liked ? `0 0 30px ${selectedCharacter.accent}` : `0 0 15px ${selectedCharacter.accent}40`,
                  transform: liked ? "scale(1.1)" : "scale(1)",
                  transition: "all 0.3s ease",
                  cursor: liked ? "default" : "pointer"
                }}
              >
                {liked ? "❤️ LIKED!" : "♥ LIKE OUTFIT"}
              </button>
            </div>
            
            {lastDetails && <SendToLibrary backendUrl={BACKEND_URL} image={generatedImage} details={lastDetails} />}
            <ReferencesUsed refs={refsUsed} />
            {saveNotice && <div data-testid="save-notice" style={{ fontSize: 10, color: "#00FF88", marginTop: 8 }}>✓ {saveNotice}</div>}
            {/* Action Buttons */}
            <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, alignItems: "stretch", gridAutoRows: "36px" }}>
              <button 
                className="tsv-btn"
                data-testid="save-generated-btn"
                onClick={() => {
                  const link = document.createElement("a");
                  link.href = generatedImage;
                  link.download = `tsv-${selectedCharacter.id}-${Date.now()}.png`;
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  try {
                    const saves = JSON.parse(localStorage.getItem('tsv_saved_outfits') || '[]');
                    saves.push({ characterId: selectedCharacter.id, image: generatedImage, timestamp: Date.now() });
                    localStorage.setItem('tsv_saved_outfits', JSON.stringify(saves.slice(-5)));
                  } catch (e) { /* storage full: the download still saved the image */ }
                  setSaveNotice("Image downloaded to your device.");
                }}
                style={{ fontSize: 11, padding: "8px" }}
              >
                💾 SAVE
              </button>
              
              {/* DeviantArt POST Button */}
              {daAuthenticated ? (
                <button 
                  className="tsv-btn"
                  data-testid="da-post-btn"
                  onClick={handlePostToDeviantArt}
                  disabled={daPosting}
                  style={{ 
                    fontSize: 11, 
                    padding: "8px",
                    background: daPosting 
                      ? "rgba(100,100,100,.3)" 
                      : "linear-gradient(135deg, #00d46a40, #05cc4730)",
                    borderColor: "#00d46a",
                    cursor: daPosting ? "not-allowed" : "pointer"
                  }}
                >
                  {daPosting ? "⏳ POSTING..." : "🎨 POST"}
                </button>
              ) : (
                <button 
                  className="tsv-btn"
                  data-testid="da-connect-btn"
                  onClick={handleDeviantArtAuth}
                  disabled={daConnecting}
                  style={{ 
                    fontSize: 11, 
                    padding: "8px",
                    background: "linear-gradient(135deg, #ff990040, #ff660030)",
                    borderColor: "#ff9900"
                  }}
                >
                  {daConnecting ? "⏳ CONNECTING..." : "🔐 CONNECT DA"}
                </button>
              )}
              
              {/* DeviantArt VIEW Button */}
              <button 
                className="tsv-btn"
                data-testid="da-view-btn"
                onClick={handleViewOnDeviantArt}
                style={{ 
                  fontSize: 11, 
                  padding: "8px",
                  background: "linear-gradient(135deg, #05cc4740, #00d46a30)",
                  borderColor: "#05cc47"
                }}
              >
                👁️ VIEW
              </button>
            </div>
            
            {daConnecting && (
              <div data-testid="da-connecting-notice" style={{ fontSize: 10, marginTop: 8, color: "#8fd8ff" }}>
                Finish signing in to DeviantArt in the popup window. The posting form opens automatically.
              </div>
            )}
            {daAuthenticated && (
              <div data-testid="da-account-status" style={{ fontSize: 10, marginTop: 8, opacity: .8, display: "flex", gap: 8, alignItems: "center" }}>
                ✓ DeviantArt: {daUsername || "connected"}
                <button type="button" className="tsv-btn" onClick={handleDeviantArtDisconnect} data-testid="da-disconnect-btn" style={{ fontSize: 9, padding: "2px 8px" }}>Disconnect</button>
              </div>
            )}
            {daFormOpen && (
              <DeviantArtPostForm
                backendUrl={BACKEND_URL}
                headers={DA_HEADERS}
                username={daUsername}
                image={generatedImage}
                characterName={selectedCharacter.name}
                defaults={daDefaults()}
                onClose={() => setDaFormOpen(false)}
                onPosted={(data) => { setDaPostResult(data); setDaFormOpen(false); }}
                onAuthLost={(msg) => { setDaAuthenticated(false); setDaFormOpen(false); setDaError(msg); }}
              />
            )}
            {/* DeviantArt Post Result/Error */}
            {daPostResult && (
              <div data-testid="da-post-success" style={{ 
                marginTop: 10, 
                padding: 10, 
                borderRadius: 8, 
                background: "rgba(0,212,106,.1)",
                border: "1px solid rgba(0,212,106,.4)",
                fontSize: 11
              }}>
                <div style={{ color: "#00d46a", marginBottom: 6 }}>✅ Posted to DeviantArt!</div>
                {daPostResult.deviation_url && (
                  <a 
                    href={daPostResult.deviation_url} 
                    data-testid="da-post-success-link"
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{ color: "#05cc47", textDecoration: "underline" }}
                  >
                    View on DeviantArt →
                  </a>
                )}
              </div>
            )}
            
            {daError && (
              <div style={{ 
                marginTop: 10, 
                padding: 10, 
                borderRadius: 8, 
                background: "rgba(255,153,0,.1)",
                border: "1px solid rgba(255,153,0,.4)",
                fontSize: 11,
                color: "#ff9900"
              }}>
                <span data-testid="da-error">⚠️ {daError}</span>
                {!daAuthenticated && (
                  <div style={{ marginTop: 6 }}>
                    <button 
                      className="tsv-btn"
                      data-testid="da-error-connect-btn"
                      onClick={handleDeviantArtAuth}
                      style={{ fontSize: 10, padding: "4px 8px" }}
                    >
                      🔐 Connect DeviantArt
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Panel - Clothing Selection */}
      <div className="tsv-glass tsv-glow" style={{ padding: 14, maxHeight: "90vh", overflowY: "auto" }}>
        
        {/* Mode Toggle: Text Prompt vs TryOn vs Headshot vs Foot-to-Head */}
        <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: "rgba(255,165,0,.1)", border: "1px solid rgba(255,165,0,.3)" }}>
          <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10, color: "#ffa500" }}>
            🎭 GENERATION MODE
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6 }}>
            <button
              onClick={() => { setIsTryOnMode(false); setIsHeadshotMode(false); setIsFootToHeadMode(false); setTryOnResults([]); }}
              className="tsv-pill"
              style={{
                fontSize: 10,
                padding: "8px 10px",
                cursor: "pointer",
                borderColor: (!isTryOnMode && !isHeadshotMode && !isFootToHeadMode) ? "#ffa500" : "rgba(255,255,255,.14)",
                background: (!isTryOnMode && !isHeadshotMode && !isFootToHeadMode) ? "rgba(255,165,0,.25)" : "rgba(255,255,255,.10)",
                boxShadow: (!isTryOnMode && !isHeadshotMode && !isFootToHeadMode) ? "0 0 12px rgba(255,165,0,.4)" : "none"
              }}
            >
              📝 Outfit
            </button>
            <button
              onClick={() => { setIsTryOnMode(true); setIsHeadshotMode(false); setIsFootToHeadMode(false); }}
              className="tsv-pill"
              style={{
                fontSize: 10,
                padding: "8px 10px",
                cursor: "pointer",
                borderColor: isTryOnMode ? "#ff69b4" : "rgba(255,255,255,.14)",
                background: isTryOnMode ? "rgba(255,105,180,.25)" : "rgba(255,255,255,.10)",
                boxShadow: isTryOnMode ? "0 0 12px rgba(255,105,180,.4)" : "none"
              }}
            >
              👗 TryOn
            </button>
            <button
              onClick={() => { setIsTryOnMode(false); setIsHeadshotMode(true); setIsFootToHeadMode(false); setTryOnResults([]); }}
              className="tsv-pill"
              style={{
                fontSize: 10,
                padding: "8px 10px",
                cursor: "pointer",
                borderColor: isHeadshotMode ? "#00bfff" : "rgba(255,255,255,.14)",
                background: isHeadshotMode ? "rgba(0,191,255,.25)" : "rgba(255,255,255,.10)",
                boxShadow: isHeadshotMode ? "0 0 12px rgba(0,191,255,.4)" : "none"
              }}
            >
              🎬 Headshot
            </button>
            <button
              onClick={() => { setIsTryOnMode(false); setIsHeadshotMode(false); setIsFootToHeadMode(true); setTryOnResults([]); }}
              className="tsv-pill"
              style={{
                fontSize: 10,
                padding: "8px 10px",
                cursor: "pointer",
                borderColor: isFootToHeadMode ? "#9932cc" : "rgba(255,255,255,.14)",
                background: isFootToHeadMode ? "rgba(153,50,204,.25)" : "rgba(255,255,255,.10)",
                boxShadow: isFootToHeadMode ? "0 0 12px rgba(153,50,204,.4)" : "none"
              }}
            >
              👠➡️👤 Foot to Head
            </button>
          </div>
          <div style={{ fontSize: 9, opacity: 0.6, marginTop: 8 }}>
            {isTryOnMode 
              ? "Upload actual garment/accessory images to virtually try them on"
              : isHeadshotMode
              ? "Create a close-up portrait for talking head setups"
              : isFootToHeadMode
              ? "Generate 5 detailed shots from shoes to headshot"
              : "Describe the outfit using text or select from presets below"
            }
          </div>
        </div>


        {/* Keep Untouched — Preservation Toggles (Outfit mode only) */}
        {!isTryOnMode && !isHeadshotMode && !isFootToHeadMode && (
        <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: "rgba(0,255,136,.08)", border: "1px solid rgba(0,255,136,.35)" }}>
          <div className="tsv-title" style={{ fontSize: 11, opacity:.9, marginBottom: 6, color: "#00FF88" }}>
            🔒 KEEP UNTOUCHED
          </div>
          <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 10 }}>
            Protects selected traits of your uploaded image during generation. Face, hair & skin tone are protected by default — ideal for preserving a person's identity (e.g. a Black woman keeps her exact face and hair when the outfit changes, or you keep looking exactly like yourself).
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 6 }}>
            {[
              { key: "face", label: "Face" },
              { key: "hair", label: "Hair" },
              { key: "skinTone", label: "Skin Tone" },
              { key: "body", label: "Body Shape" },
              { key: "pose", label: "Pose" },
              { key: "background", label: "Background" }
            ].map(({ key, label }) => {
              const active = preserveFlags[key];
              return (
                <button
                  key={key}
                  data-testid={`preserve-${key}-toggle`}
                  onClick={() => setPreserveFlags(prev => ({ ...prev, [key]: !prev[key] }))}
                  className="tsv-pill"
                  style={{
                    fontSize: 10,
                    padding: "6px 10px",
                    cursor: "pointer",
                    borderColor: active ? "#00FF88" : "rgba(255,255,255,.16)",
                    background: active
                      ? "linear-gradient(135deg, rgba(0,255,136,.35), rgba(0,191,255,.15))"
                      : "rgba(255,255,255,.08)",
                    boxShadow: active ? "0 0 10px rgba(0,255,136,.4)" : "none",
                    color: active ? "#fff" : "rgba(255,255,255,.75)"
                  }}
                >
                  {active ? "🔒" : "🔓"} {label}
                </button>
              );
            })}
          </div>
        </div>
        )}


        {/* Foot to Head Mode Info */}
        {isFootToHeadMode && (
          <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: "rgba(153,50,204,.1)", border: "1px solid rgba(153,50,204,.3)" }}>
            <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10, color: "#9932cc" }}>
              👠➡️👤 FOOT TO HEAD
            </div>
            <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 10 }}>
              Generates 5 detailed close-up shots in progression:
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 9 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: "#9932cc" }}>1.</span> 👠 Shoes/Feet - detailed footwear close-up
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: "#9932cc" }}>2.</span> 🦵 Legs/Knees - lower body view
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: "#9932cc" }}>3.</span> 👗 Waist/Hips - midsection details
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: "#9932cc" }}>4.</span> 👚 Chest/Bust - upper body
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: "#9932cc" }}>5.</span> 👤 Headshot - face close-up
              </div>
            </div>
            
            {/* Display Foot to Head Results */}
            {footToHeadResults.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 10, opacity: 0.7, marginBottom: 8 }}>Generated Shots:</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
                  {footToHeadResults.map((shot, idx) => (
                    <div key={idx} style={{ textAlign: "center" }}>
                      <img
                        src={shot.image}
                        alt={shot.name}
                        onClick={() => setGeneratedImage(shot.image)}
                        style={{
                          width: "100%",
                          aspectRatio: "3/4",
                          objectFit: "cover",
                          borderRadius: 6,
                          border: generatedImage === shot.image ? "2px solid #9932cc" : "1px solid rgba(255,255,255,.2)",
                          cursor: "pointer"
                        }}
                      />
                      <div style={{ fontSize: 8, opacity: 0.6, marginTop: 4 }}>
                        {shot.name.replace('_', ' ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Headshot Mode Options */}
        {isHeadshotMode && (
          <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: "rgba(0,191,255,.1)", border: "1px solid rgba(0,191,255,.3)" }}>
            <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10, color: "#00bfff" }}>
              🎬 HEADSHOT OPTIONS
            </div>
            
            {/* Background Selection */}
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 10, opacity: 0.7, marginBottom: 6 }}>Background:</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[
                  { value: "neutral", label: "Neutral" },
                  { value: "studio", label: "Studio" },
                  { value: "blurred", label: "Blurred" },
                  { value: "none", label: "Keep Original" }
                ].map(bg => (
                  <button
                    key={bg.value}
                    onClick={() => setHeadshotBackground(bg.value)}
                    className="tsv-pill"
                    style={{
                      fontSize: 9,
                      padding: "5px 10px",
                      cursor: "pointer",
                      borderColor: headshotBackground === bg.value ? "#00bfff" : "rgba(255,255,255,.14)",
                      background: headshotBackground === bg.value ? "rgba(0,191,255,.3)" : "rgba(255,255,255,.08)"
                    }}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Expression Selection */}
            <div>
              <div style={{ fontSize: 10, opacity: 0.7, marginBottom: 6 }}>Expression:</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[
                  { value: "neutral", label: "Neutral" },
                  { value: "smile", label: "Smile" },
                  { value: "serious", label: "Serious" },
                  { value: "friendly", label: "Friendly" }
                ].map(expr => (
                  <button
                    key={expr.value}
                    onClick={() => setHeadshotExpression(expr.value)}
                    className="tsv-pill"
                    style={{
                      fontSize: 9,
                      padding: "5px 10px",
                      cursor: "pointer",
                      borderColor: headshotExpression === expr.value ? "#00bfff" : "rgba(255,255,255,.14)",
                      background: headshotExpression === expr.value ? "rgba(0,191,255,.3)" : "rgba(255,255,255,.08)"
                    }}
                  >
                    {expr.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TryOn Mode - Categorized Garment Upload Section */}
        {isTryOnMode && (
          <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: "rgba(255,105,180,.1)", border: "1px solid rgba(255,105,180,.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div className="tsv-title" style={{ fontSize: 11, opacity:.85, color: "#ff69b4" }}>
                👗 GARMENT CATEGORIES
              </div>
              {(tryOnGarments.dress || tryOnGarments.top || tryOnGarments.bottom || tryOnGarments.shoes || tryOnGarments.accessory) && (
                <button
                  onClick={clearAllGarments}
                  style={{
                    fontSize: 9,
                    padding: "4px 8px",
                    background: "rgba(255,68,68,.2)",
                    border: "1px solid rgba(255,68,68,.5)",
                    borderRadius: 4,
                    color: "#ff6666",
                    cursor: "pointer"
                  }}
                >
                  Clear All
                </button>
              )}
            </div>
            <div style={{ fontSize: 9, opacity: 0.6, marginBottom: 12 }}>
              Upload garments by category. Items will be layered: Dress/Top+Bottom → Shoes → Accessories
            </div>
            
            {/* Category Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
              {/* Dress (Full Outfit) */}
              <div style={{ 
                padding: 8, 
                borderRadius: 8, 
                background: tryOnGarments.dress ? "rgba(255,105,180,.2)" : "rgba(255,255,255,.05)",
                border: tryOnGarments.dress ? "1px solid rgba(255,105,180,.5)" : "1px dashed rgba(255,255,255,.2)"
              }}>
                <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 6 }}>👗 Dress/Full Outfit</div>
                {tryOnGarments.dress ? (
                  <div style={{ position: "relative", display: "inline-block" }}>
                    <img src={tryOnGarments.dress} alt="Dress" style={{ width: 50, height: 60, objectFit: "cover", borderRadius: 4 }} />
                    <button onClick={() => removeCategoryGarment('dress')} style={{ position: "absolute", top: -5, right: -5, width: 16, height: 16, borderRadius: "50%", background: "#ff4444", border: "none", color: "white", fontSize: 9, cursor: "pointer" }}>×</button>
                  </div>
                ) : (
                  <label style={{ display: "block", padding: "8px", background: "rgba(255,105,180,.15)", borderRadius: 4, cursor: "pointer", textAlign: "center", fontSize: 9 }}>
                    + Upload
                    <input type="file" accept="image/*" onChange={(e) => handleCategoryGarmentUpload('dress', e)} style={{ display: "none" }} />
                  </label>
                )}
              </div>
              
              {/* Top */}
              <div style={{ 
                padding: 8, 
                borderRadius: 8, 
                background: tryOnGarments.top ? "rgba(100,149,237,.2)" : "rgba(255,255,255,.05)",
                border: tryOnGarments.top ? "1px solid rgba(100,149,237,.5)" : "1px dashed rgba(255,255,255,.2)"
              }}>
                <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 6 }}>👚 Top/Shirt</div>
                {tryOnGarments.top ? (
                  <div style={{ position: "relative", display: "inline-block" }}>
                    <img src={tryOnGarments.top} alt="Top" style={{ width: 50, height: 60, objectFit: "cover", borderRadius: 4 }} />
                    <button onClick={() => removeCategoryGarment('top')} style={{ position: "absolute", top: -5, right: -5, width: 16, height: 16, borderRadius: "50%", background: "#ff4444", border: "none", color: "white", fontSize: 9, cursor: "pointer" }}>×</button>
                  </div>
                ) : (
                  <label style={{ display: "block", padding: "8px", background: "rgba(100,149,237,.15)", borderRadius: 4, cursor: "pointer", textAlign: "center", fontSize: 9 }}>
                    + Upload
                    <input type="file" accept="image/*" onChange={(e) => handleCategoryGarmentUpload('top', e)} style={{ display: "none" }} />
                  </label>
                )}
              </div>
              
              {/* Bottom */}
              <div style={{ 
                padding: 8, 
                borderRadius: 8, 
                background: tryOnGarments.bottom ? "rgba(50,205,50,.2)" : "rgba(255,255,255,.05)",
                border: tryOnGarments.bottom ? "1px solid rgba(50,205,50,.5)" : "1px dashed rgba(255,255,255,.2)"
              }}>
                <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 6 }}>👖 Bottom/Pants</div>
                {tryOnGarments.bottom ? (
                  <div style={{ position: "relative", display: "inline-block" }}>
                    <img src={tryOnGarments.bottom} alt="Bottom" style={{ width: 50, height: 60, objectFit: "cover", borderRadius: 4 }} />
                    <button onClick={() => removeCategoryGarment('bottom')} style={{ position: "absolute", top: -5, right: -5, width: 16, height: 16, borderRadius: "50%", background: "#ff4444", border: "none", color: "white", fontSize: 9, cursor: "pointer" }}>×</button>
                  </div>
                ) : (
                  <label style={{ display: "block", padding: "8px", background: "rgba(50,205,50,.15)", borderRadius: 4, cursor: "pointer", textAlign: "center", fontSize: 9 }}>
                    + Upload
                    <input type="file" accept="image/*" onChange={(e) => handleCategoryGarmentUpload('bottom', e)} style={{ display: "none" }} />
                  </label>
                )}
              </div>
              
              {/* Shoes */}
              <div style={{ 
                padding: 8, 
                borderRadius: 8, 
                background: tryOnGarments.shoes ? "rgba(255,165,0,.2)" : "rgba(255,255,255,.05)",
                border: tryOnGarments.shoes ? "1px solid rgba(255,165,0,.5)" : "1px dashed rgba(255,255,255,.2)"
              }}>
                <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 6 }}>👠 Shoes</div>
                {tryOnGarments.shoes ? (
                  <div style={{ position: "relative", display: "inline-block" }}>
                    <img src={tryOnGarments.shoes} alt="Shoes" style={{ width: 50, height: 60, objectFit: "cover", borderRadius: 4 }} />
                    <button onClick={() => removeCategoryGarment('shoes')} style={{ position: "absolute", top: -5, right: -5, width: 16, height: 16, borderRadius: "50%", background: "#ff4444", border: "none", color: "white", fontSize: 9, cursor: "pointer" }}>×</button>
                  </div>
                ) : (
                  <label style={{ display: "block", padding: "8px", background: "rgba(255,165,0,.15)", borderRadius: 4, cursor: "pointer", textAlign: "center", fontSize: 9 }}>
                    + Upload
                    <input type="file" accept="image/*" onChange={(e) => handleCategoryGarmentUpload('shoes', e)} style={{ display: "none" }} />
                  </label>
                )}
              </div>
            </div>
            
            {/* Accessories - Full Width */}
            <div style={{ 
              marginTop: 8,
              padding: 8, 
              borderRadius: 8, 
              background: tryOnGarments.accessory ? "rgba(148,0,211,.2)" : "rgba(255,255,255,.05)",
              border: tryOnGarments.accessory ? "1px solid rgba(148,0,211,.5)" : "1px dashed rgba(255,255,255,.2)"
            }}>
              <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 6 }}>💎 Accessory (bag, jewelry, etc.)</div>
              {tryOnGarments.accessory ? (
                <div style={{ position: "relative", display: "inline-block" }}>
                  <img src={tryOnGarments.accessory} alt="Accessory" style={{ width: 50, height: 60, objectFit: "cover", borderRadius: 4 }} />
                  <button onClick={() => removeCategoryGarment('accessory')} style={{ position: "absolute", top: -5, right: -5, width: 16, height: 16, borderRadius: "50%", background: "#ff4444", border: "none", color: "white", fontSize: 9, cursor: "pointer" }}>×</button>
                </div>
              ) : (
                <label style={{ display: "block", padding: "8px", background: "rgba(148,0,211,.15)", borderRadius: 4, cursor: "pointer", textAlign: "center", fontSize: 9, maxWidth: 120 }}>
                  + Upload
                  <input type="file" accept="image/*" onChange={(e) => handleCategoryGarmentUpload('accessory', e)} style={{ display: "none" }} />
                </label>
              )}
            </div>
            
            {/* Info about layering */}
            <div style={{ marginTop: 10, fontSize: 9, opacity: 0.5, fontStyle: "italic" }}>
              💡 Tip: Upload a Dress OR Top+Bottom. Shoes and accessories will be layered on top.
            </div>
          </div>
        )}

        <div className="tsv-title" style={{ fontSize: 13, opacity:.88 }}>
          WARDROBE SELECTION
        </div>

        {/* Preset Costumes - Featured Section */}
        {CLOTHING_CATEGORIES.presetCostumes && (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.08)" }}>
            <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10 }}>
              ⭐ PRESET COSTUMES ({CLOTHING_CATEGORIES.presetCostumes.length})
            </div>
            <div style={{ fontSize: 9, opacity: 0.6, marginBottom: 10 }}>
              Quick outfit presets - select one for instant transformation!
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 150, overflowY: "auto" }}>
              {CLOTHING_CATEGORIES.presetCostumes.map((item) => (
                <button
                  key={item}
                  onClick={() => handleItemToggle("presetCostumes", item)}
                  className="tsv-pill"
                  aria-pressed={selectedItems.presetCostumes === item}
                  data-testid={`preset-costume-${item.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  style={{
                    fontSize: 10,
                    padding: "5px 12px",
                    cursor: "pointer",
                    borderColor: selectedItems.presetCostumes === item ? selectedCharacter.accent : "rgba(255,255,255,.14)",
                    background: selectedItems.presetCostumes === item 
                      ? `linear-gradient(135deg, ${selectedCharacter.accent}35, ${selectedCharacter.glow}20)`
                      : "rgba(255,255,255,.10)",
                    boxShadow: selectedItems.presetCostumes === item ? `0 0 12px ${selectedCharacter.accent}40` : "none"
                  }}
                >
                  {selectedItems.presetCostumes === item ? "✓ " : ""}{item}
                </button>
              ))}
            </div>
            {selectedItems.presetCostumes && (
              <div data-testid="preset-costume-selected" style={{ fontSize: 10, marginTop: 8, color: "#00FF88" }}>
                ✓ Selected preset: {selectedItems.presetCostumes}
              </div>
            )}
          </div>
        )}

        {/* Backgrounds Section */}
        {CLOTHING_CATEGORIES.backgrounds && (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "rgba(0,191,255,.05)", border: "1px solid rgba(0,191,255,.2)" }}>
            <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10, color: "#00bfff" }}>
              🏠 BACKGROUNDS ({CLOTHING_CATEGORIES.backgrounds.length})
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {CLOTHING_CATEGORIES.backgrounds.map((item) => (
                <button
                  key={item}
                  onClick={() => handleItemToggle("backgrounds", item)}
                  className="tsv-pill"
                  style={{
                    fontSize: 10,
                    padding: "5px 12px",
                    cursor: "pointer",
                    borderColor: selectedItems.backgrounds === item ? "#00bfff" : "rgba(0,191,255,.3)",
                    background: selectedItems.backgrounds === item 
                      ? "linear-gradient(135deg, rgba(0,191,255,.35), rgba(135,206,250,.2))"
                      : "rgba(0,191,255,.1)",
                    boxShadow: selectedItems.backgrounds === item ? "0 0 12px rgba(0,191,255,.4)" : "none"
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Gestures Section */}
        {CLOTHING_CATEGORIES.gestures && (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "rgba(255,215,0,.05)", border: "1px solid rgba(255,215,0,.2)" }}>
            <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10, color: "#ffd700" }}>
              🤟 GESTURES ({CLOTHING_CATEGORIES.gestures.length})
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {CLOTHING_CATEGORIES.gestures.map((item) => (
                <button
                  key={item}
                  onClick={() => handleItemToggle("gestures", item)}
                  className="tsv-pill"
                  style={{
                    fontSize: 10,
                    padding: "5px 12px",
                    cursor: "pointer",
                    borderColor: selectedItems.gestures === item ? "#ffd700" : "rgba(255,215,0,.3)",
                    background: selectedItems.gestures === item 
                      ? "linear-gradient(135deg, rgba(255,215,0,.35), rgba(255,255,150,.2))"
                      : "rgba(255,215,0,.1)",
                    boxShadow: selectedItems.gestures === item ? "0 0 12px rgba(255,215,0,.4)" : "none"
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Pairs Section - Only show if second image is uploaded */}
        {showPairsMode && secondImage && (
          <>
            {/* Pairs Mature */}
            <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "rgba(255,20,147,.08)", border: "1px solid rgba(255,20,147,.3)" }}>
              <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10, color: "#ff1493" }}>
                💋 PAIRS - MATURE ({CLOTHING_CATEGORIES.pairsMature.length})
              </div>
              <div style={{ fontSize: 9, opacity: 0.6, marginBottom: 10 }}>
                Romantic & intimate activities for two characters
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 120, overflowY: "auto" }}>
                {CLOTHING_CATEGORIES.pairsMature.map((item) => (
                  <button
                    key={item}
                    onClick={() => handleItemToggle("pairsMature", item)}
                    className="tsv-pill"
                    style={{
                      fontSize: 10,
                      padding: "5px 12px",
                      cursor: "pointer",
                      borderColor: selectedItems.pairsMature === item ? "#ff1493" : "rgba(255,20,147,.3)",
                      background: selectedItems.pairsMature === item 
                        ? "linear-gradient(135deg, rgba(255,20,147,.35), rgba(255,182,193,.2))"
                        : "rgba(255,20,147,.1)",
                      boxShadow: selectedItems.pairsMature === item ? "0 0 12px rgba(255,20,147,.4)" : "none"
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Pairs Fun */}
            <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "rgba(50,205,50,.08)", border: "1px solid rgba(50,205,50,.3)" }}>
              <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10, color: "#32cd32" }}>
                🎉 PAIRS - FUN ({CLOTHING_CATEGORIES.pairsFun.length})
              </div>
              <div style={{ fontSize: 9, opacity: 0.6, marginBottom: 10 }}>
                Fun & playful activities for two characters
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 120, overflowY: "auto" }}>
                {CLOTHING_CATEGORIES.pairsFun.map((item) => (
                  <button
                    key={item}
                    onClick={() => handleItemToggle("pairsFun", item)}
                    className="tsv-pill"
                    style={{
                      fontSize: 10,
                      padding: "5px 12px",
                      cursor: "pointer",
                      borderColor: selectedItems.pairsFun === item ? "#32cd32" : "rgba(50,205,50,.3)",
                      background: selectedItems.pairsFun === item 
                        ? "linear-gradient(135deg, rgba(50,205,50,.35), rgba(144,238,144,.2))"
                        : "rgba(50,205,50,.1)",
                      boxShadow: selectedItems.pairsFun === item ? "0 0 12px rgba(50,205,50,.4)" : "none"
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Art Styles - Featured Section */}
        {CLOTHING_CATEGORIES.artStyles && (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "rgba(138,43,226,.05)", border: "1px solid rgba(138,43,226,.2)" }}>
            <div className="tsv-title" style={{ fontSize: 11, opacity:.85, marginBottom: 10 }}>
              🎨 ART STYLES ({CLOTHING_CATEGORIES.artStyles.length})
            </div>
            <div style={{ fontSize: 9, opacity: 0.6, marginBottom: 10 }}>
              Choose rendering style for your outfit (anime, realistic, comic, etc.)
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {CLOTHING_CATEGORIES.artStyles.map((item) => (
                <button
                  key={item}
                  onClick={() => handleItemToggle("artStyles", item)}
                  className="tsv-pill"
                  style={{
                    fontSize: 10,
                    padding: "5px 12px",
                    cursor: "pointer",
                    borderColor: selectedItems.artStyles === item ? "#8B2BDA" : "rgba(138,43,226,.3)",
                    background: selectedItems.artStyles === item 
                      ? "linear-gradient(135deg, rgba(138,43,226,.35), rgba(199,164,255,.2))"
                      : "rgba(138,43,226,.1)",
                    boxShadow: selectedItems.artStyles === item ? "0 0 12px rgba(138,43,226,.4)" : "none"
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Regular Clothing Categories */}
        {Object.entries(CLOTHING_CATEGORIES).filter(([cat]) => !['presetCostumes', 'artStyles', 'backgrounds', 'gestures', 'pairsMature', 'pairsFun'].includes(cat)).map(([category, items]) => {
          const CATEGORY_LABELS = {
            tops: "Tops",
            bottoms: "Bottoms",
            shoes: "Shoes",
            hairstyles: "Hairstyles",
            accessories: "Accessories",
            positions: "Positions",
            dresses: "Dresses & Gowns",
            dragonball: "Dragonball Outfits",
            villainessPoses: "Villainess Poses",
            ...EXTRA_LABELS
          };
          const label = CATEGORY_LABELS[category] || category;
          return (
          <div key={category} style={{ marginTop: 14 }}>
            <div className="tsv-title" style={{ fontSize: 11, opacity:.75, marginBottom: 8, textTransform: "uppercase" }}>
              {label} ({items.length})
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 120, overflowY: "auto" }}>
              {items.map((item) => (
                <button
                  key={item}
                  onClick={() => handleItemToggle(category, item)}
                  className="tsv-pill"
                  aria-pressed={selectedItems[category] === item}
                  style={{
                    color: "rgba(240,248,255,.92)",
                    fontSize: 10,
                    padding: "4px 10px",
                    cursor: "pointer",
                    borderColor: selectedItems[category] === item ? selectedCharacter.accent : "rgba(255,255,255,.14)",
                    background: selectedItems[category] === item 
                      ? `linear-gradient(135deg, ${selectedCharacter.accent}25, ${selectedCharacter.glow}15)`
                      : "rgba(255,255,255,.08)"
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          );
        })}

        {/* Custom Prompt */}
        <div style={{ marginTop: 14 }}>
          <div className="tsv-title" style={{ fontSize: 11, opacity:.75, marginBottom: 8 }}>
            CUSTOM OUTFIT DESCRIPTION
            {customPrompt.trim() && (
              <span style={{ color: "#00FF88", marginLeft: 8, fontSize: 10 }}>✓ ACTIVE - Combined with your selections</span>
            )}
          </div>
          <textarea
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="E.g., 'red crop top with white leather chaki shirt pants with red belt and red wedge heels'"
            style={{
              width: "100%",
              minHeight: 100,
              borderRadius: 14,
              border: customPrompt.trim() ? "2px solid rgba(0,255,136,.5)" : "1px solid rgba(255,255,255,.16)",
              background: customPrompt.trim() ? "rgba(0,255,136,.08)" : "rgba(0,0,0,.22)",
              color: "rgba(255,255,255,.92)",
              padding: "10px 12px",
              fontSize: 12,
              fontFamily: "inherit",
              resize: "vertical"
            }}
          />
          <div style={{ fontSize: 10, opacity:.6, marginTop: 6 }}>
            Leave blank to use selected items above, or type a custom description
          </div>
        </div>

        {!showPairsMode && (
          <ReferenceControls value={refOpts} onChange={setRefOpts} autoNames={referenceNames()} />
        )}

        {/* Generate Button */}
        <button
          className="tsv-btn"
          onClick={handleGenerate}
          disabled={loading || (selectedCharacter?.requiresUpload && !baseImage)}
          data-testid="generate-outfit-btn"
          style={{ 
            width: "100%", 
            marginTop: 14,
            background: (loading || (selectedCharacter?.requiresUpload && !baseImage)) ? "rgba(100,100,100,.3)" : undefined,
            cursor: (loading || (selectedCharacter?.requiresUpload && !baseImage)) ? "not-allowed" : "pointer"
          }}
        >
          {loading ? "GENERATING..." : (selectedCharacter?.requiresUpload && !baseImage) ? "📁 UPLOAD IMAGE FIRST" : "🎨 GENERATE OUTFIT"}
        </button>

        {error && (
          <div data-testid="generate-error" style={{ 
            marginTop: 10, 
            padding: 10, 
            borderRadius: 8, 
            background: "rgba(255,0,0,.1)",
            border: "1px solid rgba(255,0,0,.3)",
            fontSize: 11,
            color: "#ff6666"
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Back Button */}
        <button
          className="tsv-btn"
          onClick={() => nav("/dressing-room")}
          style={{ width: "100%", marginTop: 10, opacity: 0.7 }}
        >
          ← Back to Character Selection
        </button>
      </div>
    </div>
  );
}
