import React, { useEffect, useState } from 'react';
import {
  Baby,
  Cookie,
  Heart,
  Send,
  Sparkles,
  Star,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { soundFX } from '../utils/sound';

interface PlayroomModalProps {
  playerName: string;
  onClose: () => void;
  onAddScales: (amount: number) => void;
  onAddXp: (amount: number) => void;
}

interface DragonetData {
  id: string;
  name: string;
  species: string;
  level: number;
  color: string;
  mood: string;
  favoriteToy: string;
  dialogueHistory: Array<{ sender: 'player' | 'dragonet'; text: string }>;
  affection: number;
  isFriend: boolean;
}

interface PlayEvent {
  id: string;
  text: string;
  accent: string;
}

const INITIAL_DRAGONETS: DragonetData[] = [
  {
    id: 'baby-emberling',
    name: 'Emberling',
    species: 'Ruby Fire Dragonet',
    level: 3,
    color: '#F97316',
    mood: 'Playing Tag',
    favoriteToy: 'Sparkling Coal Ball',
    dialogueHistory: [
      { sender: 'dragonet', text: 'rawrrr!! catch me Frostpuff!! wanna play tag with us too?!' },
    ],
    affection: 72,
    isFriend: true,
  },
  {
    id: 'baby-frostpuff',
    name: 'Frostpuff',
    species: 'Frostglide Dragonet',
    level: 2,
    color: '#38BDF8',
    mood: 'Giggling',
    favoriteToy: 'Plush Block Tower',
    dialogueHistory: [
      { sender: 'dragonet', text: 'hehee Emberling & Sparky are zooming around my block fort!!' },
    ],
    affection: 80,
    isFriend: true,
  },
  {
    id: 'baby-sparky',
    name: 'Sparky',
    species: 'Starlight Dragonet',
    level: 4,
    color: '#C084FC',
    mood: 'Tossing Glow-Ball',
    favoriteToy: 'Glow Yarn Ball',
    dialogueHistory: [
      { sender: 'dragonet', text: 'boing!! pass the yarn ball over here Pipkin!!' },
    ],
    affection: 65,
    isFriend: false,
  },
  {
    id: 'baby-bramble',
    name: 'Bramble',
    species: 'Blossom Dragonet',
    level: 2,
    color: '#34D399',
    mood: 'Sharing Berries',
    favoriteToy: 'Sunflower Rattle',
    dialogueHistory: [
      { sender: 'dragonet', text: 'sharing ember berries with Pebble! want one?!' },
    ],
    affection: 58,
    isFriend: false,
  },
  {
    id: 'baby-pipkin',
    name: 'Pipkin',
    species: 'Sun-Drake Baby',
    level: 2,
    color: '#FBBF24',
    mood: 'Goofy Tumbles',
    favoriteToy: 'Bouncy Star Ring',
    dialogueHistory: [
      { sender: 'dragonet', text: 'watch my triple wing-flip everyone!! wheee!!' },
    ],
    affection: 62,
    isFriend: false,
  },
  {
    id: 'baby-pebble',
    name: 'Pebble',
    species: 'Cushion Drake',
    level: 1,
    color: '#F472B6',
    mood: 'Rolling in Cushions',
    favoriteToy: 'Velvet Pillow Pile',
    dialogueHistory: [
      { sender: 'dragonet', text: '*plop!* hey look SkyGuide_Kai dropped by to say hi!!' },
    ],
    affection: 75,
    isFriend: false,
  },
];

const AUTONOMOUS_PLAY_SCENES: Array<{ text: string; accent: string }> = [
  { text: 'Emberling tagged Frostpuff around the Playroom toy blocks!', accent: '#F97316' },
  { text: 'Sparky & Pipkin bounced the red glow-ball across the rug!', accent: '#C084FC' },
  { text: 'Bramble shared crisp Sun-Berries with Pebble on the cushion mat!', accent: '#34D399' },
  { text: 'SkyGuide_Kai (Visitor Bot) cheered & waved at the baby dragonets!', accent: '#38BDF8' },
  { text: 'MochiBeans_ (Visitor Bot) joined a silly group spin-dance with Frostpuff!', accent: '#F472B6' },
  { text: 'All 6 baby dragonets let out tiny synchronized squeak-roars!', accent: '#FDE047' },
];

export const PlayroomModal: React.FC<PlayroomModalProps> = ({
  playerName,
  onClose,
  onAddScales,
  onAddXp,
}) => {
  const [dragonets, setDragonets] = useState<DragonetData[]>(INITIAL_DRAGONETS);
  const [selectedDragonetId, setSelectedDragonetId] = useState<string>('baby-emberling');
  const [chatInput, setChatInput] = useState('');
  const [playFeed, setPlayFeed] = useState<PlayEvent[]>(() => [
    { id: 'pf-1', text: 'Emberling & Frostpuff started a game of Courtyard Tag!', accent: '#F97316' },
    { id: 'pf-2', text: 'Sparky tossed the glow-ball to Pipkin while Bramble cheered!', accent: '#38BDF8' },
  ]);

  const selectedDragonet =
    dragonets.find((d) => d.id === selectedDragonetId) || dragonets[0];

  // Live Playroom activity pulse showing baby dragonets & visiting bots interacting with each other!
  useEffect(() => {
    const timer = window.setInterval(() => {
      const scene =
        AUTONOMOUS_PLAY_SCENES[Math.floor(Math.random() * AUTONOMOUS_PLAY_SCENES.length)];
      setPlayFeed((prev) => [
        { id: `pf-${Date.now()}`, text: scene.text, accent: scene.accent },
        ...prev.slice(0, 5),
      ]);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  const handleGroupPlay = (kind: 'ball' | 'tag' | 'bot_visit') => {
    soundFX.playEmote();
    const who = playerName || 'Pip';
    if (kind === 'ball') {
      setPlayFeed((prev) => [
        {
          id: `pf-${Date.now()}`,
          text: `${who} tossed the bouncy glow-ball! All 6 dragonets scrambled after it!`,
          accent: '#F43F5E',
        },
        ...prev.slice(0, 5),
      ]);
    } else if (kind === 'tag') {
      setPlayFeed((prev) => [
        {
          id: `pf-${Date.now()}`,
          text: `${who} yelled "TAG!" — Emberling & Sparky zoomed circles with everyone!`,
          accent: '#FBBF24',
        },
        ...prev.slice(0, 5),
      ]);
    } else {
      setPlayFeed((prev) => [
        {
          id: `pf-${Date.now()}`,
          text: `CozyHoard99 & doodle_drake42 waved from the Playroom doorway & tossed treats!`,
          accent: '#34D399',
        },
        ...prev.slice(0, 5),
      ]);
    }
    onAddXp(12);
  };

  const handleSendChat = (text: string) => {
    if (!text.trim() || !selectedDragonet) return;
    const clean = text.trim();
    setChatInput('');

    const babyResponses = [
      `*giggles & flaps wings* ${selectedDragonet.name} loves playing with you & the others!!`,
      `wheee!! wanna play tag around the cushion fort next?!`,
      `*chases Sparky in a happy circle* tag! now everyone's it!!`,
      `yay!! u and the other bots make this playroom so fun!!`,
    ];
    const reply = babyResponses[Math.floor(Math.random() * babyResponses.length)];

    setDragonets((prev) =>
      prev.map((d) =>
        d.id !== selectedDragonet.id
          ? d
          : {
              ...d,
              dialogueHistory: [
                ...d.dialogueHistory.slice(-10),
                { sender: 'player', text: clean },
                { sender: 'dragonet', text: reply },
              ],
              affection: Math.min(100, d.affection + 5),
            }
      )
    );
    soundFX.playEmote();
    onAddXp(8);
  };

  const handleDragonetEmote = (emoteIcon: string) => {
    soundFX.playEmote();
    const emoteLines: Record<string, string> = {
      '👋': '*waves tiny claws enthusiastically at you & Sparky*',
      '❤️': '*nuzzles warmly against your wings!*',
      '🔥': '*puffs a cute sparkle smoke-ring!*',
      '💃': '*leads all the dragonets in a tiny circle dance*',
      '⚡': '*lets out a tiny squeaky baby roar: pip-rawr!*',
    };
    const reply = emoteLines[emoteIcon] || '*chirps happily*';

    setDragonets((prev) =>
      prev.map((d) =>
        d.id !== selectedDragonet.id
          ? d
          : {
              ...d,
              dialogueHistory: [
                ...d.dialogueHistory.slice(-10),
                { sender: 'player', text: `${emoteIcon} (Emote)` },
                { sender: 'dragonet', text: reply },
              ],
              affection: Math.min(100, d.affection + 6),
            }
      )
    );
  };

  const toggleFriendDragonet = (id: string) => {
    soundFX.playGem();
    setDragonets((prev) =>
      prev.map((d) => (d.id === id ? { ...d, isFriend: !d.isFriend } : d))
    );
  };

  const handlePetDragonet = () => {
    soundFX.playGem();
    setDragonets((prev) =>
      prev.map((d) =>
        d.id === selectedDragonet.id ? { ...d, affection: Math.min(100, d.affection + 12) } : d
      )
    );
    onAddScales(5);
    onAddXp(15);
  };

  const handleFeedDragonet = () => {
    soundFX.playCoin();
    setDragonets((prev) =>
      prev.map((d) =>
        d.id === selectedDragonet.id ? { ...d, affection: Math.min(100, d.affection + 15) } : d
      )
    );
    onAddXp(20);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-end p-3 sm:p-5 select-none font-sans">
      <div className="pointer-events-auto bg-slate-900/95 backdrop-blur-md border border-sky-500/45 rounded-3xl max-w-3xl w-full h-[85vh] max-h-[690px] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950/85 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
              <Baby className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-100">
                Dragonet&apos;s Playroom
              </h2>
              <p className="text-[11px] text-slate-400">
                East Gateway · Baby dragonets play &amp; interact with each other, Courtyard bots, and players!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Live Dragonet & Bot Group Play Banner */}
          <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
                <Users className="w-4 h-4" />
                Live Playroom Interactions (Dragonets &amp; Bots)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleGroupPlay('ball')}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-[11px] font-bold text-rose-200 cursor-pointer"
                >
                  Toss Glow-Ball
                </button>
                <button
                  type="button"
                  onClick={() => handleGroupPlay('tag')}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-[11px] font-bold text-amber-200 cursor-pointer"
                >
                  Play Group Tag
                </button>
                <button
                  type="button"
                  onClick={() => handleGroupPlay('bot_visit')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 text-[11px] font-bold text-emerald-200 cursor-pointer"
                >
                  Invite Bots Over
                </button>
              </div>
            </div>
            <div className="space-y-1 max-h-20 overflow-y-auto">
              {playFeed.map((ev) => (
                <div key={ev.id} className="text-[11px] flex items-center gap-2 text-slate-300">
                  <Sparkles className="w-3 h-3 shrink-0" style={{ color: ev.accent }} />
                  <span>{ev.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Baby Dragonet List */}
            <div className="md:col-span-5 space-y-2">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Baby Dragonets ({dragonets.length})
              </h3>
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                {dragonets.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDragonetId(d.id)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      selectedDragonet.id === d.id
                        ? 'bg-sky-500/15 border-sky-400/65 shadow-lg'
                        : 'bg-slate-950/65 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className="w-9 h-9 rounded-full border-2 flex items-center justify-center text-[11px] font-bold shrink-0"
                      style={{
                        backgroundColor: `${d.color}22`,
                        borderColor: d.color,
                        color: d.color,
                      }}
                    >
                      Lv.{d.level}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100 truncate">
                        <span>{d.name}</span>
                        {d.isFriend && <Star className="w-3 h-3 text-amber-300 fill-amber-300" />}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {d.mood} · {d.favoriteToy}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Individual Dragonet Interaction Card */}
            <div className="md:col-span-7 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-10 h-10 rounded-xl border-2 flex items-center justify-center text-lg"
                    style={{
                      backgroundColor: `${selectedDragonet.color}22`,
                      borderColor: selectedDragonet.color,
                    }}
                  >
                    🐲
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                      {selectedDragonet.name}
                      <span className="text-[10px] font-semibold text-amber-300">
                        Lv.{selectedDragonet.level}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {selectedDragonet.species} · <span className="text-emerald-300">{selectedDragonet.mood}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFriendDragonet(selectedDragonet.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      selectedDragonet.isFriend
                        ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                    }`}
                  >
                    {selectedDragonet.isFriend ? (
                      <>
                        <UserCheck className="w-3 h-3" /> Friend
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3 h-3" /> Add
                      </>
                    )}
                  </button>
                  <div className="flex items-center gap-1 text-xs font-bold text-rose-300">
                    <Heart className="w-3.5 h-3.5 fill-rose-400" />
                    {selectedDragonet.affection}%
                  </div>
                </div>
              </div>

              <div className="my-2.5 max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {selectedDragonet.dialogueHistory.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.sender === 'player' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs leading-snug ${
                        msg.sender === 'player'
                          ? 'bg-amber-400 text-slate-950 font-medium'
                          : 'bg-slate-900 border border-slate-700 text-slate-200'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between py-1.5 border-t border-slate-800/80 mb-2">
                <span className="text-[10px] font-semibold text-slate-400">Emotes:</span>
                <div className="flex items-center gap-1">
                  {['👋', '❤️', '🔥', '💃', '⚡'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handleDragonetEmote(em)}
                      className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-2.5">
                <button
                  type="button"
                  onClick={handlePetDragonet}
                  className="py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5 text-rose-400" /> Pet (+5 Scales)
                </button>
                <button
                  type="button"
                  onClick={handleFeedDragonet}
                  className="py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Cookie className="w-3.5 h-3.5 text-amber-400" /> Berry Snack (+20 XP)
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat(chatInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={`Chat with ${selectedDragonet.name}...`}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="p-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
