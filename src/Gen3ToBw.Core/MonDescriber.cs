using PKHeX.Core;

namespace Gen3ToBw.Core;

/// <summary>Turns a PKM into readable information, in the current language.</summary>
public static class MonDescriber
{
    public static MonInfo Describe(PKM pk)
    {
        var s = PkhexSetup.Strings;
        var (itemId, itemName) = GetHeldItem(pk);
        var gen5 = pk.Format is >= 3 and <= 5;
        var moves = pk.Moves.Where(m => m != 0).Select(m => Move(m, gen5)).ToList();
        return new MonInfo
        {
            Species = pk.Species,
            SpeciesName = Name(s.specieslist, pk.Species),
            Nickname = pk.Nickname,
            IsNicknamed = pk.IsNicknamed,
            IsEgg = pk.IsEgg,
            Level = pk.CurrentLevel,
            Nature = NatureName(pk.Nature),
            IsShiny = pk.IsShiny,
            HeldItemId = itemId,
            HeldItem = itemName,
            Types = Types(pk, gen5).Select(t => new TypeInfo(t, Name(s.types, t))).ToList(),
            Moves = moves,
            OtName = pk.OriginalTrainerName,
            Tid = pk.TID16,
            Sid = pk.SID16,
            Pid = pk.PID,
            OriginGame = GameNames.Get(pk.Version),
            Language = Languages.Name(pk.Language),
        };
    }

    /// <summary>
    /// Types of the games it goes to: Black/White for Gen 3 to 5, Gen 7 for the others. Gen 1 numbers its types
    /// differently, and had neither Steel, Dark nor Fairy.
    /// </summary>
    private static IEnumerable<int> Types(PKM pk, bool gen5)
    {
        IPersonalType p = gen5 ? PersonalTable.B2W2[pk.Species, pk.Form] : PersonalTable.USUM[pk.Species, pk.Form];
        return new int[] { p.Type1, p.Type2 }.Distinct();
    }

    /// <summary>
    /// Held item: identifier in the Pokémon's own format (Gen 3 for a PK3) and its name, read from the item list
    /// of that generation (identifiers and Mail names differ between Gen 3, Gen 4 and Gen 5).
    /// </summary>
    public static (int Id, string? Name) GetHeldItem(PKM pk)
    {
        if (pk.HeldItem == 0)
            return (0, null);
        var list = PkhexSetup.Strings.GetItemStrings(pk.Context, pk.Version);
        return (pk.HeldItem, Name(list, pk.HeldItem));
    }

    public static MoveInfo Move(int move, bool gen5 = true)
        => new(move, MoveName(move), PKHeX.Core.MoveInfo.GetType((ushort)move, gen5 ? EntityContext.Gen5 : EntityContext.Gen7));

    public static string MoveName(int move) => Name(PkhexSetup.Strings.movelist, move);

    public static string SpeciesName(int species) => Name(PkhexSetup.Strings.specieslist, species);

    public static string NatureName(Nature nature) => Name(PkhexSetup.Strings.natures, (int)nature);

    private static string Name(string[] list, int index)
        => (uint)index < (uint)list.Length && !string.IsNullOrWhiteSpace(list[index]) ? list[index] : $"#{index}";
}
