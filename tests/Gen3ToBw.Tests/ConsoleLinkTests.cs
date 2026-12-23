using System.Net;
using System.Net.Sockets;
using System.Text;
using Gen3ToBw.Core;
using PokeHop.Mobile;

namespace Gen3ToBw.Tests;

/// <summary>3DS link of the Android app, against a fake ftpd. Same cases as app/src-tauri/src/console.rs.</summary>
public sealed class ConsoleLinkTests : IDisposable
{
    private readonly Workspace _ws = new();
    private readonly ConsoleLink _link;
    public ConsoleLinkTests() => _link = new ConsoleLink(new AppDirs(Path.Combine(_ws.Root, "app"), Path.Combine(_ws.Root, "cache")));
    public void Dispose() => _ws.Dispose();

    /// <summary>Answers like ftpd, with "250 OK" when a folder is created. Refuses anything that would change an existing file.</summary>
    private sealed class FakeFtpd : IDisposable
    {
        private readonly TcpListener server = new(IPAddress.Loopback, 0);
        public Dictionary<string, byte[]> Files { get; } = [];
        public HashSet<string> Folders { get; } = [];
        /// <summary>Changes one byte of what is stored, to fail the read-back.</summary>
        public bool Corrupt { get; init; }
        public string Address => server.LocalEndpoint.ToString()!;

        public FakeFtpd()
        {
            server.Start();
            _ = Task.Run(async () =>
            {
                try { while (true) Serve(await server.AcceptTcpClientAsync()); }
                catch (Exception e) when (e is SocketException or ObjectDisposedException or IOException) { }
            });
        }

        private void Serve(TcpClient client)
        {
            using var _ = client;
            using var reader = new StreamReader(client.GetStream(), new UTF8Encoding(false));
            void Reply(string s) => client.GetStream().Write(Encoding.UTF8.GetBytes(s + "\r\n"));
            TcpListener? data = null;
            Reply("220-Hello\r\n220 Hello!");
            while (reader.ReadLine() is { } line)
            {
                var (cmd, arg) = line.Split(' ', 2) is [var c, var a] ? (c, a) : (line, "");
                switch (cmd)
                {
                    case "USER": Reply("230 OK"); break;
                    case "TYPE": Reply("200 OK"); break;
                    case "QUIT": Reply("221 Bye"); return;
                    case "MKD": Folders.Add(arg); Reply("250 OK"); break;
                    case "PASV":
                        data = new TcpListener(IPAddress.Loopback, 0);
                        data.Start();
                        int port = ((IPEndPoint)data.LocalEndpoint).Port;
                        Reply($"227 Entering Passive Mode (9,9,9,9,{port >> 8},{port & 255})"); // wrong address on purpose
                        break;
                    case "LIST" or "RETR" or "STOR":
                        using (var d = data!.AcceptTcpClient())
                        {
                            data.Stop();
                            if (cmd == "RETR" && !Files.ContainsKey(arg) || cmd == "LIST" && !List(arg).Any() || cmd == "STOR" && (Files.ContainsKey(arg) || !Folders.Contains(arg[..arg.LastIndexOf('/')])))
                            {
                                Reply("550 No");
                                break;
                            }
                            Reply("150 Ready");
                            if (cmd == "STOR")
                            {
                                var ms = new MemoryStream();
                                d.GetStream().CopyTo(ms);
                                var bytes = ms.ToArray();
                                if (Corrupt) bytes[^1] ^= 1;
                                Files[arg] = bytes;
                            }
                            else
                            {
                                d.GetStream().Write(cmd == "RETR" ? Files[arg] : Encoding.UTF8.GetBytes(string.Concat(List(arg))));
                            }
                        }
                        Reply("226 OK");
                        break;
                    default: Reply("502 Not implemented"); break;
                }
            }
        }

        private IEnumerable<string> List(string dir)
            => Files.Keys.Concat(Folders).Where(p => p.StartsWith(dir + "/")).Select(p => p[(dir.Length + 1)..].Split('/')[0]).Distinct()
                .Select(n => Files.TryGetValue($"{dir}/{n}", out var f)
                    ? $"-rw-r--r-- 1 3DS 3DS {f.Length} Jan 01 00:00 {n}\r\n"
                    : $"drwxr-xr-x 1 3DS 3DS 0 Jan 01  1980 {n}\r\n");

        public void Dispose() => server.Stop();
    }

    private static byte[] Bytes(int size, int seed) => Enumerable.Range(0, size).Select(i => (byte)(i % seed)).ToArray();

    private string Local(byte[] data)
    {
        var path = Path.Combine(_ws.Root, "local.sav");
        File.WriteAllBytes(path, data);
        return path;
    }

    private static string? Key(Action run) => Assert.Throws<AppException>(run).Key;

    [Fact]
    public void Folders_give_the_game()
    {
        Assert.Equal(["B", "W", "B2", "W2", null, null], new[] { "IRBF", "IRAO", "IREF", "IRDJ", "IPKF", "IR" }.Select(ConsoleLink.BwGame));
        Assert.Equal(("C", "en"), ConsoleLink.VcGame("0x01728 Pokémon Crystal"));
        Assert.Equal(("RD", "ja"), ConsoleLink.VcGame("0x0170C ポケットモンスター 赤"));
        Assert.Null(ConsoleLink.VcGame("0x00055 Pokémon Sun"));
        Assert.Null(ConsoleLink.VcGame("0x01728"));
        Assert.Equal(("SN", 0x6BE00), ConsoleLink.Gen7Game("0x01648 Pokémon Sun"));
        Assert.Null(ConsoleLink.Gen7Game("0x01728 Pokémon Crystal"));
    }

    [Theory]
    [InlineData("BU", "en", "RD", "en", true)]
    [InlineData("SI", "fr", "GD", "fr", true)]
    [InlineData("C", "de", "C", "en", true)]
    [InlineData("RD", "en", "YW", "en", false)]
    [InlineData("C", "en", "GD", "en", false)]
    [InlineData("RD", "ja", "RD", "en", false)]
    [InlineData("RD", "en", "RD", "ja", false)]
    [InlineData("GD", "ko", "GD", "en", false)]
    public void Virtual_console_compatibility(string title, string titleLang, string save, string saveLang, bool expected)
        => Assert.Equal(expected, ConsoleLink.VcCompatible(title, titleLang, save, saveLang));

    [Theory]
    [InlineData(0x8000, 0x8000)]
    [InlineData(0x8010, 0x8000)]
    [InlineData(0x10000, 0x10000)]
    [InlineData(0x80000, null)]
    [InlineData(0x8001, null)]
    public void Game_boy_sizes(int size, int? main) => Assert.Equal(main, ConsoleLink.GbMainSize(size));

    [Theory]
    [InlineData("192.168.1.12", true)]
    [InlineData("10.0.0.5", true)]
    [InlineData("172.31.0.1", true)]
    [InlineData("172.32.0.1", false)]
    [InlineData("8.8.8.8", false)]
    [InlineData("::ffff:8.8.8.8", false)]
    [InlineData("fe80::1", true)]
    [InlineData("2001:4860:4860::8888", false)]
    public void Only_the_local_network(string ip, bool local) => Assert.Equal(local, ConsoleLink.IsLocal(IPAddress.Parse(ip)));

    [Fact]
    public void Addresses_and_names()
    {
        Assert.Equal(5000, ConsoleLink.Resolve("127.0.0.1").Port);
        Assert.Equal(2121, ConsoleLink.Resolve(" 127.0.0.1:2121 ").Port);
        Assert.Equal("console_address_empty", Key(() => ConsoleLink.Resolve(" ")));
        Assert.Equal("console_not_local", Key(() => ConsoleLink.Resolve("8.8.8.8")));
        foreach (var bad in new[] { "../x", "a/b", "", "a\r\nDELE b" })
            Assert.Equal("name_refused", Key(() => ConsoleLink.CheckName(bad)));
        Assert.Equal(new FtpEntry("IRBF POKEMON B", true, 0), FtpClient.Parse("drwxrwxrwx 1 3DS 3DS 0 Jan 01 1980 /3ds/Checkpoint/saves/IRBF POKEMON B/"));
    }

    [Fact]
    public void Black_white_round_trip()
    {
        const string game = $"{ConsoleLink.SavesDir}/IRAF POKEMON W";
        using var ftpd = new FakeFtpd();
        byte[] old = Bytes(ConsoleLink.BwSize, 251), next = Bytes(ConsoleLink.BwSize, 241);
        ftpd.Files[$"{game}/20261201-100000/POKEMON W.sav"] = old;
        ftpd.Files[$"{game}/20261101-100000/POKEMON W.sav"] = old;
        ftpd.Files[$"{ConsoleLink.SavesDir}/IPKF OTHER/x/a.sav"] = old;

        var found = Assert.Single(_link.List(ftpd.Address));
        Assert.Equal(("W", "IRAF"), (found.Game, found.Code));
        Assert.Equal(["20261201-100000", "20261101-100000"], found.Backups.Select(b => b.Name));
        var origin = new ConsoleOrigin(ftpd.Address, found.Folder, found.Backups[0].Name, found.Backups[0].File);
        Assert.Equal(old, File.ReadAllBytes(_link.Download(origin).Path));

        var before = ftpd.Files.ToDictionary();
        var up = _link.Upload(origin, Local(next), "20261221-150000");
        Assert.Equal("pokehop-20261221-150000", up.Backup);
        Assert.Equal(Hashing.Sha256(next), up.Sha256);
        Assert.Equal(next, ftpd.Files[$"{game}/pokehop-20261221-150000/POKEMON W.sav"]);
        // What was on the 3DS has not changed, and a second send never overwrites.
        Assert.All(before, f => Assert.Equal(f.Value, ftpd.Files[f.Key]));
        Assert.Equal("console_folder_exists", Key(() => _link.Upload(origin, Local(next), "20261221-150000")));
        Assert.Equal("uploaded_save_size", Key(() => _link.Upload(origin, Local([1, 2]))));
    }

    [Fact]
    public void A_damaged_copy_is_reported()
    {
        using var ftpd = new FakeFtpd { Corrupt = true };
        ftpd.Files[$"{ConsoleLink.SavesDir}/IRAF W/a/W.sav"] = Bytes(ConsoleLink.BwSize, 251);
        Assert.Equal("read_back_mismatch", Key(() => _link.Upload(new ConsoleOrigin(ftpd.Address, "IRAF W", "a", "W.sav"), Local(Bytes(ConsoleLink.BwSize, 7)))));
    }

    [Fact]
    public void Virtual_console_send_clones_every_file()
    {
        const string folder = "0x01728 Pokémon Crystal", dir = $"{ConsoleLink.SavesDir}/{folder}";
        using var ftpd = new FakeFtpd();
        ftpd.Files[$"{dir}/before/sav.dat"] = Enumerable.Repeat((byte)1, 0x8010).ToArray();
        ftpd.Files[$"{dir}/before/other.bin"] = [2, 2];
        var origin = new ConsoleOrigin(ftpd.Address, folder, "before", "sav.dat");
        var next = Bytes(0x8000, 249);
        Assert.Equal("en", Assert.Single(_link.ListVc(ftpd.Address)).Language);
        Assert.Equal("vc_game_mismatch", Key(() => _link.UploadVc(origin, Local(next), "GD", "en")));
        _link.UploadVc(origin, Local(next), "C", "en", "1");
        Assert.Equal([.. next, .. Enumerable.Repeat((byte)1, 0x10)], ftpd.Files[$"{dir}/pokehop-1/sav.dat"]);
        Assert.Equal([2, 2], ftpd.Files[$"{dir}/pokehop-1/other.bin"]);
    }

    [Fact]
    public void Sun_moon_send_needs_the_same_game()
    {
        const string folder = "0x01B50 Pokémon Ultra Sun", dir = $"{ConsoleLink.SavesDir}/{folder}";
        using var ftpd = new FakeFtpd();
        ftpd.Files[$"{dir}/before/main"] = new byte[0x6CC00];
        var origin = new ConsoleOrigin(ftpd.Address, folder, "before", "main");
        var next = Bytes(0x6CC00, 253);
        Assert.Equal("gen7_game_mismatch", Key(() => _link.UploadGen7(origin, Local(next), "SN")));
        Assert.Equal(Hashing.Sha256(next), _link.UploadGen7(origin, Local(next), "US", "1").Sha256);
        Assert.Equal(new byte[0x6CC00], File.ReadAllBytes(_link.DownloadGen7(origin).Path));
        Assert.Equal("checkpoint_not_found", Key(() => { using var empty = new FakeFtpd(); _link.List(empty.Address); }));
        Assert.Equal("console_no_answer", Key(() => _link.List("127.0.0.1:1")));
    }
}
