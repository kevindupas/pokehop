using System.Buffers.Binary;
using PKHeX.Core;

// Fake saves for the documentation screenshots, all generated with PKHeX.Core from real encounters.
// Usage: dotnet run --project tools/DemoSaves -- <output folder>
// The folder must not exist yet or be empty: nothing is ever written over an existing file.

if (args.Length != 1)
{
    Console.Error.WriteLine("Usage: DemoSaves <output folder>");
    return 1;
}
var dir = Path.GetFullPath(args[0]);
Directory.CreateDirectory(dir);
if (Directory.EnumerateFileSystemEntries(dir).Any())
{
    Console.Error.WriteLine($"{dir} is not empty.");
    return 1;
}

const string Trainer = "HOP";

// Emerald: a full box 1 and a few in box 2. Wingull knows Fly (an HM, to show the fix),
// Zigzagoon holds a Potion.
var emerald = new SAV3E(RawGen3(emerald: true)) { OT = Trainer, TID16 = 24680, SID16 = 13579, Language = (int)LanguageID.English };
Fill(emerald, GameVersion.E, 0,
    Species.Treecko, Species.Zigzagoon, Species.Wurmple, Species.Poochyena, Species.Taillow, Species.Lotad,
    Species.Seedot, Species.Ralts, Species.Wingull, Species.Shroomish, Species.Makuhita, Species.Nosepass,
    Species.Skitty, Species.Aron, Species.Electrike, Species.Roselia, Species.Gulpin, Species.Carvanha,
    Species.Numel, Species.Spoink, Species.Trapinch, Species.Swablu, Species.Zangoose, Species.Seviper,
    Species.Barboach, Species.Corphish, Species.Baltoy, Species.Feebas, Species.Kecleon, Species.Absol);
Fill(emerald, GameVersion.E, 1, Species.Marill, Species.Geodude, Species.Tentacool, Species.Magikarp, Species.Spheal);
Edit(emerald, Species.Zigzagoon, pk => pk.HeldItem = 13);
// Fixable ones, to fix one by one or all at once: Wingull knows Fly, Marill knows Surf.
Edit(emerald, Species.Wingull, pk => Teach(pk, Move.Fly));
Edit(emerald, Species.Marill, pk => Teach(pk, Move.Surf));
Played(emerald, 61, 873_210);
emerald.Badges = 0xFF;
emerald.NationalDex = true;
Dex(emerald, seen: 212, caught: 178, from: 252);
Save(emerald, "Emerald.sav");

// FireRed: Kanto Pokémon in box 1.
var fireRed = new SAV3FRLG(RawGen3(emerald: false)) { OT = Trainer, TID16 = 24680, SID16 = 13579, Language = (int)LanguageID.English };
fireRed.Version = GameVersion.FR;
Fill(fireRed, GameVersion.FR, 0,
    Species.Charmander, Species.Pidgey, Species.Rattata, Species.Caterpie, Species.Pikachu, Species.Oddish,
    Species.Psyduck, Species.Growlithe, Species.Abra, Species.Geodude, Species.Ponyta, Species.Magnemite);
// Fixable too: Psyduck knows Surf, Pidgey holds an Orange Mail.
Edit(fireRed, Species.Psyduck, pk => Teach(pk, Move.Surf));
Edit(fireRed, Species.Pidgey, pk => pk.HeldItem = 121);
Played(fireRed, 38, 245_600);
fireRed.Badges = 0xFF;
Dex(fireRed, seen: 131, caught: 104, from: 1);
Save(fireRed, "FireRed.sav");

// Black: box 1 already holds a few Pokémon (to show that they are never overwritten).
var black = new SAV5BW { OT = Trainer, TID16 = 11223, SID16 = 44556, Language = (int)LanguageID.English, Version = GameVersion.B };
black.Zukan.IsNationalDexUnlocked = true;
Fill(black, GameVersion.B, 0, Species.Snivy, Species.Patrat, Species.Lillipup, Species.Purrloin);
Played(black, 27, 158_400);
black.Misc.Badges = 0xFF;
Dex(black, seen: 141, caught: 112, from: 494);
Save(black, "Black.sav");

// Crystal: box 1 of the current box (the one Poké Transporter reads).
var crystal = new SAV2(LanguageID.English, GameVersion.C) { OT = Trainer, TID16 = 24680 };
Fill(crystal, GameVersion.C, -1, Species.Cyndaquil);
Fill(crystal, GameVersion.C, 0,
    Species.Sentret, Species.Hoothoot, Species.Ledyba, Species.Spinarak, Species.Mareep, Species.Togepi,
    Species.Geodude, Species.Zubat, Species.Bellsprout, Species.Wooper);
Played(crystal, 44, 312_500);
crystal.Badges = 0xFFFF; // the 8 of Johto and the 8 of Kanto
Dex(crystal, seen: 197, caught: 163, from: 152);
Save(crystal, "Crystal.sav");

// Ultra Sun and X: empty boxes, as arrival games.
var ultraSun = new SAV7USUM { OT = "Hop", TID16 = 42424, SID16 = 1717, Language = 2, ConsoleRegion = 1, Country = 49, Region = 5 };
ultraSun.Version = GameVersion.US;
Fill(ultraSun, GameVersion.US, 0, Species.Rowlet, Species.Pikipek, Species.Yungoos, Species.Grubbin, Species.Rockruff);
Played(ultraSun, 72, 1_204_800);
Dex(ultraSun, seen: 288, caught: 241, from: 722);
Beef(ultraSun);
Save(ultraSun, "UltraSun.sav");
var x = new SAV6XY { OT = "Hop", TID16 = 51515, SID16 = 15151, Language = 2, ConsoleRegion = 1, Country = 49, Region = 5 };
x.Version = GameVersion.X;
Fill(x, GameVersion.X, 0, Species.Froakie, Species.Fletchling, Species.Bunnelby, Species.Scatterbug, Species.Litleo);
Played(x, 53, 684_300);
x.Badges = 0xFF;
Dex(x, seen: 302, caught: 236, from: 650);
Beef(x);
Save(x, "X.sav");

Console.WriteLine($"Demo saves written to {dir}");
return 0;

// Fills a box (or the party with box -1) with legal Pokémon of these species, from the game's own encounters.
static void Fill(SaveFile sav, GameVersion version, int box, params Species[] species)
{
    ParseSettings.InitFromSaveFileData(sav);
    for (int i = 0; i < species.Length; i++)
    {
        var pk = Legal(sav, species[i], version);
        Grow(pk, 18 + (i * 7 + (box + 1) * 11 + species.Length) % 33);
        if (box < 0)
        {
            sav.SetPartySlotAtIndex(pk, i);
        }
        else
        {
            sav.SetBoxSlotAtIndex(pk, box, i);
        }
    }
}

static void Played(SaveFile sav, int hours, uint money)
{
    sav.PlayedHours = hours;
    sav.PlayedMinutes = 17;
    sav.Money = money;
}

// Marks Pokédex entries, starting from the game's own region, then the older species: as a real playthrough would.
static void Dex(SaveFile sav, int seen, int caught, int from)
{
    var order = Enumerable.Range(from, sav.MaxSpeciesID - from + 1).Concat(Enumerable.Range(1, from - 1)).Select(i => (ushort)i).ToList();
    // Black/White and Sun/Moon keep their Pokédex apart: SaveFile.SetSeen/SetCaught do nothing there.
    foreach (var sp in order.Take(seen))
    {
        switch (sav)
        {
            case SAV5 s5: s5.Zukan.SetSeen(sp, region: 0); break;
            case SAV7 s7: s7.Zukan.SetDexEntryAll(sp); s7.Zukan.SetCaught(sp, false); break;
            default: sav.SetSeen(sp, true); break;
        }
    }
    foreach (var sp in order.Take(caught))
    {
        switch (sav)
        {
            case SAV5 s5: s5.Zukan.SetCaught(sp); break;
            case SAV7 s7: s7.Zukan.SetCaught(sp); break;
            default: sav.SetCaught(sp, true); break;
        }
    }
}

// Levels a Pokémon up, as hours of play would, and keeps it only if it stays legal.
static void Grow(PKM pk, int level)
{
    var before = pk.Clone();
    if (level <= pk.CurrentLevel)
        return;
    pk.CurrentLevel = (byte)level;
    pk.ResetPartyStats();
    pk.RefreshChecksum();
    if (!new LegalityAnalysis(pk).Valid)
        before.Data.CopyTo(pk.Data);
}

static PKM Legal(SaveFile sav, Species species, GameVersion version)
{
    var template = sav.BlankPKM;
    template.Species = (ushort)species;
    foreach (var enc in EncounterMovesetGenerator.GenerateEncounters(template, sav, ReadOnlyMemory<ushort>.Empty, version))
    {
        if (enc is not IEncounterConvertible conv)
            continue;
        var pk = conv.ConvertToPKM(sav);
        if (pk.GetType() != sav.PKMType || pk.Species != (ushort)species || pk.IsEgg)
            continue;
        pk.RefreshChecksum();
        if (new LegalityAnalysis(pk).Valid)
            return pk;
    }
    throw new InvalidOperationException($"No legal {species} found in {version}.");
}

// Teaches a move in the first free slot, or in place of the last move when all four are taken.
static void Teach(PKM pk, Move move)
{
    var slot = Array.IndexOf(pk.Moves, (ushort)0);
    pk.SetMove(slot < 0 ? 3 : slot, (ushort)move);
    pk.HealPP();
}

static void Edit(SaveFile sav, Species species, Action<PKM> change)
{
    for (int box = 0; box < sav.BoxCount; box++)
        for (int slot = 0; slot < sav.BoxSlotCount; slot++)
        {
            var pk = sav.GetBoxSlotAtIndex(box, slot);
            if (pk.Species != (ushort)species)
                continue;
            change(pk);
            pk.RefreshChecksum();
            sav.SetBoxSlotAtIndex(pk, box, slot);
            return;
        }
}

// A blank 3DS save has no BEEF footer yet (a real one does): without it PKHeX would not recognise the file.
static void Beef(SaveFile sav) =>
    BinaryPrimitives.WriteUInt32LittleEndian(sav.Data[(sav.Data.Length - 0x1F0)..], 0x42454546);

void Save(SaveFile sav, string name) => File.WriteAllBytes(Path.Combine(dir, name), sav.Write().ToArray());

// Raw 128 KB Gen 3 save: two blocks of 14 sectors with their footers. 0xAC: 1 = FireRed/LeafGreen,
// anything else but 0 = Emerald security key. An empty trainer name (0xFF) marks an international save.
static byte[] RawGen3(bool emerald)
{
    var raw = new byte[0x20000];
    for (int slot = 0; slot < 2; slot++)
        for (int i = 0; i < 14; i++)
        {
            var sector = raw.AsSpan((slot * 14 + i) * 0x1000, 0x1000);
            BinaryPrimitives.WriteInt16LittleEndian(sector[0xFF4..], (short)i);
            BinaryPrimitives.WriteUInt32LittleEndian(sector[0xFF8..], 0x08012025);
            BinaryPrimitives.WriteUInt32LittleEndian(sector[0xFFC..], (uint)slot);
            if (i == 0)
            {
                BinaryPrimitives.WriteUInt32LittleEndian(sector[0xAC..], emerald ? 0x5EC0_2E7A : 1u);
                sector[0x900] = (byte)(emerald ? 1 : 0);
                sector[..8].Fill(0xFF);
            }
        }
    return raw;
}
