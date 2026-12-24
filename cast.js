/* Toonforge cast catalogue: 71 ready-made characters. Each is a "look" for the 3D puppet rig
   (skin, hair, hat, outfit, props). The AI director picks whoever the story needs. */
const V = { f: ['autumn', 'diana', 'hannah'], m: ['austin', 'daniel', 'troy'] };

const SK = { light: '#f3d2b3', pale: '#f7dccb', tan: '#e5b48a', mid: '#c98f66', brown: '#a56b45', dark: '#7b4a2d', deep: '#4f2f1f' };

/** C(id, name, group, role, voice, look, extras) */
const LIST = [];
function C(id, name, group, role, voice, look, o = {}) { LIST.push({ id, name, group, role, voice, look, pitch: o.pitch || 1, rate: o.rate || 1, held: o.held || null, color: o.color || look.topC || '#7c5cff' }); }

/* ---------- everyday ---------- */
C('tom', 'Tom', 'Everyday', 'Friendly everyman, the default host or narrator', 'daniel', { skin: SK.tan, hair: 'short', hairC: '#3a2416', topC: '#3f6fb5', botC: '#2b3038' });
C('bean', 'Bean', 'Everyday', 'Round, bouncy and loud comic sidekick', 'austin', { skin: '#ffd2a8', hair: 'none', topC: '#ff8a3d', botC: '#b8531a', build: 'round', face: ['blush'], shoeC: '#b8531a' }, { pitch: 1.2, rate: 1.1 });
C('captain', 'Captain', 'Everyday', 'Caped superhero with a big ego', 'troy', { skin: '#ffd9b0', hair: 'side', hairC: '#1b1b22', top: 'jersey', topC: '#1b1b22', top2: '#e63946', botC: '#1b1b22', shoeC: '#e63946', cape: '#e63946', face: ['mask'], extra: ['belt', 'medal'], build: 'tall', glove: '#e63946' }, { pitch: 0.75 });
C('boy', 'Kofi', 'Everyday', 'Cheeky little boy', 'austin', { skin: SK.dark, hair: 'short', hairC: '#15110e', topC: '#f2b134', botC: '#3a4a66', shoeC: '#e5484d', build: 'kid', face: ['blush'] }, { pitch: 1.3 });
C('girl', 'Amara', 'Everyday', 'Bright little girl', 'hannah', { skin: SK.brown, hair: 'pony', hairC: '#15110e', top: 'dress', topC: '#ff5d8f', bottom: 'skirt', botC: '#ff8fb0', shoeC: '#ffffff', build: 'kid', face: ['blush'] }, { pitch: 1.35 });
C('dad', 'Dad', 'Family', 'Warm, tired but funny father', 'austin', { skin: SK.mid, hair: 'short', hairC: '#2a1a10', beard: 'stubble', top: 'shirt', topC: '#5f7a3c', botC: '#3a3f4a', build: 'big' }, { pitch: 0.9 });
C('mom', 'Mum', 'Family', 'Caring, sharp-witted mother', 'diana', { skin: SK.mid, hair: 'long', hairC: '#3a2416', top: 'dress', topC: '#d05a8a', bottom: 'skirt', botC: '#d05a8a', shoeC: '#7a2f5a' });
C('granny', 'Grandma', 'Family', 'Wise, sweet old grandmother', 'hannah', { skin: SK.dark, hair: 'none', top: 'dress', topC: '#8a63c9', bottom: 'skirt', botC: '#6e4aa8', hat: 'gele', hatC: '#e5484d', hat2: '#ffb02e', face: ['glasses'], build: 'elder' }, { held: 'cane', pitch: 0.95 });
C('grandpa', 'Grandpa', 'Family', 'Grumpy, wise old grandfather with a cane', 'troy', { skin: SK.mid, hair: 'buzz', hairC: '#d8d0c0', beard: 'moustache', top: 'shirt', topC: '#8f9aa8', botC: '#4a4f3c', face: ['glasses'], build: 'elder' }, { held: 'cane', pitch: 0.8, rate: 0.92 });

/* ---------- school ---------- */
C('student_boy', 'Student (boy)', 'School', 'Schoolboy in uniform with a backpack', 'austin', { skin: SK.dark, hair: 'buzz', hairC: '#15110e', top: 'shirt', topC: '#ffffff', extra: ['tie', 'backpack'], hat2: '#e5484d', botC: '#3a4a66', build: 'teen', shoeC: '#1b1b1f' }, { pitch: 1.15 });
C('student_girl', 'Student (girl)', 'School', 'Schoolgirl in uniform with a backpack', 'hannah', { skin: SK.brown, hair: 'braids', hairC: '#15110e', top: 'shirt', topC: '#ffffff', bottom: 'skirt', botC: '#2a3a7a', extra: ['tie', 'backpack'], hat2: '#35b36b', build: 'teen', shoeC: '#1b1b1f', socks: '#ffffff' }, { pitch: 1.2 });
C('teacher_man', 'Mr Bello', 'School', 'Strict but kind male teacher', 'daniel', { skin: SK.brown, hair: 'short', hairC: '#1b1b1f', beard: 'goatee', top: 'shirt', topC: '#cfe3f5', extra: ['tie'], botC: '#4a4f3c', face: ['glasses'] }, { held: 'pointer' });
C('teacher_woman', 'Ms Ada', 'School', 'Patient female teacher', 'diana', { skin: SK.tan, hair: 'bun', hairC: '#3a2416', top: 'shirt', topC: '#b04b8f', bottom: 'skirt', botC: '#3b2f4a', face: ['glasses'] }, { held: 'book' });
C('scientist', 'Dr Quirk', 'School', 'Eccentric scientist or inventor', 'daniel', { skin: SK.tan, hair: 'spiky', hairC: '#d8d0c0', top: 'coat', topC: '#ffffff', top2: '#35b36b', botC: '#4a4f3c', face: ['glasses'] });

/* ---------- village ---------- */
C('villager_man', 'Villager (man)', 'Village', 'Friendly village man in a straw hat', 'austin', { skin: SK.dark, hair: 'none', top: 'tee', topC: '#c9a24a', botC: '#6b5d3f', hat: 'straw', hatC: '#e0b95e', hat2: '#c0392b', shoeC: '#6b4a2b' });
C('villager_woman', 'Villager (woman)', 'Village', 'Village woman in a headwrap and wrapper', 'diana', { skin: SK.dark, hair: 'none', top: 'tee', topC: '#e5484d', bottom: 'wrapper', botC: '#2e8b57', hat: 'gele', hatC: '#ffb02e', hat2: '#e5484d' });
C('village_chief', 'Village Chief', 'Village', 'Elder chief in a flowing agbada and cap', 'troy', { skin: SK.deep, hair: 'none', beard: 'full', hairC: '#d8d0c0', top: 'agbada', topC: '#f4f1e8', top2: '#d8b04a', botC: '#f4f1e8', hat: 'fila', hatC: '#c0392b', hat2: '#d8b04a', shoeC: '#6b4a2b', build: 'elder' }, { held: 'cane', pitch: 0.78, rate: 0.92 });
C('farmer', 'Farmer', 'Village', 'Hard-working farmer with a hoe', 'daniel', { skin: SK.brown, hair: 'none', beard: 'stubble', top: 'overalls', topC: '#e8e2cf', top2: '#3a6ea5', botC: '#3a6ea5', hat: 'straw', hatC: '#e0b95e', hat2: '#c0392b', shoeC: '#5b3a22', boots: true }, { held: 'hoe' });
C('market_woman', 'Market Mama', 'Village', 'Loud, funny market trader', 'diana', { skin: SK.deep, hair: 'none', top: 'tee', topC: '#f2b134', bottom: 'wrapper', botC: '#3b82f6', hat: 'gele', hatC: '#e5484d', hat2: '#ffd23f', build: 'round' }, { held: 'bag' });
C('fisherman', 'Fisherman', 'Village', 'Old sailor type with a beard', 'troy', { skin: SK.brown, hair: 'none', beard: 'full', hairC: '#d8d0c0', top: 'vest', topC: '#e8e2cf', top2: '#5f7a3c', botC: '#3a5a7a', hat: 'boonie', hatC: '#c9b46a', hat2: '#8a7a42', shoeC: '#2f3a22', boots: true });
C('postman', 'Postman', 'Village', 'Cheerful mail carrier', 'austin', { skin: SK.mid, hair: 'short', hairC: '#2a1a10', top: 'uniform', topC: '#4a78c9', top2: '#ffd23f', botC: '#2b3a55', hat: 'cap', hatC: '#4a78c9', hat2: '#ffd23f', extra: ['backpack'] });

/* ---------- law & order ---------- */
C('policeman', 'Policeman', 'Law & order', 'Police officer in uniform with a baton', 'troy', { skin: SK.brown, hair: 'short', hairC: '#15110e', top: 'uniform', topC: '#7fa6e0', top2: '#d8b04a', extra: ['tie', 'badge', 'belt'], botC: '#1f2d52', hat: 'police_cap', hatC: '#1f2d52', hat2: '#ffd23f', shoeC: '#111111', boots: true }, { held: 'baton', pitch: 0.85 });
C('policewoman', 'Policewoman', 'Law & order', 'Police officer, calm and firm', 'diana', { skin: SK.tan, hair: 'pony', hairC: '#2a1a10', top: 'uniform', topC: '#7fa6e0', top2: '#d8b04a', extra: ['tie', 'badge', 'belt'], botC: '#1f2d52', hat: 'police_cap', hatC: '#1f2d52', hat2: '#ffd23f', shoeC: '#111111', boots: true, build: 'slim' }, { held: 'baton' });
C('detective', 'Detective', 'Law & order', 'Trench-coat detective with a hat', 'daniel', { skin: SK.tan, hair: 'short', hairC: '#3a2a1c', beard: 'moustache', top: 'suit', topC: '#8a6a43', top2: '#e9dfc8', extra: ['tie'], botC: '#4b3a28', hat: 'fedora', hatC: '#6b5030', hat2: '#2a1f12' });
C('thief', 'Thief', 'Law & order', 'Sneaky masked thief with a loot bag', 'austin', { skin: SK.mid, hair: 'short', hairC: '#15110e', top: 'jersey', topC: '#1b1b1f', top2: '#f4f4f4', botC: '#1b1b1f', face: ['mask'], hat: 'beanie', hatC: '#1b1b1f', hat2: '#1b1b1f', shoeC: '#111111', build: 'slim' }, { held: 'bag' });
C('judge', 'Judge', 'Law & order', 'Stern judge in black robe and white wig', 'troy', { skin: SK.dark, hair: 'curly', hairC: '#f4f4f4', top: 'robe', topC: '#1b1b1f', top2: '#f4f4f4', botC: '#1b1b1f', face: ['glasses'], build: 'elder' }, { held: 'book', pitch: 0.82 });
C('soldier', 'Soldier', 'Law & order', 'Army soldier in green camo', 'troy', { skin: SK.dark, hair: 'none', top: 'uniform', topC: '#5f6b3a', top2: '#3b4226', extra: ['belt', 'backpack'], botC: '#4b5a2e', hat: 'helmet', hatC: '#4b5a2e', hat2: '#2f3a22', shoeC: '#1d1b19', boots: true, glove: '#1b1b1d', build: 'big' }, { pitch: 0.8 });

/* ---------- rescue, health & work ---------- */
C('firefighter', 'Firefighter', 'Rescue & health', 'Brave firefighter in a red helmet', 'troy', { skin: SK.mid, hair: 'none', top: 'vest', topC: '#2b2f3a', top2: '#ffc933', botC: '#2b2f3a', hat: 'fire_helmet', hatC: '#e5484d', hat2: '#ffd23f', shoeC: '#1b1b1d', boots: true, glove: '#8a5a33', build: 'big' });
C('doctor', 'Doctor', 'Rescue & health', 'Kind doctor in a white coat', 'daniel', { skin: SK.brown, hair: 'short', hairC: '#15110e', top: 'coat', topC: '#ffffff', top2: '#e5484d', extra: ['stethoscope'], botC: '#2f5d8a', face: ['glasses'] }, { held: 'clipboard' });
C('nurse', 'Nurse', 'Rescue & health', 'Caring nurse in scrubs', 'hannah', { skin: SK.tan, hair: 'bun', hairC: '#3a2416', top: 'scrubs', topC: '#3fb6b0', botC: '#3fb6b0', hat: 'nurse_cap', hatC: '#ffffff', hat2: '#e5484d', extra: ['stethoscope'], shoeC: '#ffffff' }, { held: 'clipboard' });
C('chef', 'Chef', 'Work', 'Dramatic chef with a tall hat', 'austin', { skin: SK.tan, hair: 'short', hairC: '#2a1a10', beard: 'moustache', top: 'apron', topC: '#f6f6f2', top2: '#d9d9d2', botC: '#3a3f4a', hat: 'chef', build: 'round' }, { held: 'ladle' });
C('waiter', 'Waiter', 'Work', 'Polite waiter with a bow tie', 'daniel', { skin: SK.mid, hair: 'side', hairC: '#1b1b1f', beard: 'moustache', top: 'suit', topC: '#1b1b1f', top2: '#ffffff', extra: ['bowtie'], botC: '#1b1b1f', shoeC: '#111111' });
C('mechanic', 'Mechanic', 'Work', 'Grease-stained mechanic with a wrench', 'austin', { skin: SK.dark, hair: 'none', beard: 'stubble', top: 'overalls', topC: '#d9d9d9', top2: '#2f6fbf', botC: '#2f6fbf', hat: 'cap', hatC: '#e5484d', hat2: '#c0392b', shoeC: '#3a2a1c', boots: true }, { held: 'wrench' });
C('builder', 'Builder', 'Work', 'Construction worker with a hard hat', 'troy', { skin: SK.mid, hair: 'none', beard: 'stubble', top: 'vest', topC: '#e6e6e6', top2: '#ff8a3d', botC: '#3a4a66', hat: 'hardhat', hatC: '#ffc933', shoeC: '#7a4a24', boots: true, build: 'big' }, { held: 'wrench' });
C('driver', 'Driver', 'Work', 'Bus or taxi driver in a cap', 'austin', { skin: SK.brown, hair: 'none', beard: 'moustache', top: 'uniform', topC: '#9ab4d8', top2: '#d8b04a', extra: ['tie'], botC: '#2b3a55', hat: 'cap', hatC: '#2f5fd0', hat2: '#1f3f99', build: 'round' });
C('pilot', 'Pilot', 'Work', 'Airline pilot with shades', 'daniel', { skin: SK.tan, hair: 'short', hairC: '#3a2416', top: 'uniform', topC: '#f4f4f6', top2: '#d8b04a', extra: ['tie', 'badge'], botC: '#1f2d52', hat: 'police_cap', hatC: '#1f2d52', hat2: '#d8b04a', face: ['shades'] });
C('astronaut', 'Astronaut', 'Work', 'Space explorer in a white suit and helmet', 'diana', { skin: SK.tan, hair: 'none', top: 'spacesuit', topC: '#f4f6fa', top2: '#3b82f6', botC: '#f4f6fa', glove: '#f4f6fa', shoeC: '#c9d0da', glass: true, build: 'big' });
C('businessman', 'Businessman', 'Work', 'Smart businessman with a briefcase', 'daniel', { skin: SK.dark, hair: 'side', hairC: '#1b1b1f', top: 'suit', topC: '#2b3a55', top2: '#ffffff', extra: ['tie'], botC: '#2b3a55', shoeC: '#111111' }, { held: 'briefcase' });
C('businesswoman', 'Businesswoman', 'Work', 'Confident businesswoman', 'diana', { skin: SK.brown, hair: 'bob', hairC: '#15110e', top: 'suit', topC: '#7a2f5a', top2: '#ffffff', bottom: 'skirt', botC: '#7a2f5a', face: ['glasses'], shoeC: '#2a1020' }, { held: 'briefcase' });
C('reporter', 'Reporter', 'Work', 'TV reporter with a microphone', 'austin', { skin: SK.tan, hair: 'side', hairC: '#6b4a2b', top: 'shirt', topC: '#d8e4f0', extra: ['tie', 'camera'], botC: '#3a3f4a' }, { held: 'mic' });
C('footballer', 'Footballer', 'Work', 'Football player in a red kit', 'austin', { skin: SK.deep, hair: 'buzz', hairC: '#15110e', top: 'jersey', topC: '#e5484d', top2: '#ffffff', bottom: 'shorts', botC: '#ffffff', socks: '#e5484d', shoeC: '#1b1b1f' }, { held: 'ball' });
C('musician', 'Musician', 'Work', 'Cool singer with shades and an afro', 'troy', { skin: SK.dark, hair: 'afro', hairC: '#15110e', top: 'shirt', topC: '#7a4cb0', extra: ['medal'], botC: '#1b1b1f', face: ['shades'] }, { held: 'mic' });
C('painter', 'Painter', 'Work', 'Artist in a beret and apron', 'daniel', { skin: SK.tan, hair: 'short', hairC: '#2a1a10', beard: 'moustache', top: 'apron', topC: '#f4efe2', top2: '#e5484d', botC: '#3a3f4a', hat: 'beret', hatC: '#e5484d' });

/* ---------- fantasy & royalty ---------- */
C('king', 'King', 'Fantasy & royalty', 'Proud king with a crown and staff', 'troy', { skin: SK.tan, hair: 'short', hairC: '#d8d0c0', beard: 'full', top: 'robe', topC: '#7a1f3d', top2: '#f4f4f4', botC: '#7a1f3d', hat: 'crown', hatC: '#ffc933', build: 'big' }, { held: 'staff', pitch: 0.78 });
C('queen', 'Queen', 'Fantasy & royalty', 'Elegant queen in a purple gown', 'diana', { skin: SK.brown, hair: 'long', hairC: '#3a2416', top: 'dress', topC: '#a06bff', bottom: 'skirt', botC: '#a06bff', skirtFlare: true, hat: 'crown', hatC: '#ffc933', extra: ['sash'], hat2: '#ffd23f' });
C('princess', 'Princess', 'Fantasy & royalty', 'Young princess in a pink gown', 'hannah', { skin: SK.light, hair: 'long', hairC: '#ffd84d', top: 'dress', topC: '#ff8fc1', bottom: 'skirt', botC: '#ff8fc1', skirtFlare: true, hat: 'crown', hatC: '#ffc933', build: 'teen', face: ['blush'] }, { pitch: 1.2 });
C('knight', 'Knight', 'Fantasy & royalty', 'Armoured knight with a sword', 'troy', { skin: SK.tan, hair: 'none', top: 'armor', topC: '#aeb6c4', top2: '#d6dbe6', botC: '#8a93a3', hat: 'knight_helm', hatC: '#aeb6c4', hat2: '#e5484d', shoeC: '#6b7280', boots: true, glove: '#8a93a3', build: 'big' }, { held: 'cutlass', pitch: 0.8 });
C('wizard', 'Wizard', 'Fantasy & royalty', 'Old wizard with a long beard and staff', 'troy', { skin: SK.tan, hair: 'none', beard: 'long', hairC: '#f4f4f4', top: 'robe', topC: '#3b4a9a', top2: '#ffd84d', botC: '#3b4a9a', hat: 'wizard', hatC: '#3b4a9a', hat2: '#ffd84d', build: 'elder' }, { held: 'staff', pitch: 0.8 });
C('witch', 'Witch', 'Fantasy & royalty', 'Green-skinned witch with a pointy hat', 'diana', { skin: '#8fbf8a', hair: 'long', hairC: '#2a2a35', top: 'robe', topC: '#2a1f3d', top2: '#7a4cb0', botC: '#2a1f3d', hat: 'witch', hatC: '#1b1b22', hat2: '#7a4cb0' }, { held: 'staff', pitch: 1.1 });
C('pirate', 'Pirate', 'Fantasy & royalty', 'Pirate captain with an eyepatch and cutlass', 'austin', { skin: SK.mid, hair: 'none', beard: 'full', hairC: '#2a1a10', top: 'shirt', topC: '#e8e2cf', extra: ['belt'], botC: '#5b3a22', hat: 'pirate', hatC: '#1b1b1f', face: ['eyepatch'], shoeC: '#2a1a10', boots: true }, { held: 'cutlass', pitch: 0.85 });
C('ninja', 'Ninja', 'Fantasy & royalty', 'Silent ninja in black', 'daniel', { skin: SK.tan, hair: 'none', top: 'shirt', topC: '#1b1b22', extra: ['belt'], botC: '#1b1b22', hat: 'ninja', hatC: '#1b1b22', hat2: '#e5484d', shoeC: '#1b1b22', build: 'slim' }, { held: 'cutlass' });
C('cowboy', 'Cowboy', 'Fantasy & royalty', 'Dusty cowboy in a big hat', 'troy', { skin: SK.mid, hair: 'short', hairC: '#3a2a1c', beard: 'moustache', top: 'shirt', topC: '#b8443a', extra: ['scarf'], hat2: '#ffd23f', botC: '#3a5a8a', hat: 'cowboy', hatC: '#8a5a33', shoeC: '#5b3a22', boots: true });
C('clown', 'Clown', 'Fantasy & royalty', 'Silly clown with a red nose', 'austin', { skin: '#fff0e0', hair: 'none', top: 'jersey', topC: '#e5484d', top2: '#ffd23f', extra: ['bowtie'], botC: '#3b82f6', hat: 'clown', hatC: '#35e0a1', face: ['clownnose'], shoeC: '#ffd23f', build: 'round' }, { pitch: 1.15 });
C('bolt', 'Bolt', 'Fantasy & royalty', 'Deadpan little robot', 'autumn', { animal: 'robot', skin: '#d5defc', topC: '#3f66f0', botC: '#3f66f0', hat2: '#ffd23f', build: 'small' }, { pitch: 0.8, rate: 0.95 });
C('alien', 'Zog', 'Fantasy & royalty', 'Curious green alien from space', 'autumn', { animal: 'alien', skin: '#8fe0a0', top: 'jersey', topC: '#7a4cb0', top2: '#6dffb0', botC: '#5a3a9a', hat2: '#ffd23f', shoeC: '#3a2a6a', build: 'small' }, { pitch: 1.4 });
C('zombie', 'Zombie', 'Fantasy & royalty', 'Slow, groaning zombie in torn clothes', 'troy', { skin: '#8fbf8a', hair: 'short', hairC: '#3a3a2a', top: 'rags', topC: '#6b5a4a', botC: '#3a4a66', face: ['scar'], shoeC: '#2a2420' }, { pitch: 0.7, rate: 0.9 });
C('ghost', 'Ghost', 'Fantasy & royalty', 'Floating ghost in a white sheet', 'autumn', { skin: '#f4f6ff', hair: 'none', top: 'sheet', topC: '#f4f6ff', botC: '#f4f6ff', float: true }, { pitch: 1.2 });
C('vampire', 'Vampire', 'Fantasy & royalty', 'Pale vampire with a cape and fangs', 'daniel', { skin: '#e8e4ee', hair: 'side', hairC: '#0e0e12', top: 'suit', topC: '#1b1b22', top2: '#b01e3a', botC: '#1b1b22', face: ['fangs'], cape: '#7a1020', shoeC: '#111111' }, { pitch: 0.82 });
C('mummy', 'Mummy', 'Fantasy & royalty', 'Bandaged mummy from a tomb', 'troy', { skin: '#e8e2cf', hair: 'none', top: 'wraps', topC: '#e8e2cf', botC: '#e8e2cf', hat: 'wraps', hatC: '#e8e2cf', shoeC: '#d6cfb6' }, { pitch: 0.75 });

/* ---------- creatures (they stand and talk like people) ---------- */
const animal = (id, name, role, voice, look, o = {}) => C(id, name, 'Creatures', role, voice, { animal: id, tail: true, hair: 'none', ...look }, o);
animal('kit', 'Kit', 'Sassy pink cat', 'hannah', { skin: '#d8457d', fur2: '#ffd6e4', fur3: '#8a2250', topC: '#8a2250', botC: '#5a1a38', face: [] }, { pitch: 1.35 });
animal('dog', 'Rex the Dog', 'Loyal, excitable dog', 'austin', { skin: '#c98f56', fur2: '#f2dcb5', fur3: '#8a5a2e', topC: '#3b82f6', botC: '#2b3038' }, { pitch: 1.1 });
animal('bear', 'Bruno the Bear', 'Big, gentle bear', 'troy', { skin: '#8a5a33', fur2: '#d9b48a', fur3: '#5b3a22', topC: '#e5484d', botC: '#3a3f4a', build: 'big' }, { pitch: 0.75 });
animal('panda', 'Pan the Panda', 'Chilled-out panda', 'daniel', { skin: '#f4f4f4', fur2: '#ffffff', fur3: '#1b1b1f', topC: '#35b36b', botC: '#2b3038', build: 'round' }, { pitch: 0.95 });
animal('rabbit', 'Hazel the Rabbit', 'Quick, nervous rabbit', 'hannah', { skin: '#f0e6e0', fur2: '#ffffff', fur3: '#ffb3c4', topC: '#f2b134', botC: '#3a4a66' }, { pitch: 1.3 });
animal('pig', 'Penny the Pig', 'Cheerful pig who loves food', 'diana', { skin: '#ffb3c4', topC: '#3b82f6', botC: '#2f5d8a', build: 'round' }, { pitch: 1.1 });
animal('lion', 'Leo the Lion', 'Proud lion, king of the jungle', 'troy', { skin: '#e0a040', fur2: '#f2d9a0', fur3: '#8a4a1a', topC: '#7a1f3d', botC: '#3a3f4a', build: 'big' }, { pitch: 0.72 });
animal('monkey', 'Max the Monkey', 'Mischievous monkey', 'austin', { skin: '#8a5a33', fur2: '#f2d2a8', fur3: '#5b3a22', topC: '#ffb02e', botC: '#2f5d8a', build: 'small' }, { pitch: 1.25 });
animal('cow', 'Daisy the Cow', 'Calm, motherly cow', 'diana', { skin: '#f4f4f4', fur2: '#ffc0cb', fur3: '#2b2b2b', topC: '#12a67a', botC: '#3a3f4a', build: 'round' }, { pitch: 0.95 });
animal('goat', 'Billy the Goat', 'Stubborn village goat', 'austin', { skin: '#e8e0d0', fur2: '#f6f0e4', fur3: '#b8aa90', topC: '#d9a441', botC: '#5b4a37' }, { pitch: 1.05 });
animal('elephant', 'Ella the Elephant', 'Wise, never-forgets elephant', 'diana', { skin: '#a6b0c0', fur3: '#8a94a6', topC: '#ff8a3d', botC: '#3a3f4a', build: 'big' }, { pitch: 0.8 });


/* ---------- magic & Christmas ---------- */
const magic = (id, name, role, voice, look, o = {}) => C(id, name, 'Magic & Christmas', role, voice, look, o);
magic('santa', 'Santa', 'Jolly Santa Claus with a big white beard', 'troy', { skin: SK.light, hair: 'none', hairC: '#ffffff', top: 'robe', topC: '#d7263d', top2: '#ffffff', botC: '#d7263d', hat: 'santa', hatC: '#d7263d', hat2: '#ffffff', face: ['blush', 'santabeard'], extra: ['belt'], shoeC: '#1b1b1f', build: 'big' }, { pitch: 0.85 });
magic('mrs_claus', 'Mrs Claus', 'Warm, clever Mrs Claus', 'diana', { skin: SK.light, hair: 'bun', hairC: '#f4f4f4', top: 'dress', topC: '#c1121f', top2: '#ffffff', bottom: 'skirt', botC: '#c1121f', face: ['glasses', 'blush'], build: 'round' });
magic('elf_boy', 'Pip the Elf', 'Speedy little Christmas elf', 'austin', { skin: SK.light, hair: 'short', hairC: '#b5651d', top: 'shirt', topC: '#1f9d55', top2: '#ffd23f', botC: '#c1121f', hat: 'elfhat', hatC: '#1f9d55', hat2: '#c1121f', face: ['elfears', 'blush'], extra: ['belt'], shoeC: '#c1121f', build: 'kid' }, { pitch: 1.45 });
magic('elf_girl', 'Tinsel the Elf', 'Bossy little elf girl', 'hannah', { skin: SK.tan, hair: 'pony', hairC: '#7a2e12', top: 'dress', topC: '#c1121f', bottom: 'skirt', botC: '#1f9d55', hat: 'elfhat', hatC: '#c1121f', hat2: '#1f9d55', face: ['elfears', 'blush'], shoeC: '#1f9d55', build: 'kid' }, { pitch: 1.5 });
magic('forest_elf', 'Elowen', 'Graceful forest elf archer', 'diana', { skin: SK.pale, hair: 'long', hairC: '#e8e4c8', top: 'vest', topC: '#2f6b3f', top2: '#8a6a43', botC: '#4a5a32', face: ['elfears'], extra: ['belt', 'capeback'], hat2: '#1f4d2c', build: 'slim' });
magic('fairy', 'Luma the Fairy', 'Tiny sparkly fairy with wings', 'hannah', { skin: SK.brown, hair: 'bun', hairC: '#ff5db1', top: 'dress', topC: '#b07cff', bottom: 'skirt', botC: '#ff9de2', skirtFlare: true, face: ['elfears', 'blush'], wings: '#bfefff', float: true, build: 'kid' }, { pitch: 1.55 });
magic('dragon', 'Ember the Dragon', 'Long Chinese dragon, dramatic and loud', 'troy', { animal: 'long', serpent: true, mouthZ: -0.202, mouthY: -0.078, mane: '#ff7a2f', hair: 'none', skin: '#2f9e5b', fur2: '#ffe08a', fur3: '#1f6b3f', topC: '#2f9e5b', botC: '#27804a', shoeC: '#1f6b3f', build: 'big', size: 1.15 }, { pitch: 0.65 });
magic('baby_dragon', 'Sizzle', 'Clumsy baby dragon who sneezes fire', 'hannah', { animal: 'long', serpent: true, mouthZ: -0.202, mouthY: -0.078, mane: '#ffd23f', hair: 'none', skin: '#ff7a45', fur2: '#ffe8b0', fur3: '#b8431f', topC: '#ff7a45', botC: '#e0602e', build: 'kid' }, { pitch: 1.45 });
magic('ice_dragon', 'Frostbite', 'Grumpy ice dragon', 'daniel', { animal: 'long', serpent: true, mouthZ: -0.202, mouthY: -0.078, mane: '#ffffff', hair: 'none', skin: '#7ec8f2', fur2: '#eefaff', fur3: '#3d7fb5', topC: '#7ec8f2', botC: '#5aa6d8', build: 'big' }, { pitch: 0.75 });
magic('reindeer', 'Comet', 'Excitable reindeer with a red nose', 'austin', { animal: 'reindeer', tail: true, hair: 'none', skin: '#8a5a33', fur2: '#e8caa0', fur3: '#c9a36b', topC: '#8a5a33', botC: '#6b4128' }, { pitch: 1.2 });
magic('unicorn', 'Nova the Unicorn', 'Proud rainbow unicorn', 'diana', { animal: 'unicorn', tail: true, tailC: '#ff7ac8', hair: 'none', skin: '#fdf6ff', fur2: '#ffd6ef', fur3: '#b07cff', topC: '#fdf6ff', botC: '#e9d8ff' }, { pitch: 1.2 });
magic('snowman', 'Chilly the Snowman', 'Cheerful snowman who fears the sun', 'daniel', { animal: 'snowman', hair: 'none', skin: '#f6fbff', topC: '#f6fbff', botC: '#e8f2fa', shoeC: '#dfeaf4', glove: '#7a4a26', extra: ['scarf'], hat2: '#d7263d', build: 'round' }, { pitch: 1.1 });
magic('gingerbread', 'Ginger', 'Sassy gingerbread man', 'austin', { animal: 'gingerbread', hair: 'none', skin: '#b5712f', topC: '#b5712f', botC: '#a5642a', shoeC: '#ffffff', top2: '#ffffff', extra: ['bowtie'], build: 'small' }, { pitch: 1.35 });
magic('yeti', 'Boulder the Yeti', 'Huge shy yeti', 'troy', { animal: 'yeti', hair: 'none', skin: '#eef4fb', fur2: '#9fc3e8', fur3: '#c9d8ea', topC: '#eef4fb', botC: '#dbe7f4', shoeC: '#c9d8ea', build: 'big', size: 1.2 }, { pitch: 0.6 });
magic('genie', 'Zazu the Genie', 'Loud wish-granting genie', 'austin', { skin: '#4db8ff', hair: 'none', beard: 'goatee', hairC: '#101a3a', top: 'vest', topC: '#7a3fc0', top2: '#ffd23f', botC: '#ffb02e', face: ['elfears'], extra: ['belt'], float: true, build: 'big' }, { pitch: 1.1 });
magic('dwarf', 'Thorin the Dwarf', 'Gruff dwarf miner', 'troy', { skin: SK.tan, hair: 'none', beard: 'long', hairC: '#c1561d', top: 'armor', topC: '#8a93a3', top2: '#c9a24a', botC: '#5b3a22', hat: 'helmet', hatC: '#aeb6c4', hat2: '#c9a24a', build: 'round', size: 0.8 }, { pitch: 0.8 });
magic('ogre', 'Mugg the Ogre', 'Gentle giant ogre', 'troy', { skin: '#8fae5a', hair: 'none', top: 'rags', topC: '#7a5a3a', botC: '#4a3a2a', face: ['horns', 'fangs'], build: 'big', size: 1.3 }, { pitch: 0.6 });
magic('gamer', 'Max the Gamer', 'Excited kid glued to video games', 'austin', { skin: SK.mid, hair: 'spiky', hairC: '#2a1a10', top: 'hoodie', topC: '#3b82f6', botC: '#2b3038', hat: 'headset', shoeC: '#e5484d', build: 'kid' }, { pitch: 1.3 });
magic('gamer_girl', 'Zee', 'Competitive girl gamer', 'hannah', { skin: SK.dark, hair: 'braids', hairC: '#15110e', top: 'hoodie', topC: '#ff5d8f', botC: '#3a3f4a', hat: 'headset', shoeC: '#ffffff', build: 'kid' }, { pitch: 1.3 });

/* ---------- exports ---------- */
const DEFAULT_LOOK = { skin: '#c98f66', hair: 'short', hairC: '#15110e', top: 'tee', topC: '#3f6fb5', botC: '#2b3038' };
export const CAST_LIST = LIST.map((c) => ({ ...c, look: { ...DEFAULT_LOOK, ...c.look } }));
export const CAST_IDS = CAST_LIST.map((c) => c.id);
export const CAST_BY_ID = new Map(CAST_LIST.map((c) => [c.id, c]));
export const CAST_GROUPS = [...new Set(CAST_LIST.map((c) => c.group))];
export const ALIAS = { stick: 'tom', cap: 'captain', hero: 'captain', robot: 'bolt', cat: 'kit' };
export const castId = (id) => { const k = String(id || '').toLowerCase().trim(); return CAST_BY_ID.has(k) ? k : ALIAS[k] || null; };

const HAT2D = { straw: 'straw', cap: 'cap', hardhat: 'hardhat', chef: 'chef', graduation: 'graduation', crown: 'crown' };
const HELD2D = { cutlass: 'cutlass', hoe: 'hoe', pointer: 'pointer', book: 'book', phone: 'phone', mic: 'mic', flag: 'flag', ball: 'ball', baton: 'pointer', cane: 'pointer' };
/* 2D look-alikes: used for the editor thumbnails and as a safety net if WebGL / three.js is unavailable. */
export const CHARACTERS = CAST_LIST.map((c) => {
  const L = c.look, an = L.animal;
  return { id: c.id, name: c.name, role: c.role, group: c.group, color: L.topC, fill: L.skin, accent: L.botC, ink: '#2a1408',
    style: an === 'robot' ? 'robot' : an === 'cat' ? 'cat' : an === 'alien' ? 'bean' : 'bean', hat2d: HAT2D[L.hat] || null, held2d: HELD2D[c.held] || null, look: L };
});
